import { Features } from './features';
import { PM_OFFICE } from './governmentQuarter';
import { drawGroundDecal, drawWallArt, drawPowerLines } from './decor';
import { clearBuildingCache, drawBuildingExteriorAndRoof } from './buildingArt';
import { AUDIO_CONFIG, COMBAT_CONFIG, CRASH_CONFIG, FOG_CONFIG, GRAPHICS_PRESETS, loadSettings, MINIMAP_ZOOMS, PERF_CONFIG, PROP_CRASH_CLASS, ROAD_CONFIG, saveSettings, VEHICLE_TUNING_CONFIG, WATER_CONFIG, WEAPON_OFFSETS } from './config';
import { audio } from './audio';
import {
  DEFAULT_APPEARANCE,
  DISTRICT_NAMES,
  GAME_VERSION,
  MAX_ACTIVE_NPCS,
  MAX_PARTICLES,
  METRO_STOPS,
  NPC_FIRST_NAMES,
  NPC_SPEECH,
  PROP_META,
  TILE_SIZE,
  VEHICLE_SPECS,
  WEAPON_ORDER,
  WEAPONS,
  WORLD_H,
  WORLD_W,
} from './constants';
import { InputManager } from './input';
import {
  drawActor,
  drawAimPreview,
  drawAnimal,
  drawCorpse,
  drawMeleeChargePreview,
  drawPickup,
  drawProp,
  drawTileGroundDynamic,
  drawTileGroundStatic,
  drawVehicle,
  getGlowSprite,
  getPropSortY,
  WallNeighborMask,
} from './sprites';
import {
  Actor,
  Animal,
  BuildingDef,
  CharacterAppearance,
  CharacterStats,
  ContextAction,
  Corpse,
  Decal,
  EmotionIcon,
  FloatingText,
  GameSettings,
  HudSnapshot,
  Particle,
  Pickup,
  Projectile,
  PropType,
  Quest,
  RainDrop,
  SaveSlotMeta,
  ShopItem,
  Station,
  TalkOption,
  Tile,
  TireTrack,
  Vehicle,
  WantedPhase,
  WeaponId,
  WeatherType,
} from './types';
import { generateWorld, H_ROADS, V_ROADS } from './worldGen';

const SAVE_PREFIX = 'rogue_streets_slot_';
const META_PREFIX = 'rogue_streets_meta_';
const CHUNK_TILES = 16;
/** เผื่อวาดนอกขอบจอ (px/tile) กันของสูงโผล่หรือหายกลางจอ */
const BUILDING_MARGIN = 120;
const PROP_MARGIN_TILES = 1;
/** รถที่ไกลกว่านี้ (px) อัปเดตทุก FAR_VEHICLE_STEP เฟรม */
const FAR_VEHICLE_DIST = 1200;
const FAR_VEHICLE_STEP = 4;

export class GameEngine {
  private ctx: CanvasRenderingContext2D;
  private input: InputManager;
  private onHud: (s: HudSnapshot) => void;
  private onTalkOpen: (npc: Actor, options: TalkOption[]) => void;
  private onShopOpen: (title: string, sub: string, items: ShopItem[], stationType: Station['type']) => void;
  private onCraftOpen: (items: ShopItem[]) => void;
  private onMinigameOpen?: (kind: 'safe' | 'hack' | 'factory' | 'sink', tx: number, ty: number) => void;

