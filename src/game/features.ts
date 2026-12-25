/** ระบบเสริม: ลอบเร้น ฟาร์ม สร้างฐาน ลูกน้อง/โน้มน้าว และเนื้อเรื่องนายกรัฐมนตรี */
import { PROP_META, TILE_SIZE, WEAPONS } from './constants';
import { AUDIO_CONFIG } from './config';
import { BUILD_ITEMS, CREW, FARM, MAX_BUILT, PRIME_MINISTER, STEALTH, BuildItem } from './featureConfig';
import { audio } from './audio';
import { PM_OFFICE } from './governmentQuarter';
import { Actor, PropType, Quest, TalkOption } from './types';

interface Plot { x: number; y: number; seeded: boolean; growth: number; water: number }
interface Built { x: number; y: number; prop: PropType }
export interface FeatureSave {
  built: Built[];
  plots: Plot[];
  crew: string[];
  pm: { evidence: boolean; defeated: boolean };
}

const DEG = Math.PI / 180;

export class Features {
  sneaking = false;
  buildOpen = false;
  private built: Built[] = [];
  private plots: Plot[] = [];
  private evidence = false;
  private pmDown = false;
  private reinforced = false;
  private pmRef: Actor | null = null;
  private noticeCache = new Map<number, { t: number; ok: boolean }>();

  // engine มีสมาชิก private จำนวนมาก จึงอ้างแบบ any เฉพาะในโมดูลนี้
  constructor(private e: any) {}

  reset() {
    this.sneaking = false;
    this.built = [];
    this.plots = [];
    this.evidence = false;
    this.pmDown = false;
    this.reinforced = false;
    this.pmRef = null;
    this.noticeCache.clear();
  }

  // ---------------------------------------------------------------- เซฟ
  serialize(): FeatureSave {
    return {
      built: this.built.filter((b) => this.e.tiles[b.y]?.[b.x]?.prop === b.prop),
      plots: this.plots,
      crew: this.crew().map((a) => a.weapon),
      pm: { evidence: this.evidence, defeated: this.pmDown },
    };
  }

  restore(d?: FeatureSave) {
    if (!d) return;
    for (const b of d.built ?? []) this.setProp(b.x, b.y, b.prop, true);
    this.plots = (d.plots ?? []).map((p) => ({ ...p }));
    this.evidence = !!d.pm?.evidence;
    this.pmDown = !!d.pm?.defeated;
    if (this.pmDown) {
      const pm = this.pm();
      if (pm) pm.dead = true;
    }
    for (const w of d.crew ?? []) this.spawnAlly(w);
  }

  // ---------------------------------------------------------------- อัปเดต
  update(dt: number) {
    const e = this.e;
    if (this.plots.length > 0) {
      const raining = e.weather === 'rain' || e.weather === 'storm';
      for (let i = 0; i < this.plots.length; i++) {
        const p = this.plots[i];
        if (raining) p.water = FARM.waterSeconds;
        if (p.seeded && p.growth < 1) p.growth = Math.min(1, p.growth + (dt / FARM.growSeconds) * (p.water > 0 ? 1 : FARM.dryGrowRate));
        if (p.water > 0) p.water = Math.max(0, p.water - dt);
      }
    }
    if (e.player.vehicleId !== null) this.sneaking = false;

    const pm = this.pm();
    if (pm && !pm.dead && !this.reinforced && pm.hp < pm.maxHp * PRIME_MINISTER.reinforceAt) {
      this.reinforced = true;
      for (let i = 0; i < 3; i++) {
        const a = this.spawnAlly('rifle', pm.x + (i - 1) * 36, pm.y + 48);
        a.isFollower = false;
        a.faction = 'guard';
        a.role = 'swat';
        a.name = 'PM Security';
        a.hostileToPlayer = true;
        a.aiState = 'attack';
      }
      e.banner('PRIME MINISTER CALLED BACKUP!', 3.5);
    }
  }

  // ---------------------------------------------------------------- ลอบเร้น
  toggleSneak() {
    if (this.e.mode !== 'playing' || this.e.player.vehicleId !== null) return;
    this.sneaking = !this.sneaking;
    this.e.floatText(this.e.player.x, this.e.player.y - 28, this.sneaking ? 'SNEAKING' : 'STANDING', '#a5b4fc');
  }

