import { audio } from './audio';
import {
  CLASSES,
  DISTRICT_NAMES,
  MATERIAL_COLORS,
  PROP_META,
  TILE_SIZE,
  VEHICLE_SPECS,
  WEAPON_ORDER,
  WEAPONS,
  WORLD_H,
  WORLD_W,
} from './constants';
import { drawActor, drawGroundTile, drawProp, drawStationZone, drawVehicle, getLampGlow } from './sprites';
import {
  Actor,
  ClassId,
  Decal,
  FloatingText,
  HudSnapshot,
  InputState,
  Particle,
  Pickup,
  Projectile,
  Quest,
  ShopItem,
  Station,
  Tile,
  Vehicle,
  WeaponId,
} from './types';
import { generateWorld } from './worldGen';

const MAX_DECALS = 90;
const MAX_PARTICLES = 110;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private miniCanvas: HTMLCanvasElement;
  private miniCtx: CanvasRenderingContext2D;

  private tiles: Tile[][] = [];
  private actors: Actor[] = [];
  private vehicles: Vehicle[] = [];
  public stations: Station[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private decals: Decal[] = [];
  private texts: FloatingText[] = [];
  private pickups: Pickup[] = [];
  private lampCoords: Array<{ tx: number; ty: number }> = [];

  private player!: Actor;
  private bossId = -1;
  private nextId = 1000;

  public mode: HudSnapshot['mode'] = 'title';
  public selectedClass: ClassId = 'drifter';
  public autoAim = true;
  public showFps = false;
  public seed = 20261224;

  private camX = 0;
  private camY = 0;
  private shake = 0;
  private time = 0;
  private dayTime = 0.34;
  private dayNumber = 1;

  private cash = 0;
  private earnedTotal = 0;
  private scrap = 0;
  private wanted = 0;
  private wantedTimer = 0;
  private grenades = 1;
  private ownedWeapons: WeaponId[] = ['fists'];
  private ammo: Record<WeaponId, number> = {
    fists: 999,
    bat: 999,
    pistol: 999,
    shotgun: 0,
    smg: 0,
    rocket: 0,
  };
  private kills = 0;
  private destroyedProps = 0;
  private toastTimer = 0;
  private eventBanner: string | null = null;
  private eventBannerTimer = 0;
  private eventTimer = 38;
  private copSpawnTimer = 9;

  private mainQuestStage = 0;
  private mainQuest: Quest | null = null;
  private sideQuest: Quest | null = null;
  public activeStation: Station | null = null;

  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;

  private onHud: (snap: HudSnapshot) => void;
  private onToast: (text: string) => void;
  private onOpenStation: (st: Station, items: ShopItem[]) => void;
  private hudTimer = 0;
  private minimapTimer = 0;

  constructor(
    canvas: HTMLCanvasElement,
    miniCanvas: HTMLCanvasElement,
    onHud: (snap: HudSnapshot) => void,
    onToast: (text: string) => void,
    onOpenStation: (st: Station, items: ShopItem[]) => void
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.miniCanvas = miniCanvas;
    this.miniCtx = miniCanvas.getContext('2d', { alpha: false })!;
    this.onHud = onHud;
    this.onToast = onToast;
    this.onOpenStation = onOpenStation;

    this.loadWorld(this.seed);
  }

  public loadWorld(seed: number) {
    this.seed = seed;
    const world = generateWorld(seed);
    this.tiles = world.tiles;
    this.actors = world.actors;
    this.vehicles = world.vehicles;
    this.stations = world.stations;
    this.lampCoords = world.lampCoords;
    this.bossId = world.bossId;
    this.nextId = world.nextId + 100;
    this.projectiles = [];
    this.particles = [];
    this.decals = [];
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
      armor: cls.armor,
      speed: cls.speed,
      faction: 'player',
      isPlayer: true,
      bodyColor: cls.bodyColor,
      shirtColor: cls.shirtColor,
      hatColor: cls.hatColor,
      hairColor: cls.hairColor,
      sunglasses: cls.id === 'hustler',
      walkPhase: 0,
      swingTimer: 0,
      hurtTimer: 0,
      fireCooldown: 0,
      meleeCooldown: 0,
      dashTimer: 0,
      dashCooldown: 0,
      aiState: 'idle',
      aiTimer: 0,
      hostileToPlayer: false,
      weapon: 'fists', // Start bare-handed!
      vehicleId: null,
      dead: false,
    };
    this.actors.push(this.player);

    this.ownedWeapons = ['fists'];
    this.cash = cls.startCash;
    this.earnedTotal = 0;
    this.scrap = 0;
    this.wanted = 0;
    this.wantedTimer = 0;
    this.grenades = cls.startGrenades;
    this.ammo = {
      fists: 999,
      bat: 999,
      pistol: 999,
      shotgun: 0,
      smg: 0,
      rocket: 0,
    };
    this.kills = 0;
    this.destroyedProps = 0;
    this.dayTime = 0.34;
    this.dayNumber = 1;
    this.shake = 0;
    this.eventBanner = null;
    this.eventTimer = 36;
    this.mainQuestStage = 0;
    this.setupMainQuest();
    this.sideQuest = null;
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.pushHud();
    this.renderMinimap();
  }

  private setupMainQuest() {
    if (this.mainQuestStage === 0) {
      this.mainQuest = {
        id: 'main_1',
        kind: 'main',
        title: 'Street Hustle',
        desc: 'Earn $100 (smash crates/ATMs, rob, or do jobs)',
        type: 'earn',
        progress: Math.min(100, this.earnedTotal),
        target: 100,
        rewardCash: 80,
        completed: false,
      };
    } else if (this.mainQuestStage === 1) {
      this.mainQuest = {
        id: 'main_2',
        kind: 'main',
        title: 'Arm Up',
        desc: 'Buy any weapon at GUN SHOP',
        type: 'buy_weapon',
        progress: this.ownedWeapons.length > 1 ? 1 : 0,
        target: 1,
        rewardCash: 90,
        targetX: 45.5 * TILE_SIZE,
        targetY: 44.5 * TILE_SIZE,
        completed: false,
      };
    } else if (this.mainQuestStage === 2) {
      this.mainQuest = {
        id: 'main_3',
        kind: 'main',
        title: 'Cut Power',
        desc: 'Destroy 2 City Hall Generators',
        type: 'destroy_gen',
        progress: 0,
        target: 2,
        rewardCash: 160,
        targetX: 30 * TILE_SIZE,
        targetY: 31 * TILE_SIZE,
        completed: false,
      };
    } else if (this.mainQuestStage === 3) {
      const boss = this.actors.find((a) => a.id === this.bossId && !a.dead);
      this.mainQuest = {
        id: 'main_4',
        kind: 'main',
        title: 'Topple the Mayor',
        desc: 'Storm City Hall & eliminate Corrupt Mayor',
        type: 'kill_boss',
        progress: boss ? 0 : 1,
        target: 1,
        rewardCash: 500,
        targetX: boss ? boss.x : 30.5 * TILE_SIZE,
        targetY: boss ? boss.y : 29 * TILE_SIZE,
        completed: false,
      };
    } else {
      this.mainQuest = null;
    }
  }

  public acceptRandomSideQuest() {
    const roll = Math.floor(Math.random() * 4);
    if (roll === 0) {
      this.sideQuest = {
        id: `side_${Date.now()}`,
        kind: 'side',
        title: 'Demolition Crew',
        desc: 'Destroy 8 objects/walls/crates anywhere',
        type: 'smash_props',
        progress: 0,
        target: 8,
        rewardCash: 115,
        completed: false,
      };
    } else if (roll === 1) {
      // Spawn a marked bounty gangster!
      const bx = (26 + Math.random() * 28) * TILE_SIZE;
      const by = (46 + Math.random() * 14) * TILE_SIZE;
      const bounty: Actor = {
        id: this.nextId++,
        x: bx,
        y: by,
        vx: 0,
        vy: 0,
        radius: 12,
        angle: 0,
        hp: 135,
        maxHp: 135,
        armor: 15,
        speed: 120,
        faction: 'gang',
        isPlayer: false,
        isBounty: true,
        bodyColor: '#c68642',
        shirtColor: '#9e1c1c',
        hatColor: '#ffd166',
        hairColor: '#1a1a1f',
        sunglasses: true,
        walkPhase: 0,
        swingTimer: 0,
        hurtTimer: 0,
        fireCooldown: 0.7,
        meleeCooldown: 0,
        dashTimer: 0,
        dashCooldown: 0,
        aiState: 'wander',
        aiTimer: 2,
        hostileToPlayer: true,
        weapon: 'shotgun',
        vehicleId: null,
        dead: false,
      };
      this.actors.push(bounty);
      this.sideQuest = {
        id: `side_${Date.now()}`,
        kind: 'side',
        title: 'Bounty Contract',
        desc: 'Eliminate the marked TARGET gangster',
        type: 'bounty',
        progress: 0,
        target: 1,
        rewardCash: 175,
        targetActorId: bounty.id,
        targetX: bounty.x,
        targetY: bounty.y,
        completed: false,
      };
    } else if (roll === 2) {
      const tx = 50.5 * TILE_SIZE;
      const ty = 29.5 * TILE_SIZE;
      this.sideQuest = {
        id: `side_${Date.now()}`,
        kind: 'side',
        title: 'Express Courier',
        desc: 'Deliver package to Downtown Clinic marker',
        type: 'delivery',
        progress: 0,
        target: 1,
        rewardCash: 135,
        targetX: tx,
        targetY: ty,
        completed: false,
      };
    } else {
      this.sideQuest = {
        id: `side_${Date.now()}`,
        kind: 'side',
        title: 'ATM Heist',
        desc: 'Crack open any ATM machine in the city',
        type: 'atm_heist',
        progress: 0,
        target: 1,
        rewardCash: 140,
        completed: false,
      };
    }
    this.showToast(`NEW CONTRACT: ${this.sideQuest.title} (+$${this.sideQuest.rewardCash})`);
    this.pushHud();
  }

  private advanceQuest(type: Quest['type'], amount = 1, actorId?: number) {
    const check = (q: Quest | null, isMain: boolean) => {
      if (!q || q.completed || q.type !== type) return;
      if (type === 'bounty' && q.targetActorId && actorId !== q.targetActorId) return;
      q.progress = Math.min(q.target, q.progress + amount);
      if (q.progress >= q.target) {
        q.completed = true;
        this.cash += q.rewardCash;
        this.earnedTotal += q.rewardCash;
        audio.victory();
        this.showToast(`✅ ${q.title} COMPLETE! +$${q.rewardCash}`);
        if (isMain) {
          this.mainQuestStage++;
          this.setupMainQuest();
        } else {
          this.sideQuest = null;
        }
      }
    };
    check(this.mainQuest, true);
    check(this.sideQuest, false);
  }

  public getShopItems(st: Station): ShopItem[] {
    if (st.type === 'gun_shop') {
      return [
        { id: 'w_bat', name: 'Baseball Bat', icon: '🏏', desc: 'Strong melee & breaks wood fast', price: WEAPONS.bat.price, owned: this.ownedWeapons.includes('bat') },
        { id: 'w_pistol', name: 'Pistol (∞ Ammo)', icon: '🔫', desc: 'Reliable sidearm, infinite ammo', price: WEAPONS.pistol.price, owned: this.ownedWeapons.includes('pistol') },
        { id: 'w_shotgun', name: 'Shotgun +12', icon: '💥', desc: '6-pellet blast, shreds walls', price: WEAPONS.shotgun.price, owned: this.ownedWeapons.includes('shotgun') },
        { id: 'w_smg', name: 'SMG +48', icon: '🔥', desc: 'Rapid-fire street sweeper', price: WEAPONS.smg.price, owned: this.ownedWeapons.includes('smg') },
        { id: 'ammo_pack', name: 'Ammo Crate', icon: '📦', desc: '+10 Shotgun, +36 SMG, +2 Rocket', price: 65 },
        { id: 'grenade_pack', name: '2x Grenades', icon: '💣', desc: 'Heavy wall-breaching bombs', price: 55 },
      ];
    }
    if (st.type === 'black_market') {
      return [
        { id: 'w_rocket', name: 'Rocket Launcher', icon: '🚀', desc: 'Demolish brick walls & bosses', price: WEAPONS.rocket.price, owned: this.ownedWeapons.includes('rocket') },
        { id: 'grenade_big', name: '4x Frag Bombs', icon: '💣', desc: 'Bulk discount explosives', price: 85 },
        { id: 'ammo_pack', name: 'Heavy Ammo', icon: '📦', desc: '+10 Shotgun, +36 SMG, +2 Rocket', price: 55 },
      ];
    }
    if (st.type === 'clinic') {
      return [
        { id: 'heal', name: 'Full Heal', icon: '❤️', desc: 'Restore 100% HP immediately', price: 45 },
        { id: 'armor', name: 'Kevlar Vest', icon: '🛡️', desc: '+50 Armor protection', price: 75 },
      ];
    }
    if (st.type === 'scrap_yard') {
      return [
        { id: 'sell_scrap', name: `Sell All Scrap (${this.scrap})`, icon: '💵', desc: `$5 per scrap brick you scavenged`, price: 0 },
      ];
    }
    if (st.type === 'chop_shop') {
      return [
        { id: 'repair_car', name: 'Repair Nearest Car', icon: '🔧', desc: 'Restore 100% vehicle HP', price: 55 },
        { id: 'armor_car', name: 'Reinforced Bumper', icon: '🛡️', desc: 'Smash brick walls at high speed', price: 140 },
      ];
    }
    // work_board
    return [
      { id: 'take_quest', name: 'New Side Contract', icon: '📋', desc: 'Random bounty, delivery, heist or demo job', price: 0 },
      { id: 'quick_shift', name: 'Quick Street Shift', icon: '💼', desc: 'Trade 10 HP stamina for +$55 cash', price: 0 },
      { id: 'hire_ally', name: 'Hire Bodyguard', icon: '🤝', desc: 'Armed ally follows & fights with you', price: 90 },
    ];
  }

  public buyShopItem(itemId: string) {
    if (!this.activeStation) return;
    const items = this.getShopItems(this.activeStation);
    const item = items.find((i) => i.id === itemId);
    if (!item) return;

    if (itemId === 'sell_scrap') {
      if (this.scrap <= 0) {
        this.showToast('No scrap to sell! Smash crates, walls or trees.');
        return;
      }
      const payout = this.scrap * 5;
      this.cash += payout;
      this.earnedTotal += payout;
      this.scrap = 0;
      audio.pickup(true);
      this.advanceQuest('earn', payout);
      this.showToast(`Sold scrap for +$${payout}!`);
      this.onOpenStation(this.activeStation, this.getShopItems(this.activeStation));
      return;
    }

    if (itemId === 'take_quest') {
      this.acceptRandomSideQuest();
      this.closeOverlay();
      return;
    }

    if (itemId === 'quick_shift') {
      if (this.player.hp <= 20) {
        this.showToast('Too injured to work! Visit Clinic.');
        return;
      }
      this.player.hp -= 10;
      this.cash += 55;
      this.earnedTotal += 55;
      audio.pickup(true);
      this.advanceQuest('earn', 55);
      this.showToast('Shift complete! +$55 cash');
      this.pushHud();
      return;
    }

    if (this.cash < item.price && !(item.owned && itemId.startsWith('w_'))) {
      this.showToast(`Not enough cash! Need $${item.price}`);
      return;
    }

    if (itemId.startsWith('w_')) {
      const wid = itemId.slice(2) as WeaponId;
      if (this.ownedWeapons.includes(wid)) {
        this.player.weapon = wid;
        this.showToast(`Equipped ${WEAPONS[wid].name}`);
      } else {
        this.cash -= item.price;
        this.ownedWeapons.push(wid);
        this.player.weapon = wid;
        if (wid === 'shotgun') this.ammo.shotgun += 12;
        if (wid === 'smg') this.ammo.smg += 48;
        if (wid === 'rocket') this.ammo.rocket += 4;
        audio.pickup(true);
        this.advanceQuest('buy_weapon', 1);
        this.showToast(`Bought ${WEAPONS[wid].name}!`);
      }
    } else if (itemId === 'ammo_pack') {
      this.cash -= item.price;
      this.ammo.shotgun += 10;
      this.ammo.smg += 36;
      this.ammo.rocket += 2;
      audio.pickup(false);
      this.showToast('Ammo restocked!');
    } else if (itemId === 'grenade_pack') {
      this.cash -= item.price;
      this.grenades += 2;
      audio.pickup(false);
      this.showToast('+2 Grenades!');
    } else if (itemId === 'grenade_big') {
      this.cash -= item.price;
      this.grenades += 4;
      audio.pickup(false);
      this.showToast('+4 Frag Bombs!');
    } else if (itemId === 'heal') {
      this.cash -= item.price;
      this.player.hp = this.player.maxHp;
      audio.pickup(false);
      this.showToast('HP fully restored!');
    } else if (itemId === 'armor') {
      this.cash -= item.price;
      this.player.armor = Math.min(100, this.player.armor + 50);
      audio.pickup(false);
      this.showToast('+50 Armor equipped!');
    } else if (itemId === 'repair_car' || itemId === 'armor_car') {
      const v = this.getPlayerVehicle() ?? this.findNearestVehicle(this.player.x, this.player.y, 180);
      if (!v) {
        this.showToast('Bring a car closer to Chop Shop!');
        return;
      }
      this.cash -= item.price;
      if (itemId === 'repair_car') {
        v.hp = v.maxHp;
        this.showToast(`${VEHICLE_SPECS[v.type].label} repaired!`);
      } else {
        v.ramPower = Math.max(v.ramPower + 1.2, 2.5);
        v.maxHp += 100;
        v.hp = v.maxHp;
        this.showToast('Ramming Bumper upgraded!');
      }
      audio.carToggle();
    } else if (itemId === 'hire_ally') {
      this.cash -= item.price;
      this.actors.push({
        id: this.nextId++,
        x: this.player.x + 28,
        y: this.player.y,
        vx: 0,
        vy: 0,
        radius: 11,
        angle: 0,
        hp: 110,
        maxHp: 110,
        armor: 25,
        speed: 170,
        faction: 'player',
        isPlayer: false,
        isFollower: true,
        bodyColor: '#e0ac69',
        shirtColor: '#2ea043',
        hatColor: '#1b4d27',
        hairColor: '#241910',
        sunglasses: true,
        walkPhase: 0,
        swingTimer: 0,
        hurtTimer: 0,
        fireCooldown: 0.4,
        meleeCooldown: 0,
        dashTimer: 0,
        dashCooldown: 0,
        aiState: 'follow',
        aiTimer: 0,
        hostileToPlayer: false,
        weapon: 'pistol',
        vehicleId: null,
        dead: false,
      });
      audio.pickup(true);
      this.showToast('Bodyguard hired! They will follow & fight.');
    }

    this.onOpenStation(this.activeStation, this.getShopItems(this.activeStation));
    this.pushHud();
  }

  public closeOverlay() {
    this.activeStation = null;
    this.mode = 'playing';
    this.pushHud();
  }

  public startNewGame(newSeed?: number) {
    if (newSeed !== undefined) this.seed = newSeed;
    this.loadWorld(this.seed);
    this.mode = 'playing';
    this.showToast('Start bare-handed! Work, smash crates, rob ATMs & arm up!');
    this.pushHud();
  }

  public showToast(msg: string) {
    this.toastTimer = 3.2;
    this.onToast(msg);
  }

  private triggerRandomEvent() {
    const roll = Math.floor(Math.random() * 3);
    if (roll === 0) {
      // Supply Drop!
      const sx = (25 + Math.random() * 32) * TILE_SIZE;
      const sy = (25 + Math.random() * 32) * TILE_SIZE;
      this.spawnPickup(sx, sy, 'cash', 120);
      this.spawnPickup(sx + 18, sy, 'ammo', 1);
      this.spawnPickup(sx - 18, sy, 'grenade', 2);
      this.spawnPickup(sx, sy + 18, 'armor', 1);
      this.eventBanner = 'SUPPLY DROP landed nearby! Grab the loot!';
      this.spawnBurst(sx, sy, '#ffd166', 14, 1.4);
    } else if (roll === 1) {
      // Gang vs Cops Turf War!
      const ex = (35 + Math.random() * 14) * TILE_SIZE;
      const ey = (35 + Math.random() * 14) * TILE_SIZE;
      for (let i = 0; i < 2; i++) {
        this.actors.push({
          id: this.nextId++,
          x: ex + i * 24,
          y: ey,
          vx: 0,
          vy: 0,
          radius: 11,
          angle: 0,
          hp: 75,
          maxHp: 75,
          armor: 0,
          speed: 115,
          faction: 'gang',
          isPlayer: false,
          bodyColor: '#c68642',
          shirtColor: '#b8322a',
          hatColor: '#3a1412',
          hairColor: '#111',
          sunglasses: true,
          walkPhase: 0,
          swingTimer: 0,
          hurtTimer: 0,
          fireCooldown: 0.6,
          meleeCooldown: 0,
          dashTimer: 0,
          dashCooldown: 0,
          aiState: 'wander',
          aiTimer: 1,
          hostileToPlayer: true,
          weapon: 'pistol',
          vehicleId: null,
          dead: false,
        });
      }
      this.eventBanner = 'EVENT: Gang Raid spotted in the streets!';
    } else {
      // Rich VIP spotted!
      const rx = (42 + Math.random() * 15) * TILE_SIZE;
      const ry = (24 + Math.random() * 14) * TILE_SIZE;
      this.actors.push({
        id: this.nextId++,
        x: rx,
        y: ry,
        vx: 0,
        vy: 0,
        radius: 11,
        angle: 0,
        hp: 55,
        maxHp: 55,
        armor: 0,
        speed: 85,
        faction: 'citizen',
        isPlayer: false,
        isRich: true,
        bodyColor: '#f1c27d',
        shirtColor: '#1f2430',
        hatColor: '#ffd166',
        hairColor: '#3b2b1e',
        sunglasses: true,
        walkPhase: 0,
        swingTimer: 0,
        hurtTimer: 0,
        fireCooldown: 0,
        meleeCooldown: 0,
        dashTimer: 0,
        dashCooldown: 0,
        aiState: 'wander',
        aiTimer: 2,
        hostileToPlayer: false,
        weapon: 'fists',
        vehicleId: null,
        dead: false,
      });
      this.eventBanner = 'EVENT: Rich VIP spotted Downtown!';
    }
    this.eventBannerTimer = 8;
    audio.pickup(false);
  }

  public getPlayerVehicle(): Vehicle | null {
    if (this.player.vehicleId === null) return null;
    return this.vehicles.find((v) => v.id === this.player.vehicleId) ?? null;
  }

  public update(dt: number, input: InputState, viewW: number, viewH: number) {
    this.time += dt;
    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.onToast('');
    }
    if (this.eventBannerTimer > 0) {
      this.eventBannerTimer -= dt;
      if (this.eventBannerTimer <= 0) this.eventBanner = null;
    }

    if (this.mode === 'title') {
      this.camX = 41 * TILE_SIZE + Math.cos(this.time * 0.2) * 240;
      this.camY = 39 * TILE_SIZE + Math.sin(this.time * 0.16) * 190;
      this.dayTime = (this.dayTime + dt * 0.008) % 1;
      this.updateParticles(dt);
      this.render(viewW, viewH);
      return;
    }

    if (this.mode === 'paused' || this.mode === 'shop' || this.mode === 'quests' || this.mode === 'map') {
      this.render(viewW, viewH);
      return;
    }

    const prevDay = this.dayTime;
    this.dayTime = (this.dayTime + dt * 0.004) % 1;
    if (this.dayTime < prevDay) this.dayNumber++;

    if (this.mode === 'playing') {
      this.eventTimer -= dt;
      if (this.eventTimer <= 0) {
        this.eventTimer = 42 + Math.random() * 20;
        this.triggerRandomEvent();
      }
    }

    if (this.wanted > 0) {
      this.wantedTimer -= dt;
      if (this.wantedTimer <= 0) {
        this.wanted = Math.max(0, this.wanted - 1);
        this.wantedTimer = 20;
      }
      this.copSpawnTimer -= dt;
      if (this.copSpawnTimer <= 0) {
        this.spawnReinforcementCop();
        this.copSpawnTimer = Math.max(8, 17 - this.wanted * 2.5);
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

    // Check Delivery side quest arrival!
    if (this.sideQuest && this.sideQuest.type === 'delivery' && this.sideQuest.targetX !== undefined) {
      const d = Math.hypot(this.player.x - this.sideQuest.targetX, this.player.y - (this.sideQuest.targetY ?? 0));
      if (d < 52) this.advanceQuest('delivery', 1);
    }

    const veh = this.getPlayerVehicle();
    const targetX = veh ? veh.x + Math.cos(veh.angle) * Math.min(72, Math.abs(veh.speed) * 0.18) : this.player.x;
    const targetY = veh ? veh.y + Math.sin(veh.angle) * Math.min(72, Math.abs(veh.speed) * 0.18) : this.player.y;
    this.camX += (targetX - this.camX) * Math.min(1, dt * 8.5);
    this.camY += (targetY - this.camY) * Math.min(1, dt * 8.5);
    this.shake = Math.max(0, this.shake - dt * 34);

    this.render(viewW, viewH);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.12) {
      this.hudTimer = 0;
      this.pushHud();
    }
    this.minimapTimer += dt;
    if (this.minimapTimer >= 0.22) {
      this.minimapTimer = 0;
      this.renderMinimap();
    }
  }

  private findNearestTarget(maxDist: number, aimAngle?: number): Actor | null {
    let best: Actor | null = null;
    let bestScore = maxDist;
    for (const a of this.actors) {
      if (a.dead || a.isPlayer || a.isFollower || a.vehicleId !== null) continue;
      if (!a.hostileToPlayer && !a.isBoss && !a.isBounty) continue;
      const d = Math.hypot(a.x - this.player.x, a.y - this.player.y);
      if (d > maxDist) continue;
      if (aimAngle !== undefined) {
        const ang = Math.atan2(a.y - this.player.y, a.x - this.player.x);
        const diff = Math.abs(Math.atan2(Math.sin(ang - aimAngle), Math.cos(ang - aimAngle)));
        if (diff > 0.65) continue;
        const score = d + diff * 115;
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
    p.swingTimer = Math.max(0, p.swingTimer - dt);

    if (input.weaponCycle !== 0) {
      const owned = WEAPON_ORDER.filter((id) => this.ownedWeapons.includes(id));
      if (owned.length > 0) {
        const idx = owned.indexOf(p.weapon);
        p.weapon = owned[(idx + input.weaponCycle + owned.length) % owned.length];
      }
      input.weaponCycle = 0;
      this.pushHud();
    }
    if (input.selectWeaponIdx >= 0 && input.selectWeaponIdx < WEAPON_ORDER.length) {
      const targetW = WEAPON_ORDER[input.selectWeaponIdx];
      if (this.ownedWeapons.includes(targetW)) {
        p.weapon = targetW;
      } else {
        this.showToast(`Buy ${WEAPONS[targetW].name} at GUN SHOP!`);
      }
      input.selectWeaponIdx = -1;
      this.pushHud();
    }

    if (input.usePressed) {
      input.usePressed = false;
      this.handleInteract();
    }

    const veh = this.getPlayerVehicle();
    if (veh) {
      p.x = veh.x;
      p.y = veh.y;
      if (input.bombPressed) {
        input.bombPressed = false;
        this.throwGrenade(p.x, p.y, veh.angle);
      }
      if (input.fireHeld && p.fireCooldown <= 0 && p.weapon !== 'fists' && p.weapon !== 'bat') {
        this.fireWeapon(p, veh.angle);
      }
      return;
    }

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
      this.spawnBurst(p.x, p.y, '#e2e8f0', 5, 0.9);
    } else {
      input.dashPressed = false;
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
    } else {
      const mLen = Math.hypot(input.moveX, input.moveY);
      const norm = mLen > 1 ? 1 / mLen : 1;
      p.vx = input.moveX * norm * p.speed;
      p.vy = input.moveY * norm * p.speed;
      if (mLen > 0.1) p.walkPhase += dt * 13 * Math.min(1, mLen);
    }

    this.moveActorWithCollision(p, p.vx * dt, p.vy * dt);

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
      if (p.weapon === 'fists' || p.weapon === 'bat') {
        this.performMelee(p);
      } else {
        this.fireWeapon(p, shootAngle);
      }
    }
  }

  private getNearbyStation(): Station | null {
    for (const st of this.stations) {
      if (Math.hypot(this.player.x - st.x, this.player.y - st.y) < 58) return st;
    }
    return null;
  }

  private handleInteract() {
    const p = this.player;
    const currentVeh = this.getPlayerVehicle();
    if (currentVeh) {
      const ex = currentVeh.x + Math.cos(currentVeh.angle + Math.PI * 0.5) * 34;
      const ey = currentVeh.y + Math.sin(currentVeh.angle + Math.PI * 0.5) * 34;
      p.x = !this.isPointSolid(ex, ey) ? ex : currentVeh.x;
      p.y = !this.isPointSolid(ex, ey) ? ey : currentVeh.y - 34;
      currentVeh.driverId = null;
      p.vehicleId = null;
      audio.carToggle();
      return;
    }

    // Station shop / work board / scrap yard!
    const st = this.getNearbyStation();
    if (st) {
      this.activeStation = st;
      this.mode = 'shop';
      this.onOpenStation(st, this.getShopItems(st));
      return;
    }

    // Quest-giver NPC
    const questNpc = this.actors.find(
      (a) => !a.dead && a.hasQuest && Math.hypot(a.x - p.x, a.y - p.y) < 56
    );
    if (questNpc) {
      this.acceptRandomSideQuest();
      return;
    }

    // Enter vehicle
    const nearVeh = this.findNearestVehicle(p.x, p.y, 68);
    if (nearVeh && !nearVeh.destroyed) {
      nearVeh.driverId = p.id;
      nearVeh.aiDriver = false;
      p.vehicleId = nearVeh.id;
      audio.carToggle();
      this.showToast(`Driving ${VEHICLE_SPECS[nearVeh.type].label}! Ram wood fences!`);
      if (nearVeh.type === 'cop') this.addWanted(1);
      return;
    }

    // Vending machine quick heal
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
          this.damageTile(tx + dx, ty + dy, 40, true);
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
    const isBat = a.weapon === 'bat';
    a.meleeCooldown = isBat ? 0.28 : 0.24;
    a.swingTimer = 0.22;
    audio.melee();

    const reach = isBat ? 48 : 40;
    const hitX = a.x + Math.cos(a.angle) * 26;
    const hitY = a.y + Math.sin(a.angle) * 26;
    this.spawnBurst(hitX, hitY, '#ffe29a', 4, 0.7);

    const tx = Math.floor((a.x + Math.cos(a.angle) * 28) / TILE_SIZE);
    const ty = Math.floor((a.y + Math.sin(a.angle) * 28) / TILE_SIZE);
    this.damageTile(tx, ty, a.isPlayer ? (isBat ? 52 : 24) : 16, a.isPlayer);

    for (const other of this.actors) {
      if (other.dead || other.id === a.id || other.vehicleId !== null) continue;
      const d = Math.hypot(other.x - a.x, other.y - a.y);
      if (d > reach + other.radius) continue;
      const ang = Math.atan2(other.y - a.y, other.x - a.x);
      const diff = Math.abs(Math.atan2(Math.sin(ang - a.angle), Math.cos(ang - a.angle)));
      if (diff > 1.25) continue;
      this.damageActor(
        other,
        a.isPlayer ? (isBat ? 40 : 22) : 14,
        a,
        Math.cos(ang) * 165,
        Math.sin(ang) * 165
      );
    }
  }

  private fireWeapon(a: Actor, angle: number) {
    const w = WEAPONS[a.weapon];
    if (a.isPlayer && w.ammoCost > 0) {
      if (this.ammo[a.weapon] < w.ammoCost) {
        a.weapon = this.ownedWeapons.includes('pistol') ? 'pistol' : 'fists';
        this.showToast(`Out of ammo! Switched to ${WEAPONS[a.weapon].name}`);
        return;
      }
      this.ammo[a.weapon] -= w.ammoCost;
    }
    a.fireCooldown = 1 / w.fireRate;
    if (a.isPlayer && w.speed > 0) {
      audio.shoot(a.weapon as 'pistol' | 'shotgun' | 'smg' | 'rocket');
      this.shake = Math.max(this.shake, w.recoil);
    }

    const muzzleX = a.x + Math.cos(angle) * 18;
    const muzzleY = a.y + Math.sin(angle) * 18;
    this.addParticle({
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
      const speed = a.isPlayer || a.isFollower ? w.speed : w.speed * 0.54;
      const life = w.range / w.speed;
      this.projectiles.push({
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        damage: a.isPlayer ? w.damage : Math.max(8, Math.round(w.damage * 0.44)),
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
      this.showToast('No grenades left! Buy at GUN SHOP or loot crates.');
      return;
    }
    this.grenades--;
    audio.melee();
    this.projectiles.push({
      x: x + Math.cos(angle) * 16,
      y: y + Math.sin(angle) * 16,
      vx: Math.cos(angle) * 290,
      vy: Math.sin(angle) * 290,
      damage: 120,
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

  private addParticle(pt: Particle) {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push(pt);
  }

  private addDecal(d: Decal) {
    if (this.decals.length >= MAX_DECALS) this.decals.shift();
    this.decals.push(d);
  }

  private triggerExplosion(x: number, y: number, radius: number, damage: number, fromPlayer: boolean) {
    audio.explosion();
    this.shake = Math.max(this.shake, 15);
    this.addDecal({ x, y, w: 36, h: 36, angle: Math.random() * 3, color: '#1a1412', alpha: 0.45 });

    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = 50 + Math.random() * 210;
      const isSmoke = i > 10;
      this.addParticle({
        x,
        y,
        z: 6 + Math.random() * 10,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        vz: 40 + Math.random() * 130,
        size: isSmoke ? 12 + Math.random() * 10 : 6 + Math.random() * 7,
        color: isSmoke ? '#3a3f4a' : i % 2 === 0 ? '#ff9f1c' : '#e8483c',
        life: isSmoke ? 0.5 + Math.random() * 0.35 : 0.25 + Math.random() * 0.2,
        maxLife: 0.85,
        gravity: isSmoke ? -30 : 220,
        isSmoke,
      });
    }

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
        t.scorch = Math.min(1, t.scorch + (1 - d / radius) * 0.85);
        if (t.prop !== 'none') {
          this.damageTile(tx, ty, damage * 2.1 * (1 - (d / radius) * 0.5), fromPlayer);
        }
      }
    }

    for (const a of this.actors) {
      if (a.dead || a.vehicleId !== null) continue;
      const d = Math.hypot(a.x - x, a.y - y);
      if (d > radius) continue;
      const falloff = 1 - (d / radius) * 0.65;
      const ang = Math.atan2(a.y - y, a.x - x);
      const dmg = a.isPlayer ? damage * falloff * 0.42 : damage * falloff;
      this.damageActor(a, dmg, fromPlayer ? this.player : null, Math.cos(ang) * 260, Math.sin(ang) * 260);
    }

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
    this.spawnBurst(cx, cy, colors[Math.floor(Math.random() * colors.length)], 3, 0.7);

    if (t.hp <= 0) {
      const destroyedType = t.prop;
      t.prop = 'none';
      t.solid = false;
      t.hp = 0;
      this.destroyedProps++;

      if (destroyedType === 'brick_wall' || destroyedType === 'steel_wall' || destroyedType === 'rock') {
        if (t.ground !== 'road_h' && t.ground !== 'road_v' && t.ground !== 'road_x') {
          t.ground = 'rubble';
        }
      }

      this.spawnBurst(cx, cy, colors[0], 8, 1.1);
      audio.smash(meta.material === 'brick' || meta.material === 'steel');

      if (fromPlayer) {
        this.advanceQuest('smash_props', 1);
        if (destroyedType === 'generator') {
          this.advanceQuest('destroy_gen', 1);
          this.triggerExplosion(cx, cy, 108, 95, true);
        }
        if (destroyedType === 'atm') {
          this.advanceQuest('atm_heist', 1);
          this.addWanted(1);
        }
      }

      if (destroyedType === 'barrel_explosive') {
        this.triggerExplosion(cx, cy, 118, 120, fromPlayer);
        return;
      }

      if (meta.dropCash) this.spawnPickup(cx, cy, 'cash', meta.dropCash);
      if (meta.dropScrap) this.spawnPickup(cx + (Math.random() - 0.5) * 14, cy, 'scrap', meta.dropScrap);
      if (destroyedType === 'crate' && Math.random() < 0.65) {
        this.spawnPickup(cx, cy, Math.random() < 0.42 ? 'medkit' : Math.random() < 0.75 ? 'ammo' : 'grenade', 1);
      }
      if (destroyedType === 'statue' && fromPlayer) {
        this.addWanted(2);
        this.showToast('Mayor statue destroyed! Cops alerted!');
      }
    }
  }

  private damageActor(target: Actor, dmg: number, attacker: Actor | null, kbX = 0, kbY = 0) {
    if (target.dead) return;
    if (target.isPlayer && target.dashTimer > 0) return;

    // Armor absorbs 60% damage
    if (target.armor > 0) {
      const absorb = Math.min(target.armor, dmg * 0.6);
      target.armor -= absorb;
      dmg -= absorb;
    }

    target.hp -= dmg;
    target.hurtTimer = 0.14;
    this.moveActorWithCollision(target, kbX * 0.055, kbY * 0.055);

    if (target.isPlayer) {
      audio.hurt();
      this.shake = Math.max(this.shake, 5.5);
    } else if (attacker?.isPlayer || attacker?.isFollower) {
      this.addText(target.x, target.y - 24, `-${Math.round(dmg)}`, '#ffd166');
      if (target.faction === 'cop' || target.faction === 'citizen') this.addWanted(1);
      if (!target.isFollower) target.hostileToPlayer = true;
    }

    if (target.hp <= 0) {
      target.dead = true;
      this.addDecal({ x: target.x, y: target.y + 4, w: 14, h: 9, angle: Math.random() * 3, color: '#7a1919', alpha: 0.55 });
      this.spawnBurst(target.x, target.y, '#e8483c', 10, 1.0);
      if (target.isPlayer) {
        this.mode = 'gameover';
        this.showToast('You were knocked out! Try again.');
        this.pushHud();
        return;
      }
      this.kills++;
      const cashDrop = target.isBoss ? 500 : target.isRich ? 95 : 18 + Math.floor(Math.random() * 22);
      this.spawnPickup(target.x, target.y, 'cash', cashDrop);
      if (Math.random() < 0.4) {
        this.spawnPickup(target.x + 12, target.y, Math.random() < 0.5 ? 'ammo' : 'medkit', 1);
      }
      if (target.isBounty) this.advanceQuest('bounty', 1, target.id);
      if (target.isBoss) {
        this.advanceQuest('kill_boss', 1);
        audio.victory();
        this.mode = 'victory';
        this.showToast('CITY LIBERATED! Keep exploring in Sandbox mode!');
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
      hp: 88,
      maxHp: 88,
      armor: 15,
      speed: 124,
      faction: 'cop',
      isPlayer: false,
      bodyColor: '#f1c27d',
      shirtColor: '#2b5ea8',
      hatColor: '#1c3e70',
      hairColor: '#241b12',
      sunglasses: true,
      walkPhase: 0,
      swingTimer: 0,
      hurtTimer: 0,
      fireCooldown: 0.6,
      meleeCooldown: 0,
      dashTimer: 0,
      dashCooldown: 0,
      aiState: 'chase',
      aiTimer: 2,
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
          const desiredAngle = Math.atan2(input.moveY, input.moveX);
          const diff = Math.atan2(Math.sin(desiredAngle - v.angle), Math.cos(desiredAngle - v.angle));
          v.angle += Math.sign(diff) * Math.min(Math.abs(diff), v.turnRate * 1.55 * dt);
          v.speed = Math.min(v.maxSpeed, v.speed + v.accel * mLen * dt);
          if (Math.abs(diff) > 0.55 && v.speed > 120) {
            this.addDecal({ x: v.x, y: v.y, w: 12, h: 4, angle: v.angle, color: '#14171c', alpha: 0.35 });
          }
        } else {
          v.speed *= Math.max(0, 1 - dt * 4.5);
        }
      } else if (v.aiDriver && this.mode === 'playing') {
        v.speed = 110;
      } else {
        v.speed *= Math.max(0, 1 - dt * 5);
      }

      if (v.hp < v.maxHp * 0.45) {
        v.smokeTimer -= dt;
        if (v.smokeTimer <= 0) {
          v.smokeTimer = 0.1;
          this.addParticle({
            x: v.x + Math.cos(v.angle) * (v.length * 0.35),
            y: v.y + Math.sin(v.angle) * (v.length * 0.35),
            z: 10,
            vx: (Math.random() - 0.5) * 18,
            vy: (Math.random() - 0.5) * 18,
            vz: 38,
            size: 10,
            color: '#4a4e57',
            life: 0.42,
            maxLife: 0.42,
            gravity: -25,
            isSmoke: true,
          });
        }
      }

      if (Math.abs(v.speed) < 3) continue;

      const nx = v.x + Math.cos(v.angle) * v.speed * dt;
      const ny = v.y + Math.sin(v.angle) * v.speed * dt;
      const fx = nx + Math.cos(v.angle) * (v.length * 0.45);
      const fy = ny + Math.sin(v.angle) * (v.length * 0.45);
      const tx = Math.floor(fx / TILE_SIZE);
      const ty = Math.floor(fy / TILE_SIZE);
      const tile = this.tiles[ty]?.[tx];

      if (!tile || tile.ground === 'water') {
        if (v.aiDriver) {
          v.angle += Math.PI * 0.5;
        } else {
          v.speed *= -0.3;
        }
        continue;
      }

      if (tile.prop !== 'none' && tile.solid) {
        if (v.aiDriver) {
          v.angle += Math.PI;
          continue;
        }
        const ramDmg = Math.abs(v.speed) * 0.5 * v.ramPower;
        const wasAlive = tile.hp;
        this.damageTile(tx, ty, ramDmg, v.driverId === this.player.id);
        this.shake = Math.max(this.shake, 7);
        v.hp -= Math.min(20, (wasAlive * 0.08) / v.ramPower);
        if (tile.hp > 0) {
          v.speed *= -0.25;
        } else {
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

      if (!v.aiDriver && Math.abs(v.speed) > 70) {
        for (const a of this.actors) {
          if (a.dead || a.id === v.driverId || a.isFollower || a.vehicleId !== null) continue;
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
      a.swingTimer = Math.max(0, a.swingTimer - dt);
      a.aiTimer -= dt;

      // Ally Follower AI
      if (a.isFollower) {
        const dp = Math.hypot(this.player.x - a.x, this.player.y - a.y);
        if (dp > 72) {
          const ang = Math.atan2(this.player.y - a.y, this.player.x - a.x);
          a.angle = ang;
          this.moveActorWithCollision(a, Math.cos(ang) * a.speed * dt, Math.sin(ang) * a.speed * dt);
          a.walkPhase += dt * 11;
        }
        const foe = this.actors.find(
          (e) => !e.dead && !e.isPlayer && !e.isFollower && (e.hostileToPlayer || e.isBoss) && Math.hypot(e.x - a.x, e.y - a.y) < 300
        );
        if (foe) {
          a.angle = Math.atan2(foe.y - a.y, foe.x - a.x);
          if (a.fireCooldown <= 0) {
            this.fireWeapon(a, a.angle);
            a.fireCooldown = 0.65;
          }
        }
        continue;
      }

      if (a.hasQuest) continue; // Quest giver stands still

      const distPlayer = Math.hypot(this.player.x - a.x, this.player.y - a.y);
      if (distPlayer > 780) continue; // Performance culling for distant NPCs!

      if (a.faction === 'citizen') {
        if (a.hostileToPlayer || (this.wanted > 0 && distPlayer < 220)) {
          const ang = Math.atan2(a.y - this.player.y, a.x - this.player.x);
          a.angle = ang;
          this.moveActorWithCollision(a, Math.cos(ang) * a.speed * 1.45 * dt, Math.sin(ang) * a.speed * 1.45 * dt);
          a.walkPhase += dt * 13;
          continue;
        }
      } else if (a.hostileToPlayer && !this.player.dead && distPlayer < (a.isBoss ? 460 : 360)) {
        const ang = Math.atan2(this.player.y - a.y, this.player.x - a.x);
        a.angle = ang;
        if (distPlayer > 140) {
          this.moveActorWithCollision(a, Math.cos(ang) * a.speed * dt, Math.sin(ang) * a.speed * dt);
          a.walkPhase += dt * 10;
        }
        if (distPlayer < 310 && a.fireCooldown <= 0 && a.weapon !== 'fists' && a.weapon !== 'bat') {
          this.fireWeapon(a, ang + (Math.random() - 0.5) * 0.18);
          a.fireCooldown += a.isBoss ? 0.58 : 0.78;
        }
        continue;
      }

      if (a.aiTimer <= 0) {
        a.aiTimer = 1.6 + Math.random() * 3;
        a.angle = Math.random() * Math.PI * 2;
        a.aiState = Math.random() < 0.65 ? 'wander' : 'idle';
      }
      if (a.aiState === 'wander') {
        this.moveActorWithCollision(a, Math.cos(a.angle) * a.speed * 0.45 * dt, Math.sin(a.angle) * a.speed * 0.45 * dt);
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
        if (pr.explosive > 0) this.triggerExplosion(pr.x, pr.y, pr.explosive, pr.damage, pr.ownerFaction === 'player');
        this.projectiles.splice(i, 1);
        continue;
      }

      const tx = Math.floor(pr.x / TILE_SIZE);
      const ty = Math.floor(pr.y / TILE_SIZE);
      const tile = this.tiles[ty]?.[tx];
      if (!tile || (tile.prop !== 'none' && tile.solid)) {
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

      let hit = false;
      for (const v of this.vehicles) {
        if (v.destroyed || v.driverId === pr.ownerId) continue;
        if (Math.hypot(pr.x - v.x, pr.y - v.y) < v.width * 0.65) {
          v.hp -= pr.damage * 0.7;
          this.spawnBurst(pr.x, pr.y, '#ffd166', 3, 0.7);
          if (pr.explosive > 0) this.triggerExplosion(pr.x, pr.y, pr.explosive, pr.damage, pr.ownerFaction === 'player');
          if (v.hp <= 0) this.destroyVehicle(v);
          hit = true;
          break;
        }
      }
      if (hit) {
        this.projectiles.splice(i, 1);
        continue;
      }

      for (const a of this.actors) {
        if (a.dead || a.id === pr.ownerId || a.vehicleId !== null) continue;
        if (a.faction === pr.ownerFaction && pr.ownerFaction !== 'player') continue;
        if (a.isFollower && pr.ownerFaction === 'player') continue;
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
    this.pickups.push({ id: this.nextId++, x, y, kind, amount, bobPhase: Math.random() * Math.PI * 2 });
  }

  private updatePickups(dt: number) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.bobPhase += dt * 4.5;
      const d = Math.hypot(pk.x - this.player.x, pk.y - this.player.y);
      if (d < 48) {
        pk.x += (this.player.x - pk.x) * dt * 8;
        pk.y += (this.player.y - pk.y) * dt * 8;
      }
      if (d < 22) {
        if (pk.kind === 'cash') {
          this.cash += pk.amount;
          this.earnedTotal += pk.amount;
          this.advanceQuest('earn', pk.amount);
          audio.pickup(true);
          this.addText(pk.x, pk.y - 12, `+$${pk.amount}`, '#7ee787');
        } else if (pk.kind === 'scrap') {
          this.scrap += pk.amount;
          audio.pickup(false);
        } else if (pk.kind === 'medkit') {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 38);
          audio.pickup(false);
          this.addText(pk.x, pk.y - 12, '+38 HP', '#7ee787');
        } else if (pk.kind === 'armor') {
          this.player.armor = Math.min(100, this.player.armor + 35);
          audio.pickup(false);
          this.addText(pk.x, pk.y - 12, '+35 ARMOR', '#3abff8');
        } else if (pk.kind === 'grenade') {
          this.grenades += pk.amount;
          audio.pickup(false);
          this.addText(pk.x, pk.y - 12, `+${pk.amount} BOMB`, '#ffd166');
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
      this.addParticle({
        x,
        y,
        z: 6 + Math.random() * 10,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        vz: 40 + Math.random() * 105,
        size: 3 + Math.random() * 4,
        color,
        life: 0.24 + Math.random() * 0.25,
        maxLife: 0.5,
        gravity: 340,
      });
    }
  }

  private addText(x: number, y: number, text: string, color: string) {
    this.texts.push({ x, y, vy: -38, text, color, life: 0.72, maxLife: 0.72 });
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
    const d = Math.cos((this.dayTime - 0.92) * Math.PI * 2);
    return Math.max(0, Math.min(0.46, d * 0.42 + 0.06));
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

    // 1. Ground tiles (FAST cached drawImage!)
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const t = this.tiles[ty][tx];
        drawGroundTile(ctx, t.ground, tx, ty, t.variant, t.scorch, this.time);
      }
    }

    // 2. Decals (tire marks, scorch, battle scars)
    for (const d of this.decals) {
      if (Math.abs(d.x - this.camX) > viewW / 2 + 40 || Math.abs(d.y - this.camY) > viewH / 2 + 40) continue;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);
      ctx.globalAlpha = d.alpha;
      ctx.fillStyle = d.color;
      ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // 3. Interactive station zones
    for (const st of this.stations) {
      if (Math.abs(st.x - this.camX) > viewW / 2 + 80 || Math.abs(st.y - this.camY) > viewH / 2 + 80) continue;
      drawStationZone(ctx, st, this.time);
    }

    // Active quest target beacon
    const markerQuest = this.sideQuest?.targetX !== undefined ? this.sideQuest : this.mainQuest?.targetX !== undefined ? this.mainQuest : null;
    if (markerQuest && markerQuest.targetX !== undefined && markerQuest.targetY !== undefined) {
      const mx = markerQuest.targetX;
      const my = markerQuest.targetY;
      const r = 18 + Math.sin(this.time * 5) * 4;
      ctx.strokeStyle = markerQuest.kind === 'main' ? '#ffd166' : '#3abff8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Pickups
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
              : pk.kind === 'armor'
                ? '#3abff8'
                : pk.kind === 'grenade'
                  ? '#e8483c'
                  : '#ffd166';
      ctx.fillRect(pk.x - 6, pk.y - 6 + bob, 12, 12);
    }

    // 5. Y-sorted Props + Actors
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const t = this.tiles[ty][tx];
        if (t.prop !== 'none') {
          drawProp(ctx, t.prop, tx, ty, t.maxHp > 0 ? t.hp / t.maxHp : 1, this.time, nightAlpha);
        }
      }
      for (const a of this.actors) {
        if (!a.dead && a.vehicleId === null && Math.floor(a.y / TILE_SIZE) === ty) {
          drawActor(ctx, a, this.time);
        }
      }
    }

    // 6. Vehicles
    for (const v of this.vehicles) {
      if (Math.abs(v.x - this.camX) <= viewW / 2 + 120 && Math.abs(v.y - this.camY) <= viewH / 2 + 120) {
        drawVehicle(ctx, v, nightAlpha, this.time);
      }
    }

    // 7. Projectiles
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

    // 8. Particles
    for (const pt of this.particles) {
      const a = Math.max(0, Math.min(1, pt.life / Math.max(0.1, pt.maxLife)));
      ctx.globalAlpha = pt.isSmoke ? a * 0.62 : a;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.z - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // 9. Night tint + FAST cached lamp glow sprites!
    if (nightAlpha > 0.04) {
      ctx.fillStyle = `rgba(10, 18, 38, ${nightAlpha})`;
      ctx.fillRect(this.camX - viewW / 2 - 40, this.camY - viewH / 2 - 40, viewW + 80, viewH + 80);
      const glow = getLampGlow();
      ctx.globalAlpha = Math.min(0.85, nightAlpha * 1.6);
      for (const lp of this.lampCoords) {
        const lx = (lp.tx + 0.5) * TILE_SIZE;
        const ly = lp.ty * TILE_SIZE;
        if (Math.abs(lx - this.camX) > viewW / 2 + 110 || Math.abs(ly - this.camY) > viewH / 2 + 110) continue;
        ctx.drawImage(glow, lx - 96, ly - 96);
      }
      ctx.globalAlpha = 1;
    }

    // 10. Floating texts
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

  public renderMapToCanvas(targetCanvas: HTMLCanvasElement) {
    const m = targetCanvas.getContext('2d')!;
    const w = targetCanvas.width;
    const h = targetCanvas.height;
    const sx = w / WORLD_W;
    const sy = h / WORLD_H;

    for (let y = 0; y < WORLD_H; y += 2) {
      for (let x = 0; x < WORLD_W; x += 2) {
        const t = this.tiles[y][x];
        if (t.ground === 'water') m.fillStyle = '#1d648f';
        else if (t.prop === 'brick_wall' || t.prop === 'steel_wall') m.fillStyle = '#a64b37';
        else if (t.prop === 'wood_wall') m.fillStyle = '#8b5a2f';
        else if (t.ground === 'road_h' || t.ground === 'road_v' || t.ground === 'road_x') m.fillStyle = '#474e5c';
        else if (t.ground === 'sand') m.fillStyle = '#dcbd74';
        else m.fillStyle = '#4a8034';
        m.fillRect(x * sx, y * sy, sx * 2 + 0.5, sy * 2 + 0.5);
      }
    }

    // Station markers
    for (const st of this.stations) {
      m.fillStyle = st.color;
      m.fillRect((st.x / TILE_SIZE) * sx - 3, (st.y / TILE_SIZE) * sy - 3, 6, 6);
    }

    // Vehicles
    m.fillStyle = '#cbd5e1';
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      m.fillRect((v.x / TILE_SIZE) * sx - 1.5, (v.y / TILE_SIZE) * sy - 1.5, 3, 3);
    }

    // Boss marker
    const boss = this.actors.find((a) => a.id === this.bossId && !a.dead);
    if (boss) {
      m.fillStyle = '#e8483c';
      m.fillRect((boss.x / TILE_SIZE) * sx - 3.5, (boss.y / TILE_SIZE) * sy - 3.5, 7, 7);
    }

    // Side quest marker
    if (this.sideQuest?.targetX !== undefined && this.sideQuest?.targetY !== undefined) {
      m.fillStyle = '#3abff8';
      m.fillRect((this.sideQuest.targetX / TILE_SIZE) * sx - 3.5, (this.sideQuest.targetY / TILE_SIZE) * sy - 3.5, 7, 7);
    }

    // Player marker
    m.fillStyle = '#ffffff';
    m.fillRect((this.player.x / TILE_SIZE) * sx - 3, (this.player.y / TILE_SIZE) * sy - 3, 6, 6);
  }

  private renderMinimap() {
    this.renderMapToCanvas(this.miniCanvas);
  }

  public pushHud() {
    const boss = this.actors.find((a) => a.id === this.bossId);
    const veh = this.getPlayerVehicle();
    const nearVeh = !veh ? this.findNearestVehicle(this.player.x, this.player.y, 68) : null;
    const nearSt = !veh ? this.getNearbyStation() : null;
    const nearQ = !veh ? this.actors.find((a) => !a.dead && a.hasQuest && Math.hypot(a.x - this.player.x, a.y - this.player.y) < 56) : null;

    const hours = Math.floor(this.dayTime * 24);
    const mins = Math.floor((this.dayTime * 24 - hours) * 60);
    const isNight = hours >= 19 || hours < 6;

    const ptx = Math.max(0, Math.min(WORLD_W - 1, Math.floor(this.player.x / TILE_SIZE)));
    const pty = Math.max(0, Math.min(WORLD_H - 1, Math.floor(this.player.y / TILE_SIZE)));
    const district = DISTRICT_NAMES[this.tiles[pty]?.[ptx]?.district ?? 'downtown'];

    let prompt: string | null = null;
    let useSubLabel = 'ACT';
    if (veh) {
      prompt = 'Tap USE / E to Exit Vehicle';
      useSubLabel = 'EXIT';
    } else if (nearSt) {
      prompt = `Tap USE / E — ${nearSt.label}`;
      useSubLabel = 'OPEN';
    } else if (nearQ) {
      prompt = 'Tap USE / E — Take Contract';
      useSubLabel = 'JOB';
    } else if (nearVeh) {
      prompt = `Tap USE / E — Drive ${VEHICLE_SPECS[nearVeh.type].label}`;
      useSubLabel = 'DRIVE';
    }

    this.onHud({
      mode: this.mode,
      hp: Math.max(0, Math.round(this.player.hp)),
      maxHp: this.player.maxHp,
      armor: Math.round(this.player.armor),
      cash: this.cash,
      scrap: this.scrap,
      wanted: this.wanted,
      grenades: this.grenades,
      ownedWeapons: [...this.ownedWeapons],
      ammo: { ...this.ammo },
      activeWeapon: this.player.weapon,
      vehicleName: veh ? VEHICLE_SPECS[veh.type].label : null,
      vehicleHp: veh ? Math.max(0, Math.round(veh.hp)) : 0,
      vehicleMaxHp: veh ? veh.maxHp : 1,
      bossAlive: !!boss && !boss.dead,
      bossHp: boss ? Math.max(0, Math.round(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : 1,
      dayClock: `${isNight ? 'NIGHT' : 'DAY'} ${this.dayNumber} • ${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`,
      dayNumber: this.dayNumber,
      kills: this.kills,
      destroyedProps: this.destroyedProps,
      followers: this.actors.filter((a) => !a.dead && a.isFollower).length,
      mainQuest: this.mainQuest ? { ...this.mainQuest } : null,
      sideQuest: this.sideQuest ? { ...this.sideQuest } : null,
      eventBanner: this.eventBanner,
      contextPrompt: prompt,
      useSubLabel,
      muted: audio.muted,
      fps: this.currentFps,
      district,
    });
  }

  public screenToWorld(sx: number, sy: number, viewW: number, viewH: number) {
    return {
      x: sx - viewW / 2 + this.camX,
      y: sy - viewH / 2 + this.camY,
    };
  }
}