  private tiles: Tile[][] = [];
  private buildings: BuildingDef[] = [];
  private actors: Actor[] = [];
  private animals: Animal[] = [];
  private corpses: Corpse[] = [];
  private vehicles: Vehicle[] = [];
  private pickups: Pickup[] = [];
  private stations: Station[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private decals: Decal[] = [];
  private tireTracks: TireTrack[] = [];
  private floatTexts: FloatingText[] = [];
  private raindrops: RainDrop[] = [];
  private activeEncounters: {
    x: number;
    y: number;
    label: string;
    caption: string;
    soundKind: 'siren' | 'gun' | 'screech' | 'alarm' | 'rev' | 'shout' | 'crowd' | 'fire';
    soundTimer: number;
    discovered: boolean;
    timer: number;
    color: string;
  }[] = [];

  private player!: Actor;
  private bossId = -1;
  private bossBuildingId = -1;
  private nextActorId = 1;
  private nextAnimalId = 1;
  private nextVehicleId = 1;
  private nextPickupId = 1;

  public mode: HudSnapshot['mode'] = 'title';
  public seed = Math.floor(Math.random() * 899999) + 100000;
  public activeSlot = 1;
  public appearance: CharacterAppearance = { ...DEFAULT_APPEARANCE };
  public stats: CharacterStats = { str: 5, agi: 5, end: 5, int: 5, cha: 5, lck: 5 };
  public level = 1;
  public xp = 0;
  public xpNext = 100;

  private cash = 65;
  private bankCash = 0;
  private scrap = 6;
  private timber = 0;
  private medkits = 1;
  private grenades = 0;
  private energy = 100;
  private reputation = 0;
  private weaponLevel = 1;
  private kills = 0;
  private destroyedProps = 0;
  private motelRented = false;
  private safehouseOwned = false;
  private waypoint: { x: number; y: number } | null = null;
  private meleeCharge = 0;
  private wasChargeHeld = false;
  private punchHand: 0 | 1 = 0;
  private aimLockTimer = 0;
  private minigameTarget: { kind: 'safe' | 'hack' | 'factory' | 'sink'; tx: number; ty: number } | null = null;
  private sinkingVehicleId: number | null = null;

  private ownedWeapons: WeaponId[] = ['fists'];
  private activeWeapon: WeaponId = 'fists';
  private ammo: Record<WeaponId, number> = {
    fists: 999, pipe: 999, bat: 999, katana: 999, taser: 999,
    pistol: 18, shotgun: 0, smg: 0, rifle: 0, flame: 0, molotov: 0, rocket: 0,
    plunger: 999, fish: 999, banana: 999, confetti: 12, freeze: 18, shrink: 12, tesla: 36, dubstep: 8,
  };

  private spawnPickup(x: number, y: number, kind: Pickup['kind'], amount: number) {
    this.pickups.push({
      id: this.nextPickupId++,
      x,
      y,
      kind,
      amount,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  // Wanted & witness state
  private wanted = 0;
  private wantedPhase: WantedPhase = 'none';
  private lastKnownX = 0;
  private lastKnownY = 0;
  private searchTimer = 0;
  private crimeHeat = 0;
  private copReinforceCd = 0;
  private disguiseHeatWarning = false;

  private skillCd = 0;
  private skillMaxCd = 14;
  private time = 0;
  private dayTime = 0.34; // 0..1 cycle (starts bright morning)
  private dayNumber = 1;
  private weather: WeatherType = 'clear';
  private weatherTimer = 90;
  private thunderFlash = 0;

  private camX = 0;
  private camY = 0;
  private shake = 0;
  private vw = 1280;
  private vh = 720;

  private mainQuest: Quest | null = null;
  private sideQuests: Quest[] = [];
  private availableContracts: Quest[] = [];
  private activeShopStation: Station['type'] | null = null;
  private activeShopTitle: string | undefined = undefined;
  private activeTalkNpcId: number | null = null;

  private eventTimer = 26;
  private eventBanner: string | null = null;
  private eventBannerTimer = 0;
  private autoSaveTimer = 12;
  private hudTimer = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private fpsValue = 60;
  public showFps = false;
  public settings: GameSettings = loadSettings();
  public minimapZoomIdx = 0;
  private fireBufferTimer = 0;
  private vignetteCanvas: HTMLCanvasElement | null = null;
  private headlightSingle: HTMLCanvasElement;
  private headlightDual: HTMLCanvasElement;

  private currentContext: ContextAction = { kind: 'none', label: '', subLabel: '' };
  private currentBuildingName: string | null = null;
  private worldMapCanvas: HTMLCanvasElement | null = null;
  private terrainChunks = new Map<string, HTMLCanvasElement>();
  private vehicleFrame = 0;
  private actorFrame = 0;
  private contextTimer = 0;
  private tileCooldownTimer = 0;
  private copSightTimer = 0;
  private copSeesCache = false;
  private waterRippleTimer = 0;
  private prefetchCooldown = 0;
  private lastPrefetchKey = '';
  // Spatial hash grids (128px cells = 4 tiles) rebuilt once per step() to eliminate O(N²) loops
  private actorBuckets = new Map<number, Actor[]>();
  private activeActorBuckets: Actor[][] = [];
  private vehicleBuckets = new Map<number, Vehicle[]>();
  private activeVehicleBuckets: Vehicle[][] = [];
  // Reusable zero-alloc pools for render()
  private maskPool: WallNeighborMask[] = [];
  private litTiles: Array<{ kind: 0 | 1 | 2 | 3; tx: number; ty: number; wx: number; wy: number }> = [];
  // Reusable Y-sorted render queue (eliminates hundreds of per-frame closure allocations / GC spikes)
  private drawQueue: Array<{
    kind: 0 | 1 | 2 | 3 | 4 | 5;
    sortY: number;
    tx?: number;
    ty?: number;
    prop?: PropType;
    hpRatio?: number;
    isDoorOpen?: boolean;
    lootCooldown?: number;
    wallArt?: number;
    mask?: WallNeighborMask;
    facing?: 0 | 1 | 2 | 3;
    pickup?: Pickup;
    vehicle?: Vehicle;
    driver?: Actor;
    animal?: Animal;
    actor?: Actor;
  }> = [];
  private drawQueueLen = 0;
  private hitstopTimer = 0;
  private breath = WATER_CONFIG.breathMaxSec;
  private swimming = false;
  private drownTickTimer = 0;
  private draggingCorpse: Corpse | null = null;
  private fogCells = new Uint8Array(FOG_CONFIG.cols * FOG_CONFIG.rows);
  private fogTimer = 0;
  public mapFogEnabled = true;
  public mapFilter: 'all' | 'shop' | 'jobs' | 'metro' | 'home' | 'event' = 'all';
  public mapSearch = '';
  public debugOverlay: 0 | 1 | 2 | 3 | 4 = 0; // 0=off, 1=roads(F5), 2=setback(F6), 3=trees(F7), 4=traffic(F8)
  public features = new Features(this);
  private maxChunks = 48;
  private prevCamX = 0;
  private prevCamY = 0;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;

  constructor(
    private canvas: HTMLCanvasElement,
    input: InputManager,
    callbacks: {
      onHud: (s: HudSnapshot) => void;
      onTalkOpen: (npc: Actor, options: TalkOption[]) => void;
      onShopOpen: (title: string, sub: string, items: ShopItem[], stationType: Station['type']) => void;
      onCraftOpen: (items: ShopItem[]) => void;
      onMinigameOpen?: (kind: 'safe' | 'hack' | 'factory' | 'sink', tx: number, ty: number) => void;
    }
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d')!;
    this.headlightSingle = this.bakeHeadlightSprite(false);
    this.headlightDual = this.bakeHeadlightSprite(true);
    this.showFps = this.settings.showFps;
    audio.muted = this.settings.muted;
    audio.setVolumes({
      master: this.settings.volMaster ?? AUDIO_CONFIG.defaultMaster,
      sfx: this.settings.volSfx ?? AUDIO_CONFIG.defaultSfx,
      bgm: this.settings.volBgm ?? AUDIO_CONFIG.defaultBgm,
      ambience: this.settings.volAmbience ?? AUDIO_CONFIG.defaultAmbience,
    });
    this.input = input;
    this.input.aimReleaseOnly = this.settings.aimRelease;
    this.onHud = callbacks.onHud;
    this.onTalkOpen = callbacks.onTalkOpen;
    this.onShopOpen = callbacks.onShopOpen;
    this.onCraftOpen = callbacks.onCraftOpen;
    this.onMinigameOpen = callbacks.onMinigameOpen;

    this.initRain();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
    // WebView บางเครื่องเปลี่ยนขนาดโดยไม่ส่ง event ข้างบน
    new ResizeObserver(() => this.resize()).observe(document.documentElement);
    this.loadWorld(this.seed);
  }

  private bakeHeadlightSprite(dual: boolean): HTMLCanvasElement {
    const c = document.createElement('canvas');
    const len = dual ? 210 : 185;
    c.width = len + 16;
    c.height = 104;
    const gctx = c.getContext('2d')!;
    const grad = gctx.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, 'rgba(255, 248, 214, 0.92)');
    grad.addColorStop(0.45, 'rgba(255, 234, 168, 0.38)');
    grad.addColorStop(1, 'rgba(255, 224, 140, 0)');
    gctx.fillStyle = grad;
    const midY = c.height / 2;
    if (!dual) {
      gctx.beginPath();
      gctx.moveTo(0, midY - 3);
      gctx.lineTo(len, midY - 40);
      gctx.lineTo(len, midY + 40);
      gctx.lineTo(0, midY + 3);
      gctx.closePath();
      gctx.fill();
    } else {
      for (const side of [-1, 1]) {
        const oy = midY + side * 8.5;
        gctx.beginPath();
        gctx.moveTo(0, oy - 3);
        gctx.lineTo(len, oy - 34);
        gctx.lineTo(len, oy + 34);
        gctx.lineTo(0, oy + 3);
        gctx.closePath();
        gctx.fill();
      }
    }
    return c;
  }

  private bakeVignette() {
    const c = document.createElement('canvas');
    c.width = Math.max(1, this.vw);
    c.height = Math.max(1, this.vh);
    const vctx = c.getContext('2d')!;
    const vig = vctx.createRadialGradient(
      this.vw / 2,
      this.vh / 2,
      Math.min(this.vw, this.vh) * 0.36,
      this.vw / 2,
      this.vh / 2,
      Math.max(this.vw, this.vh) * 0.78
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6, 10, 20, 0.44)');
    vctx.fillStyle = vig;
    vctx.fillRect(0, 0, this.vw, this.vh);
    this.vignetteCanvas = c;
  }

  public applySettings(patch: Partial<GameSettings>) {
    const prevQuality = this.settings.quality;
    const prevScale = this.settings.resScale ?? 1;
    let merged: GameSettings = { ...this.settings, ...patch };
    if (patch.quality && patch.quality !== prevQuality) {
      const preset = GRAPHICS_PRESETS[patch.quality];
      if (preset) {
        merged = {
          ...merged,
          shadows: patch.shadows ?? preset.shadows,
          lighting: patch.lighting ?? preset.lighting,
          postFx: patch.postFx ?? preset.postFx,
          resScale: patch.resScale ?? preset.resScale,
        };
      }
    }
    this.settings = merged;
    this.showFps = this.settings.showFps;
    audio.muted = this.settings.muted;
    audio.setVolumes({
      master: this.settings.volMaster ?? AUDIO_CONFIG.defaultMaster,
      sfx: this.settings.volSfx ?? AUDIO_CONFIG.defaultSfx,
      bgm: this.settings.volBgm ?? AUDIO_CONFIG.defaultBgm,
      ambience: this.settings.volAmbience ?? AUDIO_CONFIG.defaultAmbience,
    });
    this.input.aimReleaseOnly = this.settings.aimRelease;
    saveSettings(this.settings);
    if ((patch.quality && patch.quality !== prevQuality) || (this.settings.resScale ?? 1) !== prevScale) {
      this.resize();
    }
    this.pushHud();
  }

  public cycleMinimapZoom(): number {
    this.minimapZoomIdx = (this.minimapZoomIdx + 1) % MINIMAP_ZOOMS.length;
    return MINIMAP_ZOOMS[this.minimapZoomIdx];
  }

  private initRain() {
    this.raindrops = [];
    for (let i = 0; i < 85; i++) {
      this.raindrops.push({
        x: Math.random() * 1600,
        y: Math.random() * 900,
        speed: 580 + Math.random() * 240,
        len: 12 + Math.random() * 10,
      });
    }
  }

  public resize() {
    const scale = this.settings.resScale ?? 1.0;
    const baseDpr =
      this.settings.quality === 'potato'
        ? 0.8
        : this.settings.quality === 'low'
          ? 1.0
          : this.settings.quality === 'ultra'
            ? Math.min(2.0, window.devicePixelRatio || 1)
            : Math.min(1.5, window.devicePixelRatio || 1);
    const dpr = Math.max(0.65, Math.min(2.0, baseDpr * scale));
    const root = document.documentElement;
    const vw = root.clientWidth || window.innerWidth;
    const vh = root.clientHeight || window.innerHeight;
    if (!vw || !vh) return;
    if (vw === this.vw && vh === this.vh && this.canvas.width === Math.floor(vw * dpr)) return;
    this.vw = vw;
    this.vh = vh;
    // แคชพื้นพร้อมบัฟเฟอร์กัน evict/rebuild บ่อยเวลาเดินหรือขับรถ
    const chunkPx = CHUNK_TILES * TILE_SIZE;
    this.maxChunks = Math.min(72, (Math.ceil(vw / chunkPx) + 4) * (Math.ceil(vh / chunkPx) + 4) + 16);
    this.canvas.width = Math.floor(this.vw * dpr);
    this.canvas.height = Math.floor(this.vh * dpr);
    this.canvas.style.width = `${this.vw}px`;
    this.canvas.style.height = `${this.vh}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.lightCanvas.width = Math.max(1, Math.ceil(this.vw * 0.5));
    this.lightCanvas.height = Math.max(1, Math.ceil(this.vh * 0.5));
    this.bakeVignette();
  }

  public loadWorld(seed: number, preservePlayer = false) {
    this.seed = seed;
    this.terrainChunks.clear();
    clearBuildingCache();
    this.features.reset();

    const prevHp = preservePlayer && this.player ? this.player.hp : 120;
    const prevMaxHp = preservePlayer && this.player ? this.player.maxHp : 120;
    const prevArmor = preservePlayer && this.player ? this.player.armor : 15;

    const w = generateWorld(seed);
    this.tiles = w.tiles;
    this.buildings = w.buildings;
    this.actors = w.actors;
    this.animals = w.animals;
    this.corpses = [];
    this.vehicles = w.vehicles;
    this.pickups = w.pickups;
    this.stations = w.stations;
    this.projectiles = [];
    this.particles = [];
    this.decals = [];
    this.tireTracks = [];
    this.floatTexts = [];
    this.nextActorId = w.nextActorId;
    this.nextAnimalId = w.nextAnimalId;
    this.nextVehicleId = w.nextVehicleId;
    this.nextPickupId = w.nextPickupId;

    const boss = this.actors.find((a) => a.isBoss && a.name !== 'PRIME MINISTER');
    this.bossId = boss ? boss.id : -1;
    this.bossBuildingId = boss?.buildingId ?? -1;

    this.player = {
      id: this.nextActorId++,
      x: w.playerSpawn.x,
      y: w.playerSpawn.y,
      vx: 0,
      vy: 0,
      radius: 11,
      angle: Math.PI / 2,
      hp: prevHp,
      maxHp: prevMaxHp,
      armor: prevArmor,
      speed: 175,
      faction: 'player',
      role: 'citizen',
      isPlayer: true,
      name: this.appearance.name,
      bodyColor: this.appearance.skinColor,
      shirtColor: this.appearance.topColor,
      hatColor: this.appearance.hatColor,
      hairColor: this.appearance.hairColor,
      appearance: { ...this.appearance },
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
      weapon: this.activeWeapon,
      vehicleId: null,
      dead: false,
    };
    this.actors.push(this.player);

    if (!preservePlayer) {
      // Start with ONLY Fists + Pocket Smartphone — scavenge, steal, or buy gear!
      this.cash = 65;
      this.bankCash = 0;
      this.scrap = 6;
      this.timber = 0;
      this.medkits = 1;
      this.grenades = 0;
      this.energy = 100;
      this.reputation = 0;
      this.weaponLevel = 1;
      this.kills = 0;
      this.destroyedProps = 0;
      this.motelRented = false;
      this.safehouseOwned = false;
      this.stats = { str: 5, agi: 5, end: 5, int: 5, cha: 5, lck: 5 };
      this.level = 1;
      this.xp = 0;
      this.xpNext = 100;
      this.dayTime = 0.34;
      this.dayNumber = 1;
      this.ownedWeapons = ['fists'];
      this.activeWeapon = 'fists';
      this.player.weapon = 'fists';
      this.ammo = {
        fists: 999, pipe: 999, bat: 999, katana: 999, taser: 999,
        pistol: 18, shotgun: 0, smg: 0, rifle: 0, flame: 0, molotov: 0, rocket: 0,
        plunger: 999, fish: 999, banana: 999, confetti: 12, freeze: 18, shrink: 12, tesla: 36, dubstep: 8,
      };
      this.initQuests();
    } else {
      this.refreshContracts(true);
    }

    this.activeEncounters = [];
    this.waypoint = null;
    this.meleeCharge = 0;
    this.wasChargeHeld = false;
    this.minigameTarget = null;
    this.wanted = 0;
    this.wantedPhase = 'none';
    this.crimeHeat = 0;
    this.searchTimer = 0;
    this.weather = 'clear';

    this.camX = this.player.x - this.vw / 2;
    this.camY = this.player.y - this.vh / 2;
    this.bakeWorldMap();
    this.pushHud();
  }

  public fastTravelToStop(stopId: string) {
    const stop = METRO_STOPS.find((m) => m.id === stopId);
    if (!stop) return;
    if (this.cash < stop.fare) {
      this.banner(`NEED $${stop.fare} FOR METRO TO ${stop.name.toUpperCase()}`, 2.6);
      return;
    }
    this.cash -= stop.fare;
    if (this.player.vehicleId !== null) {
      const v = this.vehicles.find((veh) => veh.id === this.player.vehicleId);
      if (v) this.exitVehicle(this.player, v);
    }
    this.player.x = stop.tx * TILE_SIZE + 16;
    this.player.y = stop.ty * TILE_SIZE + 16;
    this.camX = this.player.x - this.vw / 2;
    this.camY = this.player.y - this.vh / 2;
    this.mode = 'playing';
    audio.victory();
    this.banner(`METRO ARRIVED: ${stop.name.toUpperCase()}`, 3.6);
    this.saveToSlot(this.activeSlot);
    this.pushHud();
  }

  private initQuests() {
    this.mainQuest = {
      id: 'main_1',
      kind: 'main',
      title: 'Street Hustle',
      desc: 'Earn $300 in cash or crack a safe.',
      type: 'earn',
      progress: 0,
      target: 300,
      rewardCash: 180,
      rewardRep: 15,
      completed: false,
    };
    this.sideQuests = [
      {
        id: 'side_smash',
        kind: 'side',
        title: 'Property Damage',
        desc: 'Break 8 street props or crates.',
        type: 'smash_props',
        progress: 0,
        target: 8,
        rewardCash: 95,
        rewardRep: 8,
        completed: false,
      },
      {
        id: 'side_safe',
        kind: 'side',
        title: 'Crack a Safe',
        desc: 'Enter a building and crack any safe.',
        type: 'loot_safe',
        progress: 0,
        target: 1,
        rewardCash: 160,
        rewardRep: 12,
        completed: false,
      },
    ];
    this.refreshContracts(true);
  }

  public refreshContracts(silent = false) {
    const out: Quest[] = [];
    const safeBld = this.buildings.find((b) => {
      for (let ty = b.ty; ty < b.ty + b.th; ty++) {
        for (let tx = b.tx; tx < b.tx + b.tw; tx++) {
          if (this.tiles[ty]?.[tx]?.prop === 'safe') return true;
        }
      }
      return false;
    }) || this.buildings[1];
    const atmSt = this.stations.find((s) => s.type === 'black_market') || this.stations[0];
    const chopSt = this.stations.find((s) => s.type === 'chop_shop');
    const foundryBld = this.buildings.find((b) => b.name.includes('FOUNDRY')) || this.buildings.find((b) => b.kind === 'warehouse');
    let timberTx = 34;
    let timberTy = 65;
    for (let y = 0; y < WORLD_H; y++) {
      for (let x = 0; x < WORLD_W; x++) {
        if (this.tiles[y]?.[x]?.prop === 'timber_pile' && y < WORLD_H * 0.5) {
          timberTx = x;
          timberTy = y;
          break;
        }
      }
    }
    const courierTarget = this.pickRandom(this.buildings.filter((b) => b.kind !== 'warehouse')) || this.buildings[0];

    const bX = Math.max(220, Math.min((WORLD_W - 8) * TILE_SIZE, this.player.x + (Math.random() < 0.5 ? 1 : -1) * (320 + Math.random() * 540)));
    const bY = Math.max(220, Math.min(Math.floor(WORLD_H * 0.72) * TILE_SIZE, this.player.y + (Math.random() < 0.5 ? 1 : -1) * (280 + Math.random() * 460)));
    const bountyName = this.pickRandom(['VEX', 'ROOK', 'VIPER', 'KRAKEN', 'DUKE', 'RAZOR', 'JAX', 'NOVA']);
    const uid = () => `${Date.now()}_${Math.floor(Math.random() * 9999)}`;

    const whitePool: Quest[] = [
      {
        id: `w_lumber_${uid()}`,
        kind: 'side',
        alignment: 'white',
        title: 'Timberwood Lumberjack',
        desc: 'Chop forest trees & drop 4 logs at Timber Pile.',
        type: 'lumberjack',
        progress: 0,
        target: 4,
        rewardCash: 195,
        rewardRep: 12,
        targetX: timberTx * TILE_SIZE + 16,
        targetY: timberTy * TILE_SIZE + 16,
        completed: false,
      },
      {
        id: `w_factory_${uid()}`,
        kind: 'side',
        alignment: 'white',
        title: 'Foundry Assembly Shift',
        desc: 'Work a press shift at Ironworks Foundry.',
        type: 'factory',
        progress: 0,
        target: 1,
        rewardCash: 175,
        rewardRep: 10,
        targetX: foundryBld ? (foundryBld.tx + foundryBld.tw / 2) * TILE_SIZE : 323 * TILE_SIZE + 16,
        targetY: foundryBld ? (foundryBld.ty + foundryBld.th / 2) * TILE_SIZE : 209 * TILE_SIZE + 16,
        completed: false,
      },
      {
        id: `w_courier_${uid()}`,
        kind: 'side',
        alignment: 'white',
        title: `Express Delivery: ${courierTarget?.name.split(' ')[0] || 'Downtown'}`,
        desc: `Deliver urgent parcel to ${courierTarget?.name || 'Downtown'}.`,
        type: 'delivery',
        progress: 0,
        target: 1,
        rewardCash: 160,
        rewardRep: 10,
        targetX: courierTarget ? courierTarget.doorTx * TILE_SIZE + 16 : Math.floor(WORLD_W * 0.47) * TILE_SIZE,
        targetY: courierTarget ? (courierTarget.doorTy + 1) * TILE_SIZE + 16 : Math.floor(WORLD_H * 0.475) * TILE_SIZE,
        completed: false,
      },
      {
        id: `w_turf_${uid()}`,
        kind: 'side',
        alignment: 'white',
        title: 'Neighborhood Watch',
        desc: 'Stop 3 hostile gang raiders on the streets.',
        type: 'kill_gang',
        progress: 0,
        target: 3,
        rewardCash: 190,
        rewardRep: 14,
        completed: false,
      },
    ];

    const blackPool: Quest[] = [
      {
        id: `b_smuggle_${uid()}`,
        kind: 'side',
        alignment: 'black',
        title: 'Port Contraband Run',
        desc: 'Run hot cargo to the Underground Black Market.',
        type: 'smuggle',
        progress: 0,
        target: 1,
        rewardCash: 270,
        rewardRep: -6,
        targetX: atmSt ? atmSt.x : 140 * TILE_SIZE + 16,
        targetY: atmSt ? atmSt.y : 210 * TILE_SIZE + 16,
        completed: false,
      },
      {
        id: `b_chop_${uid()}`,
        kind: 'side',
        alignment: 'black',
        title: 'Chop-Shop Boost',
        desc: 'Steal any car & drive it to Rusty Chop Shop.',
        type: 'chop_car',
        progress: 0,
        target: 1,
        rewardCash: 290,
        rewardRep: -8,
        targetX: chopSt ? chopSt.x : 122 * TILE_SIZE + 16,
        targetY: chopSt ? chopSt.y : 210 * TILE_SIZE + 16,
        completed: false,
      },
      {
        id: `b_bounty_${uid()}`,
        kind: 'side',
        alignment: 'black',
        title: `Hit Contract: ${bountyName}`,
        desc: 'Locate and eliminate the marked underworld target.',
        type: 'bounty',
        progress: 0,
        target: 1,
        rewardCash: 255,
        rewardRep: -4,
        targetX: bX,
        targetY: bY,
        completed: false,
      },
      {
        id: `b_safe_${uid()}`,
        kind: 'side',
        alignment: 'black',
        title: 'Vault Heist',
        desc: safeBld ? `Crack a safe inside ${safeBld.name}.` : 'Crack any building safe.',
        type: 'loot_safe',
        progress: 0,
        target: 1,
        rewardCash: 235,
        rewardRep: -6,
        targetX: safeBld ? (safeBld.tx + safeBld.tw / 2) * TILE_SIZE : undefined,
        targetY: safeBld ? (safeBld.ty + safeBld.th / 2) * TILE_SIZE : undefined,
        completed: false,
      },
      {
        id: `b_atm_${uid()}`,
        kind: 'side',
        alignment: 'black',
        title: 'ATM Breacher',
        desc: 'Hack or smash open an ATM terminal.',
        type: 'atm_heist',
        progress: 0,
        target: 1,
        rewardCash: 185,
        rewardRep: -5,
        targetX: atmSt ? atmSt.x + 64 : undefined,
        targetY: atmSt ? atmSt.y : undefined,
        completed: false,
      },
      {
        id: `b_smash_${uid()}`,
        kind: 'side',
        alignment: 'black',
        title: 'Wrecking Crew',
        desc: 'Smash 10 crates, fences, or street props.',
        type: 'smash_props',
        progress: 0,
        target: 10,
        rewardCash: 150,
        rewardRep: -4,
        completed: false,
      },
    ];

    const wPick = [...whitePool].sort(() => Math.random() - 0.5).slice(0, 3);
    const bPick = [...blackPool].sort(() => Math.random() - 0.5).slice(0, 3);
    out.push(...wPick, ...bPick);
    this.availableContracts = out;
    if (!silent) {
      this.floatText(this.player.x, this.player.y - 26, 'JOBS & CONTRACTS UPDATED', '#facc15');
      this.pushHud();
    }
  }

  public acceptContract(id: string) {
    const idx = this.availableContracts.findIndex((q) => q.id === id);
    if (idx === -1) return;
    if (this.sideQuests.filter((q) => !q.completed).length >= 5) {
      this.banner('MAX 5 ACTIVE CONTRACTS — FINISH ONE FIRST', 2.6);
      return;
    }
    const q = this.availableContracts.splice(idx, 1)[0];
    if (q.type === 'bounty') {
      const bx = q.targetX ?? this.player.x + 360;
      const by = q.targetY ?? this.player.y + 240;
      const bountyActor: Actor = {
        id: this.nextActorId++,
        x: bx,
        y: by,
        vx: 0,
        vy: 0,
        radius: 12,
        angle: 0,
        hp: 155,
        maxHp: 155,
        armor: 25,
        speed: 118,
        faction: 'gang',
        role: 'gang',
        isPlayer: false,
        isBounty: true,
        name: q.title.replace('Bounty: ', ''),
        personality: 'brave',
        bodyColor: '#e0ac69',
        shirtColor: '#7f1d1d',
        hatColor: '#facc15',
        hairColor: '#111827',
        walkPhase: 0,
        swingTimer: 0,
        hurtTimer: 0,
        fireCooldown: 0.65,
        meleeCooldown: 0,
        dashTimer: 0,
        dashCooldown: 0,
        aiState: 'wander',
        aiTimer: 2,
        homeX: bx,
        homeY: by,
        workX: bx,
        workY: by,
        hostileToPlayer: false,
        weapon: 'smg',
        vehicleId: null,
        dead: false,
      };
      this.actors.push(bountyActor);
      q.targetActorId = bountyActor.id;
    }
    this.sideQuests.push(q);
    this.banner(`CONTRACT ACCEPTED: ${q.title.toUpperCase()}`, 3.4);
    audio.pickup(true);
    if (this.availableContracts.length === 0) this.refreshContracts(true);
    this.pushHud();
  }

  public setAppearance(app: CharacterAppearance) {
    this.appearance = { ...app };
    if (this.player) {
      this.player.appearance = { ...app };
      this.player.name = app.name;
      this.player.bodyColor = app.skinColor;
      this.player.shirtColor = app.topColor;
    }
  }

  public startNewGame(slot = this.activeSlot) {
    this.activeSlot = slot;
    this.seed = Math.floor(Math.random() * 899999) + 100000;
    this.loadWorld(this.seed, false);
    this.mode = 'playing';
    this.banner(`WELCOME TO ROGUE STREETS — ${GAME_VERSION} MEGA WORLD`);
    this.saveToSlot(slot);
    this.pushHud();
  }

  public resumeGame() {
    this.mode = 'playing';
    this.pushHud();
  }

  public setMode(mode: HudSnapshot['mode']) {
    if (mode === 'paused' || mode === 'title') {
      this.saveNow();
    }
    this.mode = mode;
    this.pushHud();
  }

  public saveNow() {
    if (!this.player || this.player.dead) return;
    if (this.mode === 'title' || this.mode === 'customizer' || this.mode === 'saves' || this.mode === 'gameover') return;
    this.saveToSlot(this.activeSlot);
  }

  public getSaveSlotsMeta(): SaveSlotMeta[] {
    const out: SaveSlotMeta[] = [];
    for (let i = 1; i <= 3; i++) {
      try {
        const raw = localStorage.getItem(`${META_PREFIX}${i}`);
        if (raw) {
          out.push(JSON.parse(raw) as SaveSlotMeta);
          continue;
        }
      } catch {
        // ignore bad meta
      }
      out.push({
        slot: i,
        empty: true,
        name: 'EMPTY SLOT',
        day: 1,
        cash: 0,
        district: '-',
        repLabel: '-',
        weaponLevel: 1,
        seed: 0,
        updatedAt: 0,
      });
    }
    return out;
  }

  public saveToSlot(slot = this.activeSlot): boolean {
    try {
      const tx = Math.max(0, Math.min(WORLD_W - 1, Math.floor(this.player.x / TILE_SIZE)));
      const ty = Math.max(0, Math.min(WORLD_H - 1, Math.floor(this.player.y / TILE_SIZE)));
      const district = DISTRICT_NAMES[this.tiles[ty][tx].district] ?? 'METRO CITY';
      const payload = {
        seed: this.seed,
        px: this.player.x,
        py: this.player.y,
        pAngle: this.player.angle,
        hp: this.player.hp,
        maxHp: this.player.maxHp,
        armor: this.player.armor,
        cash: this.cash,
        bankCash: this.bankCash,
        motelRented: this.motelRented,
        safehouseOwned: this.safehouseOwned,
        scrap: this.scrap,
        timber: this.timber,
        medkits: this.medkits,
        grenades: this.grenades,
        reputation: this.reputation,
        weaponLevel: this.weaponLevel,
        kills: this.kills,
        destroyedProps: this.destroyedProps,
        ownedWeapons: this.ownedWeapons,
        activeWeapon: this.activeWeapon,
        ammo: this.ammo,
        stats: this.stats,
        level: this.level,
        xp: this.xp,
        xpNext: this.xpNext,
        dayTime: this.dayTime,
        dayNumber: this.dayNumber,
        appearance: this.appearance,
        mainQuest: this.mainQuest,
        sideQuests: this.sideQuests,
        fogHex: this.exportFogHex(),
        features: this.features.serialize(),
      };
      const meta: SaveSlotMeta = {
        slot,
        empty: false,
        name: this.appearance.name || 'DRIFTER',
        day: this.dayNumber,
        cash: Math.floor(this.cash),
        district,
        repLabel: this.repLabel(),
        weaponLevel: this.weaponLevel,
        seed: this.seed,
        updatedAt: Date.now(),
      };
      localStorage.setItem(`${SAVE_PREFIX}${slot}`, JSON.stringify(payload));
      localStorage.setItem(`${META_PREFIX}${slot}`, JSON.stringify(meta));
      this.activeSlot = slot;
      return true;
    } catch {
      return false;
    }
  }

  public loadFromSlot(slot: number): boolean {
    try {
      const raw = localStorage.getItem(`${SAVE_PREFIX}${slot}`);
      if (!raw) return false;
      const d = JSON.parse(raw);
      this.activeSlot = slot;
      if (d.appearance) this.appearance = { ...DEFAULT_APPEARANCE, ...d.appearance };
      this.loadWorld(d.seed || this.seed, false);
      if (typeof d.px === 'number' && typeof d.py === 'number') {
        const cx = Math.max(64, Math.min(WORLD_W * TILE_SIZE - 64, d.px));
        const cy = Math.max(64, Math.min(WORLD_H * TILE_SIZE - 64, d.py));
        const t = this.tileAtWorld(cx, cy);
        if (t && !t.solid && t.ground !== 'water') {
          this.player.x = cx;
          this.player.y = cy;
        }
      }
      if (typeof d.pAngle === 'number') this.player.angle = d.pAngle;
      this.player.maxHp = d.maxHp ?? 120;
      this.player.hp = Math.min(this.player.maxHp, d.hp ?? 120);
      this.player.armor = d.armor ?? 10;
      this.cash = d.cash ?? 65;
      this.bankCash = d.bankCash ?? 0;
      this.motelRented = d.motelRented ?? false;
      this.safehouseOwned = d.safehouseOwned ?? false;
      this.scrap = d.scrap ?? 6;
      this.timber = d.timber ?? 0;
      this.medkits = d.medkits ?? 1;
      this.grenades = d.grenades ?? 0;
      this.reputation = d.reputation ?? 0;
      this.weaponLevel = d.weaponLevel ?? 1;
      this.kills = d.kills ?? 0;
      this.destroyedProps = d.destroyedProps ?? 0;
      if (Array.isArray(d.ownedWeapons)) this.ownedWeapons = d.ownedWeapons;
      if (d.activeWeapon && WEAPONS[d.activeWeapon as WeaponId]) {
        this.activeWeapon = d.activeWeapon;
        this.player.weapon = d.activeWeapon;
      }
      if (d.ammo) this.ammo = { ...this.ammo, ...d.ammo };
      if (d.stats) this.stats = { ...this.stats, ...d.stats };
      this.level = d.level ?? 1;
      this.xp = d.xp ?? 0;
      this.xpNext = d.xpNext ?? 100;
      this.dayTime = d.dayTime ?? 0.34;
      this.dayNumber = d.dayNumber ?? 1;
      if (d.mainQuest) this.mainQuest = d.mainQuest;
      if (Array.isArray(d.sideQuests)) this.sideQuests = d.sideQuests;
      this.importFogHex(d.fogHex);
      this.revealFogAroundPlayer();
      this.features.restore(d.features);
      this.camX = this.player.x - this.vw / 2;
      this.camY = this.player.y - this.vh / 2;
      this.mode = 'playing';
      this.banner(`RESUMED AT EXACT SPOT — SLOT ${slot}`);
      this.pushHud();
      return true;
    } catch {
      return false;
    }
  }

  public deleteSlot(slot: number) {
    localStorage.removeItem(`${SAVE_PREFIX}${slot}`);
    localStorage.removeItem(`${META_PREFIX}${slot}`);
    this.pushHud();
  }

  private repLabel(): string {
    if (this.reputation >= 45) return 'LEGEND';
    if (this.reputation >= 20) return 'HERO';
    if (this.reputation <= -45) return 'MENACE';
    if (this.reputation <= -20) return 'OUTLAW';
    return 'NEUTRAL';
  }

  private gainXp(amount: number) {
    this.xp += amount;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = Math.floor(this.xpNext * 1.25 + 40);
      this.player.maxHp += 10;
      this.player.hp = this.player.maxHp;
      this.floatText(this.player.x, this.player.y - 36, `LEVEL ${this.level}!`, '#facc15');
      audio.skill();
    }
  }

  private trainStat(stat: keyof CharacterStats, amount: number) {
    const prev = Math.floor(this.stats[stat]);
    this.stats[stat] = +(this.stats[stat] + amount).toFixed(2);
    if (Math.floor(this.stats[stat]) > prev) {
      if (stat === 'end') this.player.maxHp += 6;
      this.floatText(this.player.x, this.player.y - 34, `+1 ${stat.toUpperCase()}`, '#38bdf8');
      this.gainXp(20);
    }
  }

  private banner(msg: string, sec = 3.8) {
    this.eventBanner = msg;
    this.eventBannerTimer = sec;
  }

  private floatText(x: number, y: number, text: string, color: string) {
    this.floatTexts.push({ x, y, vy: -34, text, color, life: 1.0, maxLife: 1.0 });
    if (this.floatTexts.length > 36) this.floatTexts.shift();
  }

  private spawnParticles(x: number, y: number, color: string, count: number, speed = 110, smoke = false) {
    const preset = GRAPHICS_PRESETS[this.settings.quality] ?? GRAPHICS_PRESETS.med;
    const cap = preset.particleCap;
    const scaledCount =
      this.settings.quality === 'potato'
        ? 1
        : this.settings.quality === 'low'
          ? Math.max(1, Math.ceil(count * 0.5))
          : this.settings.quality === 'ultra'
            ? Math.ceil(count * 1.35)
            : count;
    for (let i = 0; i < scaledCount; i++) {
      if (this.particles.length >= cap) this.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        z: 4 + Math.random() * 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 45 + Math.random() * 65,
        size: smoke ? 5 + Math.random() * 5 : 2 + Math.random() * 3,
        color,
        life: smoke ? 0.55 + Math.random() * 0.35 : 0.28 + Math.random() * 0.32,
        maxLife: 0.7,
        gravity: smoke ? -20 : 210,
        isSmoke: smoke,
      });
    }
  }

  private addSpeech(a: Actor, text: string, icon: EmotionIcon = '', dur = 2.6) {
    if (a.speechCooldown && a.speechCooldown > 0 && !icon) return;
    a.speech = text;
    a.speechTimer = dur;
    a.speechCooldown = 5;
    if (icon) {
      a.emotion = icon;
      a.emotionTimer = dur + 0.5;
    }
  }

  private pickRandom<T>(arr: readonly T[]): T {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  private tileAtWorld(wx: number, wy: number): Tile | null {
    const tx = Math.floor(wx / TILE_SIZE);
    const ty = Math.floor(wy / TILE_SIZE);
    if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return null;
    return this.tiles[ty][tx];
  }

  private isSolidAt(wx: number, wy: number, ignoreActor?: boolean, allowWater = false): boolean {
    const t = this.tileAtWorld(wx, wy);
    if (!t) return true;
    if (t.ground === 'water' && !allowWater) return true;
    if (t.solid) return true;
    if (!ignoreActor) return false;
    return false;
  }

  private exportFogHex(): string {
    let out = '';
    for (let i = 0; i < this.fogCells.length; i += 4) {
      const nib = (this.fogCells[i] ? 1 : 0) | (this.fogCells[i + 1] ? 2 : 0) | (this.fogCells[i + 2] ? 4 : 0) | (this.fogCells[i + 3] ? 8 : 0);
      out += nib.toString(16);
    }
    return out;
  }

  private importFogHex(hex: unknown) {
    this.fogCells.fill(0);
    if (typeof hex !== 'string' || hex.length === 0) return;
    for (let i = 0; i < hex.length && i * 4 < this.fogCells.length; i++) {
      const nib = parseInt(hex[i], 16) || 0;
      if (nib & 1) this.fogCells[i * 4] = 1;
      if ((nib & 2) && i * 4 + 1 < this.fogCells.length) this.fogCells[i * 4 + 1] = 1;
      if ((nib & 4) && i * 4 + 2 < this.fogCells.length) this.fogCells[i * 4 + 2] = 1;
      if ((nib & 8) && i * 4 + 3 < this.fogCells.length) this.fogCells[i * 4 + 3] = 1;
    }
  }

  private revealFogAroundPlayer() {
    const cx = Math.floor(this.player.x / TILE_SIZE / FOG_CONFIG.cellTiles);
    const cy = Math.floor(this.player.y / TILE_SIZE / FOG_CONFIG.cellTiles);
    const r = FOG_CONFIG.revealRadiusCells;
    for (let dy = -r; dy <= r; dy++) {
      const ny = cy + dy;
      if (ny < 0 || ny >= FOG_CONFIG.rows) continue;
      for (let dx = -r; dx <= r; dx++) {
        const nx = cx + dx;
        if (nx < 0 || nx >= FOG_CONFIG.cols) continue;
        this.fogCells[ny * FOG_CONFIG.cols + nx] = 1;
      }
    }
  }

  public step(dt: number) {
    dt = Math.min(0.045, dt);
    this.time += dt;

    // FPS tracking
    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.fpsValue = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    // Gentle camera pan on title screen so the live city breathes behind UI
    if (this.mode === 'title' || this.mode === 'customizer' || this.mode === 'saves') {
      this.dayTime = (this.dayTime + dt * 0.004) % 1;
      const targetX = this.player.x + Math.sin(this.time * 0.18) * 180 - this.vw / 2;
      const targetY = this.player.y + Math.cos(this.time * 0.14) * 110 - this.vh / 2;
      this.camX += (targetX - this.camX) * dt * 2;
      this.camY += (targetY - this.camY) * dt * 2;
      this.updateVehicles(dt, false);
      this.updateRoofs(dt);
      return;
    }

    if (this.mode !== 'playing') return;

    // Brief crunchy hitstop freeze frames on hard crashes / heavy prop smashes
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    // Day/night & dynamic weather
    this.dayTime += dt * 0.0055;
    if (this.dayTime >= 1) {
      this.dayTime -= 1;
      this.dayNumber++;
      this.saveToSlot(this.activeSlot);
    }
    this.updateWeather(dt);

    // Sample inputs
    const inp = this.input.sample(this.camX, this.camY);

    if (this.eventBannerTimer > 0) {
      this.eventBannerTimer -= dt;
      if (this.eventBannerTimer <= 0) this.eventBanner = null;
    }
    if (this.skillCd > 0) this.skillCd = Math.max(0, this.skillCd - dt);
    if (this.thunderFlash > 0) this.thunderFlash = Math.max(0, this.thunderFlash - dt * 2.5);

    this.rebuildSpatialGrids();
    this.updateTileCooldowns(dt);
    this.updatePlayer(dt, inp);
    this.updateVehicles(dt, true, inp);
    this.updateActors(dt);
    this.updateAnimals(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);
    this.updateWantedAndWitnesses(dt);
    this.updateRandomEvents(dt);
    this.updateWorkAndDeliveries(dt);
    this.updateRoofs(dt);
    this.features.update(dt);
    this.contextTimer -= dt;
    if (this.contextTimer <= 0) {
      this.contextTimer = 0.08; // 12 Hz throttle instead of 60 Hz
      this.updateContextAction();
    }

    // Auto-save every 12s to preserve exact spot & inventory
    this.autoSaveTimer -= dt;
    if (this.autoSaveTimer <= 0) {
      this.autoSaveTimer = 12;
      this.saveToSlot(this.activeSlot);
    }

    // Smooth camera follow
    const lookX = this.player.vehicleId ? Math.cos(this.player.angle) * 55 : 0;
    const lookY = this.player.vehicleId ? Math.sin(this.player.angle) * 55 : 0;
    const desiredX = this.player.x + lookX - this.vw / 2;
    const desiredY = this.player.y + lookY - this.vh / 2;
    this.camX += (desiredX - this.camX) * Math.min(1, dt * 8);
    this.camY += (desiredY - this.camY) * Math.min(1, dt * 8);
    this.camX = Math.max(0, Math.min(WORLD_W * TILE_SIZE - this.vw, this.camX));
    this.camY = Math.max(0, Math.min(WORLD_H * TILE_SIZE - this.vh, this.camY));
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 24);

    // Push throttled HUD updates
    this.hudTimer -= dt;
    if (this.hudTimer <= 0) {
      this.hudTimer = 0.08;
      this.pushHud();
    }
  }

  private updateWeather(dt: number) {
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = 65 + Math.random() * 75;
      const roll = Math.random();
      this.weather = roll < 0.56 ? 'clear' : roll < 0.78 ? 'rain' : roll < 0.9 ? 'fog' : 'storm';
    }
    const rainLevel = this.weather === 'storm' ? 1 : this.weather === 'rain' ? 0.55 : 0;
    audio.setRainLevel(rainLevel);
    if (this.weather === 'storm' && Math.random() < dt * 0.09) {
      this.thunderFlash = 0.65;
      audio.thunder();
    }
  }

  private updateTileCooldowns(dt: number) {
    // Throttle 33×33 tile sweep from 60 Hz to 5 Hz (12× less CPU work)
    this.tileCooldownTimer += dt;
    if (this.tileCooldownTimer < 0.2) return;
    const stepDt = this.tileCooldownTimer;
    this.tileCooldownTimer = 0;
    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor(this.player.y / TILE_SIZE);
    for (let dy = -16; dy <= 16; dy++) {
      for (let dx = -16; dx <= 16; dx++) {
        const t = this.tiles[pty + dy]?.[ptx + dx];
        if (!t) continue;
        if (t.lootCooldown && t.lootCooldown > 0) t.lootCooldown = Math.max(0, t.lootCooldown - stepDt);
        if (t.burning && t.burning > 0) {
          t.burning = Math.max(0, t.burning - stepDt);
          if (Math.random() < stepDt * 2.2) {
            this.spawnParticles((ptx + dx) * TILE_SIZE + 16, (pty + dy) * TILE_SIZE + 16, '#fb923c', 1, 40, true);
          }
        }
      }
    }
  }

  private updateRoofs(dt: number) {
    const pt = this.tileAtWorld(this.player.x, this.player.y);
    const insideId = this.player.vehicleId === null ? pt?.buildingId ?? -1 : -1;
    let bName: string | null = null;
    const pxPlayer = this.player.x;
    const pyPlayer = this.player.y;
    const fadeStep = Math.min(1, dt * 8.5);
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      const px = b.tx * TILE_SIZE;
      const py = b.ty * TILE_SIZE;
      const pw = b.tw * TILE_SIZE;
      const ph = b.th * TILE_SIZE;
      // Skip distant already-settled buildings every frame
      if (
        b.id !== insideId &&
        b.roofAlpha >= 0.99 &&
        (px > pxPlayer + 520 || px + pw < pxPlayer - 520 || py > pyPlayer + 520 || py + ph < pyPlayer - 520)
      ) {
        continue;
      }
      const roofLift = b.th >= 10 ? 54 : b.th >= 8 ? 48 : b.tw >= 7 ? 42 : 34;
      const behindOverhang =
        this.player.vehicleId === null &&
        pxPlayer >= px - 10 &&
        pxPlayer <= px + pw + 10 &&
        pyPlayer >= py - roofLift - 12 &&
        pyPlayer <= py + 6;
      const target = b.id === insideId ? 0 : behindOverhang ? 0.28 : 1;
      b.roofAlpha += (target - b.roofAlpha) * fadeStep;
      if (Math.abs(target - b.roofAlpha) < 0.02) b.roofAlpha = target;
      if (b.id === insideId) bName = b.name;
    }
    this.currentBuildingName = bName;
  }

  private updatePlayer(dt: number, inp: ReturnType<InputManager['sample']>) {
    const p = this.player;
    if (p.dead) return;

    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.meleeCooldown = Math.max(0, p.meleeCooldown - dt);
    p.swingTimer = Math.max(0, p.swingTimer - dt);
    p.punchTimer = Math.max(0, (p.punchTimer ?? 0) - dt);
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    this.energy = Math.min(100, this.energy + dt * (14 + this.stats.end * 0.4));

    // Airborne tumbling after high-speed windshield ejection!
    if (p.ejectTimer && p.ejectTimer > 0) {
      this.tickEjectedActor(p, dt);
      return;
    }
    if (p.stunTimer && p.stunTimer > 0) {
      p.stunTimer = Math.max(0, p.stunTimer - dt);
      return;
    }

    // Weapon selection / cycling
    if (inp.weaponCycle !== 0) {
      const idx = this.ownedWeapons.indexOf(this.activeWeapon);
      const next = (idx + inp.weaponCycle + this.ownedWeapons.length) % this.ownedWeapons.length;
      this.activeWeapon = this.ownedWeapons[next];
      p.weapon = this.activeWeapon;
    }
    if (inp.selectWeaponIdx >= 0 && inp.selectWeaponIdx < this.ownedWeapons.length) {
      this.activeWeapon = this.ownedWeapons[inp.selectWeaponIdx];
      p.weapon = this.activeWeapon;
    }

    // Heal / Craft / Skill
    if (inp.healPressed && this.medkits > 0 && p.hp < p.maxHp) {
      this.medkits--;
      p.hp = Math.min(p.maxHp, p.hp + 55);
      this.floatText(p.x, p.y - 26, '+55 HP', '#22c55e');
      audio.heal();
    }
    if (inp.craftPressed) {
      this.openCraft();
    }
    if (inp.skillPressed && this.skillCd <= 0) {
      this.skillCd = this.skillMaxCd;
      p.hp = Math.min(p.maxHp, p.hp + 20);
      p.armor = Math.min(100, p.armor + 25);
      this.energy = 100;
      p.buffTimer = 8;
      this.floatText(p.x, p.y - 30, 'ADRENALINE!', '#facc15');
      this.spawnParticles(p.x, p.y, '#facc15', 14, 150);
      audio.skill();
    }

    // Context interact button (E or mobile context button)
    if (inp.usePressed) {
      this.handleContextInteract();
    }

    if (p.vehicleId !== null) {
      // Driving handled inside updateVehicles
      const v = this.vehicles.find((veh) => veh.id === p.vehicleId);
      if (v) {
        p.x = v.x;
        p.y = v.y;
        p.angle = v.angle;
      }
      return;
    }

    // On-foot movement
    const agiBonus = 1 + Math.min(0.45, (this.stats.agi - 5) * 0.02);
    const buffMult = p.buffTimer && p.buffTimer > 0 ? 1.25 : 1;
    if (p.buffTimer && p.buffTimer > 0) p.buffTimer -= dt;
    let spd = p.speed * agiBonus * buffMult * this.features.speedMult();

    if (inp.dashPressed && p.dashCooldown <= 0 && this.energy >= 24) {
      this.energy -= 24;
      p.dashTimer = 0.22;
      p.dashCooldown = 0.65;
      audio.dash();
      this.trainStat('agi', 0.08);
    }
    if (p.dashTimer > 0) spd *= 2.4;

    const underfoot = this.tileAtWorld(p.x, p.y);
    const inPoolWater = underfoot?.ground === 'pool_water';
    const inDeepWater = underfoot?.ground === 'water';
    if (inDeepWater && !this.swimming) {
      audio.splash(0.7);
      this.spawnParticles(p.x, p.y + 4, '#e0f2fe', 10, 95);
    }
    this.swimming = Boolean(inDeepWater);
    if (inDeepWater) {
      spd *= WATER_CONFIG.swimSpeedMult;
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
        this.energy = Math.max(0, this.energy - WATER_CONFIG.swimStaminaDrain * dt);
      }
      this.breath = Math.max(0, this.breath - dt);
      if (this.breath <= 0) {
        this.drownTickTimer -= dt;
        if (this.drownTickTimer <= 0) {
          this.drownTickTimer = 0.5;
          p.hp = Math.max(1, p.hp - WATER_CONFIG.drownDps * 0.5);
          this.floatText(p.x, p.y - 26, 'OUT OF BREATH!', '#38bdf8');
          audio.hurt();
        }
      }
    } else {
      this.breath = Math.min(WATER_CONFIG.breathMaxSec, this.breath + dt * WATER_CONFIG.breathRecoverMult);
      if (inPoolWater) spd *= WATER_CONFIG.shallowSpeedMult;
    }

    if (this.draggingCorpse) {
      spd *= COMBAT_CONFIG.corpseDragSpeedMult;
    }

    // Throttled coarse Fog of War reveal (~2 Hz)
    this.fogTimer -= dt;
    if (this.fogTimer <= 0) {
      this.fogTimer = 0.45;
      this.revealFogAroundPlayer();
    }

    p.vx = inp.moveX * spd;
    p.vy = inp.moveY * spd;
    this.moveActorWithCollision(p, dt);

    if (this.draggingCorpse) {
      const bx = p.x - Math.cos(p.angle) * 20;
      const by = p.y - Math.sin(p.angle) * 20;
      this.draggingCorpse.x += (bx - this.draggingCorpse.x) * Math.min(1, dt * 11);
      this.draggingCorpse.y += (by - this.draggingCorpse.y) * Math.min(1, dt * 11);
      this.draggingCorpse.angle = p.angle;
    }

    if (Math.hypot(p.vx, p.vy) > 10) {
      p.walkPhase += dt * (p.dashTimer > 0 ? 22 : inDeepWater ? 7 : inPoolWater ? 8 : 12);
      if (inPoolWater || inDeepWater) {
        this.waterRippleTimer -= dt;
        if (this.waterRippleTimer <= 0) {
          this.waterRippleTimer = 0.22;
          this.spawnParticles(p.x, p.y + 6, '#bae6fd', inDeepWater ? 3 : 2, inDeepWater ? 45 : 32, true);
        }
      }
    }

    // Active melee charge aim tracking (keep facing target while charging or aiming)
    const wDef = WEAPONS[this.activeWeapon];
    const isMeleeWeapon = wDef.speed === 0;
    const meleeId: WeaponId =
      this.activeWeapon === 'katana' || this.activeWeapon === 'bat' || this.activeWeapon === 'pipe'
        ? this.activeWeapon
        : 'fists';
    const holdingPrimaryMelee = isMeleeWeapon && Boolean(inp.mouseDownHeld || inp.aimStickHeld);
    const holdingMelee = Boolean(inp.chargeHeld || holdingPrimaryMelee);

    // Aiming angle with combat aim-lock so walking never hijacks shot/melee direction
    this.aimLockTimer = Math.max(0, this.aimLockTimer - dt);
    if (inp.aimActive || inp.releaseFirePressed) {
      p.angle = Math.atan2(inp.aimY, inp.aimX);
      this.aimLockTimer = 0.36;
    } else if ((inp.fireHeld || holdingPrimaryMelee) && inp.mouseActive) {
      p.angle = Math.atan2(inp.mouseWorldY - p.y, inp.mouseWorldX - p.x);
      this.aimLockTimer = 0.36;
    } else if (inp.mouseActive && this.aimLockTimer <= 0) {
      p.angle = Math.atan2(inp.mouseWorldY - p.y, inp.mouseWorldX - p.x);
    } else if (Math.hypot(inp.moveX, inp.moveY) > 0.2 && this.aimLockTimer <= 0) {
      p.angle = Math.atan2(inp.moveY, inp.moveX);
    }

    // Open nearby door automatically when walking through it
    const curTile = this.tileAtWorld(p.x, p.y);
    if (curTile && curTile.prop === 'door' && !curTile.isDoorOpen) {
      curTile.isDoorOpen = true;
      audio.door();
    }

    // Physics Dash-Lunge movement + mid-lunge impact sweep (Streets of Rogue 2 style!)
    if (p.lungeTimer && p.lungeTimer > 0) {
      p.lungeTimer = Math.max(0, p.lungeTimer - dt);
      const lvx = p.lungeVx ?? 0;
      const lvy = p.lungeVy ?? 0;
      const lx = p.x + lvx * dt;
      const ly = p.y + lvy * dt;
      const hitT = this.tileAtWorld(lx, ly);
      if (hitT && hitT.solid) {
        const htx = Math.floor(lx / TILE_SIZE);
        const hty = Math.floor(ly / TILE_SIZE);
        if (p.lungeWallBreak) {
          this.damageTile(htx, hty, (p.lungeDmg ?? 50) * 1.9, true);
          this.shake = Math.min(14, this.shake + 4);
        }
        if (!hitT.solid) {
          p.x = lx;
          p.y = ly;
        } else {
          p.lungeTimer = 0;
        }
      } else {
        p.x = Math.max(24, Math.min(WORLD_W * TILE_SIZE - 24, lx));
        p.y = Math.max(24, Math.min(WORLD_H * TILE_SIZE - 24, ly));
      }
      const hitR = (p.lungeReach ?? 38) * 0.65;
      const dmg = p.lungeDmg ?? 45;
      const hitSet = (p.lungeHitSet ??= new Set<number>());
      for (const target of this.actors) {
        if (target.id === p.id || target.dead || target.vehicleId !== null || hitSet.has(target.id)) continue;
        if (Math.hypot(target.x - p.x, target.y - p.y) <= hitR + target.radius) {
          hitSet.add(target.id);
          this.damageActor(target, dmg, p);
          const kbAng = Math.atan2(target.y - p.y, target.x - p.x);
          const kbPower = 410 + (p.chargeRatio ?? 0.5) * 220;
          target.knockVx = Math.cos(kbAng) * kbPower;
          target.knockVy = Math.sin(kbAng) * kbPower;
          target.knockTimer = 0.42;
          target.knockWallBreak = (p.lungeWallBreak ?? false) || (p.chargeRatio ?? 0) >= 0.48;
          this.trainStat('str', 0.2);
          if (target.faction === 'citizen' || target.faction === 'cop') {
            this.reportCrime(target.x, target.y, target.faction === 'cop' ? 2 : 1);
          }
        }
      }
      for (const an of this.animals) {
        if (an.dead) continue;
        if (Math.hypot(an.x - p.x, an.y - p.y) <= hitR + 12) {
          this.damageAnimal(an, dmg, p);
        }
      }
    }

    // Streets of Rogue 1 & 2 Authentic Melee Hold -> Drag Aim -> Release Strike!
    if (holdingMelee) {
      this.aimLockTimer = 0.28;
      this.meleeCharge = Math.min(1, this.meleeCharge + dt * 1.25);
    } else if (this.wasChargeHeld) {
      this.aimLockTimer = 0.36;
      const releaseCharge = this.meleeCharge >= 0.24 ? this.meleeCharge : 0;
      this.performMelee(p, meleeId, releaseCharge);
      this.meleeCharge = 0;
    } else {
      if (inp.meleePressed) {
        this.aimLockTimer = 0.3;
        this.performMelee(p, meleeId, 0);
      }
      this.meleeCharge = Math.max(0, this.meleeCharge - dt * 4);
    }
    p.chargeRatio = this.meleeCharge;
    this.wasChargeHeld = holdingMelee;

    if (inp.bombPressed && this.grenades > 0) {
      this.grenades--;
      this.aimLockTimer = 0.34;
      this.spawnProjectile(p, p.angle, 'molotov', true);
      audio.dash();
    }
    if (this.fireBufferTimer > 0) this.fireBufferTimer = Math.max(0, this.fireBufferTimer - dt);
    if (inp.firePressed || inp.releaseFirePressed) {
      this.fireBufferTimer = COMBAT_CONFIG.fireBufferSec;
    }

    const allowAuto = wDef.fireMode === 'auto' && this.settings.autoFireSmg;
    const triggerNow =
      wDef.fireMode === 'charge'
        ? Boolean(inp.releaseFirePressed || inp.firePressed)
        : allowAuto
          ? Boolean(inp.fireHeld || this.fireBufferTimer > 0)
          : this.fireBufferTimer > 0;

    if (!isMeleeWeapon && triggerNow && p.fireCooldown <= 0) {
      this.aimLockTimer = 0.36;
      this.fireBufferTimer = 0;
      this.fireWeapon(p, this.activeWeapon);
    }
  }

  private performMelee(a: Actor, weaponId: WeaponId, charge = 0) {
    if (a.meleeCooldown > 0 && charge < 0.24) return;
    const w = WEAPONS[weaponId];
    const wantsCharge = charge >= 0.24;
    const hasStamina = !a.isPlayer || this.energy >= 12;
    const isPowerSmash = wantsCharge && hasStamina;
    if (a.isPlayer && isPowerSmash) {
      const staminaCost = Math.min(this.energy, 10 + Math.round(charge * 16));
      this.energy = Math.max(0, this.energy - staminaCost);
    } else if (a.isPlayer && wantsCharge && !hasStamina) {
      this.floatText(a.x, a.y - 20, 'LOW STAMINA', '#94a3b8');
    }

    a.meleeCooldown = isPowerSmash ? 0.36 : 1 / w.fireRate;
    a.swingTimer = isPowerSmash ? 0.26 : 0.14;
    if (weaponId === 'fists') {
      if (a.isPlayer) {
        a.punchHand = this.punchHand;
        this.punchHand = this.punchHand === 0 ? 1 : 0;
      } else {
        a.punchHand = a.punchHand === 0 ? 1 : 0;
      }
      a.punchTimer = isPowerSmash ? 0.24 : 0.14;
    }
    audio.melee();

    const strMult = a.isPlayer ? 1 + (this.stats.str - 5) * 0.06 : 1;
    const lvMult = a.isPlayer ? 1 + (this.weaponLevel - 1) * 0.16 : 1;
    const chargeMult = isPowerSmash ? 1.25 + charge * 1.15 : wantsCharge ? 1.12 : 1;
    const dmg = w.damage * strMult * lvMult * chargeMult;
    const reach = w.range + (isPowerSmash ? (weaponId === 'katana' ? 30 : 22) : 0);
    const hx = a.x + Math.cos(a.angle) * (reach * 0.65);
    const hy = a.y + Math.sin(a.angle) * (reach * 0.65);

    const canWallBreak =
      isPowerSmash &&
      (weaponId === 'pipe' || weaponId === 'bat'
        ? charge >= 0.35
        : weaponId === 'katana'
          ? charge >= 0.55
          : charge >= 0.68 || (a.isPlayer && this.stats.str >= 7));

    if (isPowerSmash && a.isPlayer) {
      // Forward physics dash-lunge along aimed vector!
      const baseLunge = weaponId === 'katana' ? 330 : 270;
      const lungeSpeed = baseLunge + charge * 300;
      a.lungeVx = Math.cos(a.angle) * lungeSpeed;
      a.lungeVy = Math.sin(a.angle) * lungeSpeed;
      a.lungeTimer = weaponId === 'katana' ? 0.17 : 0.15;
      a.lungeDmg = dmg;
      a.lungeReach = reach;
      a.lungeWallBreak = canWallBreak;
      a.lungeHitSet = new Set<number>();
      this.shake = Math.min(14, this.shake + (charge >= 0.8 ? 7 : 5));
      this.spawnParticles(a.x, a.y, '#facc15', 10, 150);
      this.floatText(hx, hy - 18, charge >= 0.85 ? 'MAX LUNGE!' : 'POWER LUNGE!', '#facc15');
    }

    // Hit props / walls / punching bags immediately at point blank
    const t = this.tileAtWorld(hx, hy);
    if (t && t.prop !== 'none') {
      if (t.prop === 'punching_bag' && a.isPlayer) {
        this.trainStat('str', 0.25);
        this.trainStat('end', 0.15);
        this.spawnParticles(hx, hy, '#ef4444', 5, 70);
        this.floatText(hx, hy - 14, '+STR', '#facc15');
        return;
      }
      this.damageTile(Math.floor(hx / TILE_SIZE), Math.floor(hy / TILE_SIZE), dmg * w.wallMult, a.isPlayer);
    }

    // Hit actors (+ Streets of Rogue 2 wall-smashing knockback on charged hits!)
    for (const target of this.actors) {
      if (target.id === a.id || target.dead || target.vehicleId !== null) continue;
      if (Math.hypot(target.x - hx, target.y - hy) <= reach * 0.65 + target.radius) {
        a.lungeHitSet?.add(target.id);
        this.damageActor(target, dmg, a);
        const kbAng = Math.atan2(target.y - a.y, target.x - a.x);
        const kbPower = isPowerSmash ? 320 + charge * 250 : 120;
        target.knockVx = Math.cos(kbAng) * kbPower;
        target.knockVy = Math.sin(kbAng) * kbPower;
        target.knockTimer = isPowerSmash ? 0.4 : 0.14;
        target.knockWallBreak = isPowerSmash && (charge >= 0.45 || weaponId === 'bat' || weaponId === 'pipe');
        if (a.isPlayer) {
          this.trainStat('str', isPowerSmash ? 0.2 : 0.12);
          if (target.faction === 'citizen' || target.faction === 'cop') {
            this.reportCrime(target.x, target.y, target.faction === 'cop' ? 2 : 1);
          }
        }
      }
    }

    // Hit animals
    for (const an of this.animals) {
      if (an.dead) continue;
      if (Math.hypot(an.x - hx, an.y - hy) <= reach * 0.6 + 14) {
        this.damageAnimal(an, dmg, a);
      }
    }
  }

  private fireWeapon(a: Actor, weaponId: WeaponId) {
    const w = WEAPONS[weaponId];
    if (a.isPlayer && w.ammoCost > 0) {
      if ((this.ammo[weaponId] ?? 0) < w.ammoCost) {
        this.floatText(a.x, a.y - 26, 'OUT OF AMMO', '#ef4444');
        a.fireCooldown = 0.25;
        return;
      }
      this.ammo[weaponId] -= w.ammoCost;
    }

    a.fireCooldown = 1 / w.fireRate;
    if (a.isPlayer && this.settings.shake) this.shake = Math.min(10, this.shake + w.recoil);

    // Taser water backfire: standing in water/pool or rain-slicked street zaps the shooter briefly
    if (weaponId === 'taser') {
      const ft = this.tileAtWorld(a.x, a.y);
      const wetGround =
        ft?.ground === 'water' ||
        ft?.ground === 'pool_water' ||
        (this.weather === 'storm' && (ft?.ground === 'road_h' || ft?.ground === 'road_v' || ft?.ground === 'road_x' || ft?.ground === 'sidewalk'));
      if (wetGround) {
        a.stunTimer = Math.max(a.stunTimer || 0, COMBAT_CONFIG.taserWaterSelfStunSec);
        this.damageActor(a, COMBAT_CONFIG.taserWaterSelfDmg);
        this.spawnParticles(a.x, a.y, '#38bdf8', 8, 120);
        this.floatText(a.x, a.y - 26, 'ZAPPED! WET GROUND', '#38bdf8');
      }
    }

    const soundMap: Record<string, Parameters<typeof audio.shoot>[0]> = {
      shotgun: 'shotgun', rocket: 'rocket', smg: 'smg', rifle: 'smg', taser: 'taser', flame: 'flame',
    };
    audio.shoot(soundMap[weaponId] || 'pistol');

    for (let i = 0; i < w.pellets; i++) {
      const ang = a.angle + (Math.random() - 0.5) * w.spread;
      this.spawnProjectile(a, ang, weaponId, false);
    }
    const wOff = WEAPON_OFFSETS[weaponId] ?? WEAPON_OFFSETS.pistol;
    const mCos = Math.cos(a.angle);
    const mSin = Math.sin(a.angle);
    const mx = a.x + mCos * wOff.muzzleDist - mSin * wOff.muzzleLat;
    const my = a.y + mSin * wOff.muzzleDist + mCos * wOff.muzzleLat;
    this.spawnParticles(mx, my, '#fef08a', 3, 90);

    if (a.isPlayer && weaponId !== 'taser') {
      this.reportCrime(a.x, a.y, weaponId === 'rocket' ? 3 : 1);
    }
  }

  private spawnProjectile(owner: Actor, angle: number, weaponId: WeaponId, isGrenade: boolean) {
    const w = WEAPONS[weaponId];
    const wOff = WEAPON_OFFSETS[weaponId] ?? WEAPON_OFFSETS.pistol;
    const lvMult = owner.isPlayer ? 1 + (this.weaponLevel - 1) * 0.16 : 1;
    const speed = isGrenade ? 290 : w.speed;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    this.projectiles.push({
      x: owner.x + cosA * wOff.muzzleDist - sinA * wOff.muzzleLat,
      y: owner.y + sinA * wOff.muzzleDist + cosA * wOff.muzzleLat,
      vx: cosA * speed,
      vy: sinA * speed,
      damage: w.damage * lvMult,
      wallMult: w.wallMult,
      ownerId: owner.id,
      ownerFaction: owner.faction,
      life: Math.max(0.25, w.range / Math.max(120, speed)),
      maxLife: Math.max(0.25, w.range / Math.max(120, speed)),
      radius: w.explosive ? 6 : weaponId === 'flame' ? 7 : 3,
      color: w.color,
      explosive: w.explosive || 0,
      isGrenade,
      isMolotov: weaponId === 'molotov' || isGrenade,
      isFlame: weaponId === 'flame',
      isTaser: weaponId === 'taser',
      stun: w.stun,
    });
  }

  private damageTile(tx: number, ty: number, dmg: number, byPlayer: boolean) {
    const t = this.tiles[ty]?.[tx];
    if (!t || t.prop === 'none' || t.prop === 'rug') return;
    t.hp -= dmg;
    const wx = tx * TILE_SIZE + 16;
    const wy = ty * TILE_SIZE + 16;
    this.spawnParticles(wx, wy, '#cbd5e1', 4, 80);

    if (t.hp <= 0) {
      const prop = t.prop;
      const meta = PROP_META[prop];
      t.prop = 'none';
      t.solid = false;
      t.hp = 0;
      audio.smash(meta.material === 'brick' || meta.material === 'steel');

      if (byPlayer) {
        this.destroyedProps++;
        this.advanceQuest('smash_props', 1);
        this.gainXp(6);
      }

      if (prop === 'tree' || prop === 'pine' || prop === 'birch' || prop === 'autumn_tree' || prop === 'dead_tree') {
        const logs = prop === 'dead_tree' ? 1 : 2;
        if (byPlayer) {
          this.timber += logs;
          this.trainStat('str', 0.16);
          this.advanceQuest('lumberjack', logs);
          this.floatText(wx, wy - 14, `+${logs} TIMBER`, '#d97706');
          audio.pickup();
        }
      }

      if (prop === 'barrel_explosive' || prop === 'fire_barrel') {
        this.explode(wx, wy, 96, 130, byPlayer ? this.player : undefined);
      } else if (prop === 'safe') {
        this.cash += meta.dropCash || 180;
        this.advanceQuest('earn', meta.dropCash || 180);
        this.advanceQuest('loot_safe', 1);
        this.floatText(wx, wy - 12, `+$${meta.dropCash || 180} SAFE!`, '#facc15');
        audio.pickup(true);
        if (byPlayer) this.reportCrime(wx, wy, 2);
      } else if (prop === 'atm') {
        const cashOut = meta.dropCash || 110;
        this.cash += cashOut;
        this.advanceQuest('earn', cashOut);
        this.advanceQuest('atm_heist', 1);
        this.floatText(wx, wy - 12, `+$${cashOut} ATM!`, '#22c55e');
        audio.pickup(true);
        if (byPlayer) this.reportCrime(wx, wy, 2);
      } else if (meta.dropCash || meta.dropScrap) {
        if (meta.dropCash) {
          this.pickups.push({
            id: this.nextPickupId++, x: wx, y: wy, kind: 'cash', amount: meta.dropCash, bobPhase: 0,
          });
        }
        if (meta.dropScrap) {
          this.pickups.push({
            id: this.nextPickupId++, x: wx + 8, y: wy + 6, kind: 'scrap', amount: meta.dropScrap, bobPhase: 1,
          });
        }
      }
      if (meta.material === 'brick' || meta.material === 'wood') {
        t.scorch = Math.min(0.45, t.scorch + 0.18);
        this.invalidateChunkAt(tx, ty);
      }
    }
  }

  private explode(x: number, y: number, radius: number, dmg: number, owner?: Actor) {
    audio.explosion();
    this.shake = Math.min(18, this.shake + 11);
    this.spawnParticles(x, y, '#fb923c', 18, 190);
    this.spawnParticles(x, y, '#334155', 10, 95, true);
    this.decals.push({ x, y, w: radius * 0.9, h: radius * 0.7, angle: Math.random() * 3, color: '#0f172a', alpha: 0.4 });
    if (this.decals.length > 48) this.decals.shift();

    const rTiles = Math.ceil(radius / TILE_SIZE);
    const ctx = Math.floor(x / TILE_SIZE);
    const cty = Math.floor(y / TILE_SIZE);
    for (let dy = -rTiles; dy <= rTiles; dy++) {
      for (let dx = -rTiles; dx <= rTiles; dx++) {
        const tx = ctx + dx;
        const ty = cty + dy;
        const d = Math.hypot(tx * TILE_SIZE + 16 - x, ty * TILE_SIZE + 16 - y);
        if (d <= radius) {
          const t = this.tiles[ty]?.[tx];
          if (t) {
            t.scorch = Math.min(0.7, t.scorch + 0.4);
            this.invalidateChunkAt(tx, ty);
            if (Math.random() < 0.35) t.burning = 6 + Math.random() * 4;
            if (t.prop !== 'none') this.damageTile(tx, ty, dmg * 0.9, owner?.isPlayer ?? false);
          }
        }
      }
    }

    for (const a of this.actors) {
      if (a.dead) continue;
      const d = Math.hypot(a.x - x, a.y - y);
      if (d <= radius + a.radius) {
        this.damageActor(a, dmg * (1 - d / (radius + 25)), owner);
      }
    }
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const d = Math.hypot(v.x - x, v.y - y);
      if (d <= radius + 24) {
        v.hp -= dmg * 1.1;
        if (v.hp <= 0) {
          this.wreckVehicle(v);
        }
      }
    }
    if (owner?.isPlayer) this.reportCrime(x, y, 3);
  }

  private wreckVehicle(v: Vehicle) {
    if (v.destroyed) return;
    v.destroyed = true;
    v.speed = 0;
    if (v.driverId === this.player.id) this.exitVehicle(this.player, v);
    this.spawnParticles(v.x, v.y, '#fb923c', 12, 160);
    if (v.isArmoredLoot) {
      for (let i = 0; i < 3; i++) {
        this.pickups.push({
          id: this.nextPickupId++,
          x: v.x + (Math.random() - 0.5) * 44,
          y: v.y + (Math.random() - 0.5) * 44,
          kind: 'cash',
          amount: 95 + Math.floor(Math.random() * 40),
          bobPhase: i,
        });
      }
      this.pickups.push({ id: this.nextPickupId++, x: v.x + 14, y: v.y - 16, kind: 'scrap', amount: 8, bobPhase: 2 });
      this.banner('ARMORED VAN CRACKED! GRAB THE LOOT!', 4.2);
      audio.pickup(true);
      this.reportCrime(v.x, v.y, 2);
    }
  }

  private damageActor(target: Actor, dmg: number, attacker?: Actor) {
    dmg = this.features.modifyDamage(target, dmg, attacker);
    if (dmg <= 0) return;
    if (target.dead) return;
    const endReduce = target.isPlayer ? Math.max(0.55, 1 - (this.stats.end - 5) * 0.025) : 1;
    let remaining = dmg * endReduce;
    if (target.armor > 0) {
      const absorbed = Math.min(target.armor, remaining * 0.65);
      target.armor -= absorbed;
      remaining -= absorbed;
    }
    target.hp -= remaining;
    target.hurtTimer = 0.14;
    if (target.isPlayer) audio.hurt();

    const gore = this.settings.gore;
    if (gore !== 'off') {
      this.spawnParticles(target.x, target.y, '#ef4444', gore === 'full' ? 6 : gore === 'low' ? 2 : 4, 90);
    }
    if (attacker && target.hp > 0 && !target.isPlayer) {
      if (target.personality === 'coward' && target.faction === 'citizen') {
        target.aiState = 'flee';
        this.addSpeech(target, this.pickRandom(NPC_SPEECH.panic), '!');
      } else {
        target.hostileToPlayer = attacker.isPlayer || target.hostileToPlayer;
        target.aiState = 'attack';
        if (target.faction === 'gang') this.addSpeech(target, this.pickRandom(NPC_SPEECH.gangTaunt), 'angry');
      }
    }

    if (target.hp <= 0) {
      target.dead = true;
      this.features.onKill(target);
      target.hp = 0;
      if (target.isPlayer) {
        this.mode = 'gameover';
        this.saveToSlot(this.activeSlot);
        this.pushHud();
        return;
      }
      if (attacker?.isPlayer) {
        this.kills++;
        this.gainXp(target.isBoss ? 180 : target.isBounty ? 85 : 28);
        if (target.faction === 'gang' || target.isBoss || target.isBounty) this.reputation += target.isBounty ? 8 : 3;
        else if (target.faction === 'citizen' || target.faction === 'cop') this.reputation -= 5;
        this.advanceQuest('kill_gang', target.faction === 'gang' ? 1 : 0);
        if (target.isBounty) {
          this.advanceQuest('bounty', 1);
          this.floatText(target.x, target.y - 24, 'BOUNTY CLAIMED!', '#facc15');
        }
      }
      // Spawn persistent lying corpse & gore blood pool decal (respects gore setting)
      const bloodScale = gore === 'off' ? 0 : gore === 'low' ? 0.55 : gore === 'full' ? 1.35 : 1;
      this.corpses.push({
        x: target.x,
        y: target.y,
        angle: attacker ? Math.atan2(target.y - attacker.y, target.x - attacker.x) : target.angle,
        shirtColor: target.shirtColor,
        skinColor: target.bodyColor,
        hairColor: target.hairColor,
        hatColor: target.hatColor,
        bloodRadius: (target.isBoss ? 22 : 14 + Math.random() * 6) * bloodScale,
      });
      if (this.corpses.length > 90) this.corpses.shift();
      if (gore !== 'off') {
        this.spawnParticles(target.x, target.y, '#991b1b', gore === 'full' ? 14 : gore === 'low' ? 5 : 10, 115);
        this.decals.push({
          x: target.x,
          y: target.y,
          w: (22 + Math.random() * 14) * bloodScale,
          h: (16 + Math.random() * 10) * bloodScale,
          angle: Math.random() * Math.PI,
          color: '#7f1d1d',
          alpha: 0.62,
        });
        if (this.decals.length > 200) this.decals.shift();
      }

      this.pickups.push({
        id: this.nextPickupId++,
        x: target.x,
        y: target.y,
        kind: 'cash',
        amount: target.isBoss ? 450 : target.isRich ? 95 : 28,
        bobPhase: 0,
      });
      // Drop scavengable enemy weapon if player doesn't own it yet!
      if (target.weapon !== 'fists' && (!this.ownedWeapons.includes(target.weapon) || Math.random() < 0.25)) {
        this.pickups.push({
          id: this.nextPickupId++,
          x: target.x - 10,
          y: target.y + 8,
          kind: 'weapon',
          amount: 1,
          weaponId: target.weapon,
          bobPhase: 0.8,
        });
      } else if (Math.random() < 0.35) {
        this.pickups.push({
          id: this.nextPickupId++,
          x: target.x + 10,
          y: target.y,
          kind: Math.random() < 0.5 ? 'ammo' : 'medkit',
          amount: Math.random() < 0.5 ? 10 : 1,
          bobPhase: 1.5,
        });
      }
      if (target.isBoss) {
        this.banner(`${(target.name || 'CRIME LORD').toUpperCase()} DEFEATED — CITY IS YOURS!`, 7);
        audio.victory();
      }
    }
  }

  private damageAnimal(an: Animal, dmg: number, attacker?: Actor) {
    if (an.dead) return;
    an.hp -= dmg;
    an.hurtTimer = 0.14;
    if (this.settings.gore !== 'off') {
      this.spawnParticles(an.x, an.y, '#dc2626', this.settings.gore === 'low' ? 2 : 5, 95);
    }
    if (an.hp > 0) {
      an.state = 'flee';
      an.timer = 4.5;
      if (attacker) an.angle = Math.atan2(an.y - attacker.y, an.x - attacker.x);
      return;
    }
    an.dead = true;
    this.corpses.push({
      x: an.x,
      y: an.y,
      angle: an.angle,
      shirtColor: '#8d5524',
      skinColor: '#8d5524',
      hairColor: '#5c4033',
      hatColor: '',
      bloodRadius: this.settings.gore === 'off' ? 0 : 9,
      isAnimal: true,
      species: an.species,
    });
    if (this.corpses.length > 90) this.corpses.shift();
    this.decals.push({
      x: an.x,
      y: an.y,
      w: 14,
      h: 11,
      angle: Math.random() * Math.PI,
      color: '#7f1d1d',
      alpha: 0.55,
    });
    if (this.decals.length > 200) this.decals.shift();
    if (attacker?.isPlayer) this.gainXp(8);
  }

  private updateAnimals(dt: number) {
    for (const an of this.animals) {
      if (an.dead) continue;
      if (an.hurtTimer > 0) an.hurtTimer -= dt;
      const dp = Math.hypot(this.player.x - an.x, this.player.y - an.y);
      if (dp > 920) continue;

      an.timer -= dt;
      if (dp < 85 && an.species !== 'dog') {
        an.state = 'flee';
        an.angle = Math.atan2(an.y - this.player.y, an.x - this.player.x);
        an.timer = 2.0;
      } else if (an.timer <= 0) {
        if (Math.random() < 0.35) {
          an.state = 'idle';
          an.timer = 1.4 + Math.random() * 2.5;
        } else {
          an.state = 'wander';
          an.angle = Math.random() * Math.PI * 2;
          an.timer = 2.0 + Math.random() * 3.5;
        }
      }

      if (an.state === 'idle') continue;
      const spd = an.state === 'flee' ? an.speed * 1.45 : an.speed * 0.45;
      const nx = an.x + Math.cos(an.angle) * spd * dt;
      const ny = an.y + Math.sin(an.angle) * spd * dt;
      if (!this.isSolidAt(nx, ny)) {
        an.x = nx;
        an.y = ny;
        an.hopPhase += dt * (an.state === 'flee' ? 14 : 7);
      } else {
        an.angle += Math.PI * 0.65;
      }
    }
  }

  private cellKey(wx: number, wy: number): number {
    return ((wx >> 7) << 12) | (wy >> 7);
  }

  private rebuildSpatialGrids() {
    for (let i = 0; i < this.activeActorBuckets.length; i++) this.activeActorBuckets[i].length = 0;
    this.activeActorBuckets.length = 0;
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      if (a.dead || a.vehicleId !== null) continue;
      const k = this.cellKey(a.x | 0, a.y | 0);
      let b = this.actorBuckets.get(k);
      if (!b) {
        b = [];
        this.actorBuckets.set(k, b);
      }
      if (b.length === 0) this.activeActorBuckets.push(b);
      b.push(a);
    }

    for (let i = 0; i < this.activeVehicleBuckets.length; i++) this.activeVehicleBuckets[i].length = 0;
    this.activeVehicleBuckets.length = 0;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.destroyed) continue;
      const k = this.cellKey(v.x | 0, v.y | 0);
      let b = this.vehicleBuckets.get(k);
      if (!b) {
        b = [];
        this.vehicleBuckets.set(k, b);
      }
      if (b.length === 0) this.activeVehicleBuckets.push(b);
      b.push(v);
    }
  }

  private resolveVehicleCollisionsForActor(a: Actor) {
    const cx = (a.x | 0) >> 7;
    const cy = (a.y | 0) >> 7;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const bucket = this.vehicleBuckets.get(((cx + ox) << 12) | (cy + oy));
        if (!bucket || bucket.length === 0) continue;
        for (let i = 0; i < bucket.length; i++) {
          const v = bucket[i];
          if (v.destroyed || v.id === a.vehicleId) continue;
          if (Math.abs(a.x - v.x) > 70 || Math.abs(a.y - v.y) > 70) continue;
          const cos = Math.cos(v.angle);
          const sin = Math.sin(v.angle);
          const dx = a.x - v.x;
          const dy = a.y - v.y;
          const lx = dx * cos + dy * sin;
          const ly = -dx * sin + dy * cos;
          const hl = v.length * 0.48 + a.radius;
          const hw = v.width * 0.48 + a.radius;
          if (Math.abs(lx) < hl && Math.abs(ly) < hw) {
            const oxp = hl - Math.abs(lx);
            const oyp = hw - Math.abs(ly);
            let plx = 0;
            let ply = 0;
            if (oxp < oyp) plx = (lx >= 0 ? 1 : -1) * oxp;
            else ply = (ly >= 0 ? 1 : -1) * oyp;
            const px = a.x + plx * cos - ply * sin;
            const py = a.y + plx * sin + ply * cos;
            if (!this.isSolidAt(px - a.radius * 0.6, py - a.radius * 0.6) && !this.isSolidAt(px + a.radius * 0.6, py + a.radius * 0.6)) {
              a.x = px;
              a.y = py;
            }
          }
        }
      }
    }
  }

  private moveActorWithCollision(a: Actor, dt: number) {
    const allowWater = a.isPlayer && !a.dead;
    const nx = a.x + a.vx * dt;
    if (!this.isSolidAt(nx - a.radius, a.y - a.radius, false, allowWater) && !this.isSolidAt(nx + a.radius, a.y + a.radius, false, allowWater) &&
        !this.isSolidAt(nx - a.radius, a.y + a.radius, false, allowWater) && !this.isSolidAt(nx + a.radius, a.y - a.radius, false, allowWater)) {
      a.x = nx;
    }
    const ny = a.y + a.vy * dt;
    if (!this.isSolidAt(a.x - a.radius, ny - a.radius, false, allowWater) && !this.isSolidAt(a.x + a.radius, ny + a.radius, false, allowWater) &&
        !this.isSolidAt(a.x - a.radius, ny + a.radius, false, allowWater) && !this.isSolidAt(a.x + a.radius, ny - a.radius, false, allowWater)) {
      a.y = ny;
    }

    // Solid oriented-bounding-box collision against nearby vehicles via spatial hash
    this.resolveVehicleCollisionsForActor(a);

    // O(1) amortized actor-to-actor separation via spatial hash (replaces O(N²) full scan!)
    const cx = (a.x | 0) >> 7;
    const cy = (a.y | 0) >> 7;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const bucket = this.actorBuckets.get(((cx + ox) << 12) | (cy + oy));
        if (!bucket || bucket.length === 0) continue;
        for (let i = 0; i < bucket.length; i++) {
          const o = bucket[i];
          if (o.id === a.id || o.dead || o.vehicleId !== null) continue;
          const dx = a.x - o.x;
          const dy = a.y - o.y;
          const minD = a.radius + o.radius - 3;
          if (Math.abs(dx) < minD && Math.abs(dy) < minD) {
            const d = Math.hypot(dx, dy);
            if (d > 0.5 && d < minD) {
              const push = (minD - d) * 0.45;
              const px = a.x + (dx / d) * push;
              const py = a.y + (dy / d) * push;
              if (!this.isSolidAt(px - a.radius * 0.5, py - a.radius * 0.5) && !this.isSolidAt(px + a.radius * 0.5, py + a.radius * 0.5)) {
                a.x = px;
                a.y = py;
              }
            }
          }
        }
      }
    }

    a.x = Math.max(24, Math.min(WORLD_W * TILE_SIZE - 24, a.x));
    a.y = Math.max(24, Math.min(WORLD_H * TILE_SIZE - 24, a.y));
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      let remove = pr.life <= 0;
      const t = this.tileAtWorld(pr.x, pr.y);
      if (t && t.solid && !pr.isGrenade) {
        this.damageTile(Math.floor(pr.x / TILE_SIZE), Math.floor(pr.y / TILE_SIZE), pr.damage * pr.wallMult, pr.ownerFaction === 'player');
        if (pr.isMolotov || pr.isFlame) t.burning = 6;
        remove = true;
      }

      if (!remove) {
        for (const a of this.actors) {
          if (a.dead || a.id === pr.ownerId || a.vehicleId !== null) continue;
          if (pr.ownerFaction !== 'player' && a.faction === pr.ownerFaction) continue;
          if (Math.hypot(a.x - pr.x, a.y - pr.y) <= a.radius + pr.radius) {
            const owner = this.actors.find((o) => o.id === pr.ownerId);
            this.damageActor(a, pr.damage, owner);
            if (pr.stun) {
              a.stunTimer = pr.stun * (a.isBoss ? COMBAT_CONFIG.taserBossStunMult : 1);
            }
            if (pr.isFlame || pr.isMolotov) a.burnTimer = 3.5;
            remove = true;
            break;
          }
        }
      }

      if (!remove) {
        for (const v of this.vehicles) {
          if (v.destroyed || v.driverId === pr.ownerId) continue;
          if (!v.isArmoredLoot && pr.ownerFaction !== 'player') continue;
          if (Math.hypot(v.x - pr.x, v.y - pr.y) <= v.width * 0.62 + pr.radius) {
            v.hp -= pr.damage * (v.isArmoredLoot ? 0.9 : 0.6);
            this.spawnParticles(pr.x, pr.y, '#fbbf24', 3, 70);
            if (v.hp <= 0) this.wreckVehicle(v);
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        if (pr.explosive > 0) {
          const owner = this.actors.find((o) => o.id === pr.ownerId);
          this.explode(pr.x, pr.y, pr.explosive, pr.damage, owner);
        }
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateVehicles(dt: number, activePlay: boolean, inp?: ReturnType<InputManager['sample']>) {
    this.vehicleFrame++;
    const frameDt = dt;
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      // รถไกลจอ: อัปเดตสลับเฟรม โดยชดเชยเวลาให้ความเร็วเท่าเดิม
      let dt = frameDt;
      if (
        v.driverId !== this.player.id &&
        (Math.abs(v.x - this.player.x) > FAR_VEHICLE_DIST || Math.abs(v.y - this.player.y) > FAR_VEHICLE_DIST)
      ) {
        if ((this.vehicleFrame + v.id) % FAR_VEHICLE_STEP !== 0) continue;
        dt = frameDt * FAR_VEHICLE_STEP;
      }
      if (v.honkCooldown && v.honkCooldown > 0) v.honkCooldown -= dt;

      // Player driving (supports both joystick/WASD AND dedicated mobile steering/gas/horn buttons!)
      if (activePlay && inp && v.driverId === this.player.id) {
        let throttle = -inp.moveY;
        if (inp.driveGasHeld) throttle = 1;
        let steer = inp.moveX;
        if (inp.driveSteerLeft) steer = -1;
        else if (inp.driveSteerRight) steer = 1;

        if (inp.driveHornPressed) {
          audio.honk();
          this.floatText(v.x, v.y - 26, 'HONK!', '#facc15');
          for (const an of this.animals) {
            if (!an.dead && Math.hypot(an.x - v.x, an.y - v.y) < 190) {
              an.state = 'flee';
              an.angle = Math.atan2(an.y - v.y, an.x - v.x);
              an.timer = 3.5;
            }
          }
        }

        const boost = inp.driveBoostHeld ? 1.38 : 1;
        v.steerAngle = steer * 0.42;
        v.braking = Boolean(inp.driveBrakeHeld);
        if (inp.driveBrakeHeld) {
          if (v.speed > 40) v.speed *= Math.max(0, 1 - dt * 5.2);
          else v.speed = Math.max(-v.maxSpeed * 0.45, v.speed - v.accel * 0.75 * dt);
        } else if (Math.abs(throttle) > 0.1) {
          v.speed += throttle * v.accel * boost * dt;
        } else {
          v.speed *= Math.max(0, 1 - dt * 2.1);
        }
        v.speed = Math.max(-v.maxSpeed * 0.45, Math.min(v.maxSpeed * boost, v.speed));
        if (Math.abs(v.speed) > 16) {
          v.angle += steer * v.turnRate * (v.speed >= 0 ? 1 : -1) * dt;
        }
        if (Math.abs(v.speed) > 45 && Math.random() < dt * 14) {
          const ex = v.x - Math.cos(v.angle) * (v.length * 0.52);
          const ey = v.y - Math.sin(v.angle) * (v.length * 0.52);
          this.spawnParticles(ex, ey, inp.driveBoostHeld ? '#f97316' : '#94a3b8', 1, 24, true);
        }
        this.moveVehicle(v, dt);
        continue;
      }

      // Smart lane-based AI traffic (yields, stops for blockers, honks!)
      if (!v.aiDriver) {
        v.steerAngle = 0;
        v.braking = false;
        v.speed *= Math.max(0, 1 - dt * 3);
        continue;
      }

      const fwdX = Math.cos(v.angle);
      const fwdY = Math.sin(v.angle);
      let blocked = false;
      let minGap = 999;
      const pedCheckDist = ROAD_CONFIG.pedCheckDist;
      const vehCheckDist = Math.max(ROAD_CONFIG.vehCheckBase, v.length + 52);
      const vehStopDist = Math.max(58, v.length * 0.5 + ROAD_CONFIG.vehStopMargin);
      const vcx = (v.x | 0) >> 7;
      const vcy = (v.y | 0) >> 7;

      // Check player or NPC actually inside driving lane ahead (ignores pedestrians on sidewalk!)
      for (let oy = -1; oy <= 1 && !blocked; oy++) {
        for (let ox = -1; ox <= 1 && !blocked; ox++) {
          const bucket = this.actorBuckets.get(((vcx + ox) << 12) | (vcy + oy));
          if (!bucket || bucket.length === 0) continue;
          for (let i = 0; i < bucket.length; i++) {
            const a = bucket[i];
            if (a.dead || a.vehicleId !== null) continue;
            const dx = a.x - v.x;
            const dy = a.y - v.y;
            const proj = dx * fwdX + dy * fwdY;
            const perp = Math.abs(dx * -fwdY + dy * fwdX);
            if (proj > v.length * 0.35 && proj < pedCheckDist && perp < v.width * 0.55) {
              minGap = Math.min(minGap, proj);
              if (proj < ROAD_CONFIG.pedStopDist) blocked = true;
              if (activePlay && (!v.honkCooldown || v.honkCooldown <= 0)) {
                v.honkCooldown = 3.2;
                if (Math.hypot(this.player.x - v.x, this.player.y - v.y) < 340) {
                  audio.honk();
                }
                this.floatText(v.x, v.y - 24, this.pickRandom(NPC_SPEECH.honk), '#fde047');
              }
              if (blocked) break;
            }
          }
        }
      }

      // Smooth same-lane car-following check (ignores oncoming lane cleanly!)
      for (let oy = -1; oy <= 1 && !blocked; oy++) {
        for (let ox = -1; ox <= 1 && !blocked; ox++) {
          const bucket = this.vehicleBuckets.get(((vcx + ox) << 12) | (vcy + oy));
          if (!bucket || bucket.length === 0) continue;
          for (let i = 0; i < bucket.length; i++) {
            const o = bucket[i];
            if (o.id === v.id || o.destroyed) continue;
            const dx = o.x - v.x;
            const dy = o.y - v.y;
            const proj = dx * fwdX + dy * fwdY;
            const perp = Math.abs(dx * -fwdY + dy * fwdX);
            const sameLaneHalfW = (v.width + o.width) * ROAD_CONFIG.sameLaneWidthMult;
            if (proj > v.length * 0.35 && proj < vehCheckDist && perp < sameLaneHalfW) {
              minGap = Math.min(minGap, proj);
              if (proj < vehStopDist) blocked = true;
              break;
            }
          }
        }
      }

      // Gentle lane centering so traffic stays cleanly centered inside 64px wide lanes
      if (v.aiLaneAxis === 'h') {
        const roadY = H_ROADS.reduce((best, r) => (Math.abs(v.y - (r + 1) * TILE_SIZE) < Math.abs(v.y - (best + 1) * TILE_SIZE) ? r : best), H_ROADS[0]);
        const targetY = (v.aiDir === 1 ? roadY + 2 : roadY) * TILE_SIZE;
        if (Math.abs(v.y - targetY) < 42) v.y += (targetY - v.y) * Math.min(1, dt * 3.2);
      } else if (v.aiLaneAxis === 'v') {
        const roadX = V_ROADS.reduce((best, r) => (Math.abs(v.x - (r + 1) * TILE_SIZE) < Math.abs(v.x - (best + 1) * TILE_SIZE) ? r : best), V_ROADS[0]);
        const targetX = (v.aiDir === 1 ? roadX : roadX + 2) * TILE_SIZE;
        if (Math.abs(v.x - targetX) < 42) v.x += (targetX - v.x) * Math.min(1, dt * 3.2);
      }

      const baseCruise = v.driverMood === 'speed' ? v.maxSpeed * 0.86 : v.maxSpeed * 0.44;
      const gapFactor = blocked
        ? 0
        : minGap < vehCheckDist
          ? Math.max(0, Math.min(1, (minGap - vehStopDist) / Math.max(20, vehCheckDist - vehStopDist)))
          : 1;
      const targetSpeed = baseCruise * gapFactor;
      v.steerAngle = 0;
      v.braking = blocked || (v.speed > targetSpeed + 18 && gapFactor < 0.7);
      if (blocked) {
        v.speed = Math.max(0, v.speed - v.accel * 1.9 * dt);
      } else {
        v.speed += (targetSpeed - v.speed) * Math.min(1, dt * (gapFactor < 1 ? 4.2 : 2.5));
      }
      this.moveVehicle(v, dt);

      // Wrap traffic gracefully inside main continental road grid
      if (v.x < 96) {
        v.x = (WORLD_W - 6) * TILE_SIZE;
      } else if (v.x > (WORLD_W - 4) * TILE_SIZE) {
        v.x = 6 * TILE_SIZE;
      }
      if (v.y < 96) {
        v.y = (WORLD_H - 64) * TILE_SIZE;
      } else if (v.y > (WORLD_H - 62) * TILE_SIZE) {
        v.y = 5 * TILE_SIZE;
      }
    }

    // Gradually fade older tire tracks so donuts & drift marks linger ~35s cleanly
    for (let i = this.tireTracks.length - 1; i >= 0; i--) {
      this.tireTracks[i].alpha -= dt * 0.014;
      if (this.tireTracks[i].alpha <= 0.025) {
        this.tireTracks.splice(i, 1);
      }
    }
  }

  private tickEjectedActor(a: Actor, dt: number) {
    a.ejectTimer = Math.max(0, (a.ejectTimer ?? 0) - dt);
    a.ejectSpin = (a.ejectSpin ?? 0) + dt * (a.ejectTimer > 0.25 ? 16 : 9);
    const kvx = a.knockVx ?? 0;
    const kvy = a.knockVy ?? 0;
    const nx = a.x + kvx * dt;
    const ny = a.y + kvy * dt;
    const hitT = this.tileAtWorld(nx, ny);
    if (hitT && hitT.solid) {
      const htx = Math.floor(nx / TILE_SIZE);
      const hty = Math.floor(ny / TILE_SIZE);
      if (a.knockWallBreak && (hitT.prop === 'glass_window' || hitT.prop === 'wood_fence' || hitT.prop === 'crate' || hitT.prop === 'door')) {
        this.damageTile(htx, hty, 180, a.isPlayer);
        this.spawnParticles(nx, ny, '#bae6fd', 8, 120);
        a.x = nx;
        a.y = ny;
        a.knockVx = kvx * 0.6;
        a.knockVy = kvy * 0.6;
      } else {
        a.knockVx = -kvx * 0.3;
        a.knockVy = -kvy * 0.3;
      }
    } else {
      a.x = Math.max(24, Math.min(WORLD_W * TILE_SIZE - 24, nx));
      a.y = Math.max(24, Math.min(WORLD_H * TILE_SIZE - 24, ny));
      const drag = Math.max(0, 1 - dt * 2.5);
      a.knockVx = kvx * drag;
      a.knockVy = kvy * drag;
    }

    // Parabolic bounce arc
    let h = a.ejectHeight ?? 0;
    let vz = a.ejectVz ?? 0;
    vz -= CRASH_CONFIG.ejectGravity * dt;
    h += vz * dt;
    if (h <= 0) {
      h = 0;
      if (Math.abs(vz) > 55) {
        vz = -vz * 0.42;
        this.spawnParticles(a.x, a.y, '#cbd5e1', 5, 65, true);
        if (!a.ejectBounced) {
          a.ejectBounced = true;
          this.decals.push({ x: a.x, y: a.y, w: 14, h: 6, angle: Math.atan2(kvy, kvx), color: '#475569', alpha: 0.35 });
        }
      } else {
        vz = 0;
      }
    }
    a.ejectHeight = h;
    a.ejectVz = vz;

    if (a.ejectTimer <= 0) {
      a.ejectHeight = 0;
      a.ejectVz = 0;
      a.ejectSpin = 0;
      a.ejectBounced = false;
      a.knockTimer = 0;
      a.stunTimer = Math.max(a.stunTimer ?? 0, CRASH_CONFIG.postEjectStunSec);
    }
  }

  private launchActor(a: Actor, vx: number, vy: number, duration = CRASH_CONFIG.ejectDurationSec, wallBreak = false) {
    a.ejectTimer = duration;
    a.ejectSpin = 0;
    a.ejectHeight = 10;
    a.ejectVz = CRASH_CONFIG.ejectLaunchVz;
    a.ejectBounced = false;
    a.knockTimer = duration;
    a.knockVx = vx;
    a.knockVy = vy;
    a.knockWallBreak = wallBreak;
    a.hurtTimer = 0.25;
  }

  private ejectDriverFromVehicle(v: Vehicle, impactSpeed: number, impactAngle: number, hitWall = false) {
    if (impactSpeed < CRASH_CONFIG.ejectSpeedThreshold) return;
    let driver: Actor | undefined;
    if (v.driverId !== null) {
      driver = this.actors.find((a) => a.id === v.driverId);
    } else if (v.aiDriver && this.countAliveActors() < MAX_ACTIVE_NPCS - 1) {
      // Spawn a comical ejected driver from an occupied AI car crashing hard!
      driver = {
        id: this.nextActorId++, x: v.x, y: v.y, vx: 0, vy: 0, radius: 11, angle: impactAngle,
        hp: 75, maxHp: 75, armor: 0, speed: 105, faction: 'citizen', role: 'citizen', isPlayer: false,
        name: this.pickRandom(NPC_FIRST_NAMES), bodyColor: '#f1c27d', shirtColor: '#f59e0b',
        hatColor: '', hairColor: '#1e293b', walkPhase: 0, swingTimer: 0, hurtTimer: 0.3,
        fireCooldown: 0.8, meleeCooldown: 0, dashTimer: 0, dashCooldown: 0,
        aiState: 'flee', aiTimer: 10, hostileToPlayer: false, weapon: 'fists', vehicleId: v.id, dead: false,
      };
      this.actors.push(driver);
    }
    if (!driver || driver.dead) return;

    v.driverId = null;
    v.aiDriver = false;
    driver.vehicleId = null;

    // Pick safe launch direction: forward through windshield, or bounced sideways if head-on into thick wall
    let lx = Math.cos(impactAngle);
    let ly = Math.sin(impactAngle);
    const frontX = v.x + lx * (v.length * 0.56);
    const frontY = v.y + ly * (v.length * 0.56);
    if (hitWall && this.isSolidAt(frontX, frontY)) {
      const side = Math.random() < 0.5 ? 1 : -1;
      lx = -Math.sin(impactAngle) * side * 0.8 - Math.cos(impactAngle) * 0.55;
      ly = Math.cos(impactAngle) * side * 0.8 - Math.sin(impactAngle) * 0.55;
    }
    const launchSpd = Math.min(390, Math.max(210, impactSpeed * 1.15));
    driver.x = Math.max(24, Math.min(WORLD_W * TILE_SIZE - 24, v.x + lx * 26));
    driver.y = Math.max(24, Math.min(WORLD_H * TILE_SIZE - 24, v.y + ly * 26));
    this.launchActor(driver, lx * launchSpd, ly * launchSpd, CRASH_CONFIG.ejectDurationSec, impactSpeed > 260);

    // Glass shatter VFX + audio + decal
    this.spawnParticles(v.x + Math.cos(impactAngle) * 18, v.y + Math.sin(impactAngle) * 18, '#bae6fd', 12, 160);
    this.spawnParticles(v.x + Math.cos(impactAngle) * 18, v.y + Math.sin(impactAngle) * 18, '#f97316', 7, 130);
    if (this.decals.length < 180) {
      this.decals.push({ x: frontX, y: frontY, w: 18, h: 12, angle: impactAngle, color: '#e0f2fe', alpha: 0.45 });
    }
    const dist = Math.hypot(this.player.x - v.x, this.player.y - v.y);
    if (dist < 480 || driver.isPlayer) {
      const vol = driver.isPlayer ? 0.95 : Math.max(0.25, 1 - dist / 520);
      audio.glassShatter(vol);
      audio.carCrash(vol);
    }
    if (driver.isPlayer && this.settings.shake) this.shake = Math.min(16, this.shake + 11);
    if (driver.isPlayer && this.settings.hitstop !== false) {
      this.hitstopTimer = Math.max(this.hitstopTimer, CRASH_CONFIG.hitstopHardSec);
    }

    const dmg = Math.round(CRASH_CONFIG.ejectDamageBase + (impactSpeed / 100) * CRASH_CONFIG.ejectDamagePer100);
    if (driver.isPlayer) {
      driver.hp = Math.max(5, driver.hp - dmg);
      this.floatText(driver.x, driver.y - 30, 'WINDSHIELD EJECT!', '#ef4444');
    } else {
      this.addSpeech(driver, Math.random() < 0.5 ? 'AARRGGHH!!' : 'MY CAR!!', '!', 4);
      this.floatText(driver.x, driver.y - 26, 'EJECTED!', '#f97316');
      this.damageActor(driver, dmg);
    }
  }

  private moveVehicle(v: Vehicle, dt: number) {
    const prevX = v.x;
    const prevY = v.y;
    const prevAngle = v.angle;
    v.prevX = prevX;
    v.prevY = prevY;
    v.prevAngle = prevAngle;

    const nx = v.x + Math.cos(v.angle) * v.speed * dt;
    const ny = v.y + Math.sin(v.angle) * v.speed * dt;
    const cos = Math.cos(v.angle);
    const sin = Math.sin(v.angle);
    const hl = v.length * ROAD_CONFIG.cornerHalfLenMult;
    const hw = v.width * ROAD_CONFIG.cornerHalfWidthMult;

    // 4-corner solid & water collision check (tightened slightly so cars never snag near curb edges!)
    let hitTile: { tx: number; ty: number; tile: Tile } | null = null;
    for (const [cx, cy] of [[hl, hw], [hl, -hw], [-hl, hw], [-hl, -hw]] as const) {
      const wx = nx + cx * cos - cy * sin;
      const wy = ny + cx * sin + cy * cos;
      const t = this.tileAtWorld(wx, wy);
      if (!t || t.ground === 'water' || t.solid) {
        if (t) hitTile = { tx: Math.floor(wx / TILE_SIZE), ty: Math.floor(wy / TILE_SIZE), tile: t };
        else hitTile = { tx: -1, ty: -1, tile: this.tiles[0][0] };
        break;
      }
    }

    if (!hitTile) {
      v.x = nx;
      v.y = ny;
    } else {
      const impactSpd = Math.abs(v.speed);
      const impactDir = v.speed >= 0 ? v.angle : v.angle + Math.PI;
      // Topic 20: Driving into deep water triggers splash + 3-step sinking car escape minigame!
      if (hitTile.tx >= 0 && hitTile.tile.ground === 'water' && v.driverId === this.player.id && impactSpd > 65) {
        audio.splash(0.95);
        this.spawnParticles(nx, ny, '#bae6fd', 18, 170);
        v.x = nx;
        v.y = ny;
        v.speed = 0;
        v.hp = Math.max(0, v.hp - 40);
        this.sinkingVehicleId = v.id;
        if (this.onMinigameOpen) {
          this.minigameTarget = { kind: 'sink', tx: hitTile.tx, ty: hitTile.ty };
          this.mode = 'minigame_sink';
          this.onMinigameOpen('sink', hitTile.tx, hitTile.ty);
          this.pushHud();
        }
        return;
      }
      const hitProp = hitTile.tile.prop;
      const crashClass = hitTile.tx >= 0 ? (PROP_CRASH_CLASS[hitProp] ?? (hitTile.tile.solid ? 4 : 1)) : 4;
      const canSmash =
        hitTile.tx >= 0 &&
        hitProp !== 'none' &&
        crashClass <= 3 &&
        impactSpd >= CRASH_CONFIG.propSmashSpeedThreshold;

      if (canSmash) {
        // Prop Crash Classes 1-3: smash right through instead of dead-stopping on street furniture!
        const hpDmg = crashClass === 1 ? 999 : crashClass === 2 ? Math.max(999, impactSpd * 0.85 * v.ramPower) : impactSpd * 0.45 * v.ramPower;
        const wasProp = hitTile.tile.prop;
        this.damageTile(hitTile.tx, hitTile.ty, hpDmg, v.driverId === this.player.id);
        const wx = hitTile.tx * TILE_SIZE + 16;
        const wy = hitTile.ty * TILE_SIZE + 16;
        if (wasProp === 'hydrant') {
          this.spawnParticles(wx, wy, '#7dd3fc', 16, 175);
        } else {
          this.spawnParticles(wx, wy, crashClass === 1 ? '#fde047' : '#cbd5e1', crashClass === 1 ? 6 : 10, 145);
        }
        if (hitTile.tile.prop === 'none' || !hitTile.tile.solid) {
          v.x = nx;
          v.y = ny;
          v.speed *= crashClass === 1 ? CRASH_CONFIG.class1Retain : crashClass === 2 ? CRASH_CONFIG.class2Retain : CRASH_CONFIG.class3Retain;
          if (v.driverId === this.player.id && this.settings.hitstop !== false && crashClass >= 2) {
            this.hitstopTimer = Math.max(this.hitstopTimer, CRASH_CONFIG.hitstopPropSec);
          }
          if (v.driverId === this.player.id && this.settings.shake) {
            this.shake = Math.min(12, this.shake + (crashClass === 1 ? 1.5 : 3.5));
          }
          audio.smash(crashClass >= 2);
        } else {
          v.speed *= -0.25;
        }
      } else {
        if (hitTile.tx >= 0 && hitTile.tile.solid && impactSpd > 130) {
          this.damageTile(hitTile.tx, hitTile.ty, impactSpd * 0.25 * v.ramPower, v.driverId === this.player.id);
        }
        if (impactSpd >= CRASH_CONFIG.ejectSpeedThreshold) {
          v.hp -= Math.round(impactSpd * 0.08);
          this.ejectDriverFromVehicle(v, impactSpd, impactDir, true);
        }
        v.speed *= -0.28;
        if (v.driverId === this.player.id && this.settings.shake) this.shake = Math.min(12, this.shake + 5);
      }
    }

    const vcx = (v.x | 0) >> 7;
    const vcy = (v.y | 0) >> 7;

    // Solid vehicle-vs-vehicle collision, ramming & head-on windshield ejection via spatial hash
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const bucket = this.vehicleBuckets.get(((vcx + ox) << 12) | (vcy + oy));
        if (!bucket || bucket.length === 0) continue;
        for (let i = 0; i < bucket.length; i++) {
          const o = bucket[i];
          if (o.id === v.id || o.destroyed) continue;
          const dx = v.x - o.x;
          const dy = v.y - o.y;
          const minD = (v.width + o.width) * 0.54;
          if (Math.abs(dx) < minD && Math.abs(dy) < minD) {
            const d = Math.hypot(dx, dy);
            if (d > 0.5 && d < minD) {
              const overlap = minD - d;
              const px = (dx / d) * overlap * 0.55;
              const py = (dy / d) * overlap * 0.55;
              if (!this.isSolidAt(v.x + px, v.y + py)) {
                v.x += px;
                v.y += py;
              }
              if (!o.aiDriver && !this.isSolidAt(o.x - px, o.y - py)) {
                o.x -= px * 0.7;
                o.y -= py * 0.7;
              }
              const impactSpd = Math.abs(v.speed);
              if (impactSpd > 125) {
                o.hp -= impactSpd * 0.08 * v.ramPower;
                v.hp -= 5;
                if (impactSpd >= CRASH_CONFIG.ejectSpeedThreshold) {
                  this.ejectDriverFromVehicle(v, impactSpd, v.angle, false);
                  this.ejectDriverFromVehicle(o, impactSpd * 0.9, v.angle, false);
                }
                if (o.hp <= 0) this.wreckVehicle(o);
                v.speed *= 0.42;
              }
            }
          }
        }
      }
    }

    // Wheel-aligned realistic drift, braking & burnout tire tracks for all 14 vehicles
    this.emitVehicleTireTracks(v, dt, prevX, prevY, prevAngle);

    // Ramming actors at speed (sends pedestrians flying & tumbling!) via spatial hash
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const bucket = this.actorBuckets.get(((vcx + ox) << 12) | (vcy + oy));
        if (!bucket || bucket.length === 0) continue;
        for (let i = 0; i < bucket.length; i++) {
          const a = bucket[i];
          if (a.dead || a.vehicleId !== null || a.id === v.driverId || (a.ejectTimer && a.ejectTimer > 0.25)) continue;
          if (Math.abs(a.x - v.x) > 64 || Math.abs(a.y - v.y) > 64) continue;
          if (Math.hypot(a.x - v.x, a.y - v.y) < v.width * 0.6 + a.radius) {
            const impactSpd = Math.abs(v.speed);
            if (impactSpd > 110) {
              this.damageActor(a, impactSpd * 0.28 * v.ramPower, v.driverId === this.player.id ? this.player : undefined);
            }
            if (impactSpd >= CRASH_CONFIG.pedLaunchSpeedThreshold && !a.dead) {
              const ang = Math.atan2(a.y - v.y, a.x - v.x);
              const launchSpd = Math.min(360, impactSpd * 1.25);
              this.launchActor(a, Math.cos(ang) * launchSpd, Math.sin(ang) * launchSpd, 0.85, impactSpd > 240);
              this.spawnParticles(a.x, a.y, '#cbd5e1', 6, 95);
            } else {
              const pushAng = Math.atan2(a.y - v.y, a.x - v.x);
              a.x += Math.cos(pushAng) * 16;
              a.y += Math.sin(pushAng) * 16;
            }
          }
        }
      }
    }
  }

  private emitVehicleTireTracks(v: Vehicle, dt: number, prevX: number, prevY: number, prevAngle: number) {
    const distMoved = Math.hypot(v.x - prevX, v.y - prevY);
    if (distMoved < 0.75 || distMoved > 96) {
      v.driftSlip = 0;
      return;
    }

    const absSpd = Math.abs(v.speed);
    const steerMag = Math.abs(v.steerAngle ?? 0);
    const ground = this.tileAtWorld(v.x, v.y)?.ground ?? 'road_h';
    const isLooseGround = ground === 'dirt' || ground === 'grass' || ground === 'grass_flower' || ground === 'sand' || ground === 'rubble';
    const isWet = this.weather === 'rain' || this.weather === 'storm';

    const brakeSlip = v.braking && absSpd > 68 ? Math.min(1, (absSpd - 52) / 130) : 0;
    const cornerThreshold = isLooseGround || isWet ? 105 : 138;
    const cornerSlip =
      steerMag > 0.14 && absSpd > cornerThreshold
        ? Math.min(1, ((absSpd - cornerThreshold + 24) / 120) * (steerMag / 0.34))
        : 0;
    const boostSlip = v.speed > v.maxSpeed * 1.03 ? Math.min(1, (v.speed - v.maxSpeed * 0.94) / 68) : 0;
    const looseSpin = isLooseGround && absSpd > 88 ? 0.34 : 0;

    const slipTarget = Math.min(1, Math.max(brakeSlip, cornerSlip * 0.96, boostSlip, looseSpin));
    v.driftSlip = (v.driftSlip ?? 0) + (slipTarget - (v.driftSlip ?? 0)) * Math.min(1, dt * 11);

    if (v.driftSlip < 0.24 || distMoved < 1.1) return;

    const halfL = v.length * 0.5;
    const halfW = v.width * 0.5;
    const wheels: { lx: number; ly: number; w: number; rear: boolean }[] = [];

    if (v.type === 'bike') {
      wheels.push({ lx: -halfL + 4, ly: 0, w: 3.8, rear: true });
      if (brakeSlip > 0.44) {
        wheels.push({ lx: halfL - 5, ly: 0, w: 3.0, rear: false });
      }
    } else if (v.type === 'tuktuk') {
      const trackY = halfW + 0.5;
      wheels.push({ lx: -halfL + 6, ly: -trackY, w: 3.2, rear: true });
      wheels.push({ lx: -halfL + 6, ly: trackY, w: 3.2, rear: true });
      if (brakeSlip > 0.48) {
        wheels.push({ lx: halfL - 5, ly: 0, w: 2.8, rear: false });
      }
    } else {
      const isHeavy =
        v.type === 'bus' ||
        v.type === 'firetruck' ||
        v.type === 'garbage' ||
        v.type === 'swat_van' ||
        v.type === 'armored_van';
      const isMedium = v.type === 'truck' || v.type === 'ambulance';
      const tread = isHeavy ? 5.0 : isMedium ? 4.2 : 3.6;
      const rearX = -(halfL - 11);
      const frontX = halfL - 11;
      const trackY = halfW + 0.5;

      wheels.push({ lx: rearX, ly: -trackY, w: tread, rear: true });
      wheels.push({ lx: rearX, ly: trackY, w: tread, rear: true });

      if (brakeSlip > 0.42) {
        wheels.push({ lx: frontX, ly: -trackY, w: tread * 0.85, rear: false });
        wheels.push({ lx: frontX, ly: trackY, w: tread * 0.85, rear: false });
      } else if (cornerSlip > 0.46) {
        const outerY = (v.steerAngle ?? 0) >= 0 ? -trackY : trackY;
        wheels.push({ lx: frontX, ly: outerY, w: tread * 0.8, rear: false });
      }
    }

    let trackColor = '#090d14';
    let baseAlpha = isWet ? 0.34 : 0.48;
    if (ground === 'dirt' || ground === 'grass' || ground === 'grass_flower' || ground === 'rubble') {
      trackColor = '#463321';
      baseAlpha = 0.44;
    } else if (ground === 'sand') {
      trackColor = '#9b7f52';
      baseAlpha = 0.42;
    } else if (ground === 'sidewalk' || ground === 'cobble' || ground === 'floor_concrete') {
      trackColor = '#111827';
      baseAlpha = 0.4;
    }

    const c1 = Math.cos(prevAngle);
    const s1 = Math.sin(prevAngle);
    const c2 = Math.cos(v.angle);
    const s2 = Math.sin(v.angle);
    const trackAlpha = Math.min(0.6, baseAlpha * (0.45 + v.driftSlip * 0.72));

    for (const wh of wheels) {
      const x1 = prevX + wh.lx * c1 - wh.ly * s1;
      const y1 = prevY + wh.lx * s1 + wh.ly * c1;
      const x2 = v.x + wh.lx * c2 - wh.ly * s2;
      const y2 = v.y + wh.lx * s2 + wh.ly * c2;
      this.tireTracks.push({
        x1,
        y1,
        x2,
        y2,
        width: wh.w,
        alpha: wh.rear ? trackAlpha : trackAlpha * 0.78,
        color: trackColor,
      });

      // Wispy tire drift smoke / dust off slipping rear wheels
      if (wh.rear && v.driftSlip > 0.42 && Math.random() < dt * 20) {
        const smokeColor = isLooseGround ? '#b89f78' : isWet ? '#cbd5e1' : '#e2e8f0';
        this.spawnParticles(x2, y2, smokeColor, 1, 22, true);
      }
    }

    if (this.tireTracks.length > 720) {
      this.tireTracks.splice(0, this.tireTracks.length - 720);
    }
  }

  private tryEnterVehicle(v: Vehicle) {
    // Carjack mood roll on occupied AI cars!
    if (v.aiDriver && !v.stolen) {
      const roll = Math.random();
      v.driverMood = roll < 0.45 ? 'flee' : roll < 0.72 ? 'fight' : 'speed';
      if (v.driverMood === 'speed') {
        this.floatText(v.x, v.y - 26, this.pickRandom(NPC_SPEECH.carjackSpeed), '#facc15');
        this.reportCrime(v.x, v.y, 1);
        v.aiDriver = true;
        return;
      }
      if (v.driverMood === 'fight' && this.actors.filter((a) => !a.dead).length < MAX_ACTIVE_NPCS) {
        const driver: Actor = {
          id: this.nextActorId++,
          x: v.x + 28,
          y: v.y,
          vx: 0,
          vy: 0,
          radius: 11,
          angle: 0,
          hp: 85,
          maxHp: 85,
          armor: 0,
          speed: 112,
          faction: 'citizen',
          role: 'citizen',
          isPlayer: false,
          name: this.pickRandom(NPC_FIRST_NAMES),
          personality: 'brave',
          bodyColor: '#e0ac69',
          shirtColor: '#7c2d12',
          hatColor: '',
          hairColor: '#1f2937',
          walkPhase: 0,
          swingTimer: 0,
          hurtTimer: 0,
          fireCooldown: 0.4,
          meleeCooldown: 0,
          dashTimer: 0,
          dashCooldown: 0,
          aiState: 'attack',
          aiTimer: 10,
          hostileToPlayer: true,
          weapon: 'pipe',
          vehicleId: null,
          dead: false,
        };
        this.addSpeech(driver, this.pickRandom(NPC_SPEECH.carjackFight), 'angry');
        this.actors.push(driver);
      } else {
        this.floatText(v.x, v.y - 26, this.pickRandom(NPC_SPEECH.carjackFlee), '#fca5a5');
      }
      this.reportCrime(v.x, v.y, v.type === 'cop' ? 2 : 1);
    }

    v.aiDriver = false;
    v.stolen = v.stolen || v.type === 'cop';
    v.driverId = this.player.id;
    this.player.vehicleId = v.id;
    audio.carToggle();
  }

  private exitVehicle(a: Actor, v: Vehicle) {
    v.driverId = null;
    a.vehicleId = null;
    const dist = Math.max(28, v.width * 0.5 + 16);
    const offsets = [Math.PI / 2, -Math.PI / 2, Math.PI, 0];
    let placed = false;
    for (const off of offsets) {
      const cx = v.x + Math.cos(v.angle + off) * dist;
      const cy = v.y + Math.sin(v.angle + off) * dist;
      if (!this.isSolidAt(cx, cy)) {
        a.x = cx;
        a.y = cy;
        placed = true;
        break;
      }
    }
    if (!placed) {
      a.x = v.x;
      a.y = v.y;
    }
    audio.carToggle();
  }

  private hasLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (dist < 28) return true;
    const steps = Math.ceil(dist / 16);
    const sx = Math.floor(x1 / TILE_SIZE);
    const sy = Math.floor(y1 / TILE_SIZE);
    const ex = Math.floor(x2 / TILE_SIZE);
    const ey = Math.floor(y2 / TILE_SIZE);
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      const tx = Math.floor((x1 + (x2 - x1) * f) / TILE_SIZE);
      const ty = Math.floor((y1 + (y2 - y1) * f) / TILE_SIZE);
      if ((tx === sx && ty === sy) || (tx === ex && ty === ey)) continue;
      const t = this.tiles[ty]?.[tx];
      if (t && t.solid) return false;
    }
    return true;
  }

  private updateActors(dt: number) {
    this.actorFrame++;
    const playerTile = this.tileAtWorld(this.player.x, this.player.y);
    const playerBldId = this.player.vehicleId === null ? playerTile?.buildingId ?? -1 : -1;

    for (const a of this.actors) {
      if (a.isPlayer || a.dead || a.vehicleId !== null) continue;
      if (a.hurtTimer > 0) a.hurtTimer -= dt;
      if (a.fireCooldown > 0) a.fireCooldown -= dt;
      if (a.meleeCooldown > 0) a.meleeCooldown -= dt;
      if (a.swingTimer > 0) a.swingTimer -= dt;
      if (a.emotionTimer && a.emotionTimer > 0) a.emotionTimer -= dt;
      if (a.speechTimer && a.speechTimer > 0) a.speechTimer -= dt;
      if (a.speechCooldown && a.speechCooldown > 0) a.speechCooldown -= dt;
      if (a.burnTimer && a.burnTimer > 0) {
        a.burnTimer -= dt;
        a.hp -= 10 * dt;
        if (a.hp <= 0) this.damageActor(a, 1);
      }
      if (a.ejectTimer && a.ejectTimer > 0) {
        this.tickEjectedActor(a, dt);
        continue;
      }
      if (a.stunTimer && a.stunTimer > 0) {
        a.stunTimer -= dt;
        continue;
      }

      // Streets of Rogue 2 Knockback Physics: flying enemies SMASH through walls & glass!
      if (a.knockTimer && a.knockTimer > 0) {
        a.knockTimer -= dt;
        const kvx = a.knockVx ?? 0;
        const kvy = a.knockVy ?? 0;
        const nx = a.x + kvx * dt;
        const ny = a.y + kvy * dt;
        const hitT = this.tileAtWorld(nx, ny);
        if (hitT && hitT.solid) {
          const htx = Math.floor(nx / TILE_SIZE);
          const hty = Math.floor(ny / TILE_SIZE);
          const breakable =
            hitT.prop === 'brick_wall' ||
            hitT.prop === 'wood_wall' ||
            hitT.prop === 'interior_wall' ||
            hitT.prop === 'glass_window' ||
            hitT.prop === 'wood_fence' ||
            hitT.prop === 'market_stall' ||
            hitT.prop === 'tv_stand' ||
            hitT.prop === 'toilet' ||
            hitT.prop === 'planter_box' ||
            hitT.prop === 'crate' ||
            hitT.prop === 'table' ||
            hitT.prop === 'desk' ||
            hitT.prop === 'door';
          if (a.knockWallBreak && breakable) {
            this.damageTile(htx, hty, 220, true);
            this.damageActor(a, 18, this.player);
            if (this.settings.shake) this.shake = Math.min(15, this.shake + 6);
            this.spawnParticles(nx, ny, '#cbd5e1', 12, 165);
            this.floatText(nx, ny - 18, 'WALL SMASH!', '#f97316');
            a.x = nx;
            a.y = ny;
            a.knockVx = kvx * 0.65;
            a.knockVy = kvy * 0.65;
          } else {
            a.knockVx = -kvx * 0.25;
            a.knockVy = -kvy * 0.25;
            a.knockTimer = 0;
          }
        } else {
          a.x = Math.max(24, Math.min(WORLD_W * TILE_SIZE - 24, nx));
          a.y = Math.max(24, Math.min(WORLD_H * TILE_SIZE - 24, ny));
          a.knockVx = kvx * Math.max(0, 1 - dt * 3.8);
          a.knockVy = kvy * Math.max(0, 1 - dt * 3.8);
        }
        continue;
      }

      const dPlayer = Math.hypot(this.player.x - a.x, this.player.y - a.y);
      if (a.isFollower) {
        this.features.followerAI(a, dt);
        continue;
      }

      // Skip detailed AI when far offscreen (saves CPU for smooth 60 FPS on mobile)
      if (dPlayer > 880 && a.aiState !== 'witness_report') continue;

      // Witness reporting phone-call state
      if (a.aiState === 'witness_report') {
        a.witnessTimer = (a.witnessTimer ?? 4.0) - dt;
        a.emotion = a.witnessTimer < 2.6 ? 'phone' : 'eye';
        a.emotionTimer = 0.35;
        const ang = Math.atan2(a.y - this.player.y, a.x - this.player.x);
        a.vx = Math.cos(ang) * a.speed * 1.15;
        a.vy = Math.sin(ang) * a.speed * 1.15;
        this.moveActorWithCollision(a, dt);
        a.walkPhase += dt * 13;
        if (a.witnessTimer <= 0) {
          a.aiState = 'flee';
          this.escalateWanted(a.witnessCrimeX ?? this.player.x, a.witnessCrimeY ?? this.player.y, 1);
        }
        continue;
      }

      // Realistic Guard & Boss trespass warning inside Boss Palace or Military Red Zone (never blocks Airport!)
      if ((a.role === 'guard' || a.role === 'mayor' || a.role === 'swat') && !a.hostileToPlayer) {
        const inCityHall = this.bossBuildingId !== -1 && playerBldId === this.bossBuildingId;
        const inMilitary = playerTile?.district === 'military' && a.role !== 'mayor';
        const inGov = a.name?.startsWith('PM') || a.name === 'PRIME MINISTER' ? this.features.inRestrictedZone() : false;
        const inRestricted = (inCityHall || inMilitary || inGov) && this.features.notices(a) && dPlayer < 220 && this.hasLineOfSight(a.x, a.y, this.player.x, this.player.y);
        if (inRestricted) {
          a.angle = Math.atan2(this.player.y - a.y, this.player.x - a.x);
          if (!a.warnedPlayer) {
            a.warnedPlayer = true;
            a.aiTimer = 3.2;
            const msg = a.role === 'mayor'
              ? 'Security! Intruder!'
              : inMilitary
                ? 'Military zone! Turn back!'
                : 'Restricted! Leave now!';
            this.addSpeech(a, msg, '!', 3.2);
          } else {
            a.aiTimer -= dt;
            if (a.aiTimer <= 0) {
              a.hostileToPlayer = true;
              a.aiState = 'attack';
              this.addSpeech(a, 'You asked for it!', 'angry', 2.4);
            }
          }
          continue;
        } else if (a.warnedPlayer && !inCityHall && !inMilitary && !inGov) {
          a.warnedPlayer = false;
        }
      }

      // Mad maniac only aggros when player gets very close or hits him
      if (a.role === 'maniac' && !a.hostileToPlayer && dPlayer < 115 && this.features.notices(a) && this.hasLineOfSight(a.x, a.y, this.player.x, this.player.y)) {
        a.hostileToPlayer = true;
        a.aiState = 'attack';
        this.addSpeech(a, 'STAY BACK!', 'angry', 2.0);
      }

      // Police AI responding to wanted level (checks line of sight before shooting!)
      if (a.faction === 'cop' && this.wanted > 0 && this.wantedPhase === 'active') {
        const los = this.hasLineOfSight(a.x, a.y, this.player.x, this.player.y);
        const ang = Math.atan2(this.player.y - a.y, this.player.x - a.x);
        a.angle = ang;
        if (dPlayer < 420 && los) {
          this.lastKnownX = this.player.x;
          this.lastKnownY = this.player.y;
          this.searchTimer = 11;
        }
        if (dPlayer > 170 || !los) {
          a.vx = Math.cos(ang) * a.speed * 1.2;
          a.vy = Math.sin(ang) * a.speed * 1.2;
          this.moveActorWithCollision(a, dt);
          a.walkPhase += dt * 12;
        }
        if (dPlayer < 320 && los && a.fireCooldown <= 0) {
          this.fireWeapon(a, a.weapon);
        }
        continue;
      }

      // Faction-vs-faction street skirmishes via spatial hash (throttled per actor, eliminates O(N²) scan!)
      if (!a.hostileToPlayer && (a.faction === 'gang' || a.faction === 'cop') && (this.actorFrame + a.id) % 4 === 0) {
        let rival: Actor | undefined;
        const acx = (a.x | 0) >> 7;
        const acy = (a.y | 0) >> 7;
        const targetFaction = a.faction === 'gang' ? 'cop' : 'gang';
        for (let oy = -2; oy <= 2 && !rival; oy++) {
          for (let ox = -2; ox <= 2 && !rival; ox++) {
            const bucket = this.actorBuckets.get(((acx + ox) << 12) | (acy + oy));
            if (!bucket || bucket.length === 0) continue;
            for (let i = 0; i < bucket.length; i++) {
              const o = bucket[i];
              if (!o.dead && !o.isPlayer && o.vehicleId === null && o.faction === targetFaction && Math.hypot(o.x - a.x, o.y - a.y) < 300) {
                rival = o;
                break;
              }
            }
          }
        }
        if (rival && this.hasLineOfSight(a.x, a.y, rival.x, rival.y)) {
          const dR = Math.hypot(rival.x - a.x, rival.y - a.y);
          const ang = Math.atan2(rival.y - a.y, rival.x - a.x);
          a.angle = ang;
          if (WEAPONS[a.weapon].speed === 0) {
            if (dR > 34) {
              a.vx = Math.cos(ang) * a.speed;
              a.vy = Math.sin(ang) * a.speed;
              this.moveActorWithCollision(a, dt);
              a.walkPhase += dt * 11;
            } else {
              this.performMelee(a, a.weapon);
            }
          } else {
            if (dR > 190) {
              a.vx = Math.cos(ang) * a.speed * 0.9;
              a.vy = Math.sin(ang) * a.speed * 0.9;
              this.moveActorWithCollision(a, dt);
              a.walkPhase += dt * 9.5;
            }
            if (a.fireCooldown <= 0) this.fireWeapon(a, a.weapon);
          }
          continue;
        }
      }

      if (a.hostileToPlayer || a.aiState === 'attack') {
        if (dPlayer < 440) {
          const los = this.hasLineOfSight(a.x, a.y, this.player.x, this.player.y);
          const ang = Math.atan2(this.player.y - a.y, this.player.x - a.x);
          a.angle = ang;
          if (WEAPONS[a.weapon].speed === 0) {
            if (dPlayer > 36) {
              a.vx = Math.cos(ang) * a.speed;
              a.vy = Math.sin(ang) * a.speed;
              this.moveActorWithCollision(a, dt);
              a.walkPhase += dt * 11;
            } else {
              this.performMelee(a, a.weapon);
            }
          } else {
            if (dPlayer > 220 || !los) {
              a.vx = Math.cos(ang) * a.speed;
              a.vy = Math.sin(ang) * a.speed;
              this.moveActorWithCollision(a, dt);
              a.walkPhase += dt * 10;
            }
            if (dPlayer < 360 && los && a.fireCooldown <= 0) {
              this.fireWeapon(a, a.weapon);
            }
          }
          continue;
        }
      }

      if (a.aiState === 'flee') {
        const ang = Math.atan2(a.y - this.player.y, a.x - this.player.x);
        a.vx = Math.cos(ang) * a.speed * 1.25;
        a.vy = Math.sin(ang) * a.speed * 1.25;
        this.moveActorWithCollision(a, dt);
        a.walkPhase += dt * 13;
        a.aiTimer -= dt;
        if (a.aiTimer <= 0 || dPlayer > 420) a.aiState = 'routine';
        continue;
      }

      // Daily living routine wander between home & work
      a.aiTimer -= dt;
      if (a.aiTimer <= 0) {
        a.aiTimer = 2.5 + Math.random() * 4;
        if (Math.random() < 0.25) {
          a.targetX = a.x;
          a.targetY = a.y;
          if (this.weather !== 'clear' && Math.random() < 0.35 && dPlayer < 260) {
            this.addSpeech(a, this.pickRandom(NPC_SPEECH.rain));
          }
        } else {
          const base = this.dayTime < 0.65 ? { x: a.workX ?? a.x, y: a.workY ?? a.y } : { x: a.homeX ?? a.x, y: a.homeY ?? a.y };
          a.targetX = base.x + (Math.random() - 0.5) * 200;
          a.targetY = base.y + (Math.random() - 0.5) * 200;
        }
      }
      if (a.targetX !== undefined && a.targetY !== undefined) {
        const dist = Math.hypot(a.targetX - a.x, a.targetY - a.y);
        if (dist > 14) {
          const ang = Math.atan2(a.targetY - a.y, a.targetX - a.x);
          a.angle = ang;
          a.vx = Math.cos(ang) * a.speed * 0.65;
          a.vy = Math.sin(ang) * a.speed * 0.65;
          this.moveActorWithCollision(a, dt);
          a.walkPhase += dt * 7.5;
        }
      }
    }
  }

  private reportCrime(x: number, y: number, severity: number) {
    // Witness-first GTA-style wanted system: nearby NPC must spot it & call police!
    if (this.wanted > 0 && this.wantedPhase === 'active') {
      this.lastKnownX = x;
      this.lastKnownY = y;
      this.searchTimer = 12;
      if (severity >= 2) this.escalateWanted(x, y, 1);
      return;
    }

    let saw = false;
    for (const a of this.actors) {
      if (a.dead || a.isPlayer || a.vehicleId !== null) continue;
      if (Math.hypot(a.x - x, a.y - y) < 280) {
        if (!this.features.notices(a)) continue;
        if (a.faction === 'cop') {
          this.escalateWanted(x, y, severity);
          return;
        }
        if (a.faction === 'citizen' && a.aiState !== 'witness_report') {
          a.aiState = 'witness_report';
          a.witnessTimer = 4.2;
          a.witnessCrimeX = x;
          a.witnessCrimeY = y;
          this.addSpeech(a, this.pickRandom(NPC_SPEECH.witness), 'eye', 3.5);
          audio.witnessAlert();
          saw = true;
          break;
        }
      }
    }
    if (saw) {
      this.wantedPhase = 'witnessed';
      this.banner('WITNESS SPOTTED! STOP THEM BEFORE THEY CALL 911!', 3.2);
    }
  }

  private escalateWanted(x: number, y: number, addStars: number) {
    this.wanted = Math.min(5, this.wanted + addStars);
    this.wantedPhase = 'active';
    this.lastKnownX = x;
    this.lastKnownY = y;
    this.searchTimer = 12 + this.wanted * 4;
    this.crimeHeat = 1;
    audio.sirenBlip();
    this.banner(`WANTED ${'★'.repeat(this.wanted)} — POLICE DISPATCHED`, 3.5);
  }

  private updateWantedAndWitnesses(dt: number) {
    let witnesses = 0;
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      if (!a.dead && a.aiState === 'witness_report') witnesses++;
    }
    if (this.wanted === 0) {
      this.wantedPhase = witnesses > 0 ? 'witnessed' : 'none';
      this.disguiseHeatWarning = false;
      return;
    }

    // Disguise / stolen vehicle recognition check
    const curVeh = this.player.vehicleId !== null ? this.vehicles.find((v) => v.id === this.player.vehicleId) : undefined;
    this.disguiseHeatWarning = Boolean(curVeh?.stolen || this.appearance.mask !== 'none');

    // Throttle cop line-of-sight scan to ~6.6 Hz (0.15s) instead of every frame
    this.copSightTimer -= dt;
    if (this.copSightTimer <= 0) {
      this.copSightTimer = 0.15;
      let saw = false;
      for (let i = 0; i < this.actors.length; i++) {
        const a = this.actors[i];
        if (!a.dead && a.faction === 'cop' && Math.hypot(a.x - this.player.x, a.y - this.player.y) < 350 && this.features.notices(a)) {
          saw = true;
          break;
        }
      }
      this.copSeesCache = saw;
    }
    if (this.copSeesCache) {
      this.wantedPhase = 'active';
      this.lastKnownX = this.player.x;
      this.lastKnownY = this.player.y;
      this.searchTimer = 11 + this.wanted * 3;
    } else {
      this.wantedPhase = 'searching';
      // Hiding inside a closed-roof building speeds up cooldown dramatically!
      const hideMult = this.currentBuildingName ? 2.4 : 1.0;
      this.searchTimer -= dt * hideMult;
      if (this.searchTimer <= 0) {
        this.wanted = Math.max(0, this.wanted - 1);
        this.searchTimer = 9;
        if (this.wanted === 0) {
          this.wantedPhase = 'none';
          this.banner('WANTED LEVEL CLEARED', 3.0);
        }
      }
    }

    // Spawn reinforcement cops/SWAT up to MAX_ACTIVE_NPCS (single-pass counter, zero array alloc)
    if (this.copReinforceCd > 0) this.copReinforceCd -= dt;
    if (this.wantedPhase === 'active' && this.copReinforceCd <= 0) {
      let activeCops = 0;
      let aliveTotal = 0;
      for (let i = 0; i < this.actors.length; i++) {
        const a = this.actors[i];
        if (a.dead) continue;
        aliveTotal++;
        if (a.faction === 'cop') activeCops++;
      }
      if (activeCops < 3 + this.wanted * 2 && aliveTotal < MAX_ACTIVE_NPCS) {
        this.copReinforceCd = 7;
        const ang = Math.random() * Math.PI * 2;
        const sx = Math.max(96, Math.min(WORLD_W * TILE_SIZE - 96, this.player.x + Math.cos(ang) * 480));
        const sy = Math.max(96, Math.min(WORLD_H * TILE_SIZE - 96, this.player.y + Math.sin(ang) * 480));
        const isSwat = this.wanted >= 3;
        this.actors.push({
          id: this.nextActorId++,
          x: sx,
          y: sy,
          vx: 0,
          vy: 0,
          radius: 11,
          angle: 0,
          hp: isSwat ? 150 : 100,
          maxHp: isSwat ? 150 : 100,
          armor: isSwat ? 60 : 20,
          speed: isSwat ? 120 : 112,
          faction: 'cop',
          role: isSwat ? 'swat' : 'cop',
          isPlayer: false,
          name: isSwat ? 'SWAT' : 'OFFICER',
          bodyColor: '#e0ac69',
          shirtColor: isSwat ? '#0f172a' : '#254a85',
          hatColor: isSwat ? '#020617' : '#152c52',
          hairColor: '#1f2937',
          walkPhase: 0,
          swingTimer: 0,
          hurtTimer: 0,
          fireCooldown: 0.7,
          meleeCooldown: 0,
          dashTimer: 0,
          dashCooldown: 0,
          aiState: 'attack',
          aiTimer: 10,
          hostileToPlayer: true,
          weapon: isSwat ? 'rifle' : 'pistol',
          vehicleId: null,
          dead: false,
        });
      }
    }
  }

  private findSafeSpawnPoint(cx: number, cy: number): { x: number; y: number } {
    for (let i = 0; i < 16; i++) {
      const x = Math.max(160, Math.min((WORLD_W - 6) * TILE_SIZE, cx + (Math.random() - 0.5) * 320));
      const y = Math.max(160, Math.min((WORLD_H - 18) * TILE_SIZE, cy + (Math.random() - 0.5) * 320));
      const t = this.tileAtWorld(x, y);
      if (t && !t.solid && t.ground !== 'water' && t.ground !== 'pool_water' && !t.buildingId) {
        return { x, y };
      }
    }
    return { x: this.player.x, y: this.player.y };
  }

  private playEncounterSound(
    kind: 'siren' | 'gun' | 'screech' | 'alarm' | 'rev' | 'shout' | 'crowd' | 'fire',
    vol: number
  ) {
    if (vol <= 0.05) return;
    if (kind === 'siren') audio.sirenWail(vol);
    else if (kind === 'gun') audio.distantGunfire(vol, Math.random() < 0.5 ? 2 : 4);
    else if (kind === 'screech') audio.tireScreech(vol);
    else if (kind === 'alarm') audio.carAlarm(vol);
    else if (kind === 'rev') audio.engineRev(vol);
    else if (kind === 'shout') audio.panicShout(vol);
    else if (kind === 'crowd') audio.crowdChaos(vol);
    else audio.fireCrackle(vol);
  }

  private countAliveActors(): number {
    let alive = 0;
    for (let i = 0; i < this.actors.length; i++) {
      if (!this.actors[i].dead) alive++;
    }
    return alive;
  }

  private updateRandomEvents(dt: number) {
    // Tick active encounters: diegetic distance-scaled sound pulses + walk-up surprise discovery!
    for (let i = this.activeEncounters.length - 1; i >= 0; i--) {
      const enc = this.activeEncounters[i];
      enc.timer -= dt;
      if (enc.timer <= 0) {
        this.activeEncounters.splice(i, 1);
        continue;
      }
      const dist = Math.hypot(enc.x - this.player.x, enc.y - this.player.y);
      if (!enc.discovered && dist <= 185) {
        enc.discovered = true;
        this.floatText(enc.x, enc.y - 34, enc.caption, enc.color);
        this.playEncounterSound(enc.soundKind, Math.max(0.45, Math.min(1, 1 - dist / 460)));
      }
      enc.soundTimer -= dt;
      if (enc.soundTimer <= 0 && dist < 660) {
        enc.soundTimer = 6.5 + Math.random() * 5.5;
        const vol = Math.max(0.14, Math.min(0.95, 1 - dist / 700));
        this.playEncounterSound(enc.soundKind, vol);
      }
    }

    this.eventTimer -= dt;
    if (this.eventTimer > 0) return;
    this.eventTimer = 36 + Math.random() * 32;

    // Hard cap active encounters & NPCs to guarantee smooth frame rates
    if (this.activeEncounters.length >= 3) return;
    let alive = this.countAliveActors();
    if (alive >= MAX_ACTIVE_NPCS - 6) return;

    const canSpawnCars = this.vehicles.length < 62;
    const events = canSpawnCars
      ? [
          'HIGH-SPEED PURSUIT',
          'CARJACKER CHASE',
          'STREET RACE',
          'ARMORED VAN',
          'TURF WAR',
          'SMUGGLER DROP',
          'MUGGING IN PROGRESS',
          'STRANDED MOTORIST',
          'INJURED HIKER',
          'LIVESTREAM CRASH',
          'SUPPLY DROP',
          'FOOD SPILL',
          'MAD MANIAC',
          'BUILDING FIRE',
          'RIOT PROTEST',
          'MONKEY STAMPEDE',
          'WHEELCHAIR DERBY',
          'BANANA HEIST',
          'DISCO FLASH MOB',
          'ALIEN PROBE DROP',
        ]
      : [
          'TURF WAR',
          'SMUGGLER DROP',
          'MUGGING IN PROGRESS',
          'INJURED HIKER',
          'SUPPLY DROP',
          'FOOD SPILL',
          'MAD MANIAC',
          'BUILDING FIRE',
          'RIOT PROTEST',
          'BANANA HEIST',
          'DISCO FLASH MOB',
          'ALIEN PROBE DROP',
        ];
    const picked = this.pickRandom(events);

    // Spawn just off-screen / down the block so the player HEARS it first and stumbles into it!
    const angle = Math.random() * Math.PI * 2;
    const spawnDist = 310 + Math.random() * 110;
    const pt = this.findSafeSpawnPoint(
      this.player.x + Math.cos(angle) * spawnDist,
      this.player.y + Math.sin(angle) * spawnDist
    );
    const ex = pt.x;
    const ey = pt.y;
    const initDist = Math.hypot(ex - this.player.x, ey - this.player.y);
    const initVol = Math.max(0.28, Math.min(0.9, 1 - initDist / 720));

    let soundKind: 'siren' | 'gun' | 'screech' | 'alarm' | 'rev' | 'shout' | 'crowd' | 'fire' = 'shout';
    let caption = 'CHAOS!';
    let color = '#f97316';

    if (picked === 'HIGH-SPEED PURSUIT') {
      soundKind = 'siren';
      caption = 'POLICE CHASE!';
      color = '#3b82f6';
      const dir = Math.random() < 0.5 ? 0 : Math.PI;
      const mSpec = VEHICLE_SPECS.muscle;
      const thiefId = this.nextActorId++;
      const thiefCarId = this.nextVehicleId++;
      this.vehicles.push({
        id: thiefCarId, type: 'muscle', x: ex + Math.cos(dir) * 58, y: ey, angle: dir,
        speed: 195, maxSpeed: mSpec.maxSpeed, accel: mSpec.accel, turnRate: mSpec.turnRate,
        width: mSpec.width, length: mSpec.length, hp: mSpec.hp, maxHp: mSpec.hp, color: mSpec.colors[1] || mSpec.colors[0],
        ramPower: mSpec.ramPower, driverId: thiefId, aiDriver: true, driverMood: 'speed',
        sirenPhase: 0, smokeTimer: 0, destroyed: false, stolen: true,
      });
      const thief: Actor = {
        id: thiefId, x: ex + Math.cos(dir) * 58, y: ey, vx: 0, vy: 0, radius: 11, angle: dir,
        hp: 95, maxHp: 95, armor: 0, speed: 120, faction: 'gang', role: 'gang', isPlayer: false,
        name: 'Speeder', bodyColor: '#e0ac69', shirtColor: '#dc2626', hatColor: '#111827', hairColor: '#111827',
        walkPhase: 0, swingTimer: 0, hurtTimer: 0, fireCooldown: 0.65, meleeCooldown: 0, dashTimer: 0, dashCooldown: 0,
        aiState: 'flee', aiTimer: 18, hostileToPlayer: false, weapon: 'smg', vehicleId: thiefCarId, dead: false,
      };
      this.addSpeech(thief, 'CANT CATCH ME!', 'angry', 5);
      this.actors.push(thief);

      const cSpec = VEHICLE_SPECS.cop;
      const copId = this.nextActorId++;
      const copCarId = this.nextVehicleId++;
      this.vehicles.push({
        id: copCarId, type: 'cop', x: ex - Math.cos(dir) * 52, y: ey, angle: dir,
        speed: 190, maxSpeed: cSpec.maxSpeed, accel: cSpec.accel, turnRate: cSpec.turnRate,
        width: cSpec.width, length: cSpec.length, hp: cSpec.hp, maxHp: cSpec.hp, color: cSpec.colors[0],
        ramPower: cSpec.ramPower, driverId: copId, aiDriver: true, driverMood: 'speed',
        sirenPhase: Math.random() * 4, smokeTimer: 0, destroyed: false,
      });
      const cop: Actor = {
        id: copId, x: ex - Math.cos(dir) * 52, y: ey, vx: 0, vy: 0, radius: 11, angle: dir,
        hp: 105, maxHp: 105, armor: 20, speed: 115, faction: 'cop', role: 'cop', isPlayer: false,
        name: 'Pursuit Unit', bodyColor: '#f1c27d', shirtColor: '#254a85', hatColor: '#152c52', hairColor: '#111827',
        walkPhase: 0, swingTimer: 0, hurtTimer: 0, fireCooldown: 0.55, meleeCooldown: 0, dashTimer: 0, dashCooldown: 0,
        aiState: 'wander', aiTimer: 18, hostileToPlayer: false, weapon: 'pistol', vehicleId: copCarId, dead: false,
      };
      this.addSpeech(cop, 'PULL OVER NOW!', '!', 5);
      this.actors.push(cop);
      this.pickups.push({ id: this.nextPickupId++, x: ex, y: ey + 18, kind: 'cash', amount: 110, bobPhase: 0 });
      audio.tireScreech(initVol * 0.7);
    } else if (picked === 'CARJACKER CHASE') {
      soundKind = 'alarm';
      caption = 'MY CAR!!';
      color = '#ef4444';
      const spec = VEHICLE_SPECS.muscle;
      this.vehicles.push({
        id: this.nextVehicleId++, type: 'muscle', x: ex, y: ey, angle: Math.random() * Math.PI * 2,
        speed: 0, maxSpeed: spec.maxSpeed, accel: spec.accel, turnRate: spec.turnRate,
        width: spec.width, length: spec.length, hp: spec.hp, maxHp: spec.hp, color: spec.colors[0],
        ramPower: spec.ramPower, driverId: null, aiDriver: false, driverMood: 'speed',
        sirenPhase: 0, smokeTimer: 0, destroyed: false, stolen: true,
      });
      const jack: Actor = {
        id: this.nextActorId++, x: ex + 30, y: ey, vx: 0, vy: 0, radius: 11, angle: 0,
        hp: 95, maxHp: 95, armor: 0, speed: 122, faction: 'gang', role: 'gang', isPlayer: false,
        name: 'Carjacker', encounterRole: 'carjacker', bodyColor: '#e0ac69', shirtColor: '#dc2626', hatColor: '#0f172a', hairColor: '#111827',
        walkPhase: 0, swingTimer: 0, hurtTimer: 0, fireCooldown: 0.55, meleeCooldown: 0, dashTimer: 0, dashCooldown: 0,
        aiState: 'flee', aiTimer: 12, hostileToPlayer: false, weapon: 'pistol', vehicleId: null, dead: false,
      };
      this.addSpeech(jack, 'YOINK! FREE RIDE!', 'angry', 5);
      const owner: Actor = {
        id: this.nextActorId++, x: ex - 28, y: ey + 6, vx: 0, vy: 0, radius: 11, angle: 0,
        hp: 75, maxHp: 75, armor: 0, speed: 108, faction: 'citizen', role: 'citizen', isPlayer: false,
        name: 'Angry Owner', bodyColor: '#f1c27d', shirtColor: '#2563eb', hatColor: '', hairColor: '#1e293b',
        walkPhase: 0, swingTimer: 0, hurtTimer: 0, fireCooldown: 0.8, meleeCooldown: 0, dashTimer: 0, dashCooldown: 0,
        aiState: 'wander', aiTimer: 12, hostileToPlayer: false, weapon: 'fists', vehicleId: null, dead: false,
      };
      this.addSpeech(owner, 'HEY! MY CAR!!', '!', 5);
      this.actors.push(jack, owner);
      this.pickups.push({ id: this.nextPickupId++, x: ex + 24, y: ey - 18, kind: 'cash', amount: 125, bobPhase: 0 });
      audio.tireScreech(initVol * 0.65);
    } else if (picked === 'STREET RACE') {
      soundKind = 'rev';
      caption = 'STREET RACE!';
      color = '#facc15';
      const dir = Math.random() < 0.5 ? 0 : Math.PI;
      for (let r = 0; r < 2; r++) {
        const vType = r === 0 ? 'muscle' : 'bike';
        const spec = VEHICLE_SPECS[vType];
        const drvId = this.nextActorId++;
        const carId = this.nextVehicleId++;
        const ry = ey + (r === 0 ? -24 : 24);
        this.vehicles.push({
          id: carId, type: vType, x: ex, y: ry, angle: dir,
          speed: 225 + r * 12, maxSpeed: spec.maxSpeed, accel: spec.accel, turnRate: spec.turnRate,
          width: spec.width, length: spec.length, hp: spec.hp, maxHp: spec.hp, color: spec.colors[r % spec.colors.length],
          ramPower: spec.ramPower, driverId: drvId, aiDriver: true, driverMood: 'speed',
          sirenPhase: 0, smokeTimer: 0, destroyed: false,
        });
        const racer: Actor = {
          id: drvId, x: ex, y: ry, vx: 0, vy: 0, radius: 11, angle: dir,
          hp: 90, maxHp: 90, armor: 0, speed: 120, faction: 'citizen', role: 'citizen', isPlayer: false,
          name: r === 0 ? 'Street Racer' : 'Nitro Rider', bodyColor: '#f1c27d', shirtColor: r === 0 ? '#eab308' : '#06b6d4',
          hatColor: '#0f172a', hairColor: '#111827',
          walkPhase: 0, swingTimer: 0, hurtTimer: 0, fireCooldown: 0.7, meleeCooldown: 0, dashTimer: 0, dashCooldown: 0,
          aiState: 'wander', aiTimer: 16, hostileToPlayer: false, weapon: 'pistol', vehicleId: carId, dead: false,
        };
        this.addSpeech(racer, r === 0 ? 'EAT DUST!!' : '$500 ON THIS!', 'angry', 5);
        this.actors.push(racer);
      }
      this.pickups.push({ id: this.nextPickupId++, x: ex + 26, y: ey, kind: 'cash', amount: 150, bobPhase: 0 });
      audio.tireScreech(initVol * 0.75);
    } else if (picked === 'ARMORED VAN') {
      soundKind = 'siren';
      caption = 'ARMORED VAN!';
      color = '#22c55e';
      const spec = VEHICLE_SPECS.armored_van;
      this.vehicles.push({
        id: this.nextVehicleId++, type: 'armored_van', x: ex, y: ey, angle: Math.random() < 0.5 ? 0 : Math.PI / 2,
        speed: 0, maxSpeed: spec.maxSpeed, accel: spec.accel, turnRate: spec.turnRate,
        width: spec.width, length: spec.length, hp: spec.hp, maxHp: spec.hp, color: spec.colors[0],
        ramPower: spec.ramPower, driverId: null, aiDriver: false, driverMood: 'fight',
        sirenPhase: Math.random() * 4, smokeTimer: 0, destroyed: false, isArmoredLoot: true,
      });
      for (let g = 0; g < 2; g++) {
        if (alive++ >= MAX_ACTIVE_NPCS) break;
        const guard: Actor = {
          id: this.nextActorId++, x: ex + (g === 0 ? 44 : -44), y: ey + (g === 0 ? 18 : -18),
          vx: 0, vy: 0, radius: 11, angle: g === 0 ? 0 : Math.PI,
          hp: 115, maxHp: 115, armor: 30, speed: 110, faction: 'guard', role: 'guard', isPlayer: false,
          name: 'Vault Guard', bodyColor: '#f1c27d', shirtColor: '#1e293b', hatColor: '#0f172a', hairColor: '#111827',
          walkPhase: 0, swingTimer: 0, hurtTimer: 0, fireCooldown: 0.6, meleeCooldown: 0, dashTimer: 0, dashCooldown: 0,
          aiState: 'wander', aiTimer: 16, hostileToPlayer: false, weapon: g === 0 ? 'smg' : 'shotgun', vehicleId: null, dead: false,
        };
        if (g === 0) this.addSpeech(guard, 'STAND BACK!', 'eye', 5);
        this.actors.push(guard);
      }
      this.pickups.push({ id: this.nextPickupId++, x: ex + 36, y: ey + 14, kind: 'cash', amount: 140, bobPhase: 0 });
      this.pickups.push({ id: this.nextPickupId++, x: ex - 34, y: ey - 10, kind: 'ammo', amount: 20, bobPhase: 1 });
      audio.distantGunfire(initVol * 0.45, 2);
    } else if (picked === 'SUPPLY DROP' || picked === 'SMUGGLER DROP') {
      soundKind = picked === 'SMUGGLER DROP' ? 'gun' : 'fire';
      caption = 'JACKPOT DROP!';
      color = '#38bdf8';
      const crateTile = this.tileAtWorld(ex, ey);
      if (crateTile) crateTile.burning = 9; // Flare smoke beacon!
      this.pickups.push({ id: this.nextPickupId++, x: ex, y: ey, kind: 'cash', amount: picked === 'SMUGGLER DROP' ? 195 : 150, bobPhase: 0 });
      this.pickups.push({ id: this.nextPickupId++, x: ex + 24, y: ey, kind: 'ammo', amount: 25, bobPhase: 1 });
      this.pickups.push({ id: this.nextPickupId++, x: ex - 22, y: ey + 12, kind: 'armor', amount: 40, bobPhase: 2 });
      const gunPool: WeaponId[] = ['shotgun', 'smg', 'taser', 'katana', 'bat', 'rifle'];
      const dropWeapon = this.pickRandom(gunPool);
      this.pickups.push({ id: this.nextPickupId++, x: ex, y: ey - 22, kind: 'weapon', weaponId: dropWeapon, amount: 1, bobPhase: 3 });
      if (picked === 'SMUGGLER DROP') {
        const smuggler: Actor = {
          id: this.nextActorId++, x: ex + 30, y: ey - 16, vx: 0, vy: 0, radius: 11, angle: Math.PI,
          hp: 100, maxHp: 100, armor: 20, speed: 112, faction: 'gang', role: 'gang', isPlayer: false,
          name: 'SMUGGLER', bodyColor: '#e0ac69', shirtColor: '#3f3f46', hatColor: '#78350f', hairColor: '#111827',
          walkPhase: 0, swingTimer: 0, hurtTimer: 0, fireCooldown: 0.65, meleeCooldown: 0, dashTimer: 0, dashCooldown: 0,
          aiState: 'wander', aiTimer: 12, hostileToPlayer: false, weapon: 'shotgun', vehicleId: null, dead: false,
        };
        this.addSpeech(smuggler, 'DONT TOUCH MY CRATE!', 'angry', 5);
        this.actors.push(smuggler);
      }
    } else if (picked === 'FOOD SPILL') {
      soundKind = 'shout';
      caption = 'FREE SNACKS!';
      color = '#38bdf8';
      for (let i = 0; i < 4; i++) {
        this.pickups.push({
          id: this.nextPickupId++, x: ex + (Math.random() - 0.5) * 76, y: ey + (Math.random() - 0.5) * 76,
          kind: Math.random() < 0.55 ? 'soda' : 'medkit', amount: 1, bobPhase: i,
        });
      }
      const guy: Actor = {
        id: this.nextActorId++, x: ex, y: ey - 18, vx: 0, vy: 0, radius: 11, angle: Math.PI / 2,
        hp: 70, maxHp: 70, armor: 0, speed: 100, faction: 'citizen', role: 'worker', isPlayer: false,
        name: 'Courier', bodyColor: '#f1c27d', shirtColor: '#10b981', hatColor: '#047857', hairColor: '#1e293b',
        walkPhase: 0, swingTimer: 0, hurtTimer: 0, fireCooldown: 0.8, meleeCooldown: 0, dashTimer: 0, dashCooldown: 0,
        aiState: 'idle', aiTimer: 12, hostileToPlayer: false, weapon: 'fists', vehicleId: null, dead: false,
      };
      this.addSpeech(guy, 'MY DELIVERY!! NOO!', '!', 5);
      this.actors.push(guy);
    } else if (picked === 'MUGGING IN PROGRESS') {
      soundKind = 'shout';
      caption = 'ROBBERY!';
      color = '#f97316';
      const victim: Actor = {
        id: this.nextActorId++, x: ex - 22, y: ey, vx: 0, vy: 0, radius: 11, angle: 0,
        hp: 75, maxHp: 75, armor: 0, speed: 105, faction: 'citizen', role: 'citizen', isPlayer: false,
        name: 'Citizen Victim', encounterRole: 'victim', bodyColor: '#f1c27d', shirtColor: '#3b82f6', hatColor: '', hairColor: '#1e293b',
        walkPhase: 0, swingTimer: 0, hurtTimer: 0, fireCooldown: 0.8, meleeCooldown: 0, dashTimer: 0, dashCooldown: 0,
        aiState: 'flee', aiTimer: 15, hostileToPlayer: false, weapon: 'fists', vehicleId: null, dead: false,
      };
      this.addSpeech(victim, 'HELP! ROBBERY!', '!', 5);
      const mugger: Actor = {
        id: this.nextActorId++, x: ex + 26, y: ey, vx: 0, vy: 0, radius: 11, angle: Math.PI,
        hp: 90, maxHp: 90, armor: 0, speed: 116, faction: 'gang', role: 'gang', isPlayer: false,
        name: 'Mugger', encounterRole: 'mugger', bodyColor: '#c68642', shirtColor: '#991b1b', hatColor: '#111827', hairColor: '#111827',
        walkPhase: 0, swingTimer: 0, hurtTimer: 0, fireCooldown: 0.5, meleeCooldown: 0, dashTimer: 0, dashCooldown: 0,
        aiState: 'wander', aiTimer: 12, hostileToPlayer: true, weapon: Math.random() < 0.55 ? 'pistol' : 'bat', vehicleId: null, dead: false,
      };
      this.addSpeech(mugger, 'WALLET. NOW.', 'angry', 5);
      this.actors.push(victim, mugger);
    } else if (picked === 'STRANDED MOTORIST' || picked === 'INJURED HIKER') {
      soundKind = picked === 'STRANDED MOTORIST' ? 'alarm' : 'shout';
      caption = picked === 'STRANDED MOTORIST' ? 'CAR TROUBLE!' : 'HELP ME!';
      color = '#38bdf8';
      const isDriver = picked === 'STRANDED MOTORIST';
      if (isDriver) {
        const spec = VEHICLE_SPECS.sedan;
        this.vehicles.push({
          id: this.nextVehicleId++, type: 'sedan', x: ex + 44, y: ey, angle: 0,
          speed: 0, maxSpeed: spec.maxSpeed, accel: spec.accel, turnRate: spec.turnRate,
          width: spec.width, length: spec.length, hp: 50, maxHp: spec.hp, color: spec.colors[2],
          ramPower: spec.ramPower, driverId: null, aiDriver: false, sirenPhase: 0, smokeTimer: 6, destroyed: false,
        });
      } else {
        this.pickups.push({ id: this.nextPickupId++, x: ex + 20, y: ey + 8, kind: 'medkit', amount: 1, bobPhase: 0 });
      }
      const npc: Actor = {
        id: this.nextActorId++, x: ex, y: ey, vx: 0, vy: 0, radius: 11, angle: Math.PI / 2,
        hp: 55, maxHp: 90, armor: 0, speed: 92, faction: 'citizen', role: 'citizen', isPlayer: false,
        name: isDriver ? 'Stranded Driver' : 'Injured Hiker', encounterRole: isDriver ? 'stranded' : 'hiker',
        bodyColor: '#f1c27d', shirtColor: isDriver ? '#f59e0b' : '#16a34a', hatColor: '#78350f', hairColor: '#1e293b',
        walkPhase: 0, swingTimer: 0, hurtTimer: 0, fireCooldown: 0.8, meleeCooldown: 0, dashTimer: 0, dashCooldown: 0,
        aiState: 'idle', aiTimer: 14, hostileToPlayer: false, weapon: 'fists', vehicleId: null, dead: false,
      };
      this.addSpeech(npc, isDriver ? 'ENGINE DEAD! HELP!' : 'MY ANKLE! OW!', '!', 5);
      this.actors.push(npc);
    } else if (picked === 'LIVESTREAM CRASH') {
      soundKind = 'screech';
      caption = 'OOPS! LIVE!';
      color = '#ec4899';
      const spec = VEHICLE_SPECS.bike;
      this.vehicles.push({
        id: this.nextVehicleId++, type: 'bike', x: ex, y: ey, angle: Math.random() * Math.PI * 2,
        speed: 0, maxSpeed: spec.maxSpeed, accel: spec.accel, turnRate: spec.turnRate,
        width: spec.width, length: spec.length, hp: 55, maxHp: spec.hp, color: spec.colors[0],
        ramPower: spec.ramPower, driverId: null, aiDriver: false, sirenPhase: 0, smokeTimer: 4, destroyed: false,
      });
      const streamer: Actor = {
        id: this.nextActorId++, x: ex + 26, y: ey + 8, vx: 0, vy: 0, radius: 11, angle: Math.PI,
        hp: 65, maxHp: 85, armor: 0, speed: 105, faction: 'citizen', role: 'citizen', isPlayer: false,
        name: 'Streamer', bodyColor: '#f1c27d', shirtColor: '#ec4899', hatColor: '#111827', hairColor: '#3b82f6',
        walkPhase: 0, swingTimer: 0, hurtTimer: 0, fireCooldown: 0.8, meleeCooldown: 0, dashTimer: 0, dashCooldown: 0,
        aiState: 'idle', aiTimer: 14, hostileToPlayer: false, weapon: 'fists', vehicleId: null, dead: false,
      };
      this.addSpeech(streamer, 'CHAT I AM OK!!', 'phone', 5);
      this.actors.push(streamer);
      this.pickups.push({ id: this.nextPickupId++, x: ex + 22, y: ey - 18, kind: 'cash', amount: 115, bobPhase: 0 });
      this.pickups.push({ id: this.nextPickupId++, x: ex - 22, y: ey + 14, kind: 'soda', amount: 1, bobPhase: 1 });
    } else if (picked === 'BUILDING FIRE') {
      soundKind = 'fire';
      caption = 'FIRE!!';
      color = '#fb923c';
      const t = this.tileAtWorld(ex, ey);
      if (t) t.burning = 18;
      this.spawnParticles(ex, ey, '#fb923c', 18, 130, true);
      audio.sirenWail(initVol * 0.5);
    } else if (picked === 'TURF WAR' || picked === 'RIOT PROTEST') {
      const isRiot = picked === 'RIOT PROTEST';
      soundKind = isRiot ? 'crowd' : 'gun';
      caption = isRiot ? 'RIOT!' : 'SHOOTOUT!';
      color = isRiot ? '#f59e0b' : '#ef4444';
      const gunPool: WeaponId[] = ['pistol', 'smg', 'shotgun'];
      for (let i = 0; i < 4; i++) {
        if (alive++ >= MAX_ACTIVE_NPCS) break;
        const isCop = isRiot ? i === 3 : i >= 2;
        const unit: Actor = {
          id: this.nextActorId++,
          x: ex + (isCop ? 72 : -72) + (Math.random() - 0.5) * 32,
          y: ey + (Math.random() - 0.5) * 48,
          vx: 0, vy: 0, radius: 11, angle: isCop ? Math.PI : 0,
          hp: isCop ? 110 : 88, maxHp: isCop ? 110 : 88, armor: isCop ? 22 : 0, speed: 115,
          faction: isCop ? 'cop' : 'gang', role: isCop ? 'cop' : 'gang', isPlayer: false,
          name: isCop ? 'PATROL' : isRiot ? 'PROTESTER' : 'RAIDER',
          bodyColor: '#f1c27d',
          shirtColor: isCop ? '#254a85' : isRiot ? '#f59e0b' : '#dc2626',
          hatColor: isCop ? '#152c52' : '#450a0a',
          hairColor: '#111827',
          walkPhase: 0, swingTimer: 0, hurtTimer: 0,
          fireCooldown: 0.45 + Math.random() * 0.4, meleeCooldown: 0, dashTimer: 0, dashCooldown: 0,
          aiState: 'wander', aiTimer: 12, hostileToPlayer: false,
          weapon: isRiot && !isCop ? (i === 0 ? 'bat' : 'pistol') : this.pickRandom(gunPool),
          vehicleId: null, dead: false,
        };
        if (i === 0) this.addSpeech(unit, isRiot ? 'NO MORE TAXES!' : 'WRONG TURF!!', 'angry', 5);
        if (isCop && i === 3) this.addSpeech(unit, isRiot ? 'DISPERSE NOW!' : 'SHOTS FIRED!', '!', 5);
        this.actors.push(unit);
      }
    } else if (picked === 'MAD MANIAC') {
      soundKind = 'shout';
      caption = 'WATCH OUT!!';
      color = '#dc2626';
      const maniac: Actor = {
        id: this.nextActorId++, x: ex, y: ey, vx: 0, vy: 0, radius: 11, angle: 0,
        hp: 155, maxHp: 155, armor: 0, speed: 124, faction: 'gang', role: 'maniac', isPlayer: false,
        name: 'MANIAC', bodyColor: '#f1c27d', shirtColor: '#991b1b', hatColor: '#1f2937', hairColor: '#111827',
        walkPhase: 0, swingTimer: 0, hurtTimer: 0, fireCooldown: 0.6, meleeCooldown: 0, dashTimer: 0, dashCooldown: 0,
        aiState: 'wander', aiTimer: 12, hostileToPlayer: false, weapon: 'katana', vehicleId: null, dead: false,
      };
      this.addSpeech(maniac, 'HEHEHEHEHE!!', 'angry', 5);
      this.actors.push(maniac);
    } else if (picked === 'MONKEY STAMPEDE') {
      soundKind = 'shout';
      caption = 'OOH OOH AAH!!';
      color = '#a47148';
      const mkSpec = VEHICLE_SPECS.monkey;
      this.vehicles.push({
        id: this.nextVehicleId++, type: 'monkey', x: ex, y: ey, angle: Math.random() * Math.PI * 2,
        speed: 0, maxSpeed: mkSpec.maxSpeed, accel: mkSpec.accel, turnRate: mkSpec.turnRate,
        width: mkSpec.width, length: mkSpec.length, hp: mkSpec.hp, maxHp: mkSpec.hp,
        color: mkSpec.colors[0], ramPower: mkSpec.ramPower, driverId: null, aiDriver: false,
        sirenPhase: 0, smokeTimer: 0, destroyed: false,
      });
      this.spawnPickup(ex + 22, ey, 'cash', 65);
      this.spawnParticles(ex, ey, '#facc15', 14, 150);
    } else if (picked === 'WHEELCHAIR DERBY') {
      soundKind = 'rev';
      caption = 'TURBO GRANDPA!!';
      color = '#38bdf8';
      const wcSpec = VEHICLE_SPECS.wheelchair;
      this.vehicles.push({
        id: this.nextVehicleId++, type: 'wheelchair', x: ex, y: ey, angle: Math.random() * Math.PI * 2,
        speed: 0, maxSpeed: wcSpec.maxSpeed, accel: wcSpec.accel, turnRate: wcSpec.turnRate,
        width: wcSpec.width, length: wcSpec.length, hp: wcSpec.hp, maxHp: wcSpec.hp,
        color: wcSpec.colors[0], ramPower: wcSpec.ramPower, driverId: null, aiDriver: false,
        sirenPhase: 0, smokeTimer: 0, destroyed: false,
      });
      this.spawnPickup(ex - 20, ey, 'medkit', 1);
      this.spawnParticles(ex, ey, '#38bdf8', 14, 140);
    } else if (picked === 'BANANA HEIST') {
      soundKind = 'crowd';
      caption = 'BANANA DROP!!';
      color = '#facc15';
      this.spawnPickup(ex, ey, 'cash', 90);
      this.spawnPickup(ex + 24, ey + 10, 'ammo', 1);
      this.spawnPickup(ex - 24, ey - 10, 'grenade', 2);
      this.spawnParticles(ex, ey, '#facc15', 18, 170);
    } else if (picked === 'DISCO FLASH MOB') {
      soundKind = 'crowd';
      caption = 'PARTY TIME!!';
      color = '#ec4899';
      this.spawnPickup(ex, ey, 'cash', 110);
      this.spawnPickup(ex + 18, ey - 12, 'armor', 1);
      for (const c of ['#ec4899', '#22d3ee', '#facc15', '#a3e635']) {
        this.spawnParticles(ex, ey, c, 8, 190);
      }
    } else if (picked === 'ALIEN PROBE DROP') {
      soundKind = 'alarm';
      caption = 'UFO SIGHTING!!';
      color = '#c084fc';
      const hbSpec = VEHICLE_SPECS.hoverboard;
      this.vehicles.push({
        id: this.nextVehicleId++, type: 'hoverboard', x: ex, y: ey, angle: Math.random() * Math.PI * 2,
        speed: 0, maxSpeed: hbSpec.maxSpeed, accel: hbSpec.accel, turnRate: hbSpec.turnRate,
        width: hbSpec.width, length: hbSpec.length, hp: hbSpec.hp, maxHp: hbSpec.hp,
        color: hbSpec.colors[0], ramPower: hbSpec.ramPower, driverId: null, aiDriver: false,
        sirenPhase: 0, smokeTimer: 0, destroyed: false,
      });
      this.spawnPickup(ex + 22, ey + 8, 'cash', 140);
      this.spawnPickup(ex - 22, ey - 8, 'ammo', 2);
      this.spawnParticles(ex, ey, '#c084fc', 20, 210);
    }

    // NO top spoiler banner! Let the player HEAR it and stumble right into the surprise!
    this.activeEncounters.push({
      x: ex,
      y: ey,
      label: picked,
      caption,
      soundKind,
      soundTimer: 5.5 + Math.random() * 3.5,
      discovered: initDist <= 185,
      timer: 48,
      color,
    });
    this.playEncounterSound(soundKind, initVol);
  }

  private collectPickup(idx: number) {
    const pk = this.pickups[idx];
    if (!pk) return;
    if (pk.kind === 'cash') {
      const bonus = Math.floor(pk.amount * (1 + (this.stats.lck - 5) * 0.04));
      this.cash += bonus;
      this.advanceQuest('earn', bonus);
      this.floatText(pk.x, pk.y - 12, `+$${bonus}`, '#22c55e');
      audio.pickup(true);
    } else if (pk.kind === 'scrap') {
      this.scrap += pk.amount;
      this.floatText(pk.x, pk.y - 12, `+${pk.amount} SCRAP`, '#cbd5e1');
      audio.pickup();
    } else if (pk.kind === 'medkit') {
      this.medkits += pk.amount;
      this.floatText(pk.x, pk.y - 12, `+${pk.amount} MEDKIT`, '#f8fafc');
      audio.pickup();
    } else if (pk.kind === 'armor') {
      this.player.armor = Math.min(100, this.player.armor + pk.amount);
      this.floatText(pk.x, pk.y - 12, `+${pk.amount} ARMOR`, '#38bdf8');
      audio.pickup();
    } else if (pk.kind === 'soda') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
      this.energy = 100;
      this.floatText(pk.x, pk.y - 12, '+ENERGY!', '#f43f5e');
      audio.heal();
    } else if (pk.kind === 'ammo') {
      for (const id of WEAPON_ORDER) {
        if (WEAPONS[id].ammoCost > 0) this.ammo[id] = (this.ammo[id] || 0) + pk.amount;
      }
      this.floatText(pk.x, pk.y - 12, `+${pk.amount} AMMO`, '#f59e0b');
      audio.pickup();
    } else if (pk.kind === 'weapon' && pk.weaponId) {
      const w = WEAPONS[pk.weaponId];
      if (!this.ownedWeapons.includes(pk.weaponId)) {
        this.ownedWeapons.push(pk.weaponId);
        this.activeWeapon = pk.weaponId;
        this.player.weapon = pk.weaponId;
        this.ammo[pk.weaponId] = Math.max(this.ammo[pk.weaponId] || 0, 18);
        this.floatText(pk.x, pk.y - 14, `FOUND ${w.name.toUpperCase()}!`, '#facc15');
        this.banner(`PICKED UP ${w.name.toUpperCase()}`, 2.6);
      } else {
        this.ammo[pk.weaponId] = (this.ammo[pk.weaponId] || 0) + 12;
        this.floatText(pk.x, pk.y - 12, `+12 ${w.name} AMMO`, '#f59e0b');
      }
      audio.pickup(true);
    }
    this.pickups.splice(idx, 1);
  }

  private updatePickups(dt: number) {
    const mode = this.settings.autoPickup;
    if (mode === 'off') {
      void dt;
      return;
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      if (mode === 'ammo' && pk.kind !== 'cash' && pk.kind !== 'ammo' && pk.kind !== 'scrap') continue;
      if (Math.hypot(this.player.x - pk.x, this.player.y - pk.y) < COMBAT_CONFIG.pickupAutoRadius) {
        this.collectPickup(i);
      }
    }
    void dt;
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vz -= p.gravity * dt;
      if (p.z < 0) {
        p.z = 0;
        p.vz *= -0.3;
      }
    }
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const f = this.floatTexts[i];
      f.life -= dt;
      f.y += f.vy * dt;
      if (f.life <= 0) this.floatTexts.splice(i, 1);
    }
  }

  private updateWorkAndDeliveries(dt: number) {
    void dt;
    // Complete Express Courier & Black Smuggle quests when player reaches target destination
    for (const q of this.sideQuests) {
      if (q.completed || q.targetX === undefined || q.targetY === undefined) continue;
      if (q.type === 'delivery' || q.type === 'smuggle') {
        if (Math.hypot(this.player.x - q.targetX, this.player.y - q.targetY) < 76) {
          this.advanceQuest(q.type, 1);
          if (q.type === 'smuggle' && Math.random() < 0.45) {
            this.reportCrime(this.player.x, this.player.y, 1);
          }
        }
      }
    }

    // Chop Shop vehicle selloff when player drives a stolen vehicle into Rusty Chop Shop bay
    if (this.player.vehicleId !== null) {
      const chopSt = this.stations.find((s) => s.type === 'chop_shop');
      const v = this.vehicles.find((veh) => veh.id === this.player.vehicleId);
      if (v && chopSt && Math.hypot(v.x - chopSt.x, v.y - chopSt.y) < 110 && Math.abs(v.speed) < 55) {
        const hasChopQuest = this.sideQuests.some((q) => !q.completed && q.type === 'chop_car');
        if (v.stolen || hasChopQuest) {
          this.exitVehicle(this.player, v);
          v.destroyed = true;
          v.speed = 0;
          this.cash += 140;
          this.scrap += 10;
          this.advanceQuest('earn', 140);
          this.advanceQuest('chop_car', 1);
          this.floatText(v.x, v.y - 24, '+$140 +10 SCRAP!', '#f97316');
          this.banner('CHOP SHOP PAID: +$140 & +10 SCRAP!', 3.2);
          audio.craft();
          this.saveToSlot(this.activeSlot);
        }
      }
    }
  }

  private advanceQuest(type: Quest['type'], amount: number) {
    if (amount <= 0) return;
    const all = [this.mainQuest, ...this.sideQuests].filter(Boolean) as Quest[];
    for (const q of all) {
      if (q.completed || q.type !== type) continue;
      q.progress = Math.min(q.target, q.progress + amount);
      if (q.progress >= q.target) {
        q.completed = true;
        this.cash += q.rewardCash;
        this.reputation += q.rewardRep ?? 5;
        this.gainXp(60);
        this.banner(`JOB COMPLETE: ${q.title} (+$${q.rewardCash})`, 4.2);
        audio.victory();
        this.saveToSlot(this.activeSlot);
      }
    }
  }

  private findNearbyGarageStation(radius: number): Station | undefined {
    return this.stations.find(
      (s) =>
        (s.type === 'garage' || s.type === 'chop_shop') &&
        Math.hypot(s.x - this.player.x, s.y - this.player.y) <= radius
    );
  }

  private findTuningVehicle(): Vehicle | undefined {
    if (this.player.vehicleId !== null) {
      const cur = this.vehicles.find((v) => v.id === this.player.vehicleId);
      if (cur) return cur;
    }
    let best: Vehicle | undefined;
    let bestDist: number = VEHICLE_TUNING_CONFIG.interactRadiusFoot;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      const d = Math.hypot(v.x - this.player.x, v.y - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  private computePropFacing(prop: PropType, tx: number, ty: number): 0 | 1 | 2 | 3 {
    // Road-facing street props: aim toward nearest road/highway tile within 5 tiles (0=S, 1=E, 2=N, 3=W)
    if (
      prop === 'street_lamp' ||
      prop === 'bench' ||
      prop === 'bus_stop' ||
      prop === 'traffic_light' ||
      prop === 'planter_box'
    ) {
      const isRoad = (x: number, y: number) => {
        const g = this.tiles[y]?.[x]?.ground;
        return (
          g === 'road_h' ||
          g === 'road_v' ||
          g === 'road_x' ||
          g === 'highway_h' ||
          g === 'highway_v' ||
          g === 'highway_x' ||
          g === 'bridge'
        );
      };
      for (let d = 1; d <= 5; d++) {
        if (isRoad(tx + d, ty)) return 1; // East
        if (isRoad(tx - d, ty)) return 3; // West
        if (isRoad(tx, ty + d)) return 0; // South
        if (isRoad(tx, ty - d)) return 2; // North
      }
      return 0;
    }
    // Wall-hugging interior & curb props: orient back against adjacent wall/solid prop
    if (
      prop === 'sofa' ||
      prop === 'desk' ||
      prop === 'fridge' ||
      prop === 'stove' ||
      prop === 'toilet' ||
      prop === 'vending' ||
      prop === 'atm'
    ) {
      const isWall = (x: number, y: number) => {
        const p = this.tiles[y]?.[x]?.prop;
        return (
          p === 'brick_wall' ||
          p === 'wood_wall' ||
          p === 'interior_wall' ||
          p === 'steel_wall' ||
          p === 'glass_window'
        );
      };
      if (isWall(tx, ty - 1)) return 0; // wall north -> face south
      if (isWall(tx, ty + 1)) return 2; // wall south -> face north
      if (isWall(tx - 1, ty)) return 1; // wall west -> face east
      if (isWall(tx + 1, ty)) return 3; // wall east -> face west
    }
    return 0;
  }

  private updateContextAction() {
    if (this.player.vehicleId !== null) {
      const nearGarage = this.findNearbyGarageStation(VEHICLE_TUNING_CONFIG.interactRadiusDriving);
      if (nearGarage) {
        this.currentContext = { kind: 'station', label: 'TUNE', subLabel: nearGarage.label };
        return;
      }
      this.currentContext = { kind: 'exit', label: 'EXIT', subLabel: 'Leave Vehicle' };
      return;
    }

    // Priority 0: nearby pickup when manual pickup is enabled
    if (this.settings.autoPickup !== 'all') {
      const pkIdx = this.pickups.findIndex(
        (pk) =>
          (this.settings.autoPickup === 'off' || (pk.kind !== 'cash' && pk.kind !== 'ammo' && pk.kind !== 'scrap')) &&
          Math.hypot(pk.x - this.player.x, pk.y - this.player.y) < COMBAT_CONFIG.pickupInteractRadius
      );
      if (pkIdx >= 0) {
        const pk = this.pickups[pkIdx];
        const name = pk.kind === 'weapon' && pk.weaponId ? WEAPONS[pk.weaponId].name : pk.kind.toUpperCase();
        this.currentContext = { kind: 'pickup', label: 'TAKE', subLabel: name };
        return;
      }
    }

    // Priority 1: nearby vehicle
    const nearVeh = this.vehicles.find(
      (v) => !v.destroyed && Math.hypot(v.x - this.player.x, v.y - this.player.y) < 58
    );
    if (nearVeh) {
      this.currentContext = { kind: 'vehicle', label: 'DRIVE', subLabel: VEHICLE_SPECS[nearVeh.type].label };
      return;
    }

    // Priority 2: interactive tile prop (work_board / factory_bench / timber_pile / dumpster / safe / punching_bag / vending / atm)
    const extra = this.features.context();
    if (extra) {
      this.currentContext = { kind: 'station', label: extra.label, subLabel: extra.subLabel };
      return;
    }

    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor(this.player.y / TILE_SIZE);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const t = this.tiles[pty + dy]?.[ptx + dx];
        if (!t) continue;
        if (t.prop === 'work_board') {
          this.currentContext = { kind: 'station', label: 'JOBS', subLabel: 'Contract Board' };
          return;
        }
        if (t.prop === 'factory_bench' && (!t.lootCooldown || t.lootCooldown <= 0)) {
          this.currentContext = { kind: 'factory', label: 'WORK', subLabel: 'Factory Shift' };
          return;
        }
        if (t.prop === 'timber_pile') {
          this.currentContext = {
            kind: 'timber',
            label: 'LOGS',
            subLabel: this.timber > 0 ? `Sell Timber (${this.timber})` : 'Timber Depot',
          };
          return;
        }
        if (t.prop === 'dumpster' && (!t.lootCooldown || t.lootCooldown <= 0)) {
          this.currentContext = { kind: 'dumpster', label: 'LOOT', subLabel: 'Dumpster' };
          return;
        }
        if (t.prop === 'safe') {
          this.currentContext = { kind: 'safe', label: 'CRACK', subLabel: 'Safe' };
          return;
        }
        if (t.prop === 'punching_bag') {
          this.currentContext = { kind: 'bag', label: 'TRAIN', subLabel: '+STR / +END' };
          return;
        }
        if (t.prop === 'vending') {
          this.currentContext = { kind: 'vending', label: 'BUY', subLabel: 'Soda $15' };
          return;
        }
        if (t.prop === 'atm' || t.prop === 'generator') {
          this.currentContext = { kind: 'atm', label: 'HACK', subLabel: t.prop === 'atm' ? 'ATM Terminal' : 'Power Box' };
          return;
        }
        if (t.prop === 'metro_kiosk') {
          this.currentContext = { kind: 'metro', label: 'METRO', subLabel: 'Fast Travel' };
          return;
        }
      }
    }

    // Priority 2.5: Stranded / Victim / Hiker Random Encounter help
    const encNpc = this.actors.find(
      (a) =>
        !a.isPlayer &&
        !a.dead &&
        !a.encounterRewarded &&
        (a.encounterRole === 'victim' || a.encounterRole === 'stranded' || a.encounterRole === 'hiker') &&
        Math.hypot(a.x - this.player.x, a.y - this.player.y) < 58
    );
    if (encNpc) {
      this.currentContext = { kind: 'encounter', label: 'HELP', subLabel: encNpc.name || 'Assist Citizen' };
      return;
    }

    // Priority 2.6: Lootable human corpses (Topic 15)
    const lootCorpse = this.corpses.find(
      (c) =>
        !c.isAnimal &&
        !c.looted &&
        Math.hypot(c.x - this.player.x, c.y - this.player.y) < COMBAT_CONFIG.corpseLootRadius
    );
    if (lootCorpse) {
      this.currentContext = { kind: 'corpse', label: 'LOOT', subLabel: 'Search Body' };
      return;
    }

    // Priority 3: NPC Shopkeepers & Metro Agents standing behind interior counters
    const shopNpc = this.actors.find(
      (a) =>
        !a.isPlayer &&
        !a.dead &&
        !a.hostileToPlayer &&
        a.vehicleId === null &&
        (a.isTravelAgent || Boolean(a.shopType)) &&
        Math.hypot(a.x - this.player.x, a.y - this.player.y) < 58
    );
    if (shopNpc) {
      if (shopNpc.isTravelAgent) {
        this.currentContext = { kind: 'metro', label: 'METRO', subLabel: shopNpc.shopLabel || 'Metro Fast Travel' };
      } else if (shopNpc.shopType === 'garage' || shopNpc.shopType === 'chop_shop') {
        this.currentContext = { kind: 'shop_npc', label: 'TUNE', subLabel: shopNpc.shopLabel || shopNpc.name || 'Mod Garage' };
      } else {
        this.currentContext = { kind: 'shop_npc', label: 'SHOP', subLabel: shopNpc.shopLabel || shopNpc.name || 'Vendor' };
      }
      return;
    }

    const nearGarageBay = this.findNearbyGarageStation(92);
    if (nearGarageBay) {
      this.currentContext = { kind: 'station', label: 'TUNE', subLabel: nearGarageBay.label };
      return;
    }

    // Priority 4: living citizen/NPC to talk
    const npc = this.actors.find(
      (a) =>
        !a.isPlayer &&
        !a.dead &&
        !a.isFollower &&
        !a.hostileToPlayer &&
        a.vehicleId === null &&
        !a.shopType &&
        !a.isTravelAgent &&
        Math.hypot(a.x - this.player.x, a.y - this.player.y) < 52
    );
    if (npc) {
      this.currentContext = { kind: 'npc', label: 'TALK', subLabel: npc.name || 'Local' };
      return;
    }

    const mate = this.features.crew().find((c) => Math.hypot(c.x - this.player.x, c.y - this.player.y) < 40);
    if (mate) {
      this.currentContext = { kind: 'npc', label: 'TALK', subLabel: 'Crew' };
      return;
    }

    this.currentContext = { kind: 'none', label: '', subLabel: '' };
  }

  public handleContextInteract() {
    if (this.player.vehicleId !== null) {
      const nearGarage = this.findNearbyGarageStation(VEHICLE_TUNING_CONFIG.interactRadiusDriving);
      if (nearGarage) {
        this.openStationByType(nearGarage.type, nearGarage.label);
        return;
      }
      const v = this.vehicles.find((veh) => veh.id === this.player.vehicleId);
      if (v) this.exitVehicle(this.player, v);
      return;
    }

    if (this.settings.autoPickup !== 'all') {
      const pkIdx = this.pickups.findIndex(
        (pk) =>
          (this.settings.autoPickup === 'off' || (pk.kind !== 'cash' && pk.kind !== 'ammo' && pk.kind !== 'scrap')) &&
          Math.hypot(pk.x - this.player.x, pk.y - this.player.y) < COMBAT_CONFIG.pickupInteractRadius
      );
      if (pkIdx >= 0) {
        this.collectPickup(pkIdx);
        return;
      }
    }

    const nearVeh = this.vehicles.find(
      (v) => !v.destroyed && Math.hypot(v.x - this.player.x, v.y - this.player.y) < 58
    );
    if (nearVeh) {
      this.tryEnterVehicle(nearVeh);
      return;
    }

    if (this.features.interact()) return;

    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor(this.player.y / TILE_SIZE);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = ptx + dx;
        const ty = pty + dy;
        const t = this.tiles[ty]?.[tx];
        if (!t) continue;
        if (t.prop === 'work_board') {
          this.openStationByType('work_board', 'Contract Board');
          return;
        }
        if (t.prop === 'factory_bench' && (!t.lootCooldown || t.lootCooldown <= 0)) {
          if (this.onMinigameOpen) {
            this.minigameTarget = { kind: 'factory', tx, ty };
            this.mode = 'minigame_factory';
            this.onMinigameOpen('factory', tx, ty);
            this.pushHud();
          }
          return;
        }
        if (t.prop === 'timber_pile') {
          if (this.timber > 0) {
            const logs = this.timber;
            const payout = logs * 32;
            const scrapBonus = logs * 2;
            this.timber = 0;
            this.cash += payout;
            this.scrap += scrapBonus;
            this.reputation += 3;
            this.advanceQuest('earn', payout);
            this.floatText(tx * TILE_SIZE + 16, ty * TILE_SIZE, `+$${payout} +${scrapBonus} SCRAP`, '#22c55e');
            this.banner(`TIMBER SOLD (${logs} LOGS): +$${payout} & +${scrapBonus} SCRAP!`, 3.2);
            audio.pickup(true);
            this.saveToSlot(this.activeSlot);
          } else {
            this.banner('CHOP TREES IN TIMBERWOOD FOREST TO COLLECT LOGS!', 2.8);
          }
          this.pushHud();
          return;
        }
        if (t.prop === 'dumpster' && (!t.lootCooldown || t.lootCooldown <= 0)) {
          t.lootCooldown = 60;
          const cashFound = 12 + Math.floor(Math.random() * 28 + this.stats.lck * 2);
          const scrapFound = 2 + Math.floor(Math.random() * 4);
          this.cash += cashFound;
          this.scrap += scrapFound;
          this.advanceQuest('earn', cashFound);
          this.trainStat('lck', 0.14);
          this.floatText(tx * TILE_SIZE + 16, ty * TILE_SIZE, `+$${cashFound} +${scrapFound} SCRAP`, '#fde047');
          audio.pickup(true);
          return;
        }
        if (t.prop === 'safe') {
          if (this.onMinigameOpen) {
            this.minigameTarget = { kind: 'safe', tx, ty };
            this.mode = 'minigame_safe';
            this.onMinigameOpen('safe', tx, ty);
            this.pushHud();
          } else {
            this.damageTile(tx, ty, 200, true);
          }
          return;
        }
        if (t.prop === 'punching_bag') {
          this.performMelee(this.player, 'fists');
          return;
        }
        if (t.prop === 'vending' && this.cash >= 15) {
          this.cash -= 15;
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 28);
          this.energy = 100;
          this.floatText(this.player.x, this.player.y - 24, '+28 HP!', '#38bdf8');
          audio.heal();
          return;
        }
        if (t.prop === 'atm' || t.prop === 'generator') {
          if (this.onMinigameOpen) {
            this.minigameTarget = { kind: 'hack', tx, ty };
            this.mode = 'minigame_hack';
            this.onMinigameOpen('hack', tx, ty);
            this.pushHud();
          } else {
            this.damageTile(tx, ty, 120, true);
            this.reportCrime(tx * TILE_SIZE + 16, ty * TILE_SIZE + 16, 2);
          }
          return;
        }
        if (t.prop === 'metro_kiosk') {
          this.mode = 'metro';
          audio.pickup();
          this.pushHud();
          return;
        }
      }
    }

    const encNpc = this.actors.find(
      (a) =>
        !a.isPlayer &&
        !a.dead &&
        !a.encounterRewarded &&
        (a.encounterRole === 'victim' || a.encounterRole === 'stranded' || a.encounterRole === 'hiker') &&
        Math.hypot(a.x - this.player.x, a.y - this.player.y) < 58
    );
    if (encNpc) {
      encNpc.encounterRewarded = true;
      const tip = 85 + Math.floor(Math.random() * 45);
      this.cash += tip;
      this.reputation += 6;
      this.advanceQuest('earn', tip);
      this.gainXp(35);
      this.addSpeech(encNpc, `Thank you!! +$${tip}`, 'heart', 3.5);
      this.floatText(encNpc.x, encNpc.y - 24, `+$${tip} HERO BONUS!`, '#38bdf8');
      audio.victory();
      this.pushHud();
      return;
    }

    const lootCorpse = this.corpses.find(
      (c) =>
        !c.isAnimal &&
        !c.looted &&
        Math.hypot(c.x - this.player.x, c.y - this.player.y) < COMBAT_CONFIG.corpseLootRadius
    );
    if (lootCorpse) {
      lootCorpse.looted = true;
      const gotCash = 8 + Math.floor(Math.random() * 28);
      const gotScrap = Math.random() < 0.45 ? 1 + Math.floor(Math.random() * 2) : 0;
      this.cash += gotCash;
      this.scrap += gotScrap;
      this.advanceQuest('earn', gotCash);
      this.floatText(lootCorpse.x, lootCorpse.y - 16, gotScrap ? `+$${gotCash} +${gotScrap} SCRAP` : `+$${gotCash}`, '#fde047');
      audio.pickup(true);
      this.pushHud();
      return;
    }

    const shopNpc = this.actors.find(
      (a) =>
        !a.isPlayer &&
        !a.dead &&
        !a.hostileToPlayer &&
        a.vehicleId === null &&
        (a.isTravelAgent || Boolean(a.shopType)) &&
        Math.hypot(a.x - this.player.x, a.y - this.player.y) < 58
    );
    if (shopNpc) {
      if (shopNpc.isTravelAgent) {
        this.mode = 'metro';
        audio.pickup();
        this.pushHud();
        return;
      }
      if (shopNpc.shopType) {
        this.openStationByType(shopNpc.shopType, shopNpc.shopLabel);
        return;
      }
    }

    const nearGarageBay = this.findNearbyGarageStation(92);
    if (nearGarageBay) {
      this.openStationByType(nearGarageBay.type, nearGarageBay.label);
      return;
    }

    const npc = this.actors.find(
      (a) =>
        !a.isPlayer &&
        !a.dead && !a.isFollower &&
        !a.hostileToPlayer &&
        a.vehicleId === null &&
        !a.shopType &&
        !a.isTravelAgent &&
        Math.hypot(a.x - this.player.x, a.y - this.player.y) < 52
    );
    if (npc) {
      this.openTalk(npc);
    }
    if (!npc) {
      const mate = this.features.crew().find((c) => Math.hypot(c.x - this.player.x, c.y - this.player.y) < 40);
      if (mate) this.openTalk(mate);
    }
  }

  private openStationByType(type: Station['type'], titleOverride?: string) {
    this.activeShopStation = type;
    if (titleOverride !== undefined) this.activeShopTitle = titleOverride;
    const cityLabel = 'METRO CITY';
    const stMatch = this.stations.find((s) => s.type === type);
    const title = titleOverride || stMatch?.label || type.toUpperCase();

    if (type === 'metro') {
      this.mode = 'metro';
      this.pushHud();
      return;
    }
    if (type === 'work_board') {
      if (this.availableContracts.length === 0) this.refreshContracts(true);
      this.mode = 'quests';
      this.pushHud();
      return;
    }
    if (type === 'scrap_yard') {
      this.openCraft();
      return;
    }
    if (type === 'motel') {
      const items: ShopItem[] = [
        { id: 'motel_rent', name: 'Rent Room ($40)', icon: '🛏️', desc: 'Full HP, energy & skip to morning (-1 wanted)', price: 40 },
        { id: 'motel_snack', name: 'Mini-Bar Snack', icon: '🥤', desc: '+30 HP & energy', price: 15 },
      ];
      this.mode = 'shop';
      this.onShopOpen(title, 'Rest & lay low overnight', items, type);
      this.pushHud();
      return;
    }
    if (type === 'safehouse') {
      const items: ShopItem[] = this.safehouseOwned
        ? [
            { id: 'safe_sleep', name: 'Sleep Till Morning', icon: '😴', desc: 'FREE full heal, energy & -1 wanted star', price: 0 },
            { id: 'safe_stash', name: 'Deposit $100', icon: '🏦', desc: 'Move $100 cash to bank vault', price: 0 },
          ]
        : [
            { id: 'buy_safehouse', name: 'Buy Safehouse', icon: '🏠', desc: 'Permanent home — sleep free anytime!', price: 450 },
          ];
      this.mode = 'shop';
      this.onShopOpen(`${cityLabel} SAFEHOUSE`, this.safehouseOwned ? 'Owned property' : 'Real estate for sale', items, type);
      this.pushHud();
      return;
    }
    if (type === 'gym') {
      const items: ShopItem[] = [
        { id: 'train_str', name: 'Heavy Lifting', icon: '💪', desc: '+1 STR (Unlimited)', price: 45 },
        { id: 'train_agi', name: 'Sprint Drills', icon: '🏃', desc: '+1 AGI (Unlimited)', price: 45 },
        { id: 'train_end', name: 'Sparring Ring', icon: '🛡️', desc: '+1 END & +6 Max HP', price: 45 },
        { id: 'train_int', name: 'Street Tactics', icon: '🧠', desc: '+1 INT (Unlimited)', price: 50 },
      ];
      this.mode = 'shop';
      this.onShopOpen(title, 'Unlimited stat training', items, type);
      this.pushHud();
      return;
    }
    if (type === 'clinic') {
      const items: ShopItem[] = [
        { id: 'heal_full', name: 'Full Treatment', icon: '💊', desc: 'Restore 100% HP', price: 55 },
        { id: 'buy_medkit', name: 'Medkit', icon: '🩹', desc: '+1 portable Medkit', price: 45 },
        { id: 'buy_armor', name: 'Kevlar Vest', icon: '🛡️', desc: 'Refill Armor to 100', price: 85 },
      ];
      this.mode = 'shop';
      this.onShopOpen(title, 'Patch up & armor', items, type);
      this.pushHud();
      return;
    }
    if (type === 'diner') {
      const items: ShopItem[] = [
        { id: 'meal', name: 'Street Special', icon: '🍜', desc: '+60 HP & +100 Energy', price: 28 },
        { id: 'coffee', name: 'Espresso Shot', icon: '☕', desc: 'Speed buff +1 AGI', price: 32 },
      ];
      this.mode = 'shop';
      this.onShopOpen(title, 'Hot food & drinks', items, type);
      this.pushHud();
      return;
    }
    if (type === 'chop_shop' || type === 'garage') {
      const v = this.findTuningVehicle();
      const vLabel = v
        ? `${VEHICLE_SPECS[v.type].label} · HP ${Math.round(v.hp)}/${Math.round(v.maxHp)}`
        : 'Pull a vehicle into the cyan bay to tune';
      const items: ShopItem[] = [
        {
          id: 'fix_car',
          name: 'Full Repair',
          icon: '🔧',
          desc: v ? `Restore ${VEHICLE_SPECS[v.type].label} to 100% HP` : 'No vehicle nearby',
          price: VEHICLE_TUNING_CONFIG.repairPrice,
          owned: Boolean(v && !v.destroyed && v.hp >= v.maxHp - 1),
        },
        {
          id: 'bribe_cops',
          name: 'Cool Heat (Respray Plate)',
          icon: '🚓',
          desc: 'Clear all Wanted stars',
          price: VEHICLE_TUNING_CONFIG.bribePrice,
          owned: this.wanted === 0,
        },
      ];
      if (v) {
        const engLv = v.engineLv || 0;
        const nextEng = VEHICLE_TUNING_CONFIG.engine[engLv];
        items.push({
          id: 'tune_engine',
          name: nextEng ? `Engine Tune Lv${nextEng.lv}` : 'Engine Tune MAX',
          icon: '⚙️',
          desc: nextEng ? nextEng.desc : 'Maximum engine tuning installed',
          price: nextEng ? nextEng.price : 0,
          owned: !nextEng,
        });
        const trbLv = v.turboLv || 0;
        const nextTrb = VEHICLE_TUNING_CONFIG.turbo[trbLv];
        items.push({
          id: 'tune_turbo',
          name: nextTrb ? `Turbocharger Lv${nextTrb.lv}` : 'Turbocharger MAX',
          icon: '💨',
          desc: nextTrb ? nextTrb.desc : 'Twin-turbo kit installed',
          price: nextTrb ? nextTrb.price : 0,
          owned: !nextTrb,
        });
        const armLv = v.armorLv || 0;
        const nextArm = VEHICLE_TUNING_CONFIG.armor[armLv];
        items.push({
          id: 'tune_armor',
          name: nextArm ? `Armor Plating Lv${nextArm.lv}` : 'Armor Plating MAX',
          icon: '🛡️',
          desc: nextArm ? nextArm.desc : 'Reinforced chassis maxed',
          price: nextArm ? nextArm.price : 0,
          owned: !nextArm,
        });
        const tirLv = v.tireLv || 0;
        const nextTir = VEHICLE_TUNING_CONFIG.tires[tirLv];
        items.push({
          id: 'tune_tires',
          name: nextTir ? `Sport Tires Lv${nextTir.lv}` : 'Sport Tires MAX',
          icon: '🛞',
          desc: nextTir ? nextTir.desc : 'Grip & drift tires maxed',
          price: nextTir ? nextTir.price : 0,
          owned: !nextTir,
        });
        for (const p of VEHICLE_TUNING_CONFIG.paints) {
          items.push({
            id: `paint_${p.id}`,
            name: `Paint: ${p.name}`,
            icon: '🎨',
            desc: 'Gloss body respray',
            price: VEHICLE_TUNING_CONFIG.paintPrice,
            owned: v.color.toLowerCase() === p.color.toLowerCase(),
          });
        }
        for (const n of VEHICLE_TUNING_CONFIG.neons) {
          items.push({
            id: `neon_${n.id}`,
            name: n.name,
            icon: '💡',
            desc: n.color ? 'Underbody neon glow (shines at night)' : 'Remove neon kit',
            price: n.color ? VEHICLE_TUNING_CONFIG.neonPrice : 0,
            owned: (v.underglow || '') === n.color,
          });
        }
      }
      this.mode = 'shop';
      this.onShopOpen(title, vLabel, items, type);
      this.pushHud();
      return;
    }

    // Gun shop or Black Market
    const pool = type === 'black_market'
      ? (['katana', 'flame', 'molotov', 'rocket', 'rifle'] as WeaponId[])
      : (['bat', 'taser', 'pistol', 'shotgun', 'smg', 'rifle'] as WeaponId[]);
    const items: ShopItem[] = pool.map((id) => {
      const w = WEAPONS[id];
      return {
        id: `wpn_${id}`,
        name: w.name,
        icon: w.icon,
        desc: `DMG ${w.damage} · ${w.source}`,
        price: w.price,
        owned: this.ownedWeapons.includes(id),
        rarity: w.rarity,
      };
    });
    items.push({ id: 'buy_ammo', name: 'Ammo Crate', icon: '📦', desc: '+25 ammo for all guns', price: 40 });
    items.push({ id: 'buy_nades', name: 'Molotov Pack', icon: '🍾', desc: '+3 Throwables', price: 65 });
    this.mode = 'shop';
    this.onShopOpen(title, type === 'black_market' ? 'Illegal gear' : 'Weapons & ammo', items, type);
    this.pushHud();
  }

  public buyShopItem(id: string) {
    if (id.startsWith('wpn_')) {
      const wid = id.slice(4) as WeaponId;
      const w = WEAPONS[wid];
      if (this.ownedWeapons.includes(wid) || this.cash < w.price) return;
      this.cash -= w.price;
      this.ownedWeapons.push(wid);
      this.activeWeapon = wid;
      this.player.weapon = wid;
      this.ammo[wid] = Math.max(this.ammo[wid] || 0, 24);
      audio.pickup(true);
    } else if (id === 'buy_ammo' && this.cash >= 40) {
      this.cash -= 40;
      for (const k of WEAPON_ORDER) if (WEAPONS[k].ammoCost > 0) this.ammo[k] += 25;
      audio.pickup();
    } else if (id === 'buy_nades' && this.cash >= 65) {
      this.cash -= 65;
      this.grenades += 3;
      audio.pickup();
    } else if (id === 'heal_full' && this.cash >= 55) {
      this.cash -= 55;
      this.player.hp = this.player.maxHp;
      audio.heal();
    } else if (id === 'buy_medkit' && this.cash >= 45) {
      this.cash -= 45;
      this.medkits++;
      audio.pickup();
    } else if (id === 'buy_armor' && this.cash >= 85) {
      this.cash -= 85;
      this.player.armor = 100;
      audio.pickup();
    } else if (id === 'meal' && this.cash >= 28) {
      this.cash -= 28;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 60);
      this.energy = 100;
      audio.heal();
    } else if (id === 'coffee' && this.cash >= 32) {
      this.cash -= 32;
      this.trainStat('agi', 1);
      audio.heal();
    } else if (id === 'bribe_cops' && this.cash >= VEHICLE_TUNING_CONFIG.bribePrice && this.wanted > 0) {
      this.cash -= VEHICLE_TUNING_CONFIG.bribePrice;
      this.wanted = 0;
      this.wantedPhase = 'none';
      audio.pickup(true);
    } else if (id === 'fix_car' && this.cash >= VEHICLE_TUNING_CONFIG.repairPrice) {
      const v = this.findTuningVehicle();
      if (v) {
        this.cash -= VEHICLE_TUNING_CONFIG.repairPrice;
        v.hp = v.maxHp;
        v.destroyed = false;
        this.floatText(v.x, v.y - 24, 'REPAIRED!', '#22d3ee');
        audio.craft();
      }
    } else if (id === 'tune_engine') {
      const v = this.findTuningVehicle();
      const lv = v?.engineLv || 0;
      const tier = VEHICLE_TUNING_CONFIG.engine[lv];
      if (v && tier && this.cash >= tier.price) {
        const spec = VEHICLE_SPECS[v.type];
        const prevSpeedMult = lv > 0 ? VEHICLE_TUNING_CONFIG.engine[lv - 1].speedMult : 1;
        const prevAccelMult = lv > 0 ? VEHICLE_TUNING_CONFIG.engine[lv - 1].accelMult : 1;
        this.cash -= tier.price;
        v.engineLv = tier.lv;
        v.maxSpeed = Math.round((v.maxSpeed / prevSpeedMult) * tier.speedMult);
        v.accel = Math.round((v.accel / prevAccelMult) * tier.accelMult);
        void spec;
        this.floatText(v.x, v.y - 24, `ENGINE LV${tier.lv}!`, '#facc15');
        audio.craft();
      }
    } else if (id === 'tune_turbo') {
      const v = this.findTuningVehicle();
      const lv = v?.turboLv || 0;
      const tier = VEHICLE_TUNING_CONFIG.turbo[lv];
      if (v && tier && this.cash >= tier.price) {
        const prevSpeedMult = lv > 0 ? VEHICLE_TUNING_CONFIG.turbo[lv - 1].speedMult : 1;
        const prevAccelMult = lv > 0 ? VEHICLE_TUNING_CONFIG.turbo[lv - 1].accelMult : 1;
        this.cash -= tier.price;
        v.turboLv = tier.lv;
        v.maxSpeed = Math.round((v.maxSpeed / prevSpeedMult) * tier.speedMult);
        v.accel = Math.round((v.accel / prevAccelMult) * tier.accelMult);
        this.floatText(v.x, v.y - 24, `TURBO LV${tier.lv}!`, '#38bdf8');
        audio.craft();
      }
    } else if (id === 'tune_armor') {
      const v = this.findTuningVehicle();
      const lv = v?.armorLv || 0;
      const tier = VEHICLE_TUNING_CONFIG.armor[lv];
      if (v && tier && this.cash >= tier.price) {
        const prevBonus = lv > 0 ? VEHICLE_TUNING_CONFIG.armor[lv - 1].hpBonus : 0;
        const baseHp = VEHICLE_SPECS[v.type].hp;
        this.cash -= tier.price;
        v.armorLv = tier.lv;
        v.maxHp = Math.round(baseHp * (1 + tier.hpBonus));
        v.hp = Math.min(v.maxHp, v.hp + Math.round(baseHp * (tier.hpBonus - prevBonus)));
        v.ramPower = +(v.ramPower + 0.3).toFixed(2);
        this.floatText(v.x, v.y - 24, `ARMOR LV${tier.lv}!`, '#94a3b8');
        audio.craft();
      }
    } else if (id === 'tune_tires') {
      const v = this.findTuningVehicle();
      const lv = v?.tireLv || 0;
      const tier = VEHICLE_TUNING_CONFIG.tires[lv];
      if (v && tier && this.cash >= tier.price) {
        const prevTurn = lv > 0 ? VEHICLE_TUNING_CONFIG.tires[lv - 1].turnMult : 1;
        this.cash -= tier.price;
        v.tireLv = tier.lv;
        v.turnRate = +((v.turnRate / prevTurn) * tier.turnMult).toFixed(2);
        this.floatText(v.x, v.y - 24, `TIRES LV${tier.lv}!`, '#22c55e');
        audio.craft();
      }
    } else if (id.startsWith('paint_') && this.cash >= VEHICLE_TUNING_CONFIG.paintPrice) {
      const v = this.findTuningVehicle();
      const p = VEHICLE_TUNING_CONFIG.paints.find((x) => `paint_${x.id}` === id);
      if (v && p && v.color.toLowerCase() !== p.color.toLowerCase()) {
        this.cash -= VEHICLE_TUNING_CONFIG.paintPrice;
        v.color = p.color;
        this.floatText(v.x, v.y - 24, `${p.name.toUpperCase()}!`, p.color);
        audio.craft();
      }
    } else if (id.startsWith('neon_')) {
      const v = this.findTuningVehicle();
      const n = VEHICLE_TUNING_CONFIG.neons.find((x) => `neon_${x.id}` === id);
      if (v && n && (v.underglow || '') !== n.color) {
        const cost = n.color ? VEHICLE_TUNING_CONFIG.neonPrice : 0;
        if (this.cash >= cost) {
          this.cash -= cost;
          v.underglow = n.color || undefined;
          this.floatText(v.x, v.y - 24, n.color ? 'NEON ON!' : 'NEON OFF', n.color || '#cbd5e1');
          audio.craft();
        }
      }
    } else if (id === 'train_str' && this.cash >= 45) {
      this.cash -= 45;
      this.trainStat('str', 1);
    } else if (id === 'train_agi' && this.cash >= 45) {
      this.cash -= 45;
      this.trainStat('agi', 1);
    } else if (id === 'train_end' && this.cash >= 45) {
      this.cash -= 45;
      this.trainStat('end', 1);
    } else if (id === 'train_int' && this.cash >= 50) {
      this.cash -= 50;
      this.trainStat('int', 1);
    } else if (id === 'motel_rent' && this.cash >= 40) {
      this.cash -= 40;
      this.motelRented = true;
      this.sleepAtHome(false);
    } else if (id === 'motel_snack' && this.cash >= 15) {
      this.cash -= 15;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 30);
      this.energy = 100;
      audio.heal();
    } else if (id === 'buy_safehouse' && this.cash >= 450 && !this.safehouseOwned) {
      this.cash -= 450;
      this.safehouseOwned = true;
      this.banner('SAFEHOUSE PURCHASED! SLEEP FREE ANYTIME', 3.6);
      audio.victory();
    } else if (id === 'safe_sleep' && this.safehouseOwned) {
      this.sleepAtHome(true);
    } else if (id === 'safe_stash' && this.safehouseOwned) {
      this.bankDeposit(100);
    }
    if (this.activeShopStation) {
      this.openStationByType(this.activeShopStation, this.activeShopTitle);
    }
    this.pushHud();
  }

  public completeMinigame(success: boolean) {
    const tgt = this.minigameTarget;
    this.minigameTarget = null;
    this.mode = 'playing';
    if (!tgt) {
      this.pushHud();
      return;
    }
    const wx = tgt.tx * TILE_SIZE + 16;
    const wy = tgt.ty * TILE_SIZE + 16;
    if (tgt.kind === 'factory') {
      const t = this.tiles[tgt.ty]?.[tgt.tx];
      if (success) {
        const pay = 165 + Math.floor(Math.random() * 45);
        this.cash += pay;
        this.scrap += 10;
        this.reputation += 4;
        this.advanceQuest('earn', pay);
        this.advanceQuest('factory', 1);
        this.trainStat('end', 0.4);
        this.gainXp(55);
        this.floatText(wx, wy - 18, `+$${pay} +10 SCRAP!`, '#22c55e');
        this.banner(`FACTORY SHIFT COMPLETE: +$${pay} & +10 SCRAP!`, 3.2);
        audio.victory();
        if (t) t.lootCooldown = 25;
      } else {
        this.cash += 35;
        this.player.hp = Math.max(10, this.player.hp - 8);
        this.floatText(wx, wy - 18, 'PRESS JAM! +$35', '#f59e0b');
        this.banner('PRESS JAMMED! PARTIAL PAY +$35', 2.8);
        audio.hurt();
        if (t) t.lootCooldown = 10;
      }
      this.saveToSlot(this.activeSlot);
      this.pushHud();
      return;
    }

    if (tgt.kind === 'sink') {
      const sv = this.vehicles.find((veh) => veh.id === this.sinkingVehicleId);
      this.sinkingVehicleId = null;
      this.player.vehicleId = null;
      if (sv) {
        sv.driverId = null;
        sv.destroyed = true;
      }
      if (success) {
        this.breath = Math.max(this.breath, WATER_CONFIG.breathMaxSec * 0.7);
        this.floatText(this.player.x, this.player.y - 26, 'ESCAPED SINKING CAR!', '#38bdf8');
        this.banner('DOOR KICKED OPEN! SWIM TO SHORE!', 2.8);
        audio.splash(0.8);
      } else {
        this.breath = WATER_CONFIG.breathMaxSec * 0.2;
        this.player.hp = Math.max(8, this.player.hp - 28);
        this.floatText(this.player.x, this.player.y - 26, 'NEARLY DROWNED! -28 HP', '#ef4444');
        this.banner('CAR SANK! YOU BARELY SURFACED!', 3.2);
        audio.hurt();
      }
      this.pushHud();
      return;
    }

    if (success) {
      if (tgt.kind === 'safe') {
        const cashOut = 220 + Math.floor(Math.random() * 140);
        this.cash += cashOut;
        this.advanceQuest('earn', cashOut);
        this.advanceQuest('loot_safe', 1);
        this.floatText(wx, wy - 18, `+$${cashOut} CRACKED!`, '#facc15');
        this.banner(`SAFE CRACKED! +$${cashOut}`, 3.0);
        const t = this.tiles[tgt.ty]?.[tgt.tx];
        if (t) {
          t.prop = 'none';
          t.solid = false;
        }
        // Bonus rare weapon drop chance!
        if (!this.ownedWeapons.includes('pistol') || Math.random() < 0.45) {
          const dropW: WeaponId = !this.ownedWeapons.includes('pistol') ? 'pistol' : 'smg';
          this.pickups.push({
            id: this.nextPickupId++,
            x: wx,
            y: wy,
            kind: 'weapon',
            amount: 1,
            weaponId: dropW,
            bobPhase: 0,
          });
        }
      } else {
        const cashOut = 140 + Math.floor(Math.random() * 90);
        this.cash += cashOut;
        this.advanceQuest('earn', cashOut);
        this.advanceQuest('atm_heist', 1);
        this.floatText(wx, wy - 18, `+$${cashOut} HACKED!`, '#22c55e');
        this.banner(`SYSTEM HACKED! +$${cashOut}`, 3.0);
        const t = this.tiles[tgt.ty]?.[tgt.tx];
        if (t) t.lootCooldown = 90;
      }
      this.trainStat('int', 0.35);
      this.gainXp(45);
      audio.victory();
      this.saveToSlot(this.activeSlot);
    } else {
      this.floatText(wx, wy - 18, 'ALARM TRIGGERED!', '#ef4444');
      this.banner('SECURITY ALARM! WATCH OUT!', 3.0);
      this.reportCrime(wx, wy, 2);
      audio.sirenBlip();
    }
    this.pushHud();
  }

  public sleepAtHome(isOwned: boolean) {
    this.player.hp = this.player.maxHp;
    this.energy = 100;
    this.dayTime = 0.29;
    this.dayNumber++;
    if (this.wanted > 0) this.wanted = Math.max(0, this.wanted - 1);
    this.banner(isOwned ? `DAY ${this.dayNumber} — RESTED AT SAFEHOUSE` : `DAY ${this.dayNumber} — CHECKED OUT OF MOTEL`, 3.4);
    audio.heal();
    this.saveToSlot(this.activeSlot);
    this.pushHud();
  }

  public rentMotel() {
    if (this.cash < 40) {
      this.banner('NEED $40 TO RENT A MOTEL ROOM', 2.4);
      return;
    }
    this.cash -= 40;
    this.motelRented = true;
    this.sleepAtHome(false);
  }

  public buySafehouse() {
    if (this.safehouseOwned || this.cash < 450) {
      this.banner(this.safehouseOwned ? 'SAFEHOUSE ALREADY OWNED' : 'NEED $450 TO BUY SAFEHOUSE', 2.4);
      return;
    }
    this.cash -= 450;
    this.safehouseOwned = true;
    this.banner('BAYVIEW SAFEHOUSE PURCHASED!', 3.4);
    audio.victory();
    this.saveToSlot(this.activeSlot);
    this.pushHud();
  }

  public bankDeposit(amt: number) {
    const move = Math.min(Math.floor(this.cash), Math.max(0, amt));
    if (move <= 0) return;
    this.cash -= move;
    this.bankCash += move;
    audio.pickup(true);
    this.floatText(this.player.x, this.player.y - 24, `DEPOSITED $${move}`, '#22c55e');
    this.pushHud();
  }

  public bankWithdraw(amt: number) {
    const move = Math.min(Math.floor(this.bankCash), Math.max(0, amt));
    if (move <= 0) return;
    this.bankCash -= move;
    this.cash += move;
    audio.pickup();
    this.floatText(this.player.x, this.player.y - 24, `WITHDREW $${move}`, '#facc15');
    this.pushHud();
  }

  public setWaypoint(tx: number, ty: number) {
    const cx = Math.max(0, Math.min(WORLD_W - 1, tx)) * TILE_SIZE + 16;
    const cy = Math.max(0, Math.min(WORLD_H - 1, ty)) * TILE_SIZE + 16;
    this.waypoint = { x: cx, y: cy };
    audio.pickup();
    this.pushHud();
  }

  public clearWaypoint() {
    this.waypoint = null;
    this.pushHud();
  }

  public getStationCoords(type: Station['type']): { tx: number; ty: number } | null {
    const st = this.stations.find((s) => s.type === type);
    if (!st) return null;
    return { tx: Math.floor(st.x / TILE_SIZE), ty: Math.floor(st.y / TILE_SIZE) };
  }

  public openCraft() {
    const items: ShopItem[] = [
      { id: 'up_weapon', name: `Upgrade Weapons (Lv.${this.weaponLevel + 1})`, icon: '⚒️', desc: '+16% damage on all weapons', price: 0, scrapCost: 8 + this.weaponLevel * 4 },
      { id: 'craft_med', name: 'Craft Medkit', icon: '🩹', desc: '+1 Medkit from scrap', price: 0, scrapCost: 4 },
      { id: 'craft_molotov', name: 'Craft Molotov x2', icon: '🍾', desc: '+2 Throwables', price: 0, scrapCost: 5 },
      { id: 'craft_ammo', name: 'Craft Ammo x20', icon: '📦', desc: '+20 Ammo all guns', price: 0, scrapCost: 6 },
    ];
    this.mode = 'craft';
    this.onCraftOpen(items);
    this.pushHud();
  }

  public craftItem(id: string) {
    if (id === 'up_weapon') {
      const cost = 8 + this.weaponLevel * 4;
      if (this.scrap < cost) return;
      this.scrap -= cost;
      this.weaponLevel++;
      audio.craft();
    } else if (id === 'craft_med' && this.scrap >= 4) {
      this.scrap -= 4;
      this.medkits++;
      audio.craft();
    } else if (id === 'craft_molotov' && this.scrap >= 5) {
      this.scrap -= 5;
      this.grenades += 2;
      audio.craft();
    } else if (id === 'craft_ammo' && this.scrap >= 6) {
      this.scrap -= 6;
      for (const k of WEAPON_ORDER) if (WEAPONS[k].ammoCost > 0) this.ammo[k] += 20;
      audio.craft();
    }
    this.openCraft();
  }

  private openTalk(npc: Actor) {
    this.activeTalkNpcId = npc.id;
    const chaDiscount = Math.max(0.55, 1 - (this.stats.cha - 5) * 0.03);
    const opts: TalkOption[] = [
      { id: 'chat', label: 'Small Talk', icon: '💬', desc: 'Build rapport & gain +CHA' },
      ...this.features.talkOptions(npc, chaDiscount),
      ...(npc.isFollower ? [] : [{ id: 'mug', label: 'Intimidate', icon: '💢', desc: 'Demand cash (risks witness!)' }]),
    ];
    this.mode = 'talk';
    this.onTalkOpen(npc, opts);
    this.pushHud();
  }

  public handleTalkOption(id: string) {
    const npc = this.actors.find((a) => a.id === this.activeTalkNpcId);
    this.mode = 'playing';
    if (!npc || npc.dead) {
      this.pushHud();
      return;
    }
    if (id === 'chat') {
      this.trainStat('cha', 0.35);
      this.addSpeech(npc, this.pickRandom(NPC_SPEECH.greet), 'chat');
      this.reputation += 1;
    } else if (this.features.talk(id, npc, Math.max(0.55, 1 - (this.stats.cha - 5) * 0.03))) {
      // ลูกน้อง / โน้มน้าว
    } else if (id === 'mug') {
      const amt = npc.isRich ? 90 : 35;
      this.cash += amt;
      this.reputation -= 4;
      this.floatText(npc.x, npc.y - 20, `+$${amt}`, '#fde047');
      if (npc.personality === 'brave') {
        npc.hostileToPlayer = true;
        npc.aiState = 'attack';
      } else {
        this.reportCrime(npc.x, npc.y, 1);
      }
    }
    this.pushHud();
  }

  public toggleMute(): boolean {
    const next = !audio.muted;
    audio.muted = next;
    this.settings.muted = next;
    saveSettings(this.settings);
    this.pushHud();
    return next;
  }

  public selectWeapon(id: WeaponId) {
    if (!this.ownedWeapons.includes(id)) return;
    this.activeWeapon = id;
    this.player.weapon = id;
    this.pushHud();
  }

  private invalidateChunkAt(tx: number, ty: number) {
    const cx = Math.floor(tx / CHUNK_TILES);
    const cy = Math.floor(ty / CHUNK_TILES);
    this.terrainChunks.delete(`${cx},${cy}`);
  }

  /** เตรียมแผ่นรอบจอล่วงหน้า เฉพาะตอนกล้องเปลี่ยน chunk และเว้นจังหวะลดอาการกระตุก */
  private prefetchChunk(cx0: number, cy0: number, cx1: number, cy1: number) {
    const dx = Math.sign(this.camX - this.prevCamX);
    const dy = Math.sign(this.camY - this.prevCamY);
    this.prevCamX = this.camX;
    this.prevCamY = this.camY;
    if (this.prefetchCooldown > 0) {
      this.prefetchCooldown--;
      return;
    }
    const keyNow = `${cx0},${cy0},${cx1},${cy1},${dx},${dy}`;
    if (keyNow === this.lastPrefetchKey) return;
    const maxCx = Math.ceil(WORLD_W / CHUNK_TILES) - 1;
    const maxCy = Math.ceil(WORLD_H / CHUNK_TILES) - 1;
    let bestCx = -1;
    let bestCy = -1;
    let bestScore = -1e9;
    const midX = (cx0 + cx1) * 0.5;
    const midY = (cy0 + cy1) * 0.5;
    for (let cy = Math.max(0, cy0 - (dy < 0 ? 1 : 0)); cy <= Math.min(maxCy, cy1 + (dy > 0 ? 1 : 0)); cy++) {
      for (let cx = Math.max(0, cx0 - (dx < 0 ? 1 : 0)); cx <= Math.min(maxCx, cx1 + (dx > 0 ? 1 : 0)); cx++) {
        if (this.terrainChunks.has(`${cx},${cy}`)) continue;
        const score = (cx - midX) * dx + (cy - midY) * dy;
        if (score > bestScore) {
          bestScore = score;
          bestCx = cx;
          bestCy = cy;
        }
      }
    }
    if (bestCx >= 0) {
      this.getOrBuildChunk(bestCx, bestCy);
      this.prefetchCooldown = 3;
    } else {
      this.lastPrefetchKey = keyNow;
    }
  }

  private getOrBuildChunk(cx: number, cy: number): HTMLCanvasElement {
    const key = `${cx},${cy}`;
    const hit = this.terrainChunks.get(key);
    if (hit) {
      // ย้ายไปท้ายคิว = เพิ่งใช้
      this.terrainChunks.delete(key);
      this.terrainChunks.set(key, hit);
      return hit;
    }

    const c = document.createElement('canvas');
    c.width = CHUNK_TILES * TILE_SIZE;
    c.height = CHUNK_TILES * TILE_SIZE;
    const cctx = c.getContext('2d')!;
    cctx.imageSmoothingEnabled = false;

    const x0 = cx * CHUNK_TILES;
    const y0 = cy * CHUNK_TILES;
    const x1 = Math.min(WORLD_W - 1, x0 + CHUNK_TILES - 1);
    const y1 = Math.min(WORLD_H - 1, y0 + CHUNK_TILES - 1);

    const isAsphalt = (g?: string) =>
      g === 'road_h' || g === 'road_v' || g === 'road_x' || g === 'highway_h' || g === 'highway_v' || g === 'highway_x';
    const isCurbedDeck = (g: string) =>
      g === 'sidewalk' || g === 'cobble' || g === 'brick_plaza' || g === 'floor_concrete';

    cctx.save();
    cctx.translate(-x0 * TILE_SIZE, -y0 * TILE_SIZE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const t = this.tiles[ty][tx];
        drawTileGroundStatic(cctx, t, tx, ty);
        drawGroundDecal(cctx, this.tiles, tx, ty);

        // Accurate multi-lane markings baked ONCE per chunk: single double-yellow centerline, crisp white edge lines, zebra crosswalks!
        if (isAsphalt(t.ground)) {
          const px = tx * TILE_SIZE;
          const py = ty * TILE_SIZE;
          const isH = t.ground === 'road_h' || t.ground === 'highway_h';
          const isV = t.ground === 'road_v' || t.ground === 'highway_v';
          const isX = t.ground === 'road_x' || t.ground === 'highway_x';
          const isHwy = t.ground.startsWith('highway_');
          const rN = isAsphalt(this.tiles[ty - 1]?.[tx]?.ground);
          const rS = isAsphalt(this.tiles[ty + 1]?.[tx]?.ground);
          const rW = isAsphalt(this.tiles[ty]?.[tx - 1]?.ground);
          const rE = isAsphalt(this.tiles[ty]?.[tx + 1]?.ground);

          if (isH) {
            if (!rN) {
              cctx.fillStyle = 'rgba(241,245,249,0.58)';
              cctx.fillRect(px, py + 2, TILE_SIZE, 2);
            }
            if (!rS) {
              cctx.fillStyle = 'rgba(241,245,249,0.58)';
              cctx.fillRect(px, py + TILE_SIZE - 4, TILE_SIZE, 2);
            }
            // Exact centerline divider between upper 2 lanes and lower 2 lanes
            const rN2 = isAsphalt(this.tiles[ty - 2]?.[tx]?.ground);
            if (rN && !rN2 && rS) {
              cctx.fillStyle = '#facc15';
              if (isHwy) {
                cctx.fillRect(px, py + TILE_SIZE - 3, TILE_SIZE, 1.5);
                cctx.fillRect(px, py + TILE_SIZE + 0.5, TILE_SIZE, 1.5);
              } else {
                cctx.fillRect(px + 3, py + TILE_SIZE - 1, 10, 2);
                cctx.fillRect(px + 19, py + TILE_SIZE - 1, 10, 2);
              }
            }
          } else if (isV) {
            if (!rW) {
              cctx.fillStyle = 'rgba(241,245,249,0.58)';
              cctx.fillRect(px + 2, py, 2, TILE_SIZE);
            }
            if (!rE) {
              cctx.fillStyle = 'rgba(241,245,249,0.58)';
              cctx.fillRect(px + TILE_SIZE - 4, py, 2, TILE_SIZE);
            }
            // Exact centerline divider between west 2 lanes and east 2 lanes
            const rW2 = isAsphalt(this.tiles[ty]?.[tx - 2]?.ground);
            if (rW && !rW2 && rE) {
              cctx.fillStyle = '#facc15';
              if (isHwy) {
                cctx.fillRect(px + TILE_SIZE - 3, py, 1.5, TILE_SIZE);
                cctx.fillRect(px + TILE_SIZE + 0.5, py, 1.5, TILE_SIZE);
              } else {
                cctx.fillRect(px + TILE_SIZE - 1, py + 3, 2, 10);
                cctx.fillRect(px + TILE_SIZE - 1, py + 19, 2, 10);
              }
            }
          } else if (isX) {
            // Zebra crosswalk stripes strictly on intersection perimeter entries
            const nRoad = this.tiles[ty - 1]?.[tx]?.ground;
            const sRoad = this.tiles[ty + 1]?.[tx]?.ground;
            const wRoad = this.tiles[ty]?.[tx - 1]?.ground;
            const eRoad = this.tiles[ty]?.[tx + 1]?.ground;
            cctx.fillStyle = 'rgba(241,245,249,0.52)';
            if (nRoad === 'road_v' || nRoad === 'highway_v') {
              for (let i = 3; i < TILE_SIZE - 3; i += 8) cctx.fillRect(px + i, py + 2, 4, 8);
            }
            if (sRoad === 'road_v' || sRoad === 'highway_v') {
              for (let i = 3; i < TILE_SIZE - 3; i += 8) cctx.fillRect(px + i, py + TILE_SIZE - 10, 4, 8);
            }
            if (wRoad === 'road_h' || wRoad === 'highway_h') {
              for (let i = 3; i < TILE_SIZE - 3; i += 8) cctx.fillRect(px + 2, py + i, 8, 4);
            }
            if (eRoad === 'road_h' || eRoad === 'highway_h') {
              for (let i = 3; i < TILE_SIZE - 3; i += 8) cctx.fillRect(px + TILE_SIZE - 10, py + i, 8, 4);
            }
          }
        }

        if (isCurbedDeck(t.ground)) {
          const px = tx * TILE_SIZE;
          const py = ty * TILE_SIZE;
          // Raised 2.5D concrete sidewalk curbs on ALL 4 road-adjacent borders!
          if (isAsphalt(this.tiles[ty + 1]?.[tx]?.ground)) {
            cctx.fillStyle = '#0f1419';
            cctx.fillRect(px, py + TILE_SIZE - 1, TILE_SIZE, 6);
            cctx.fillStyle = '#6b7280';
            cctx.fillRect(px, py + TILE_SIZE - 1, TILE_SIZE, 4);
            cctx.fillStyle = '#cbd5e1';
            cctx.fillRect(px, py + TILE_SIZE - 2, TILE_SIZE, 1.5);
            cctx.fillStyle = 'rgba(0,0,0,0.34)';
            cctx.fillRect(px, py + TILE_SIZE + 5, TILE_SIZE, 4);
          }
          if (isAsphalt(this.tiles[ty - 1]?.[tx]?.ground)) {
            cctx.fillStyle = '#cbd5e1';
            cctx.fillRect(px, py, TILE_SIZE, 2.5);
            cctx.fillStyle = '#4b5563';
            cctx.fillRect(px, py + 2.5, TILE_SIZE, 1);
          }
          if (isAsphalt(this.tiles[ty]?.[tx - 1]?.ground)) {
            cctx.fillStyle = '#cbd5e1';
            cctx.fillRect(px, py, 2.5, TILE_SIZE);
            cctx.fillStyle = '#4b5563';
            cctx.fillRect(px + 2.5, py, 1, TILE_SIZE);
          }
          if (isAsphalt(this.tiles[ty]?.[tx + 1]?.ground)) {
            cctx.fillStyle = '#64748b';
            cctx.fillRect(px + TILE_SIZE - 3, py, 3, TILE_SIZE);
            cctx.fillStyle = 'rgba(0,0,0,0.24)';
            cctx.fillRect(px + TILE_SIZE, py, 3, TILE_SIZE);
          }
        }
      }
    }
    cctx.restore();

    this.terrainChunks.set(key, c);
    while (this.terrainChunks.size > this.maxChunks) {
      this.terrainChunks.delete(this.terrainChunks.keys().next().value as string);
    }
    return c;
  }

  public render() {
    const ctx = this.ctx;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, this.vw, this.vh);

    const shakeAmt = this.settings.shake ? this.shake : 0;
    const sx = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
    const sy = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
    const camX = Math.floor(this.camX + sx);
    const camY = Math.floor(this.camY + sy);

    const sun = this.computeSunState();
    const { nightAlpha, sunDx, sunDy } = sun;
    const isWet = this.weather === 'rain' || this.weather === 'storm';

    ctx.save();
    ctx.translate(-camX, -camY);

    // 1. Chunked Ground Layer + animated water/wet puddles/fire overlay
    const x0 = Math.max(0, Math.floor(camX / TILE_SIZE) - 1);
    const y0 = Math.max(0, Math.floor(camY / TILE_SIZE) - 1);
    const x1 = Math.min(WORLD_W - 1, Math.ceil((camX + this.vw) / TILE_SIZE) + 1);
    const y1 = Math.min(WORLD_H - 1, Math.ceil((camY + this.vh) / TILE_SIZE) + 1);
    // ของตั้งสูง (ต้นไม้ เสาไฟ) ที่ฐานอยู่นอกจอเล็กน้อยต้องยังถูกวาด
    const px0 = Math.max(0, x0 - PROP_MARGIN_TILES);
    const px1 = Math.min(WORLD_W - 1, x1 + PROP_MARGIN_TILES);
    const py1 = Math.min(WORLD_H - 1, y1 + PROP_MARGIN_TILES);

    const cx0 = Math.floor(x0 / CHUNK_TILES);
    const cy0 = Math.floor(y0 / CHUNK_TILES);
    const cx1 = Math.floor(x1 / CHUNK_TILES);
    const cy1 = Math.floor(y1 / CHUNK_TILES);
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const chunk = this.getOrBuildChunk(cx, cy);
        ctx.drawImage(chunk, cx * CHUNK_TILES * TILE_SIZE, cy * CHUNK_TILES * TILE_SIZE);
      }
    }
    this.prefetchChunk(cx0, cy0, cx1, cy1);

    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const t = this.tiles[ty][tx];
        if (
          t.ground === 'water' ||
          t.ground === 'pool_water' ||
          (t.burning && t.burning > 0) ||
          (isWet && t.variant === 0 && !t.buildingId && (t.ground === 'road_h' || t.ground === 'road_v' || t.ground === 'sidewalk'))
        ) {
          drawTileGroundDynamic(ctx, t, tx, ty, isWet, this.time);
        }
      }
    }

    // 2. Smooth wheel-aligned tire drift / skid marks (batched by color to cut stroke calls 20x!)
    if (this.tireTracks.length > 0 && this.settings.quality !== 'low') {
      const groups = new Map<string, TireTrack[]>();
      for (let i = 0; i < this.tireTracks.length; i++) {
        const tr = this.tireTracks[i];
        if (
          Math.max(tr.x1, tr.x2) < camX - 24 ||
          Math.min(tr.x1, tr.x2) > camX + this.vw + 24 ||
          Math.max(tr.y1, tr.y2) < camY - 24 ||
          Math.min(tr.y1, tr.y2) > camY + this.vh + 24
        ) {
          continue;
        }
        let arr = groups.get(tr.color);
        if (!arr) {
          arr = [];
          groups.set(tr.color, arr);
        }
        arr.push(tr);
      }
      if (groups.size > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        for (const [color, arr] of groups) {
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.2;
          ctx.lineWidth = 6.2;
          ctx.beginPath();
          for (let i = 0; i < arr.length; i++) {
            const tr = arr[i];
            ctx.moveTo(tr.x1, tr.y1);
            ctx.lineTo(tr.x2, tr.y2);
          }
          ctx.stroke();

          ctx.globalAlpha = 0.54;
          ctx.lineWidth = 4;
          ctx.beginPath();
          for (let i = 0; i < arr.length; i++) {
            const tr = arr[i];
            ctx.moveTo(tr.x1, tr.y1);
            ctx.lineTo(tr.x2, tr.y2);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 3. Scorch & blood decals (viewport-culled, skip save/rotate/restore for axis-aligned decals!)
    for (let i = 0; i < this.decals.length; i++) {
      const d = this.decals[i];
      if (d.x < camX - 40 || d.x > camX + this.vw + 40 || d.y < camY - 40 || d.y > camY + this.vh + 40) continue;
      if (Math.abs(d.angle) < 0.05) {
        ctx.fillStyle = d.color;
        ctx.globalAlpha = d.alpha;
        ctx.fillRect(d.x - d.w / 2, d.y - d.h / 2, d.w, d.h);
      } else {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.angle);
        ctx.fillStyle = d.color;
        ctx.globalAlpha = d.alpha;
        ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    for (const c of this.corpses) {
      if (c.x < camX - 40 || c.x > camX + this.vw + 40 || c.y < camY - 40 || c.y > camY + this.vh + 40) continue;
      drawCorpse(ctx, c);
    }

    this.features.drawGround(ctx, x0, y0, x1, y1);

    // 3.5. Glowing cyan Auto Tuning Garage drive-up service bay markers
    for (let i = 0; i < this.stations.length; i++) {
      const st = this.stations[i];
      if (st.type !== 'garage' && st.type !== 'chop_shop') continue;
      if (st.x < camX - 96 || st.x > camX + this.vw + 96 || st.y < camY - 96 || st.y > camY + this.vh + 96) continue;
      const pulse = 0.55 + 0.35 * Math.sin(this.time * 3.8);
      ctx.save();
      ctx.fillStyle = `rgba(6, 182, 212, ${0.14 * pulse})`;
      ctx.fillRect(st.x - 36, st.y - 28, 72, 56);
      ctx.strokeStyle = `rgba(34, 211, 238, ${0.72 * pulse})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.strokeRect(st.x - 36, st.y - 28, 72, 56);
      ctx.setLineDash([]);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('MOD BAY', st.x, st.y + 3);
      ctx.restore();
    }

    // 4. Flat interior floor rugs before unified Y-sort pass
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const t = this.tiles[ty][tx];
        if (t.prop === 'rug') {
          drawProp(ctx, t.prop, tx, ty, 1, this.time);
        }
      }
    }

    // 5. Unified Y-Sorted 2.5D Painter's Queue (reusable flat tagged array — zero closure GC churn!)
    const isWallLike = (p?: string) =>
      p === 'brick_wall' ||
      p === 'wood_wall' ||
      p === 'interior_wall' ||
      p === 'steel_wall' ||
      p === 'glass_window' ||
      p === 'door';

    const q = this.drawQueue;
    let qn = 0;
    const pushQ = () => {
      if (qn >= q.length) q.push({ kind: 0, sortY: 0 });
      return q[qn++];
    };
    // Reuse mask pool objects & collect visible lit tiles once (eliminates 2×1,380-tile lighting scans!)
    let maskIdx = 0;
    const litTiles = this.litTiles;
    litTiles.length = 0;

    for (let ty = y0; ty <= py1; ty++) {
      for (let tx = px0; tx <= px1; tx++) {
        const t = this.tiles[ty][tx];
        if (t.wallArt !== undefined && t.prop.endsWith('_wall')) {
          const e = pushQ();
          e.kind = 0;
          e.sortY = ty * TILE_SIZE + TILE_SIZE - 0.5;
          e.tx = tx;
          e.ty = ty;
          e.wallArt = t.wallArt;
        }
        if (t.burning && t.burning > 0) {
          litTiles.push({ kind: 1, tx, ty, wx: tx * TILE_SIZE + 16, wy: ty * TILE_SIZE + 16 });
        } else if (t.prop === 'street_lamp') {
          litTiles.push({ kind: 0, tx, ty, wx: tx * TILE_SIZE + 16, wy: ty * TILE_SIZE + 16 });
        } else if (t.prop === 'campfire' || t.prop === 'fire_barrel') {
          litTiles.push({ kind: 1, tx, ty, wx: tx * TILE_SIZE + 16, wy: ty * TILE_SIZE + 16 });
        } else if (t.prop === 'atm' || t.prop === 'vending' || t.prop === 'metro_kiosk') {
          litTiles.push({ kind: 2, tx, ty, wx: tx * TILE_SIZE + 16, wy: ty * TILE_SIZE + 16 });
        } else if (t.prop === 'door' || t.prop === 'glass_window') {
          litTiles.push({ kind: 3, tx, ty, wx: tx * TILE_SIZE + 16, wy: ty * TILE_SIZE + 16 });
        }
        if (t.prop === 'none' || t.prop === 'rug') continue;
        let mask: WallNeighborMask | undefined;
        if (isWallLike(t.prop)) {
          const nTile = this.tiles[ty - 1]?.[tx];
          const sTile = this.tiles[ty + 1]?.[tx];
          const eTile = this.tiles[ty]?.[tx + 1];
          const wTile = this.tiles[ty]?.[tx - 1];
          if (maskIdx >= this.maskPool.length) {
            this.maskPool.push({ n: false, s: false, e: false, w: false, isBath: false });
          }
          mask = this.maskPool[maskIdx++];
          mask.n = isWallLike(nTile?.prop);
          mask.s = isWallLike(sTile?.prop);
          mask.e = isWallLike(eTile?.prop);
          mask.w = isWallLike(wTile?.prop);
          mask.isBath =
            t.prop === 'interior_wall' &&
            (nTile?.ground === 'floor_bath' ||
              sTile?.ground === 'floor_bath' ||
              eTile?.ground === 'floor_bath' ||
              wTile?.ground === 'floor_bath');
        }
        const e = pushQ();
        e.kind = 1;
        e.sortY = getPropSortY(t.prop, ty, t.isDoorOpen);
        e.tx = tx;
        e.ty = ty;
        e.prop = t.prop;
        e.hpRatio = t.maxHp > 0 ? t.hp / t.maxHp : 1;
        e.isDoorOpen = t.isDoorOpen;
        e.lootCooldown = t.lootCooldown;
        e.mask = mask;
        e.facing = this.computePropFacing(t.prop, tx, ty);
      }
    }

    for (let i = 0; i < this.pickups.length; i++) {
      const pk = this.pickups[i];
      if (pk.x < camX - 30 || pk.x > camX + this.vw + 30 || pk.y < camY - 30 || pk.y > camY + this.vh + 30) continue;
      const e = pushQ();
      e.kind = 2;
      e.sortY = pk.y + 6;
      e.pickup = pk;
    }

    // Build small driver lookup map once per frame instead of actors.find per vehicle
    let driverMap: Map<number, Actor> | null = null;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.driverId === null) continue;
      if (v.x < camX - 90 || v.x > camX + this.vw + 90 || v.y < camY - 90 || v.y > camY + this.vh + 90) continue;
      if (!driverMap) {
        driverMap = new Map<number, Actor>();
        for (let j = 0; j < this.actors.length; j++) {
          const a = this.actors[j];
          if (a.vehicleId !== null) driverMap.set(a.id, a);
        }
      }
      break;
    }

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.x < camX - 90 || v.x > camX + this.vw + 90 || v.y < camY - 90 || v.y > camY + this.vh + 90) continue;
      const e = pushQ();
      e.kind = 3;
      e.sortY = v.y + Math.max(8, v.width * 0.28);
      e.vehicle = v;
      e.driver = v.driverId !== null && driverMap ? driverMap.get(v.driverId) : undefined;
    }

    for (let i = 0; i < this.animals.length; i++) {
      const an = this.animals[i];
      if (an.dead || an.x < camX - 40 || an.x > camX + this.vw + 40 || an.y < camY - 40 || an.y > camY + this.vh + 40) continue;
      const e = pushQ();
      e.kind = 4;
      e.sortY = an.y + 6;
      e.animal = an;
    }

    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      if (a.dead || a.vehicleId !== null) continue;
      if (a.x < camX - 60 || a.x > camX + this.vw + 60 || a.y < camY - 60 || a.y > camY + this.vh + 60) continue;
      const e = pushQ();
      e.kind = 5;
      e.sortY = a.y + 10;
      e.actor = a;
    }

    // Push unused slots to end and sort only the active prefix
    for (let i = qn; i < this.drawQueueLen; i++) q[i].sortY = 1e12;
    this.drawQueueLen = qn;
    if (qn > 1) {
      q.length = qn;
      q.sort((a, b) => a.sortY - b.sortY);
    }
    for (let i = 0; i < qn; i++) {
      const e = q[i];
      if (e.kind === 0) drawWallArt(ctx, e.wallArt!, e.tx!, e.ty!);
      else if (e.kind === 1) drawProp(ctx, e.prop!, e.tx!, e.ty!, e.hpRatio!, this.time, e.isDoorOpen, e.lootCooldown, e.mask, e.facing ?? 0);
      else if (e.kind === 2) drawPickup(ctx, e.pickup!, this.time);
      else if (e.kind === 3) drawVehicle(ctx, e.vehicle!, this.time, nightAlpha, e.driver, sunDx, sunDy);
      else if (e.kind === 4) drawAnimal(ctx, e.animal!, this.time);
      else {
        const a = e.actor!;
        if (a.isPlayer) {
          this.drawPlayerHolster(ctx, a);
          if (this.swimming) {
            ctx.save();
            ctx.strokeStyle = 'rgba(186,230,253,0.72)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(a.x, a.y + 6, 13 + Math.sin(this.time * 5) * 1.5, 6.5, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
        if (a.isPlayer && this.features.sneaking) {
          ctx.save();
          ctx.globalAlpha = 0.72;
          ctx.translate(a.x, a.y + 4);
          ctx.scale(1.06, 0.8);
          ctx.translate(-a.x, -a.y);
          drawActor(ctx, a, this.time);
          ctx.restore();
        } else {
          drawActor(ctx, a, this.time);
        }
      }
    }

    this.features.drawOverlay(ctx);

    // 6. Melee charge lunge preview & gun aim preview sightline
    if (this.mode === 'playing' && this.player.vehicleId === null && this.meleeCharge > 0.05) {
      const w = WEAPONS[this.activeWeapon];
      drawMeleeChargePreview(ctx, this.player.x, this.player.y, this.player.angle, this.meleeCharge, w.range);
    }

    const inp = this.input as unknown as { rightStick?: { id: number | null; dx: number; dy: number; mag: number } };
    if (this.mode === 'playing' && this.player.vehicleId === null && inp.rightStick && inp.rightStick.id !== null && inp.rightStick.mag > 0.22) {
      const w = WEAPONS[this.activeWeapon];
      if (w.speed > 0 && this.meleeCharge <= 0.05) {
        const ang = Math.atan2(inp.rightStick.dy, inp.rightStick.dx);
        drawAimPreview(ctx, this.player.x, this.player.y, ang, Math.min(260, w.range), w.spread);
      }
    }

    // 7. Projectiles (with crisp tracer streaks) & Particles
    for (const pr of this.projectiles) {
      if (!pr.isFlame && !pr.isGrenade) {
        const len = Math.min(20, Math.hypot(pr.vx, pr.vy) * 0.032);
        const ang = Math.atan2(pr.vy, pr.vx);
        ctx.strokeStyle = 'rgba(254, 249, 195, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pr.x, pr.y);
        ctx.lineTo(pr.x - Math.cos(ang) * len, pr.y - Math.sin(ang) * len);
        ctx.stroke();
      }
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.z - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    drawPowerLines(ctx, this.tiles, x0, y0, x1, y1);

    // 8. Cutaway Building Roofs & Upper Exterior Walls (drawn AFTER actors so closed roofs completely hide interiors!)
    for (const b of this.buildings) {
      const bx = b.tx * TILE_SIZE;
      const by = b.ty * TILE_SIZE;
      const bw = b.tw * TILE_SIZE;
      const bh = b.th * TILE_SIZE;
      if (bx + bw < camX - BUILDING_MARGIN || bx > camX + this.vw + BUILDING_MARGIN || by + bh < camY - BUILDING_MARGIN || by > camY + this.vh + BUILDING_MARGIN) continue;
      drawBuildingExteriorAndRoof(ctx, b, this.time, nightAlpha, sunDx, sunDy);
    }

    ctx.restore();

    // 9. Shader-Style Offscreen Lightmap, Additive Emissive Bloom, Wet Specular Reflections & Atmospheric Grading
    this.renderLightingAndAtmosphere(ctx, camX, camY, x0, y0, x1, y1, sun, isWet);

    // 10. Floating world texts drawn crisp above atmospheric tint so numbers/dialogue remain legible
    ctx.save();
    ctx.translate(-camX, -camY);
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    for (const f of this.floatTexts) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = '#0f172a';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    if (this.debugOverlay > 0) this.renderDebugOverlay(ctx, x0, y0, x1, y1);
    ctx.restore();
  }

  public toggleDebugOverlay(mode: 1 | 2 | 3 | 4) {
    this.debugOverlay = this.debugOverlay === mode ? 0 : mode;
    const names = ['OFF', 'F5: ROADS & LANES', 'F6: CURB SETBACK', 'F7: TREE SPACING', 'F8: TRAFFIC & HITBOX'];
    this.banner(`DEBUG OVERLAY: ${names[this.debugOverlay]}`, 2.0);
  }

  public runWorldValidator() {
    let roadTiles = 0;
    let roadBlocked = 0;
    let setbackViolations = 0;
    let treesTotal = 0;
    const isRoad = (g: string) => g.startsWith('road_') || g.startsWith('highway_');
    const sb = ROAD_CONFIG.sidewalkSetbackTiles;
    for (let y = 0; y < WORLD_H; y++) {
      const row = this.tiles[y];
      if (!row) continue;
      for (let x = 0; x < WORLD_W; x++) {
        const t = row[x];
        if (isRoad(t.ground)) {
          roadTiles++;
          if (t.solid && t.prop !== 'none') roadBlocked++;
        } else if (t.solid && t.prop !== 'none' && !t.buildingId) {
          let nearRoad = false;
          for (let dy = -sb + 1; dy <= sb - 1 && !nearRoad; dy++) {
            for (let dx = -sb + 1; dx <= sb - 1; dx++) {
              const nt = this.tiles[y + dy]?.[x + dx];
              if (nt && isRoad(nt.ground)) { nearRoad = true; break; }
            }
          }
          if (nearRoad) setbackViolations++;
        }
        if (t.prop === 'tree' || t.prop === 'pine' || t.prop === 'palm' || t.prop === 'birch' || t.prop === 'autumn_tree') treesTotal++;
      }
    }
    const summary = {
      roadTiles,
      roadBlocked,
      setbackViolations,
      treesTotal,
      vehiclesActive: this.vehicles.filter((v) => !v.destroyed).length,
      actorsAlive: this.actors.filter((a) => !a.dead).length,
      corpses: this.corpses.length,
    };
    console.table(summary);
    this.banner(
      `VALIDATOR: ${roadBlocked} road block · ${setbackViolations} curb prop · ${summary.vehiclesActive} cars`,
      4.2
    );
    return summary;
  }

  private renderDebugOverlay(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
    const mode = this.debugOverlay;
    const isRoad = (g: string) => g.startsWith('road_') || g.startsWith('highway_');
    if (mode === 1 || mode === 2) {
      for (let y = y0; y <= y1; y++) {
        const row = this.tiles[y];
        if (!row) continue;
        for (let x = x0; x <= x1; x++) {
          const t = row[x];
          const px = x * TILE_SIZE;
          const py = y * TILE_SIZE;
          if (mode === 1 && isRoad(t.ground)) {
            ctx.fillStyle = t.solid ? 'rgba(239,68,68,0.45)' : 'rgba(56,189,248,0.18)';
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          } else if (mode === 2 && !isRoad(t.ground)) {
            let touches = false;
            for (let dy = -1; dy <= 1 && !touches; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                const nt = this.tiles[y + dy]?.[x + dx];
                if (nt && isRoad(nt.ground)) { touches = true; break; }
              }
            }
            if (touches) {
              ctx.fillStyle = t.solid && t.prop !== 'none' && !t.buildingId ? 'rgba(239,68,68,0.55)' : 'rgba(250,204,21,0.14)';
              ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            }
          }
        }
      }
      if (mode === 1) {
        ctx.strokeStyle = 'rgba(250,204,21,0.75)';
        ctx.lineWidth = 2;
        for (const ry of H_ROADS) {
          const cy = (ry + 1) * TILE_SIZE;
          ctx.beginPath(); ctx.moveTo(x0 * TILE_SIZE, cy); ctx.lineTo((x1 + 1) * TILE_SIZE, cy); ctx.stroke();
        }
        for (const rx of V_ROADS) {
          const cx = (rx + 1) * TILE_SIZE;
          ctx.beginPath(); ctx.moveTo(cx, y0 * TILE_SIZE); ctx.lineTo(cx, (y1 + 1) * TILE_SIZE); ctx.stroke();
        }
      }
    } else if (mode === 3) {
      ctx.strokeStyle = 'rgba(74,222,128,0.55)';
      ctx.lineWidth = 1.5;
      for (let y = y0; y <= y1; y++) {
        const row = this.tiles[y];
        if (!row) continue;
        for (let x = x0; x <= x1; x++) {
          const p = row[x].prop;
          if (p === 'tree' || p === 'pine' || p === 'palm' || p === 'birch' || p === 'autumn_tree') {
            ctx.beginPath();
            ctx.arc(x * TILE_SIZE + 16, y * TILE_SIZE + 16, 40, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
    } else if (mode === 4) {
      for (const v of this.vehicles) {
        if (v.destroyed) continue;
        if (v.x < x0 * TILE_SIZE - 80 || v.x > (x1 + 1) * TILE_SIZE + 80 || v.y < y0 * TILE_SIZE - 80 || v.y > (y1 + 1) * TILE_SIZE + 80) continue;
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.rotate(v.angle);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-v.length * ROAD_CONFIG.cornerHalfLenMult, -v.width * ROAD_CONFIG.cornerHalfWidthMult, v.length * ROAD_CONFIG.cornerHalfLenMult * 2, v.width * ROAD_CONFIG.cornerHalfWidthMult * 2);
        // Forward car-follow check ray
        ctx.strokeStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(ROAD_CONFIG.vehCheckBase, 0);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawPlayerHolster(ctx: CanvasRenderingContext2D, a: Actor) {
    // Topic 18: crisp visible holstered secondary weapon (back sling or hip)
    let holsterId: WeaponId | null = null;
    for (let i = this.ownedWeapons.length - 1; i >= 0; i--) {
      const wid = this.ownedWeapons[i];
      if (wid !== this.activeWeapon && WEAPON_OFFSETS[wid]?.holsterSlot !== 'none') {
        holsterId = wid;
        break;
      }
    }
    if (!holsterId) return;
    const off = WEAPON_OFFSETS[holsterId];
    ctx.save();
    ctx.translate(a.x, a.y);
    if (off.holsterSlot === 'back') {
      ctx.rotate(-0.65);
      ctx.fillStyle = '#0c0a08';
      ctx.fillRect(-off.holsterLen / 2 - 1, -8, off.holsterLen + 2, 5);
      ctx.fillStyle = off.holsterColor;
      ctx.fillRect(-off.holsterLen / 2, -7, off.holsterLen, 3);
    } else {
      const side = Math.cos(a.angle) >= 0 ? -7 : 4;
      ctx.fillStyle = '#0c0a08';
      ctx.fillRect(side - 1, 1, 4, Math.min(9, off.holsterLen));
      ctx.fillStyle = off.holsterColor;
      ctx.fillRect(side, 2, 2, Math.min(7, off.holsterLen - 2));
    }
    ctx.restore();
  }

  public toggleCorpseDrag() {
    if (this.mode !== 'playing' || this.player.vehicleId !== null) return;
    if (this.draggingCorpse) {
      const c = this.draggingCorpse;
      this.draggingCorpse = null;
      if (this.isHideSpotNear(c.x, c.y)) {
        const idx = this.corpses.indexOf(c);
        if (idx >= 0) this.corpses.splice(idx, 1);
        this.gainXp(10);
        this.floatText(c.x, c.y - 16, 'BODY HIDDEN +10 XP', '#a5b4fc');
        audio.pickup(false);
      } else {
        this.floatText(c.x, c.y - 14, 'BODY DROPPED', '#cbd5e1');
      }
      this.pushHud();
      return;
    }
    const maxSq = COMBAT_CONFIG.corpseLootRadius * COMBAT_CONFIG.corpseLootRadius;
    const found = this.corpses.find((c) => {
      if (c.isAnimal) return false;
      const dx = c.x - this.player.x;
      const dy = c.y - this.player.y;
      return dx * dx + dy * dy < maxSq;
    });
    if (found) {
      this.draggingCorpse = found;
      this.floatText(found.x, found.y - 18, 'DRAGGING (K: DROP/HIDE)', '#fde047');
      this.pushHud();
    }
  }

  private isHideSpotNear(wx: number, wy: number): boolean {
    const tx = Math.floor(wx / TILE_SIZE);
    const ty = Math.floor(wy / TILE_SIZE);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const t = this.tiles[ty + dy]?.[tx + dx];
        if (!t) continue;
        if (t.ground === 'water' || t.prop === 'dumpster' || t.prop === 'hedge' || t.prop === 'bush_flower' || t.prop === 'reeds') {
          return true;
        }
      }
    }
    return false;
  }

  private renderLightingAndAtmosphere(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    sun: { nightAlpha: number; goldenFactor: number; dawnFactor: number; sunDx: number; sunDy: number; ambientR: number; ambientG: number; ambientB: number },
    isWet: boolean
  ) {
    const { nightAlpha, goldenFactor, dawnFactor } = sun;
    const quality = this.settings.quality;
    const lightStrength = Math.max(
      nightAlpha,
      goldenFactor * 0.65,
      dawnFactor * 0.45,
      this.weather === 'storm' ? 0.58 : this.weather === 'rain' ? 0.36 : 0
    );

    // Quality tier 'low': fast solid ambient tint (no offscreen multiply/bloom passes)
    if (quality === 'low') {
      if (nightAlpha > 0.08 || isWet) {
        ctx.fillStyle = `rgba(14, 24, 52, ${Math.min(0.46, nightAlpha * 0.42 + (isWet ? 0.14 : 0))})`;
        ctx.fillRect(0, 0, this.vw, this.vh);
      }
    } else if (lightStrength >= PERF_CONFIG.lightmapThreshold || isWet || this.thunderFlash > 0) {
      // Cached radial light sprites for blazing 60fps lightmap & bloom compositing
      const lampPool = getGlowSprite('rgba(255, 224, 152, 0.85)', 124);
      const firePool = getGlowSprite('rgba(255, 148, 56, 0.90)', 104);
      const neonPool = getGlowSprite('rgba(96, 198, 255, 0.66)', 76);
      const windowPool = getGlowSprite('rgba(255, 206, 128, 0.48)', 58);
      const playerAura = getGlowSprite('rgba(196, 218, 255, 0.50)', 136);
      const redGlow = getGlowSprite('rgba(248, 68, 68, 0.72)', 72);
      const blueGlow = getGlowSprite('rgba(56, 138, 255, 0.72)', 72);
      const tailGlow = getGlowSprite('rgba(248, 46, 46, 0.62)', 38);

      // A. Offscreen Half-Res Multiplicative Lightmap Pass
      const lctx = this.lightCtx;
      const lw = this.lightCanvas.width;
      const lh = this.lightCanvas.height;
      lctx.setTransform(1, 0, 0, 1, 0, 0);
      lctx.globalCompositeOperation = 'source-over';
      lctx.globalAlpha = 1;
      lctx.fillStyle = `rgb(${Math.round(sun.ambientR)}, ${Math.round(sun.ambientG)}, ${Math.round(sun.ambientB)})`;
      lctx.fillRect(0, 0, lw, lh);

      lctx.save();
      lctx.scale(0.5, 0.5);
      lctx.translate(-camX, -camY);
      lctx.globalCompositeOperation = 'lighter';

      if (nightAlpha > 0.12 && this.player && !this.player.dead) {
        lctx.globalAlpha = nightAlpha * 0.72;
        lctx.drawImage(playerAura, this.player.x - 136, this.player.y - 136);
      }

      const litTiles = this.litTiles;
      for (let i = 0; i < litTiles.length; i++) {
        const lt = litTiles[i];
        if (lt.kind === 0 && lightStrength > 0.14) {
          lctx.globalAlpha = Math.min(1, lightStrength * 1.05);
          lctx.drawImage(lampPool, lt.wx - 124, lt.wy - 132);
        } else if (lt.kind === 1) {
          const pulse = 0.85 + Math.sin(this.time * 13 + lt.tx * 2.1 + lt.ty) * 0.15;
          lctx.globalAlpha = Math.min(1, pulse * (0.45 + lightStrength * 0.55));
          lctx.drawImage(firePool, lt.wx - 104 * pulse, lt.wy - 104 * pulse, 208 * pulse, 208 * pulse);
        } else if (lt.kind === 2 && lightStrength > 0.2) {
          lctx.globalAlpha = Math.min(0.9, lightStrength * 0.85);
          lctx.drawImage(neonPool, lt.wx - 76, lt.wy - 76);
        } else if (lt.kind === 3 && nightAlpha > 0.25) {
          lctx.globalAlpha = nightAlpha * 0.75;
          lctx.drawImage(windowPool, lt.wx - 58, lt.wy - 58);
        }
      }

      for (const v of this.vehicles) {
        if (v.destroyed) continue;
        if (v.x < camX - 240 || v.x > camX + this.vw + 240 || v.y < camY - 240 || v.y > camY + this.vh + 240) continue;
        if (v.driverId === null && !v.aiDriver) continue;

        const cos = Math.cos(v.angle);
        const sin = Math.sin(v.angle);

        if (lightStrength > 0.1) {
          this.drawHeadlightCones(lctx, v, lightStrength * 0.95);
          const rx = v.x - cos * (v.length * 0.48);
          const ry = v.y - sin * (v.length * 0.48);
          lctx.globalAlpha = v.braking ? 0.95 : Math.min(0.65, lightStrength * 0.65);
          lctx.drawImage(tailGlow, rx - 38, ry - 38);
        }

        if (v.type === 'cop' || v.type === 'swat_van' || v.type === 'ambulance' || v.type === 'firetruck') {
          const flashA = Math.sin(this.time * 13 + v.id) > 0;
          lctx.globalAlpha = 0.42 + lightStrength * 0.52;
          lctx.drawImage(flashA ? redGlow : blueGlow, v.x - 72, v.y - 72);
        }
      }

      for (const pr of this.projectiles) {
        if (pr.isFlame || pr.isMolotov || pr.explosive > 0) {
          lctx.globalAlpha = 0.78;
          lctx.drawImage(firePool, pr.x - 64, pr.y - 64, 128, 128);
        }
      }
      lctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.lightCanvas, 0, 0, this.vw, this.vh);
      ctx.restore();

      // B. Additive Emissive Bloom & Wet-Asphalt Reflections Pass ('high' always, 'med' only at real night)
      if (quality === 'high' || (quality === 'med' && nightAlpha > 0.35)) {
        ctx.save();
        ctx.translate(-camX, -camY);
        ctx.globalCompositeOperation = 'lighter';

        for (let i = 0; i < litTiles.length; i++) {
          const lt = litTiles[i];
          if (lt.kind === 0 && lightStrength > 0.16) {
            ctx.globalAlpha = lightStrength * 0.24;
            ctx.drawImage(lampPool, lt.wx - 84, lt.wy - 96, 168, 168);
            if (isWet && quality === 'high') {
              ctx.globalAlpha = 0.14 + nightAlpha * 0.16;
              ctx.fillStyle = '#fde68a';
              ctx.fillRect(lt.wx - 12, lt.wy + 12, 24, 3);
              ctx.fillRect(lt.wx - 7, lt.wy + 18, 14, 2);
            }
          } else if (lt.kind === 1) {
            ctx.globalAlpha = 0.28 + Math.sin(this.time * 16 + lt.tx) * 0.06;
            ctx.drawImage(firePool, lt.wx - 72, lt.wy - 72, 144, 144);
          } else if (lt.kind === 2 && lightStrength > 0.25) {
            ctx.globalAlpha = lightStrength * 0.18;
            ctx.drawImage(neonPool, lt.wx - 50, lt.wy - 50, 100, 100);
            if (isWet && quality === 'high') {
              ctx.globalAlpha = 0.14;
              ctx.fillStyle = '#7dd3fc';
              ctx.fillRect(lt.wx - 10, lt.wy + 14, 20, 2.5);
            }
          }
        }

        for (const v of this.vehicles) {
          if (v.destroyed) continue;
          if (v.x < camX - 240 || v.x > camX + this.vw + 240 || v.y < camY - 240 || v.y > camY + this.vh + 240) continue;
          if (v.driverId === null && !v.aiDriver) continue;

          if (lightStrength > 0.12 && quality === 'high') {
            this.drawHeadlightCones(ctx, v, lightStrength * 0.28);
            if (v.braking) {
              const rx = v.x - Math.cos(v.angle) * (v.length * 0.48);
              const ry = v.y - Math.sin(v.angle) * (v.length * 0.48);
              ctx.globalAlpha = 0.34;
              ctx.drawImage(tailGlow, rx - 26, ry - 26, 52, 52);
            }
          }
          if (v.type === 'cop' || v.type === 'swat_van' || v.type === 'ambulance' || v.type === 'firetruck') {
            const flashA = Math.sin(this.time * 13 + v.id) > 0;
            ctx.globalAlpha = 0.24 + nightAlpha * 0.16;
            ctx.drawImage(flashA ? redGlow : blueGlow, v.x - 52, v.y - 52, 104, 104);
            if (isWet && quality === 'high') {
              ctx.globalAlpha = 0.18;
              ctx.fillStyle = flashA ? '#fca5a5' : '#93c5fd';
              ctx.fillRect(v.x - 16, v.y + 10, 32, 3);
            }
          }
        }

        ctx.restore();
      }
    }

    // C. Subtle diagonal warm sunlight shafts during daytime / golden hour (skipped on low quality)
    if (quality !== 'low' && nightAlpha < 0.22 && this.weather === 'clear') {
      ctx.save();
      ctx.fillStyle = goldenFactor > 0.2 ? 'rgba(255, 208, 128, 0.065)' : 'rgba(254, 249, 195, 0.042)';
      const slope = sun.sunDx * 260;
      for (let i = -1; i < 4; i++) {
        const bx = ((i * 360 + this.time * 8) % (this.vw + 520)) - 140;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + 125, 0);
        ctx.lineTo(bx + 125 + slope, this.vh);
        ctx.lineTo(bx + slope, this.vh);
        ctx.fill();
      }
      ctx.restore();
    }

    // D. Weather (Fog / Rain / Thunder Flash)
    if (this.weather === 'fog') {
      ctx.fillStyle = 'rgba(203, 213, 225, 0.20)';
      ctx.fillRect(0, 0, this.vw, this.vh);
    }
    if (isWet) {
      const rainStep = quality === 'low' ? 2 : 1;
      ctx.strokeStyle = nightAlpha > 0.4 ? 'rgba(147, 197, 253, 0.42)' : 'rgba(186, 230, 253, 0.46)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < this.raindrops.length; i += rainStep) {
        const r = this.raindrops[i];
        r.x -= r.speed * 0.008;
        r.y += r.speed * 0.026;
        if (r.y > this.vh) {
          r.y = -20;
          r.x = Math.random() * (this.vw + 160);
        }
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - 4, r.y + r.len);
      }
      ctx.stroke();
    }
    if (this.thunderFlash > 0) {
      ctx.fillStyle = `rgba(235, 245, 255, ${this.thunderFlash * 0.48})`;
      ctx.fillRect(0, 0, this.vw, this.vh);
    }

    // E. Cached cinematic vignette framing (zero per-frame gradient allocations!)
    if (this.vignetteCanvas) {
      ctx.save();
      ctx.globalAlpha = 0.68 + nightAlpha * 0.32;
      ctx.drawImage(this.vignetteCanvas, 0, 0);
      ctx.restore();
    }
  }

  private drawHeadlightCones(targetCtx: CanvasRenderingContext2D, v: Vehicle, intensity: number) {
    targetCtx.save();
    targetCtx.translate(v.x, v.y);
    targetCtx.rotate(v.angle);
    targetCtx.globalAlpha = Math.min(1, intensity);
    const single = v.type === 'bike' || v.type === 'tuktuk';
    const sprite = single ? this.headlightSingle : this.headlightDual;
    targetCtx.drawImage(sprite, v.length * 0.46, -sprite.height / 2);
    targetCtx.restore();
  }

  private computeSunState() {
    const nightAlpha = this.computeNightAlpha();
    const dayFrac = Math.max(0, Math.min(1, (this.dayTime - 0.22) / 0.56));
    const sunDx = nightAlpha > 0.5 ? 0.38 : -0.9 + dayFrac * 1.88;
    const sunDy = nightAlpha > 0.5 ? 0.36 : 0.36 + Math.abs(dayFrac - 0.5) * 0.52;

    const dawnFactor =
      this.dayTime >= 0.20 && this.dayTime < 0.36
        ? Math.sin(((this.dayTime - 0.20) / 0.16) * Math.PI)
        : 0;
    const goldenFactor =
      this.dayTime >= 0.64 && this.dayTime <= 0.80
        ? Math.sin(((this.dayTime - 0.64) / 0.16) * Math.PI)
        : 0;

    // Interpolate RGB ambient color across Night -> Dawn -> Crisp Day -> Golden Hour -> Night
    let r = 255 * (1 - nightAlpha) + 70 * nightAlpha;
    let g = 252 * (1 - nightAlpha) + 88 * nightAlpha;
    let b = 246 * (1 - nightAlpha) + 148 * nightAlpha;

    if (dawnFactor > 0) {
      r = r * (1 - dawnFactor * 0.45) + 255 * dawnFactor * 0.45;
      g = g * (1 - dawnFactor * 0.45) + 206 * dawnFactor * 0.45;
      b = b * (1 - dawnFactor * 0.45) + 172 * dawnFactor * 0.45;
    }
    if (goldenFactor > 0) {
      r = r * (1 - goldenFactor * 0.52) + 255 * goldenFactor * 0.52;
      g = g * (1 - goldenFactor * 0.52) + 174 * goldenFactor * 0.52;
      b = b * (1 - goldenFactor * 0.52) + 112 * goldenFactor * 0.52;
    }

    // Overcast & storm atmospheric grading
    if (this.weather === 'rain') {
      r *= 0.80;
      g *= 0.85;
      b *= 0.93;
    } else if (this.weather === 'storm') {
      r *= 0.64;
      g *= 0.70;
      b *= 0.82;
    } else if (this.weather === 'fog') {
      r *= 0.88;
      g *= 0.90;
      b *= 0.95;
    }

    if (this.thunderFlash > 0) {
      const f = Math.min(1, this.thunderFlash * 0.75);
      r = r + (245 - r) * f;
      g = g + (250 - g) * f;
      b = b + (255 - b) * f;
    }

    return {
      nightAlpha,
      goldenFactor,
      dawnFactor,
      sunDx,
      sunDy,
      ambientR: Math.max(48, Math.min(255, r)),
      ambientG: Math.max(58, Math.min(255, g)),
      ambientB: Math.max(96, Math.min(255, b)),
    };
  }

  private computeNightAlpha(): number {
    if (this.dayTime < 0.22) return 1 - this.dayTime / 0.22;
    if (this.dayTime > 0.78) return (this.dayTime - 0.78) / 0.22;
    return 0;
  }

  private bakeWorldMap() {
    const c = document.createElement('canvas');
    c.width = WORLD_W;
    c.height = WORLD_H;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const colors: Record<string, [number, number, number]> = {
      water: [29, 79, 115],
      pool_water: [56, 189, 248],
      sand: [217, 192, 140],
      grass: [70, 122, 58],
      grass_flower: [85, 140, 68],
      dirt: [143, 107, 71],
      rubble: [110, 102, 92],
      sidewalk: [156, 163, 175],
      cobble: [184, 178, 166],
      brick_plaza: [176, 98, 72],
      floor_wood: [156, 102, 57],
      floor_tile: [203, 213, 225],
      floor_diner: [226, 232, 240],
      floor_carpet: [127, 29, 29],
      floor_concrete: [110, 119, 133],
      floor_diamond: [125, 134, 148],
      floor_bath: [186, 230, 253],
      road_h: [57, 65, 77],
      road_v: [57, 65, 77],
      road_x: [51, 59, 70],
      highway_h: [181, 157, 99],
      highway_v: [181, 157, 99],
      highway_x: [201, 176, 114],
      bridge: [139, 149, 165],
      runway_h: [44, 51, 61],
      runway_mark: [226, 232, 240],
      rail_h: [87, 83, 78],
      rail_v: [87, 83, 78],
      tennis: [47, 133, 90],
      wood_dock: [156, 111, 68],
    };

    const img = ctx.createImageData(WORLD_W, WORLD_H);
    const data = img.data;
    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const t = this.tiles[ty]?.[tx];
        if (!t) continue;
        let rgb = colors[t.ground] ?? [70, 122, 58];
        if (t.prop === 'container_red') rgb = [220, 38, 38];
        else if (t.prop === 'container_blue') rgb = [37, 99, 235];
        else if (t.prop === 'container_yellow') rgb = [234, 179, 8];
        else if (t.prop === 'container_green') rgb = [22, 163, 74];
        else if (t.prop === 'freight_car') rgb = [180, 83, 9];
        else if (t.prop === 'cargo_ship') rgb = [15, 118, 110];
        else if (t.prop === 'bamboo') rgb = [22, 163, 74];
        else if (t.prop === 'tree' || t.prop === 'pine' || t.prop === 'willow' || t.prop === 'birch') rgb = [43, 94, 40];
        else if (t.prop === 'autumn_tree') rgb = [194, 65, 12];

        const idx = (ty * WORLD_W + tx) * 4;
        data[idx] = rgb[0];
        data[idx + 1] = rgb[1];
        data[idx + 2] = rgb[2];
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Buildings rendered in their true roof colors with subtle dark outline
    for (const b of this.buildings) {
      ctx.fillStyle = '#0f1419';
      ctx.fillRect(b.tx - 0.3, b.ty - 0.3, b.tw + 0.6, b.th + 0.6);
      ctx.fillStyle = b.roofColor;
      ctx.fillRect(b.tx, b.ty, b.tw, b.th);
    }

    this.worldMapCanvas = c;
  }

  public renderMinimap(canvas: HTMLCanvasElement, circular = false) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const ptx = this.player.x / TILE_SIZE;
    const pty = this.player.y / TILE_SIZE;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 7);

    ctx.clearRect(0, 0, w, h);
    ctx.save();

    if (circular) {
      // Player-centered radar with 3 zoom levels + edge-clamped waypoint indicator
      const cx = w / 2;
      const cy = h / 2;
      const rad = Math.min(w, h) / 2 - 1;
      const viewTiles = MINIMAP_ZOOMS[this.minimapZoomIdx];
      const half = viewTiles / 2;
      const scale = w / viewTiles;

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.clip();

      if (this.worldMapCanvas) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
          this.worldMapCanvas,
          ptx - half,
          pty - half,
          viewTiles,
          viewTiles,
          0,
          0,
          w,
          h
        );
      }

      // Radar range rings
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, rad * 0.45, 0, Math.PI * 2);
      ctx.arc(cx, cy, rad * 0.85, 0, Math.PI * 2);
      ctx.stroke();

      const toScreen = (wx: number, wy: number) => ({
        x: cx + (wx / TILE_SIZE - ptx) * scale,
        y: cy + (wy / TILE_SIZE - pty) * scale,
      });

      const drawEdgeArrow = (tx: number, ty: number, color: string, distM?: number) => {
        const dx = tx - cx;
        const dy = ty - cy;
        const ang = Math.atan2(dy, dx);
        const er = rad - 9;
        const ex = cx + Math.cos(ang) * er;
        const ey = cy + Math.sin(ang) * er;
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(ang);
        ctx.fillStyle = color;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(5.5, 0);
        ctx.lineTo(-4, -3.5);
        ctx.lineTo(-4, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        if (distM !== undefined) {
          ctx.font = 'bold 8px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#0f172a';
          ctx.fillText(`${distM}m`, cx + Math.cos(ang) * (er - 12) + 1, cy + Math.sin(ang) * (er - 12) + 3);
          ctx.fillStyle = color;
          ctx.fillText(`${distM}m`, cx + Math.cos(ang) * (er - 12), cy + Math.sin(ang) * (er - 12) + 2);
        }
      };

      // Nearby stations (distinct crisp cyan diamond + wrench dot for Auto Mod Garages!)
      for (const st of this.stations) {
        const p = toScreen(st.x, st.y);
        if (Math.hypot(p.x - cx, p.y - cy) > rad - 2) continue;
        if (st.type === 'garage' || st.type === 'chop_shop') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = '#06b6d4';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.2;
          ctx.fillRect(-3.8, -3.8, 7.6, 7.6);
          ctx.strokeRect(-3.8, -3.8, 7.6, 7.6);
          ctx.restore();
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
        } else {
          ctx.fillStyle = st.color;
          ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        }
      }

      // Armored loot vans
      for (const v of this.vehicles) {
        if (v.destroyed || !v.isArmoredLoot) continue;
        const p = toScreen(v.x, v.y);
        if (Math.hypot(p.x - cx, p.y - cy) <= rad - 3) {
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5);
        }
      }

      // Police search ring
      if (this.wanted > 0 && this.wantedPhase === 'searching') {
        const p = toScreen(this.lastKnownX, this.lastKnownY);
        ctx.strokeStyle = 'rgba(239,68,68,0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 12 * (scale / 2.2), 0, Math.PI * 2);
        ctx.stroke();
      }

      // Active encounters: faint sound ripple only when nearby; full ring after discovered (no spoilers!)
      for (const enc of this.activeEncounters) {
        const dist = Math.hypot(enc.x - this.player.x, enc.y - this.player.y);
        if (!enc.discovered && dist > 520) continue;
        const p = toScreen(enc.x, enc.y);
        if (Math.hypot(p.x - cx, p.y - cy) <= rad - 4) {
          ctx.strokeStyle = enc.discovered ? enc.color : 'rgba(248,250,252,0.45)';
          ctx.lineWidth = enc.discovered ? 1.5 : 1.1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3 + pulse * 2.5, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Quests (with edge arrow if outside radar)
      for (const q of this.sideQuests) {
        if (q.completed) continue;
        let qtx = q.targetX;
        let qty = q.targetY;
        if (q.targetActorId !== undefined) {
          const tgt = this.actors.find((a) => a.id === q.targetActorId && !a.dead);
          if (tgt) {
            qtx = tgt.x;
            qty = tgt.y;
          }
        }
        if (qtx === undefined || qty === undefined) continue;
        const p = toScreen(qtx, qty);
        const col = q.type === 'bounty' ? '#ef4444' : '#facc15';
        if (Math.hypot(p.x - cx, p.y - cy) <= rad - 4) {
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3.5 + pulse * 2.2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          drawEdgeArrow(p.x, p.y, col);
        }
      }

      // Custom GPS Waypoint (dashed line + edge arrow with meter distance)
      if (this.waypoint) {
        const p = toScreen(this.waypoint.x, this.waypoint.y);
        const distM = Math.round(Math.hypot(this.waypoint.x - this.player.x, this.waypoint.y - this.player.y) / 10);
        ctx.strokeStyle = 'rgba(56,189,248,0.8)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.setLineDash([]);
        if (Math.hypot(p.x - cx, p.y - cy) <= rad - 4) {
          ctx.strokeStyle = `rgba(56,189,248,${0.6 + pulse * 0.4})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4 + pulse * 2.8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          drawEdgeArrow(p.x, p.y, '#38bdf8', distM);
        }
      }

      // Player heading arrow pinned at radar center
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.player.angle);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(6.2, 0);
      ctx.lineTo(-4.2, -3.6);
      ctx.lineTo(-2.1, 0);
      ctx.lineTo(-4.2, 3.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore();
      return;
    }

    // Full World Map (560×320)
    const sx = w / WORLD_W;
    const sy = h / WORLD_H;

    if (this.worldMapCanvas) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.worldMapCanvas, 0, 0, w, h);
    } else {
      ctx.fillStyle = '#18202c';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#475569';
      for (const r of H_ROADS) ctx.fillRect(0, (r - 1) * sy, w, Math.max(2, 3 * sy));
      for (const r of V_ROADS) ctx.fillRect((r - 1) * sx, 0, Math.max(2, 3 * sx), h);
    }

    const q = this.mapSearch.trim().toLowerCase();
    const f = this.mapFilter;

    if (f === 'all' || f === 'event') {
      for (const v of this.vehicles) {
        if (v.destroyed || !v.isArmoredLoot) continue;
        ctx.fillStyle = '#22c55e';
        ctx.fillRect((v.x / TILE_SIZE) * sx - 2.5, (v.y / TILE_SIZE) * sy - 2.5, 5, 5);
      }
      for (const enc of this.activeEncounters) {
        if (!enc.discovered) continue;
        ctx.strokeStyle = enc.color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc((enc.x / TILE_SIZE) * sx, (enc.y / TILE_SIZE) * sy, 3 + pulse * 2.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    if (this.wanted > 0 && this.wantedPhase === 'searching') {
      ctx.strokeStyle = 'rgba(239,68,68,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc((this.lastKnownX / TILE_SIZE) * sx, (this.lastKnownY / TILE_SIZE) * sy, 13, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const st of this.stations) {
      const isHome = st.type === 'motel' || st.type === 'safehouse';
      const isJobs = st.type === 'work_board';
      const isMetro = st.type === 'metro';
      if (f === 'shop' && (isHome || isJobs || isMetro)) continue;
      if (f === 'home' && !isHome) continue;
      if (f === 'jobs' && !isJobs) continue;
      if (f === 'metro' && !isMetro) continue;
      if (f === 'event') continue;
      const matches = !q || st.label.toLowerCase().includes(q) || st.type.toLowerCase().includes(q) || ((st.type === 'garage' || st.type === 'chop_shop') && (q.includes('mod') || q.includes('tune') || q.includes('car')));
      if (!matches) continue;
      const px = (st.x / TILE_SIZE) * sx;
      const py = (st.y / TILE_SIZE) * sy;
      if (st.type === 'garage' || st.type === 'chop_shop') {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = q ? '#facc15' : '#06b6d4';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        const dsz = q ? 8 : 6.4;
        ctx.fillRect(-dsz / 2, -dsz / 2, dsz, dsz);
        ctx.strokeRect(-dsz / 2, -dsz / 2, dsz, dsz);
        ctx.restore();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(px - 1, py - 1, 2, 2);
      } else {
        ctx.fillStyle = q ? '#facc15' : st.color;
        const sz = q ? 5 : 3;
        ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz);
      }
    }

    if (q && (f === 'all' || f === 'metro')) {
      for (const m of METRO_STOPS) {
        if (!m.name.toLowerCase().includes(q) && !m.district.toLowerCase().includes(q)) continue;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(m.tx * sx, m.ty * sy, 6 + pulse * 2.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Topic 14: Lightweight coarse Fog of War overlay (only rendered on full map modal!)
    if (this.mapFogEnabled) {
      const cw = FOG_CONFIG.cellTiles * sx;
      const ch = FOG_CONFIG.cellTiles * sy;
      ctx.fillStyle = 'rgba(10, 14, 24, 0.58)';
      for (let gy = 0; gy < FOG_CONFIG.rows; gy++) {
        for (let gx = 0; gx < FOG_CONFIG.cols; gx++) {
          if (this.fogCells[gy * FOG_CONFIG.cols + gx]) continue;
          ctx.fillRect(gx * cw, gy * ch, cw + 0.5, ch + 0.5);
        }
      }
    }

    for (const q of this.sideQuests) {
      if (q.completed) continue;
      let tx = q.targetX;
      let ty = q.targetY;
      if (q.targetActorId !== undefined) {
        const tgt = this.actors.find((a) => a.id === q.targetActorId && !a.dead);
        if (tgt) {
          tx = tgt.x;
          ty = tgt.y;
        }
      }
      if (tx !== undefined && ty !== undefined) {
        const qx = (tx / TILE_SIZE) * sx;
        const qy = (ty / TILE_SIZE) * sy;
        ctx.strokeStyle = q.type === 'bounty' ? `rgba(239,68,68,${0.6 + pulse * 0.4})` : `rgba(250,204,21,${0.6 + pulse * 0.4})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(qx, qy, 3.5 + pulse * 2.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = q.type === 'bounty' ? '#ef4444' : '#facc15';
        ctx.beginPath();
        ctx.arc(qx, qy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const px = ptx * sx;
    const py = pty * sy;
    if (this.waypoint) {
      const wx = (this.waypoint.x / TILE_SIZE) * sx;
      const wy = (this.waypoint.y / TILE_SIZE) * sy;
      ctx.save();
      ctx.strokeStyle = 'rgba(56,189,248,0.85)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(wx, wy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(56,189,248,${0.6 + pulse * 0.4})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(wx, wy, 4 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(wx, wy, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(this.player.angle);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(5.2, 0);
    ctx.lineTo(-3.6, -3.2);
    ctx.lineTo(-1.8, 0);
    ctx.lineTo(-3.6, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Crisp district labels directly on full 560x320 world map
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labels: [string, number, number][] = [
      ['TIMBERWOOD', 66, 48],
      ['PARK', 168, 52],
      ['SUBURBS', 368, 42],
      ['CLIFFSIDE', 76, 134],
      ['CAPITOL', 236, 114],
      ['DOWNTOWN', 226, 152],
      ['AIRFIELD', 398, 98],
      ['GOV QUARTER', PM_OFFICE.house.tx + 16, PM_OFFICE.house.ty + 8],
      ['TRENCHES', 186, 214],
      ['IRONWORKS', 334, 212],
      ['PORT', 356, 254],
      ['BAYSHORE', 192, 272],
    ];
    for (let i = 0; i < labels.length; i++) {
      const [name, tx, ty] = labels[i];
      const lx = tx * sx;
      const ly = ty * sy;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 2.6;
      ctx.strokeText(name, lx, ly);
      ctx.fillStyle = name === 'GOV QUARTER' ? '#fca5a5' : '#fef3c7';
      ctx.fillText(name, lx, ly);
    }

    ctx.restore();
  }

  private pushHud() {
    const pm = this.features.pm();
    const nearPm = pm && !pm.dead && Math.hypot(pm.x - this.player.x, pm.y - this.player.y) < 600;
    const boss = nearPm ? pm : this.actors.find((a) => a.id === this.bossId);
    const curVeh = this.vehicles.find((v) => v.id === this.player.vehicleId);
    const hour = Math.floor(this.dayTime * 24);
    const min = Math.floor(((this.dayTime * 24) % 1) * 60);
    const pt = this.tileAtWorld(this.player.x, this.player.y);
    let witnesses = 0;
    let followers = 0;
    let npcCount = 0;
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      if (a.dead) continue;
      npcCount++;
      if (a.isFollower) followers++;
      if (a.aiState === 'witness_report') witnesses++;
    }
    let animalCount = 0;
    for (let i = 0; i < this.animals.length; i++) {
      if (!this.animals[i].dead) animalCount++;
    }

    this.onHud({
      mode: this.mode,
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      armor: Math.ceil(this.player.armor),
      energy: Math.ceil(this.energy),
      cash: Math.floor(this.cash),
      scrap: Math.floor(this.scrap),
      timber: Math.floor(this.timber),
      medkits: this.medkits,
      wanted: this.wanted,
      wantedPhase: this.wantedPhase,
      searchTimer: Math.ceil(this.searchTimer),
      witnessCount: witnesses,
      reputation: this.reputation,
      repLabel: this.repLabel(),
      weaponLevel: this.weaponLevel,
      grenades: this.grenades,
      ownedWeapons: [...this.ownedWeapons],
      ammo: { ...this.ammo },
      activeWeapon: this.activeWeapon,
      stats: { ...this.stats },
      level: this.level,
      xp: this.xp,
      xpNext: this.xpNext,
      skillReadyRatio: 1 - this.skillCd / this.skillMaxCd,
      skillCdSec: Math.ceil(this.skillCd),
      vehicleName: curVeh ? VEHICLE_SPECS[curVeh.type].label : null,
      vehicleHp: curVeh ? Math.ceil(curVeh.hp) : 0,
      vehicleMaxHp: curVeh ? curVeh.maxHp : 0,
      vehicleSpeed: curVeh ? Math.round(Math.abs(curVeh.speed) * 0.25) : 0,
      inBuildingName: this.currentBuildingName,
      bossAlive: Boolean(boss && !boss.dead),
      bossHp: boss ? Math.max(0, Math.ceil(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : 480,
      dayClock: `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
      dayNumber: this.dayNumber,
      weather: this.weather,
      kills: this.kills,
      destroyedProps: this.destroyedProps,
      followers,
      mainQuest: this.mainQuest ? { ...this.mainQuest } : null,
      sideQuests: [this.features.quest(), ...this.sideQuests.map((q) => ({ ...q }))],
      availableContracts: this.availableContracts.map((q) => ({ ...q })),
      eventBanner: this.eventBanner,
      contextAction: { ...this.currentContext },
      muted: audio.muted,
      fps: this.fpsValue,
      district: pt ? DISTRICT_NAMES[pt.district] : 'METRO CITY',
      activeSlot: this.activeSlot,
      npcCount,
      disguiseHeatWarning: this.disguiseHeatWarning,
      bankCash: Math.floor(this.bankCash),
      safehouseOwned: this.safehouseOwned,
      motelRented: this.motelRented,
      swimming: this.swimming,
      breath: this.breath,
      breathMax: WATER_CONFIG.breathMaxSec,
      waypoint: this.waypoint
        ? {
            x: Math.floor(this.waypoint.x / TILE_SIZE),
            y: Math.floor(this.waypoint.y / TILE_SIZE),
            distM: Math.round(Math.hypot(this.waypoint.x - this.player.x, this.waypoint.y - this.player.y) / 10),
          }
        : null,
      meleeCharge: this.meleeCharge,
      corpseCount: this.corpses.length,
      animalCount,
    });
  }
}