  speedMult() {
    return this.sneaking ? STEALTH.speed : 1;
  }

  private sightRange() {
    const t = this.e.dayTime;
    return t < 0.22 || t > 0.78 ? STEALTH.nightSight : STEALTH.sight;
  }

  /** NPC คนนี้รู้ตัวว่าผู้เล่นอยู่ตรงนั้นไหม (มีผลเฉพาะตอนย่อง) */
  notices(a: Actor): boolean {
    if (!this.sneaking) return true;
    const now = this.e.time as number;
    const cached = this.noticeCache.get(a.id);
    if (cached && now - cached.t < 0.15) return cached.ok;
    const p = this.e.player;
    const dx = p.x - a.x;
    const dy = p.y - a.y;
    const dSq = dx * dx + dy * dy;
    let ok = false;
    const range = this.sightRange();
    const hearing = audio.isRadioPlaying() ? AUDIO_CONFIG.radioStealthHearingRadius : STEALTH.hearing;
    if (dSq < hearing * hearing) {
      ok = true;
    } else if (dSq <= range * range) {
      const angToPlayer = Math.atan2(dy, dx);
      const diff = Math.atan2(Math.sin(angToPlayer - a.angle), Math.cos(angToPlayer - a.angle));
      ok = Math.abs(diff) <= STEALTH.coneDeg * DEG && this.e.hasLineOfSight(a.x, a.y, p.x, p.y);
    }
    if (this.noticeCache.size > 260) this.noticeCache.clear();
    this.noticeCache.set(a.id, { t: now, ok });
    return ok;
  }

  private behind(a: Actor) {
    const p = this.e.player;
    return Math.cos(Math.atan2(p.y - a.y, p.x - a.x) - a.angle) < -0.2;
  }

  modifyDamage(target: Actor, dmg: number, attacker?: Actor): number {
    if (target.isFollower && attacker?.isPlayer) return 0;
    if (target.name === 'PRIME MINISTER' && !this.evidence) {
      if (Math.random() < 0.08) this.e.floatText(target.x, target.y - 30, 'PROTECTED - FIND EVIDENCE', '#93c5fd');
      return dmg * PRIME_MINISTER.shield;
    }
    if (attacker?.isPlayer && this.sneaking && !target.hostileToPlayer && this.behind(target)) {
      this.e.floatText(target.x, target.y - 30, 'BACKSTAB!', '#f472b6');
      return dmg * STEALTH.backstab;
    }
    return dmg;
  }

  /** ผู้เล่นอยู่ในทำเนียบหรืออาคารเอกสารไหม (เขตหวงห้าม) */
  inRestrictedZone(): boolean {
    const x = this.e.player.x / TILE_SIZE, y = this.e.player.y / TILE_SIZE;
    return [PM_OFFICE.house, PM_OFFICE.annex].some((b) => x > b.tx && x < b.tx + b.tw && y > b.ty && y < b.ty + b.th);
  }

  // ---------------------------------------------------------------- ลูกน้อง
  crew(): Actor[] {
    return this.e.actors.filter((a: Actor) => a.isFollower && !a.dead);
  }

  private spawnAlly(weapon: string, x = this.e.player.x + 28, y = this.e.player.y + 18): Actor {
    const base = this.e.actors.find((a: Actor) => !a.isPlayer && a.role === 'citizen') ?? this.e.player;
    const a: Actor = {
      ...base,
      appearance: base.appearance ? { ...base.appearance, topColor: '#0f766e' } : base.appearance,
      id: this.e.nextActorId++,
      x, y, homeX: x, homeY: y, workX: x, workY: y,
      vx: 0, vy: 0, hp: 110, maxHp: 110,
      name: 'Crew', weapon, isFollower: true, faction: 'player', role: 'citizen',
      isPlayer: false, hostileToPlayer: false, aiState: 'idle', dead: false, vehicleId: null,
      shirtColor: '#0f766e', shopType: undefined, isTravelAgent: false, buildingId: undefined,
    };
    this.e.actors.push(a);
    return a;
  }

