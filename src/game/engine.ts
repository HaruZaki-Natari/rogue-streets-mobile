import { audio } from './audio';
import {
  CLASSES,
  MATERIAL_COLORS,
  PROP_META,
  TILE_SIZE,
  VEHICLE_SPECS,
  WEAPON_ORDER,
  WEAPONS,
  WORLD_H,
  WORLD_W,
} from './constants';
import { drawActor, drawGroundTile, drawProp, drawVehicle } from './sprites';
import {
  Actor,
  ClassId,
  FloatingText,
  HudSnapshot,
  InputState,
  Particle,
  Pickup,
  Projectile,
  Tile,
  Vehicle,
  WeaponId,
} from './types';
import { generateWorld } from './worldGen';

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private miniCanvas: HTMLCanvasElement;
  private miniCtx: CanvasRenderingContext2D;

  private tiles: Tile[][] = [];
  private actors: Actor[] = [];
  private vehicles: Vehicle[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];
  private pickups: Pickup[] = [];
  private lampCoords: Array<{ tx: number; ty: number }> = [];

  private player!: Actor;
  private bossId = -1;
  private nextId = 1000;

  public mode: HudSnapshot['mode'] = 'title';
  public selectedClass: ClassId = 'soldier';
  public autoAim = true;
  public seed = 20261224;

  private camX = 0;
  private camY = 0;
  private shake = 0;
  private time = 0;
  private dayTime = 0.35; // 0..1 (0.25-0.65 daylight, 0.75-0.15 night)

  private cash = 0;
  private scrap = 0;
  private wanted = 0;
  private wantedTimer = 0;
  private grenades = 4;
  private ammo: Record<WeaponId, number> = {
    bat: 999,
    pistol: 999,
    shotgun: 24,
    smg: 90,
    rocket: 6,
  };
  private kills = 0;
  private destroyedProps = 0;
  private toastTimer = 0;
  private toastText = '';
  private copSpawnTimer = 8;

  private onHud: (snap: HudSnapshot) => void;
  private onToast: (text: string) => void;
  private hudTimer = 0;

  constructor(
    canvas: HTMLCanvasElement,
    miniCanvas: HTMLCanvasElement,
    onHud: (snap: HudSnapshot) => void,
    onToast: (text: string) => void
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.miniCanvas = miniCanvas;
    this.miniCtx = miniCanvas.getContext('2d')!;
    this.onHud = onHud;
    this.onToast = onToast;

    this.loadWorld(this.seed);
  }

  public loadWorld(seed: number) {
    this.seed = seed;
    const world = generateWorld(seed);
    this.tiles = world.tiles;
    this.actors = world.actors;
    this.vehicles = world.vehicles;
    this.lampCoords = world.lampCoords;
    this.bossId = world.bossId;
    this.nextId = world.nextId + 100;
    this.projectiles = [];
    this.particles = [];
    this.texts = [];
    this.pickups = [];

    const cls = CLASSES.find((c) => c.id === this.selectedClass) ?? CLASSES[0];
    this.player = {
      id: this.nextId++,
      x: world.spawnX,
      y: world.spawnY,
      vx: 0,
      vy: 0,
      radius: 11,
      angle: -Math.PI * 0.5,
      hp: cls.hp,
      maxHp: cls.hp,
      speed: cls.speed,
      faction: 'player',
      isPlayer: true,
      bodyColor: cls.bodyColor,
      shirtColor: cls.shirtColor,
      hatColor: cls.hatColor,
      walkPhase: 0,
      hurtTimer: 0,
      fireCooldown: 0,
      meleeCooldown: 0,
      dashTimer: 0,
      dashCooldown: 0,
      aiState: 'idle',
      aiTimer: 0,
      aiTargetX: 0,
      aiTargetY: 0,
      hostileToPlayer: false,
      weapon: cls.startWeapon,
      vehicleId: null,
      dead: false,
    };
    this.actors.push(this.player);

    this.cash = cls.startCash;
    this.scrap = 0;
    this.wanted = 0;
    this.wantedTimer = 0;
    this.grenades = cls.startGrenades;
    this.ammo = {
      bat: 999,
      pistol: 999,
      shotgun: 26,
      smg: 96,
      rocket: 6,
    };
    this.kills = 0;
    this.destroyedProps = 0;
    this.dayTime = 0.34;
    this.shake = 0;
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.pushHud();
  }

  public startNewGame(newSeed?: number) {
    if (newSeed !== undefined) this.seed = newSeed;
    this.loadWorld(this.seed);
    this.mode = 'playing';
    this.showToast('ลุยเลย! ขึ้นรถชนกำแพง หรือบุก City Hall โค่น Mayor!');
    this.pushHud();
  }

  public showToast(msg: string) {
    this.toastText = msg;
    this.toastTimer = 3.2;
    this.onToast(msg);
  }

  public getPlayerVehicle(): Vehicle | null {
    if (this.player.vehicleId === null) return null;
    return this.vehicles.find((v) => v.id === this.player.vehicleId) ?? null;
  }

  public update(dt: number, input: InputState, viewW: number, viewH: number) {
    this.time += dt;
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.onToast('');
    }

    if (this.mode === 'title') {
      // Gentle cinematic pan over the live pixel-art city!
      this.camX = 36 * TILE_SIZE + Math.cos(this.time * 0.2) * 260;
      this.camY = 36 * TILE_SIZE + Math.sin(this.time * 0.16) * 200;
      this.dayTime = (this.dayTime + dt * 0.008) % 1;
      this.updateParticles(dt);
      this.render(viewW, viewH);
      return;
    }

    if (this.mode === 'paused') {
      this.render(viewW, viewH);
      return;
    }

    // Slow atmospheric day/night cycle (~3.5 mins per full cycle)
    this.dayTime = (this.dayTime + dt * 0.0045) % 1;

    if (this.wanted > 0) {
      this.wantedTimer -= dt;
      if (this.wantedTimer <= 0) {
        this.wanted = Math.max(0, this.wanted - 1);
        this.wantedTimer = 18;
      }
      this.copSpawnTimer -= dt;
      if (this.copSpawnTimer <= 0 && this.wanted >= 1) {
        this.spawnReinforcementCop();
        this.copSpawnTimer = Math.max(7, 16 - this.wanted * 2.5);
      }
    }

    if (this.mode === 'playing' && !this.player.dead) {
      this.updatePlayer(dt, input);
    }

    this.updateVehicles(dt, input);
    this.updateNpcs(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);

    // Smooth camera following player (or vehicle with slight lookahead)
    const veh = this.getPlayerVehicle();
    const targetX = veh ? veh.x + Math.cos(veh.angle) * Math.min(80, Math.abs(veh.speed) * 0.2) : this.player.x;
    const targetY = veh ? veh.y + Math.sin(veh.angle) * Math.min(80, Math.abs(veh.speed) * 0.2) : this.player.y;
    this.camX += (targetX - this.camX) * Math.min(1, dt * 8);
    this.camY += (targetY - this.camY) * Math.min(1, dt * 8);
    this.shake = Math.max(0, this.shake - dt * 32);

    this.render(viewW, viewH);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.pushHud();
      this.renderMinimap();
    }
  }

  private findNearestTarget(maxDist: number, aimAngle?: number): Actor | null {
    let best: Actor | null = null;
    let bestScore = maxDist;
    for (const a of this.actors) {
      if (a.dead || a.isPlayer || a.vehicleId !== null) continue;
      if (!a.hostileToPlayer && !a.isBoss) continue;
      const d = Math.hypot(a.x - this.player.x, a.y - this.player.y);
      if (d > maxDist) continue;
      if (aimAngle !== undefined) {
        const ang = Math.atan2(a.y - this.player.y, a.x - this.player.x);
        const diff = Math.abs(Math.atan2(Math.sin(ang - aimAngle), Math.cos(ang - aimAngle)));
        if (diff > 0.65) continue;
        const score = d + diff * 120;
        if (score < bestScore) {
          bestScore = score;
          best = a;
        }
      } else if (d < bestScore) {
        bestScore = d;
        best = a;
      }
    }
    return best;
  }

  private updatePlayer(dt: number, input: InputState) {
    const p = this.player;
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.meleeCooldown = Math.max(0, p.meleeCooldown - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);

    // Weapon switch
    if (input.weaponCycle !== 0) {
      const idx = WEAPON_ORDER.indexOf(p.weapon);
      const next = (idx + input.weaponCycle + WEAPON_ORDER.length) % WEAPON_ORDER.length;
      p.weapon = WEAPON_ORDER[next];
      input.weaponCycle = 0;
      this.pushHud();
    }
    if (input.selectWeaponIdx >= 0 && input.selectWeaponIdx < WEAPON_ORDER.length) {
      p.weapon = WEAPON_ORDER[input.selectWeaponIdx];
      input.selectWeaponIdx = -1;
      this.pushHud();
    }

    // Interact / Enter-Exit Vehicle / Buy from Vending
    if (input.usePressed) {
      input.usePressed = false;
      this.handleInteract();
    }

    // If inside vehicle, vehicle movement handles player position
    const veh = this.getPlayerVehicle();
    if (veh) {
      p.x = veh.x;
      p.y = veh.y;
      if (input.bombPressed) {
        input.bombPressed = false;
        this.throwGrenade(p.x, p.y, veh.angle);
      }
      if (input.fireHeld && p.fireCooldown <= 0) {
        this.fireWeapon(p, veh.angle);
      }
      return;
    }

    // Dash
    if (input.dashPressed && p.dashCooldown <= 0) {
      input.dashPressed = false;
      const dx = Math.abs(input.moveX) + Math.abs(input.moveY) > 0.1 ? input.moveX : Math.cos(p.angle);
      const dy = Math.abs(input.moveX) + Math.abs(input.moveY) > 0.1 ? input.moveY : Math.sin(p.angle);
      const len = Math.hypot(dx, dy) || 1;
      p.vx = (dx / len) * 520;
      p.vy = (dy / len) * 520;
      p.dashTimer = 0.16;
      p.dashCooldown = 0.72;
      audio.dash();
      this.spawnBurst(p.x, p.y, '#e2e8f0', 7, 1.0);
    } else {
      input.dashPressed = false;
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      if (Math.random() < 0.7) {
        this.particles.push({
          x: p.x,
          y: p.y,
          z: 6,
          vx: 0,
          vy: 0,
          vz: 10,
          size: 8,
          color: 'rgba(255,255,255,0.45)',
          life: 0.18,
          maxLife: 0.18,
          gravity: 0,
        });
      }
    } else {
      const mLen = Math.hypot(input.moveX, input.moveY);
      const norm = mLen > 1 ? 1 / mLen : 1;
      p.vx = input.moveX * norm * p.speed;
      p.vy = input.moveY * norm * p.speed;
      if (mLen > 0.1) p.walkPhase += dt * 13 * Math.min(1, mLen);
    }

    this.moveActorWithCollision(p, p.vx * dt, p.vy * dt);

    // Aiming (mobile right stick with soft auto-aim, or mouse on desktop)
    let shootAngle = p.angle;
    if (input.aimActive) {
      const rawAng = Math.atan2(input.aimY, input.aimX);
      shootAngle = rawAng;
      if (this.autoAim) {
        const target = this.findNearestTarget(330, rawAng);
        if (target) shootAngle = Math.atan2(target.y - p.y, target.x - p.x);
      }
      p.angle = shootAngle;
    } else if (input.mouseActive) {
      p.angle = Math.atan2(input.mouseWorldY - p.y, input.mouseWorldX - p.x);
      shootAngle = p.angle;
    } else if (Math.hypot(input.moveX, input.moveY) > 0.2) {
      p.angle = Math.atan2(input.moveY, input.moveX);
      shootAngle = p.angle;
    }

    if (input.meleePressed) {
      input.meleePressed = false;
      this.performMelee(p);
    }

    if (input.bombPressed) {
      input.bombPressed = false;
      this.throwGrenade(p.x, p.y, shootAngle);
    }

    if (input.fireHeld && p.fireCooldown <= 0) {
      if (p.weapon === 'bat') {
        this.performMelee(p);
      } else {
        this.fireWeapon(p, shootAngle);
      }
    }
  }

  private handleInteract() {
    const p = this.player;
    const currentVeh = this.getPlayerVehicle();
    if (currentVeh) {
      // Exit vehicle to a clear spot beside it
      const ex = currentVeh.x + Math.cos(currentVeh.angle + Math.PI * 0.5) * 34;
      const ey = currentVeh.y + Math.sin(currentVeh.angle + Math.PI * 0.5) * 34;
      if (!this.isPointSolid(ex, ey)) {
        p.x = ex;
        p.y = ey;
      } else {
        p.x = currentVeh.x;
        p.y = currentVeh.y - 34;
      }
      currentVeh.driverId = null;
      p.vehicleId = null;
      audio.carToggle();
      return;
    }

    // Check nearby vehicle to enter
    const nearVeh = this.findNearestVehicle(p.x, p.y, 68);
    if (nearVeh && !nearVeh.destroyed) {
      nearVeh.driverId = p.id;
      p.vehicleId = nearVeh.id;
      audio.carToggle();
      this.showToast(`ขับ ${VEHICLE_SPECS[nearVeh.type].label}! พุ่งชนกำแพงไม้ได้เลย!`);
      if (nearVeh.type === 'cop') this.addWanted(1);
      return;
    }

    // Check nearby vending machine / ATM for quick heal/ammo buy
    const tx = Math.floor(p.x / TILE_SIZE);
    const ty = Math.floor(p.y / TILE_SIZE);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const t = this.tiles[ty + dy]?.[tx + dx];
        if (!t) continue;
        if (t.prop === 'vending' && this.cash >= 25) {
          this.cash -= 25;
          p.hp = Math.min(p.maxHp, p.hp + 40);
          audio.pickup(false);
          this.addText(p.x, p.y - 24, '+40 HP', '#7ee787');
          return;
        }
        if (t.prop === 'atm') {
          this.damageTile(tx + dx, ty + dy, 40, false);
          this.addWanted(1);
          return;
        }
      }
    }
  }

  private findNearestVehicle(x: number, y: number, maxDist: number): Vehicle | null {
    let best: Vehicle | null = null;
    let bd = maxDist;
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const d = Math.hypot(v.x - x, v.y - y);
      if (d < bd) {
        bd = d;
        best = v;
      }
    }
    return best;
  }

  private performMelee(a: Actor) {
    if (a.meleeCooldown > 0) return;
    a.meleeCooldown = 0.28;
    audio.melee();

    const reach = 44;
    const hitX = a.x + Math.cos(a.angle) * 28;
    const hitY = a.y + Math.sin(a.angle) * 28;
    this.spawnBurst(hitX, hitY, '#ffe29a', 6, 0.7);

    // Hit tiles in front
    const tx = Math.floor((a.x + Math.cos(a.angle) * 30) / TILE_SIZE);
    const ty = Math.floor((a.y + Math.sin(a.angle) * 30) / TILE_SIZE);
    this.damageTile(tx, ty, a.isPlayer ? 48 : 18, a.isPlayer);

    // Hit actors in arc
    for (const other of this.actors) {
      if (other.dead || other.id === a.id || other.vehicleId !== null) continue;
      const d = Math.hypot(other.x - a.x, other.y - a.y);
      if (d > reach + other.radius) continue;
      const ang = Math.atan2(other.y - a.y, other.x - a.x);
      const diff = Math.abs(Math.atan2(Math.sin(ang - a.angle), Math.cos(ang - a.angle)));
      if (diff > 1.25) continue;
      this.damageActor(other, a.isPlayer ? 38 : 14, a, Math.cos(ang) * 180, Math.sin(ang) * 180);
    }
  }

  private fireWeapon(a: Actor, angle: number) {
    const w = WEAPONS[a.weapon];
    if (a.isPlayer && w.ammoCost > 0) {
      if (this.ammo[a.weapon] < w.ammoCost) {
        a.weapon = 'pistol';
        this.showToast('กระสุนหมด! สลับเป็น PISTOL');
        return;
      }
      this.ammo[a.weapon] -= w.ammoCost;
    }
    a.fireCooldown = 1 / w.fireRate;
    if (a.isPlayer && a.weapon !== 'bat') {
      audio.shoot(a.weapon);
      this.shake = Math.max(this.shake, w.recoil);
    }

    const muzzleX = a.x + Math.cos(angle) * 18;
    const muzzleY = a.y + Math.sin(angle) * 18;
    this.particles.push({
      x: muzzleX,
      y: muzzleY,
      z: 10,
      vx: 0,
      vy: 0,
      vz: 0,
      size: a.weapon === 'shotgun' || a.weapon === 'rocket' ? 12 : 8,
      color: '#fff3b0',
      life: 0.06,
      maxLife: 0.06,
      gravity: 0,
    });

    for (let i = 0; i < w.pellets; i++) {
      const spread = (Math.random() - 0.5) * w.spread;
      const ang = angle + spread;
      const speed = a.isPlayer ? w.speed : w.speed * 0.56;
      const life = w.range / w.speed;
      this.projectiles.push({
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        damage: a.isPlayer ? w.damage : Math.max(8, Math.round(w.damage * 0.45)),
        wallMult: w.wallMult,
        ownerId: a.id,
        ownerFaction: a.faction,
        life,
        maxLife: life,
        radius: w.explosive ? 6 : 3.5,
        color: w.color,
        explosive: w.explosive ?? 0,
      });
    }
  }

  private throwGrenade(x: number, y: number, angle: number) {
    if (this.grenades <= 0) {
      this.showToast('ระเบิดหมดแล้ว! เก็บจากกล่องหรือศัตรู');
      return;
    }
    this.grenades--;
    audio.melee();
    this.projectiles.push({
      x: x + Math.cos(angle) * 16,
      y: y + Math.sin(angle) * 16,
      vx: Math.cos(angle) * 290,
      vy: Math.sin(angle) * 290,
      damage: 115,
      wallMult: 3.0,
      ownerId: this.player.id,
      ownerFaction: 'player',
      life: 0.85,
      maxLife: 0.85,
      radius: 6,
      color: '#ffd166',
      explosive: 112,
      isGrenade: true,
    });
  }

  private triggerExplosion(x: number, y: number, radius: number, damage: number, fromPlayer: boolean) {
    audio.explosion();
    this.shake = Math.max(this.shake, 16);

    // Fireball & smoke particles
    for (let i = 0; i < 28; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = 50 + Math.random() * 220;
      const isSmoke = i > 16;
      this.particles.push({
        x,
        y,
        z: 6 + Math.random() * 10,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        vz: 40 + Math.random() * 140,
        size: isSmoke ? 12 + Math.random() * 12 : 6 + Math.random() * 8,
        color: isSmoke
          ? '#3a3f4a'
          : i % 3 === 0
            ? '#fff3b0'
            : i % 2 === 0
              ? '#ff9f1c'
              : '#e8483c',
        life: isSmoke ? 0.6 + Math.random() * 0.45 : 0.28 + Math.random() * 0.25,
        maxLife: 1,
        gravity: isSmoke ? -35 : 220,
        isSmoke,
      });
    }

    // Destroy tiles & scorch ground!
    const minTx = Math.max(0, Math.floor((x - radius) / TILE_SIZE));
    const maxTx = Math.min(WORLD_W - 1, Math.floor((x + radius) / TILE_SIZE));
    const minTy = Math.max(0, Math.floor((y - radius) / TILE_SIZE));
    const maxTy = Math.min(WORLD_H - 1, Math.floor((y + radius) / TILE_SIZE));

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const cx = (tx + 0.5) * TILE_SIZE;
        const cy = (ty + 0.5) * TILE_SIZE;
        const d = Math.hypot(cx - x, cy - y);
        if (d > radius) continue;
        const t = this.tiles[ty][tx];
        t.scorch = Math.min(1, t.scorch + (1 - d / radius) * 0.9);
        if (t.prop !== 'none') {
          this.damageTile(tx, ty, damage * 2.1 * (1 - (d / radius) * 0.5), fromPlayer);
        }
      }
    }

    // Damage actors
    for (const a of this.actors) {
      if (a.dead || a.vehicleId !== null) continue;
      const d = Math.hypot(a.x - x, a.y - y);
      if (d > radius) continue;
      const falloff = 1 - (d / radius) * 0.65;
      const ang = Math.atan2(a.y - y, a.x - x);
      const dmg = a.isPlayer ? damage * falloff * 0.45 : damage * falloff;
      this.damageActor(a, dmg, fromPlayer ? this.player : null, Math.cos(ang) * 280, Math.sin(ang) * 280);
    }

    // Damage vehicles
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const d = Math.hypot(v.x - x, v.y - y);
      if (d > radius) continue;
      v.hp -= damage * 0.8 * (1 - d / radius);
      if (v.hp <= 0) this.destroyVehicle(v);
    }

    if (fromPlayer) this.addWanted(1);
  }

  private damageTile(tx: number, ty: number, dmg: number, fromPlayer: boolean) {
    if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return;
    const t = this.tiles[ty][tx];
    if (t.prop === 'none') return;

    const meta = PROP_META[t.prop];
    t.hp -= dmg;
    const cx = (tx + 0.5) * TILE_SIZE;
    const cy = (ty + 0.5) * TILE_SIZE;
    const colors = MATERIAL_COLORS[meta.material];
    this.spawnBurst(cx, cy, colors[Math.floor(Math.random() * colors.length)], 4, 0.8);

    if (t.hp <= 0) {
      const destroyedType = t.prop;
      t.prop = 'none';
      t.solid = false;
      t.hp = 0;
      this.destroyedProps++;

      // Leave satisfying rubble/debris!
      if (destroyedType === 'brick_wall' || destroyedType === 'steel_wall' || destroyedType === 'rock') {
        if (t.ground !== 'road_h' && t.ground !== 'road_v' && t.ground !== 'road_x') {
          t.ground = 'rubble';
        }
      }

      this.spawnBurst(cx, cy, colors[0], 11, 1.25);
      audio.smash(meta.material === 'brick' || meta.material === 'steel');

      if (destroyedType === 'barrel_explosive') {
        this.triggerExplosion(cx, cy, 118, 120, fromPlayer);
        return;
      }

      if (meta.dropCash) {
        this.spawnPickup(cx, cy, 'cash', meta.dropCash);
      }
      if (meta.dropScrap) {
        this.spawnPickup(cx + (Math.random() - 0.5) * 14, cy, 'scrap', meta.dropScrap);
      }
      if (destroyedType === 'crate' && Math.random() < 0.65) {
        this.spawnPickup(cx, cy, Math.random() < 0.4 ? 'medkit' : Math.random() < 0.7 ? 'ammo' : 'grenade', 1);
      }
      if (destroyedType === 'statue' && fromPlayer) {
        this.addWanted(2);
        this.showToast('💥 รูปปั้นนายกพังแล้ว! ตำรวจกำลังมา!');
      }
    }
  }

  private damageActor(target: Actor, dmg: number, attacker: Actor | null, kbX = 0, kbY = 0) {
    if (target.dead) return;
    if (target.isPlayer && target.dashTimer > 0) return; // dodge i-frames!
    target.hp -= dmg;
    target.hurtTimer = 0.14;
    this.moveActorWithCollision(target, kbX * 0.06, kbY * 0.06);

    if (target.isPlayer) {
      audio.hurt();
      this.shake = Math.max(this.shake, 6);
    } else if (attacker?.isPlayer) {
      this.addText(target.x, target.y - 24, `-${Math.round(dmg)}`, '#ffd166');
      if (target.faction === 'cop' || target.faction === 'citizen') {
        this.addWanted(1);
      }
      target.hostileToPlayer = true;
    }

    if (target.hp <= 0) {
      target.dead = true;
      this.spawnBurst(target.x, target.y, '#e8483c', 12, 1.1);
      if (target.isPlayer) {
        this.mode = 'gameover';
        this.showToast('💀 คุณพ่ายแพ้! กดเริ่มเมืองใหม่เพื่อลองอีกครั้ง');
        this.pushHud();
        return;
      }
      this.kills++;
      this.spawnPickup(target.x, target.y, 'cash', target.isBoss ? 500 : 18 + Math.floor(Math.random() * 25));
      if (Math.random() < 0.42) {
        this.spawnPickup(target.x + 12, target.y, Math.random() < 0.5 ? 'ammo' : 'medkit', 1);
      }
      if (target.isBoss) {
        audio.victory();
        this.mode = 'victory';
        this.showToast('👑 โค่น CORRUPT MAYOR สำเร็จ! คุณคือเจ้าแห่งเมืองนี้!');
        this.pushHud();
      }
    }
  }

  private destroyVehicle(v: Vehicle) {
    if (v.destroyed) return;
    v.destroyed = true;
    if (v.driverId === this.player.id) {
      this.player.vehicleId = null;
      this.player.x = v.x + 28;
      this.player.y = v.y;
    }
    v.driverId = null;
    this.triggerExplosion(v.x, v.y, 125, 110, true);
  }

  private addWanted(amount: number) {
    this.wanted = Math.min(4, this.wanted + amount);
    this.wantedTimer = 22;
    for (const a of this.actors) {
      if (a.faction === 'cop') a.hostileToPlayer = true;
    }
  }

  private spawnReinforcementCop() {
    const ang = Math.random() * Math.PI * 2;
    const sx = Math.max(TILE_SIZE * 7, Math.min((WORLD_W - 7) * TILE_SIZE, this.player.x + Math.cos(ang) * 420));
    const sy = Math.max(TILE_SIZE * 7, Math.min((WORLD_H - 10) * TILE_SIZE, this.player.y + Math.sin(ang) * 420));
    if (this.isPointSolid(sx, sy)) return;
    this.actors.push({
      id: this.nextId++,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      radius: 11,
      angle: 0,
      hp: 85,
      maxHp: 85,
      speed: 122,
      faction: 'cop',
      isPlayer: false,
      bodyColor: '#f1c27d',
      shirtColor: '#2b5ea8',
      hatColor: '#1c3e70',
      walkPhase: 0,
      hurtTimer: 0,
      fireCooldown: 0.6,
      meleeCooldown: 0,
      dashTimer: 0,
      dashCooldown: 0,
      aiState: 'chase',
      aiTimer: 2,
      aiTargetX: this.player.x,
      aiTargetY: this.player.y,
      hostileToPlayer: true,
      weapon: this.wanted >= 3 ? 'shotgun' : 'pistol',
      vehicleId: null,
      dead: false,
    });
  }

  private updateVehicles(dt: number, input: InputState) {
    for (const v of this.vehicles) {
      if (v.destroyed) continue;

      if (v.driverId === this.player.id && this.mode === 'playing') {
        const mLen = Math.hypot(input.moveX, input.moveY);
        if (mLen > 0.12) {
          // Intuitive twin-stick / mobile steering: drive toward joystick direction!
          const desiredAngle = Math.atan2(input.moveY, input.moveX);
          const diff = Math.atan2(Math.sin(desiredAngle - v.angle), Math.cos(desiredAngle - v.angle));
          v.angle += Math.sign(diff) * Math.min(Math.abs(diff), v.turnRate * 1.55 * dt);
          v.speed = Math.min(v.maxSpeed, v.speed + v.accel * mLen * dt);
        } else {
          v.speed *= Math.max(0, 1 - dt * 4.5);
        }
      } else {
        v.speed *= Math.max(0, 1 - dt * 5);
      }

      if (v.hp < v.maxHp * 0.45) {
        v.smokeTimer -= dt;
        if (v.smokeTimer <= 0) {
          v.smokeTimer = 0.08;
          this.particles.push({
            x: v.x + Math.cos(v.angle) * (v.length * 0.35),
            y: v.y + Math.sin(v.angle) * (v.length * 0.35),
            z: 10,
            vx: (Math.random() - 0.5) * 20,
            vy: (Math.random() - 0.5) * 20,
            vz: 40,
            size: 10,
            color: '#4a4e57',
            life: 0.45,
            maxLife: 0.45,
            gravity: -25,
            isSmoke: true,
          });
        }
      }

      if (Math.abs(v.speed) < 3) continue;

      const nx = v.x + Math.cos(v.angle) * v.speed * dt;
      const ny = v.y + Math.sin(v.angle) * v.speed * dt;

      // Check destructible walls in front bumper!
      const fx = nx + Math.cos(v.angle) * (v.length * 0.45);
      const fy = ny + Math.sin(v.angle) * (v.length * 0.45);
      const tx = Math.floor(fx / TILE_SIZE);
      const ty = Math.floor(fy / TILE_SIZE);
      const tile = this.tiles[ty]?.[tx];

      if (tile && tile.ground === 'water') {
        v.speed *= -0.3;
        continue;
      }

      if (tile && tile.prop !== 'none' && tile.solid) {
        const ramDmg = Math.abs(v.speed) * 0.48 * v.ramPower;
        const wasAlive = tile.hp;
        this.damageTile(tx, ty, ramDmg, v.driverId === this.player.id);
        this.shake = Math.max(this.shake, 7);
        v.hp -= Math.min(20, wasAlive * 0.08 / v.ramPower);
        if (tile.hp > 0) {
          v.speed *= -0.25;
        } else {
          // Plowed straight through!
          v.speed *= v.ramPower >= 2 ? 0.88 : 0.7;
        }
        if (v.hp <= 0) {
          this.destroyVehicle(v);
          continue;
        }
      } else {
        v.x = nx;
        v.y = ny;
      }

      // Ram actors!
      if (Math.abs(v.speed) > 70) {
        for (const a of this.actors) {
          if (a.dead || a.id === v.driverId || a.vehicleId !== null) continue;
          const d = Math.hypot(a.x - v.x, a.y - v.y);
          if (d < v.width * 0.65 + a.radius) {
            const ang = Math.atan2(a.y - v.y, a.x - v.x);
            this.damageActor(
              a,
              Math.abs(v.speed) * 0.36,
              v.driverId === this.player.id ? this.player : null,
              Math.cos(ang) * 320,
              Math.sin(ang) * 320
            );
            this.shake = Math.max(this.shake, 8);
          }
        }
      }
    }
  }

  private updateNpcs(dt: number) {
    for (const a of this.actors) {
      if (a.isPlayer || a.dead || a.vehicleId !== null) continue;
      a.hurtTimer = Math.max(0, a.hurtTimer - dt);
      a.fireCooldown = Math.max(0, a.fireCooldown - dt);
      a.aiTimer -= dt;

      const distPlayer = Math.hypot(this.player.x - a.x, this.player.y - a.y);

      if (a.faction === 'citizen') {
        if (a.hostileToPlayer || (this.wanted > 0 && distPlayer < 220)) {
          // Flee from chaos
          const ang = Math.atan2(a.y - this.player.y, a.x - this.player.x);
          a.angle = ang;
          const mx = Math.cos(ang) * a.speed * 1.45 * dt;
          const my = Math.sin(ang) * a.speed * 1.45 * dt;
          this.moveActorWithCollision(a, mx, my);
          a.walkPhase += dt * 13;
          continue;
        }
      } else if (a.hostileToPlayer && !this.player.dead && distPlayer < (a.isBoss ? 460 : 380)) {
        const ang = Math.atan2(this.player.y - a.y, this.player.x - a.x);
        a.angle = ang;
        if (distPlayer > 140) {
          this.moveActorWithCollision(a, Math.cos(ang) * a.speed * dt, Math.sin(ang) * a.speed * dt);
          a.walkPhase += dt * 10;
        }
        if (distPlayer < 310 && a.fireCooldown <= 0 && a.weapon !== 'bat') {
          this.fireWeapon(a, ang + (Math.random() - 0.5) * 0.18);
          a.fireCooldown += a.isBoss ? 0.55 : 0.72;
        }
        continue;
      }

      // Casual wandering
      if (a.aiTimer <= 0) {
        a.aiTimer = 1.5 + Math.random() * 3;
        a.angle = Math.random() * Math.PI * 2;
        a.aiState = Math.random() < 0.65 ? 'wander' : 'idle';
      }
      if (a.aiState === 'wander') {
        this.moveActorWithCollision(
          a,
          Math.cos(a.angle) * a.speed * 0.45 * dt,
          Math.sin(a.angle) * a.speed * 0.45 * dt
        );
        a.walkPhase += dt * 6;
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.isGrenade) {
        pr.vx *= Math.max(0, 1 - dt * 1.4);
        pr.vy *= Math.max(0, 1 - dt * 1.4);
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.life <= 0) {
        if (pr.explosive > 0) {
          this.triggerExplosion(pr.x, pr.y, pr.explosive, pr.damage, pr.ownerFaction === 'player');
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      // Tile collision
      const tx = Math.floor(pr.x / TILE_SIZE);
      const ty = Math.floor(pr.y / TILE_SIZE);
      const tile = this.tiles[ty]?.[tx];
      if (!tile || tile.prop !== 'none' && tile.solid) {
        if (pr.explosive > 0 && !pr.isGrenade) {
          this.triggerExplosion(pr.x, pr.y, pr.explosive, pr.damage, pr.ownerFaction === 'player');
        } else if (tile && pr.isGrenade) {
          pr.vx *= -0.5;
          pr.vy *= -0.5;
          continue;
        } else if (tile) {
          this.damageTile(tx, ty, pr.damage * pr.wallMult, pr.ownerFaction === 'player');
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.isGrenade) continue;

      // Vehicle hit
      let hit = false;
      for (const v of this.vehicles) {
        if (v.destroyed) continue;
        if (v.driverId === pr.ownerId) continue;
        if (Math.hypot(pr.x - v.x, pr.y - v.y) < v.width * 0.65) {
          v.hp -= pr.damage * 0.7;
          this.spawnBurst(pr.x, pr.y, '#ffd166', 4, 0.7);
          if (pr.explosive > 0) {
            this.triggerExplosion(pr.x, pr.y, pr.explosive, pr.damage, pr.ownerFaction === 'player');
          }
          if (v.hp <= 0) this.destroyVehicle(v);
          hit = true;
          break;
        }
      }
      if (hit) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Actor hit
      for (const a of this.actors) {
        if (a.dead || a.id === pr.ownerId || a.vehicleId !== null) continue;
        if (a.faction === pr.ownerFaction && pr.ownerFaction !== 'player') continue;
        if (Math.hypot(pr.x - a.x, pr.y - a.y) < a.radius + pr.radius) {
          if (pr.explosive > 0) {
            this.triggerExplosion(pr.x, pr.y, pr.explosive, pr.damage, pr.ownerFaction === 'player');
          } else {
            const ang = Math.atan2(pr.vy, pr.vx);
            this.damageActor(
              a,
              pr.damage,
              pr.ownerFaction === 'player' ? this.player : null,
              Math.cos(ang) * 90,
              Math.sin(ang) * 90
            );
          }
          hit = true;
          break;
        }
      }
      if (hit) this.projectiles.splice(i, 1);
    }
  }

  private spawnPickup(x: number, y: number, kind: Pickup['kind'], amount: number) {
    this.pickups.push({
      id: this.nextId++,
      x,
      y,
      kind,
      amount,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private updatePickups(dt: number) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.bobPhase += dt * 4.5;
      const d = Math.hypot(pk.x - this.player.x, pk.y - this.player.y);
      if (d < 46) {
        pk.x += (this.player.x - pk.x) * dt * 8;
        pk.y += (this.player.y - pk.y) * dt * 8;
      }
      if (d < 22) {
        if (pk.kind === 'cash') {
          this.cash += pk.amount;
          audio.pickup(true);
          this.addText(pk.x, pk.y - 12, `+$${pk.amount}`, '#7ee787');
        } else if (pk.kind === 'scrap') {
          this.scrap += pk.amount;
          audio.pickup(false);
        } else if (pk.kind === 'medkit') {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 35);
          audio.pickup(false);
          this.addText(pk.x, pk.y - 12, '+35 HP', '#7ee787');
        } else if (pk.kind === 'grenade') {
          this.grenades += 2;
          audio.pickup(false);
          this.addText(pk.x, pk.y - 12, '+2 BOMB', '#ffd166');
        } else if (pk.kind === 'ammo') {
          this.ammo.shotgun += 10;
          this.ammo.smg += 36;
          this.ammo.rocket += 2;
          audio.pickup(false);
          this.addText(pk.x, pk.y - 12, '+AMMO', '#3abff8');
        }
        this.pickups.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vz -= pt.gravity * dt;
      pt.z = Math.max(0, pt.z + pt.vz * dt);
      pt.vx *= Math.max(0, 1 - dt * 2.5);
      pt.vy *= Math.max(0, 1 - dt * 2.5);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number, power: number) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = (40 + Math.random() * 140) * power;
      this.particles.push({
        x,
        y,
        z: 6 + Math.random() * 10,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        vz: 40 + Math.random() * 110,
        size: 3 + Math.random() * 4,
        color,
        life: 0.25 + Math.random() * 0.3,
        maxLife: 0.55,
        gravity: 340,
      });
    }
  }

  private addText(x: number, y: number, text: string, color: string) {
    this.texts.push({ x, y, vy: -38, text, color, life: 0.75, maxLife: 0.75 });
  }

  private isPointSolid(x: number, y: number): boolean {
    const tx = Math.floor(x / TILE_SIZE);
    const ty = Math.floor(y / TILE_SIZE);
    const t = this.tiles[ty]?.[tx];
    return !t || t.solid;
  }

  private moveActorWithCollision(a: Actor, dx: number, dy: number) {
    const r = a.radius;
    const nx = a.x + dx;
    if (
      !this.isPointSolid(nx - r, a.y - r * 0.6) &&
      !this.isPointSolid(nx + r, a.y - r * 0.6) &&
      !this.isPointSolid(nx - r, a.y + r * 0.6) &&
      !this.isPointSolid(nx + r, a.y + r * 0.6)
    ) {
      a.x = nx;
    }
    const ny = a.y + dy;
    if (
      !this.isPointSolid(a.x - r, ny - r * 0.6) &&
      !this.isPointSolid(a.x + r, ny - r * 0.6) &&
      !this.isPointSolid(a.x - r, ny + r * 0.6) &&
      !this.isPointSolid(a.x + r, ny + r * 0.6)
    ) {
      a.y = ny;
    }
  }

  private getNightAlpha(): number {
    // 0.2..0.68 bright day, 0.8..0.1 deep night
    const d = Math.cos((this.dayTime - 0.92) * Math.PI * 2);
    return Math.max(0, Math.min(0.5, d * 0.45 + 0.08));
  }

  private render(viewW: number, viewH: number) {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#11151d';
    ctx.fillRect(0, 0, viewW, viewH);

    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;
    const offX = Math.round(viewW / 2 - this.camX + sx);
    const offY = Math.round(viewH / 2 - this.camY + sy);

    const minTx = Math.max(0, Math.floor((this.camX - viewW / 2) / TILE_SIZE) - 1);
    const maxTx = Math.min(WORLD_W - 1, Math.ceil((this.camX + viewW / 2) / TILE_SIZE) + 1);
    const minTy = Math.max(0, Math.floor((this.camY - viewH / 2) / TILE_SIZE) - 1);
    const maxTy = Math.min(WORLD_H - 1, Math.ceil((this.camY + viewH / 2) / TILE_SIZE) + 2);

    const nightAlpha = this.getNightAlpha();

    ctx.save();
    ctx.translate(offX, offY);

    // 1. Ground tiles
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const t = this.tiles[ty][tx];
        drawGroundTile(ctx, t.ground, tx, ty, t.variant, t.scorch, this.time);
      }
    }

    // 2. Pickups
    for (const pk of this.pickups) {
      const bob = Math.sin(pk.bobPhase) * 3;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(pk.x, pk.y + 6, 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle =
        pk.kind === 'cash'
          ? '#4ef29c'
          : pk.kind === 'scrap'
            ? '#c99357'
            : pk.kind === 'medkit'
              ? '#ffffff'
              : pk.kind === 'grenade'
                ? '#e8483c'
                : '#3abff8';
      ctx.fillRect(pk.x - 6, pk.y - 6 + bob, 12, 12);
      if (pk.kind === 'medkit') {
        ctx.fillStyle = '#e8483c';
        ctx.fillRect(pk.x - 2, pk.y - 4 + bob, 4, 8);
        ctx.fillRect(pk.x - 4, pk.y - 2 + bob, 8, 4);
      } else if (pk.kind === 'cash') {
        ctx.fillStyle = '#18663a';
        ctx.fillRect(pk.x - 3, pk.y - 2 + bob, 6, 4);
      }
    }

    // 3. Y-sorted Props + Actors for crisp 3/4 oblique depth!
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const t = this.tiles[ty][tx];
        if (t.prop !== 'none') {
          drawProp(ctx, t.prop, tx, ty, t.maxHp > 0 ? t.hp / t.maxHp : 1, this.time);
        }
      }
      for (const a of this.actors) {
        if (!a.dead && a.vehicleId === null && Math.floor(a.y / TILE_SIZE) === ty) {
          drawActor(ctx, a, this.time);
        }
      }
    }

    // 4. Vehicles
    for (const v of this.vehicles) {
      if (
        v.x + 120 >= this.camX - viewW / 2 &&
        v.x - 120 <= this.camX + viewW / 2 &&
        v.y + 120 >= this.camY - viewH / 2 &&
        v.y - 120 <= this.camY + viewH / 2
      ) {
        drawVehicle(ctx, v, nightAlpha, this.time);
      }
    }

    // 5. Projectiles
    for (const pr of this.projectiles) {
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius + 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Particles
    for (const pt of this.particles) {
      const a = Math.max(0, Math.min(1, pt.life / Math.max(0.1, pt.maxLife)));
      ctx.globalAlpha = pt.isSmoke ? a * 0.65 : a;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.z - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // 7. Night lighting overlay + street lamp glow
    if (nightAlpha > 0.04) {
      ctx.fillStyle = `rgba(10, 18, 38, ${nightAlpha})`;
      ctx.fillRect(this.camX - viewW / 2 - 40, this.camY - viewH / 2 - 40, viewW + 80, viewH + 80);
      for (const lp of this.lampCoords) {
        const lx = (lp.tx + 0.5) * TILE_SIZE;
        const ly = lp.ty * TILE_SIZE;
        if (Math.abs(lx - this.camX) > viewW / 2 + 120 || Math.abs(ly - this.camY) > viewH / 2 + 120) continue;
        const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, 96);
        g.addColorStop(0, `rgba(255, 224, 140, ${nightAlpha * 0.85})`);
        g.addColorStop(1, 'rgba(255, 224, 140, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lx, ly, 96, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 8. Floating texts
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (const ft of this.texts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = '#000';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  private renderMinimap() {
    const m = this.miniCtx;
    const w = this.miniCanvas.width;
    const h = this.miniCanvas.height;
    const sx = w / WORLD_W;
    const sy = h / WORLD_H;

    for (let y = 0; y < WORLD_H; y += 2) {
      for (let x = 0; x < WORLD_W; x += 2) {
        const t = this.tiles[y][x];
        if (t.ground === 'water') m.fillStyle = '#1f6a96';
        else if (t.prop === 'brick_wall' || t.prop === 'steel_wall') m.fillStyle = '#a64b37';
        else if (t.prop === 'wood_wall') m.fillStyle = '#8b5a2f';
        else if (t.ground === 'road_h' || t.ground === 'road_v' || t.ground === 'road_x') m.fillStyle = '#474e5c';
        else if (t.ground === 'sand') m.fillStyle = '#dcbd74';
        else m.fillStyle = '#4f8439';
        m.fillRect(x * sx, y * sy, sx * 2 + 0.5, sy * 2 + 0.5);
      }
    }

    // Vehicles
    m.fillStyle = '#3abff8';
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      m.fillRect((v.x / TILE_SIZE) * sx - 1.5, (v.y / TILE_SIZE) * sy - 1.5, 3, 3);
    }

    // Boss marker
    const boss = this.actors.find((a) => a.id === this.bossId && !a.dead);
    if (boss) {
      m.fillStyle = Math.sin(this.time * 8) > 0 ? '#ffd166' : '#e8483c';
      m.fillRect((boss.x / TILE_SIZE) * sx - 3, (boss.y / TILE_SIZE) * sy - 3, 6, 6);
    }

    // Player marker
    m.fillStyle = '#ffffff';
    m.fillRect((this.player.x / TILE_SIZE) * sx - 2.5, (this.player.y / TILE_SIZE) * sy - 2.5, 5, 5);
  }

  public pushHud() {
    const boss = this.actors.find((a) => a.id === this.bossId);
    const veh = this.getPlayerVehicle();
    const nearVeh = !veh ? this.findNearestVehicle(this.player.x, this.player.y, 68) : null;
    const hours = Math.floor(this.dayTime * 24);
    const mins = Math.floor((this.dayTime * 24 - hours) * 60);
    const isNight = hours >= 19 || hours < 6;

    let prompt: string | null = null;
    let useSubLabel = 'รถ/ของ';
    if (veh) {
      prompt = 'กด USE / E เพื่อลงรถ';
      useSubLabel = 'ลงรถ';
    } else if (nearVeh) {
      prompt = `กด USE / E ขับ ${VEHICLE_SPECS[nearVeh.type].label}`;
      useSubLabel = 'ขึ้นรถ';
    }

    this.onHud({
      mode: this.mode,
      hp: Math.max(0, Math.round(this.player.hp)),
      maxHp: this.player.maxHp,
      cash: this.cash,
      scrap: this.scrap,
      wanted: this.wanted,
      grenades: this.grenades,
      ammo: { ...this.ammo },
      activeWeapon: this.player.weapon,
      vehicleName: veh ? VEHICLE_SPECS[veh.type].label : null,
      vehicleHp: veh ? Math.max(0, Math.round(veh.hp)) : 0,
      vehicleMaxHp: veh ? veh.maxHp : 1,
      bossAlive: !!boss && !boss.dead,
      bossHp: boss ? Math.max(0, Math.round(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : 1,
      dayClock: `${isNight ? 'NIGHT' : 'DAY'} ${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`,
      kills: this.kills,
      destroyedProps: this.destroyedProps,
      missionText:
        boss && !boss.dead
          ? '🎯 บุก City Hall โค่น Corrupt Mayor!'
          : '✅ ยึดเมืองสำเร็จ! อาละวาดต่อได้อิสระ',
      contextPrompt: prompt,
      useSubLabel,
      muted: audio.muted,
    });
  }

  public screenToWorld(sx: number, sy: number, viewW: number, viewH: number) {
    return {
      x: sx - viewW / 2 + this.camX,
      y: sy - viewH / 2 + this.camY,
    };
  }
}