  /** ลูกน้อง: ตามผู้เล่น และช่วยสู้กับคนที่เป็นศัตรู */
  followerAI(a: Actor, dt: number) {
    const e = this.e;
    const p = e.player;
    const dp = Math.hypot(p.x - a.x, p.y - a.y);
    if (dp > CREW.catchUp) {
      a.x = p.x + 20;
      a.y = p.y + 14;
      return;
    }
    let foe: Actor | undefined;
    let best = CREW.attackRange;
    if (!this.sneaking) {
      for (const o of e.actors as Actor[]) {
        if (o.dead || o.isFollower || o.isPlayer || !o.hostileToPlayer) continue;
        const d = Math.hypot(o.x - a.x, o.y - a.y);
        if (d < best && e.hasLineOfSight(a.x, a.y, o.x, o.y)) { best = d; foe = o; }
      }
    }
    const goal = foe ?? p;
    const d = foe ? best : dp;
    const stop = foe ? (WEAPONS[a.weapon].speed === 0 ? 34 : 180) : 62;
    a.angle = Math.atan2(goal.y - a.y, goal.x - a.x);
    if (d > stop) {
      a.vx = Math.cos(a.angle) * a.speed * 1.35;
      a.vy = Math.sin(a.angle) * a.speed * 1.35;
      e.moveActorWithCollision(a, dt);
      a.walkPhase += dt * 11;
    }
    if (!foe) return;
    if (WEAPONS[a.weapon].speed === 0) { if (d <= 40) e.performMelee(a, a.weapon); }
    else if (a.fireCooldown <= 0) e.fireWeapon(a, a.weapon);
  }

  talkOptions(npc: Actor, chaCost: number): TalkOption[] {
    if (npc.isFollower) return [{ id: 'dismiss', label: 'Dismiss', icon: '👋', desc: 'Leave the crew' }];
    const full = this.crew().length >= CREW.max;
    const opts: TalkOption[] = [{ id: 'persuade', label: 'Persuade', icon: '🗣', desc: `Win them over for free (${Math.round(this.persuadeChance(npc) * 100)}% chance)` }];
    if (!full) {
      opts.push({ id: 'hire', label: 'Recruit Ally', icon: '🤝', desc: `Fights beside you with a bat (${this.crew().length}/${CREW.max})`, cost: Math.floor(CREW.hireCost * chaCost) });
      opts.push({ id: 'merc', label: 'Hire Mercenary', icon: '🔫', desc: 'Armed with a pistol', cost: Math.floor(CREW.mercCost * chaCost) });
    }
    return opts;
  }

  private persuadeChance(npc: Actor) {
    let c = 0.2 + (this.e.stats.cha - 5) * 0.05 + Math.max(0, this.e.reputation) * 0.004;
    if (npc.hostileToPlayer) c -= 0.12;
    if (npc.personality === 'friendly') c += 0.25;
    if (npc.personality === 'grumpy') c -= 0.1;
    return Math.max(0.05, Math.min(0.85, c));
  }

  /** คืน true ถ้าจัดการตัวเลือกนี้แล้ว */
  talk(id: string, npc: Actor, chaCost: number): boolean {
    const e = this.e;
    if (id === 'dismiss') {
      npc.isFollower = false;
      npc.faction = 'citizen';
      npc.aiState = 'routine';
      return true;
    }
    if (id === 'persuade') {
      if ((npc.speechTimer ?? 0) > 0 && (npc as any).refused) return true;
      if (Math.random() < this.persuadeChance(npc)) {
        npc.hostileToPlayer = false;
        npc.aiState = 'routine';
        if (this.crew().length < CREW.max) this.join(npc, CREW.hireWeapon);
        e.trainStat('cha', 0.5);
      } else {
        (npc as any).refused = true;
        e.addSpeech(npc, 'Not convinced.', 'angry', 4);
      }
      return true;
    }
    if (id === 'hire' || id === 'merc') {
      const cost = Math.floor((id === 'merc' ? CREW.mercCost : CREW.hireCost) * chaCost);
      if (e.cash >= cost && this.crew().length < CREW.max) {
        e.cash -= cost;
        this.join(npc, id === 'merc' ? CREW.mercWeapon : CREW.hireWeapon);
      }
      return true;
    }
    return false;
  }

  private join(npc: Actor, weapon: string) {
    npc.isFollower = true;
    npc.faction = 'player';
    npc.hostileToPlayer = false;
    npc.weapon = weapon as Actor['weapon'];
    npc.hp = npc.maxHp = Math.max(npc.maxHp, 110);
    this.e.addSpeech(npc, 'Got your back!', 'heart');
    audio.pickup(true);
  }

  // ---------------------------------------------------------------- สร้างฐาน / ฟาร์ม
  /** ช่องตรงหน้าผู้เล่น */
  target(): { x: number; y: number } {
    const p = this.e.player;
    return { x: Math.floor((p.x + Math.cos(p.angle) * 34) / TILE_SIZE), y: Math.floor((p.y + Math.sin(p.angle) * 34) / TILE_SIZE) };
  }

  private plotAt(x: number, y: number) {
    return this.plots.find((p) => p.x === x && p.y === y);
  }

  canPlace(item: BuildItem, x: number, y: number): string | null {
    const t = this.e.tiles[y]?.[x];
    if (!t) return 'OUT OF MAP';
    const g: string = t.ground;
    if (t.prop !== 'none' || this.plotAt(x, y)) return 'SPACE IS TAKEN';
    if (t.buildingId) return 'NOT INSIDE BUILDINGS';
    if (g === 'water' || g === 'pool_water' || /^(road|highway|runway|rail|bridge)/.test(g)) return 'NOT ON ROADS OR WATER';
    if (item.prop === 'plot' && !/^(grass|dirt|sand)/.test(g)) return 'PLOTS NEED GRASS OR DIRT';
    if ((this.e.actors as Actor[]).some((a) => !a.dead && Math.floor(a.x / TILE_SIZE) === x && Math.floor(a.y / TILE_SIZE) === y)) return 'SOMEONE IS THERE';
    if ((this.e.stations as { x: number; y: number }[]).some((s) => Math.abs(s.x / TILE_SIZE - x - 0.5) < 2 && Math.abs(s.y / TILE_SIZE - y - 0.5) < 2)) return 'TOO CLOSE TO A SHOP';
    return null;
  }

  place(id: string) {
    const e = this.e;
    const item = BUILD_ITEMS.find((b) => b.id === id);
    if (!item || e.mode !== 'playing' || e.player.vehicleId !== null) return;
    const { x, y } = this.target();
    const why = this.canPlace(item, x, y)
      ?? (e.cash < item.cash || e.scrap < item.scrap || e.timber < item.timber ? 'NOT ENOUGH MATERIALS' : null)
      ?? (item.prop === 'plot' ? (this.plots.length >= FARM.maxPlots ? 'TOO MANY PLOTS' : null) : this.built.length >= MAX_BUILT ? 'BUILD LIMIT REACHED' : null);
    if (why) { e.banner(why, 2); return; }
    e.cash -= item.cash;
    e.scrap -= item.scrap;
    e.timber -= item.timber;
    if (item.prop === 'plot') this.plots.push({ x, y, seeded: false, growth: 0, water: 0 });
    else {
      this.setProp(x, y, item.prop, false);
      this.built.push({ x, y, prop: item.prop });
    }
    audio.pickup(false);
    e.pushHud();
  }

  private setProp(x: number, y: number, prop: PropType, restoring: boolean) {
    const t = this.e.tiles[y]?.[x];
    if (!t || (restoring && t.buildingId)) return;
    const m = PROP_META[prop];
    t.prop = prop;
    t.hp = t.maxHp = m.hp;
    t.solid = m.solid;
    t.isDoorOpen = false;
    if (restoring) this.built.push({ x, y, prop });
  }

  remove() {
    const { x, y } = this.target();
    const i = this.built.findIndex((b) => b.x === x && b.y === y);
    if (i >= 0) {
      const t = this.e.tiles[y][x];
      if (t.prop === this.built[i].prop) { t.prop = 'none'; t.solid = false; t.hp = t.maxHp = 0; }
      this.built.splice(i, 1);
      return;
    }
    const j = this.plots.findIndex((p) => p.x === x && p.y === y);
    if (j >= 0) this.plots.splice(j, 1);
    else this.e.banner('ONLY THINGS YOU BUILT CAN BE REMOVED', 2);
  }

  // ---------------------------------------------------------------- ปุ่มตามบริบท
  private action(): { label: string; sub: string; run: () => void } | null {
    const e = this.e;
    const p = e.player;
    if (p.vehicleId !== null) return null;

    if (this.sneaking) {
      const mark = (e.actors as Actor[]).find((a) => !a.dead && !a.isPlayer && !a.isFollower && a.vehicleId === null &&
        !(a as any).picked && Math.hypot(a.x - p.x, a.y - p.y) < 46 && this.behind(a));
      if (mark) return { label: 'STEAL', sub: 'Pickpocket', run: () => {
        (mark as any).picked = true;
        const [lo, hi] = STEALTH.pickpocketCash;
        if (Math.random() < 0.75 + (e.stats.agi - 5) * 0.02) {
          const amt = Math.floor(lo + Math.random() * (hi - lo)) * (mark.isRich ? 3 : 1);
          e.cash += amt;
          e.floatText(mark.x, mark.y - 24, `+$${amt}`, '#fde047');
          e.trainStat('agi', 0.2);
        } else {
          mark.angle = Math.atan2(p.y - mark.y, p.x - mark.x);
          e.addSpeech(mark, 'THIEF!', '!', 2.5);
          e.reportCrime(mark.x, mark.y, 1);
        }
      } };
    }

    const tx = Math.floor(p.x / TILE_SIZE), ty = Math.floor(p.y / TILE_SIZE);
    const f = this.target();
    const plot = this.plotAt(f.x, f.y) ?? this.plotAt(tx, ty);
    if (plot) {
      if (!plot.seeded) return { label: 'PLANT', sub: `Seeds $${FARM.seedCost}`, run: () => {
        if (e.cash < FARM.seedCost) { e.banner('NOT ENOUGH CASH FOR SEEDS', 2); return; }
        e.cash -= FARM.seedCost;
        plot.seeded = true;
        plot.growth = 0;
      } };
      if (plot.growth >= 1) return { label: 'HARVEST', sub: `+$${FARM.sellPrice}`, run: () => {
        plot.seeded = false;
        plot.growth = 0;
        e.cash += FARM.sellPrice;
        p.hp = Math.min(p.maxHp, p.hp + FARM.heal);
        e.floatText(plot.x * TILE_SIZE + 16, plot.y * TILE_SIZE, `+$${FARM.sellPrice}`, '#86efac');
        e.advanceQuest('earn', FARM.sellPrice);
        audio.pickup(true);
      } };
      if (plot.water <= 0) return { label: 'WATER', sub: `${Math.floor(plot.growth * 100)}% grown`, run: () => { plot.water = FARM.waterSeconds; e.floatText(plot.x * TILE_SIZE + 16, plot.y * TILE_SIZE, 'WATERED', '#7dd3fc'); } };
    }

    const own = this.built.find((b) => b.prop === 'bed' && Math.abs(b.x - tx) <= 1 && Math.abs(b.y - ty) <= 1 && e.tiles[b.y][b.x].prop === 'bed');
    if (own) return { label: 'SLEEP', sub: 'Your bed', run: () => e.sleepAtHome(true) };

    if (!this.evidence && Math.abs(tx - PM_OFFICE.evidence.x) <= 1 && Math.abs(ty - PM_OFFICE.evidence.y) <= 1) {
      return { label: 'TAKE', sub: 'Secret Files', run: () => {
        this.evidence = true;
        e.banner('EVIDENCE SECURED! THE PRIME MINISTER IS NOW EXPOSED.', 4);
        audio.pickup(true);
      } };
    }
    return null;
  }

  context(): { label: string; subLabel: string } | null {
    const a = this.action();
    return a ? { label: a.label, subLabel: a.sub } : null;
  }

  interact(): boolean {
    const a = this.action();
    if (!a) return false;
    a.run();
    this.e.pushHud();
    return true;
  }

  // ---------------------------------------------------------------- เนื้อเรื่อง
  pm(): Actor | undefined {
    if (this.pmRef && this.pmRef.name === 'PRIME MINISTER') {
      if (this.pmRef.dead) return this.pmRef;
      return this.pmRef;
    }
    const found = (this.e.actors as Actor[]).find((a: Actor) => a.name === 'PRIME MINISTER');
    this.pmRef = found ?? null;
    return found;
  }

  onKill(target: Actor) {
    if (target.name !== 'PRIME MINISTER' || this.pmDown) return;
    this.pmDown = true;
    this.e.cash += PRIME_MINISTER.reward;
    this.e.reputation += 30;
    this.e.banner(`THE PRIME MINISTER HAS FALLEN! +$${PRIME_MINISTER.reward}`, 6);
  }

  quest(): Quest {
    const crew = Math.min(PRIME_MINISTER.crewNeeded, this.crew().length);
    const step = this.pmDown ? 3 : this.evidence ? 2 : crew >= PRIME_MINISTER.crewNeeded ? 1 : 0;
    const text = [
      `Recruit ${PRIME_MINISTER.crewNeeded} allies (${crew}/${PRIME_MINISTER.crewNeeded})`,
      'Sneak into Government Annex (far east) and take the Secret Files',
      'Defeat the Prime Minister at Government House',
      'The city is free',
    ][step];
    return { id: 'pm_story', kind: 'main', title: 'BRING DOWN THE PRIME MINISTER', desc: text, progress: step, target: 3, rewardCash: PRIME_MINISTER.reward, completed: this.pmDown, type: 'kill_boss' };
  }

  // ---------------------------------------------------------------- วาด
  drawGround(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
    for (const p of this.plots) {
      if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
      const px = p.x * TILE_SIZE, py = p.y * TILE_SIZE;
      const box = (c: string, x: number, y: number, w: number, h: number) => { ctx.fillStyle = c; ctx.fillRect(px + x, py + y, w, h); };
      box('#3f2a18', 1, 1, 30, 30);
      box(p.water > 0 ? '#4a3320' : '#7a5533', 3, 3, 26, 26);
      for (let r = 7; r < 28; r += 8) box('rgba(0,0,0,0.3)', 3, r, 26, 2);
      if (!p.seeded) continue;
      for (const [cx, cy] of [[9, 10], [23, 10], [9, 24], [23, 24]]) {
        const h = 3 + Math.floor(p.growth * 8);
        box('#166534', cx - 1, cy - h, 2, h);
        box('#22c55e', cx - 4, cy - h, 8, p.growth > 0.35 ? 3 : 2);
        if (p.growth >= 1) { box('#f97316', cx - 3, cy - h - 4, 6, 5); box('#fde047', cx - 1, cy - h - 3, 2, 2); }
      }
    }
  }

  drawOverlay(ctx: CanvasRenderingContext2D) {
    const e = this.e;
    // แฟ้มลับในอาคารรัฐบาล (วาดทับของอื่น จะได้หาเจอ)
    if (!this.evidence) {
      const px = PM_OFFICE.evidence.x * TILE_SIZE, py = PM_OFFICE.evidence.y * TILE_SIZE;
      const bob = Math.sin(e.time * 4) * 2;
      ctx.fillStyle = '#7f1d1d'; ctx.fillRect(px + 6, py + 9, 20, 15);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(px + 7, py + 11, 18, 12);
      ctx.fillStyle = '#fef3c7'; ctx.fillRect(px + 10, py + 15, 12, 3);
      ctx.fillStyle = '#fde047'; ctx.fillRect(px + 14, py - 8 + bob, 4, 9); ctx.fillRect(px + 14, py + 3 + bob, 4, 3);
    }
    if (this.sneaking) {
      const range = this.sightRange(), half = STEALTH.coneDeg * DEG;
      for (const a of e.actors as Actor[]) {
        if (a.dead || a.isPlayer || a.isFollower || a.vehicleId !== null) continue;
        if (Math.abs(a.x - e.player.x) > 340 || Math.abs(a.y - e.player.y) > 260) continue;
        ctx.fillStyle = this.notices(a) ? 'rgba(239,68,68,0.20)' : 'rgba(250,204,21,0.10)';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.arc(a.x, a.y, range, a.angle - half, a.angle + half);
        ctx.fill();
      }
      if (audio.isRadioPlaying()) {
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(e.player.x, e.player.y, AUDIO_CONFIG.radioStealthHearingRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    if (this.buildOpen && e.player.vehicleId === null) {
      const { x, y } = this.target();
      ctx.strokeStyle = e.tiles[y]?.[x]?.prop === 'none' ? '#4ade80' : '#f87171';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * TILE_SIZE + 1, y * TILE_SIZE + 1, TILE_SIZE - 2, TILE_SIZE - 2);
    }
  }
}
