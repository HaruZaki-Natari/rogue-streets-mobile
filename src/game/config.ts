import type { GameSettings, PropType } from './types';

export const SETTINGS_KEY = 'rogue_streets_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  quality: 'med',
  showFps: false,
  autoFireSmg: false,
  aimRelease: false,
  autoPickup: 'off',
  gore: 'normal',
  shake: true,
  muted: false,
  hitstop: true,
  volMaster: 1.0,
  volSfx: 0.85,
  volBgm: 0.6,
  volAmbience: 0.7,
  shadows: 'blob',
  lighting: 'basic',
  postFx: true,
  resScale: 1.0,
};

export const GRAPHICS_PRESETS: Record<
  import('./types').QualityTier,
  Pick<GameSettings, 'shadows' | 'lighting' | 'postFx' | 'resScale'> & { label: string; desc: string; particleCap: number }
> = {
  potato: {
    label: 'POTATO (MAX FPS)',
    desc: 'Ultra-light for older phones',
    shadows: 'off',
    lighting: 'off',
    postFx: false,
    resScale: 0.75,
    particleCap: 45,
  },
  low: {
    label: 'LOW',
    desc: 'Smooth 60fps, clean look',
    shadows: 'blob',
    lighting: 'off',
    postFx: false,
    resScale: 0.85,
    particleCap: 90,
  },
  med: {
    label: 'BALANCED',
    desc: 'Best mobile default',
    shadows: 'blob',
    lighting: 'basic',
    postFx: true,
    resScale: 1.0,
    particleCap: 140,
  },
  high: {
    label: 'HIGH',
    desc: 'Dynamic shadows & rich FX',
    shadows: 'dynamic',
    lighting: 'basic',
    postFx: true,
    resScale: 1.0,
    particleCap: 200,
  },
  ultra: {
    label: 'ULTRA (CINEMATIC)',
    desc: 'Neon bloom, crisp shadows & FX',
    shadows: 'dynamic',
    lighting: 'bloom',
    postFx: true,
    resScale: 1.15,
    particleCap: 280,
  },
};

export const PERF_CONFIG = {
  minimapIntervalMs: 100, // 10 Hz throttle instead of 60 Hz
  buildingCacheMax: 48,
  lightmapThreshold: 0.08,
  lowParticleCap: 90,
  medParticleCap: 140,
  highParticleCap: 200,
  ultraParticleCap: 280,
};

export const COMBAT_CONFIG = {
  fireBufferSec: 0.1,
  taserChargeSec: 0.9,
  taserStunSec: 3.5,
  taserBossStunMult: 0.5,
  taserWaterSelfStunSec: 1.4,
  taserWaterSelfDmg: 8,
  pickupInteractRadius: 42,
  pickupAutoRadius: 32,
  corpseLootRadius: 44,
  corpseDragSpeedMult: 0.78,
  corpseHideRadius: 48,
};

export const WATER_CONFIG = {
  swimSpeedMult: 0.62,
  shallowSpeedMult: 0.78,
  swimStaminaDrain: 8.5,
  breathMaxSec: 10.0,
  breathRecoverMult: 3.5,
  drownDps: 8,
  sinkEscapeSteps: 3,
  sinkTimerSec: 11.0,
};

export const FOG_CONFIG = {
  cols: 40,
  rows: 23,
  cellTiles: 14, // 40 * 14 = 560, 23 * 14 = 322 >= 320
  revealRadiusCells: 2,
};

/** Topic 18: Per-weapon muzzle spawn offset & visible holster slot for all 12 weapons */
export const WEAPON_OFFSETS: Record<
  import('./types').WeaponId,
  { muzzleDist: number; muzzleLat: number; holsterSlot: 'none' | 'hip' | 'back'; holsterColor: string; holsterLen: number }
> = {
  fists: { muzzleDist: 14, muzzleLat: 0, holsterSlot: 'none', holsterColor: '#000', holsterLen: 0 },
  pipe: { muzzleDist: 16, muzzleLat: 2, holsterSlot: 'hip', holsterColor: '#94a3b8', holsterLen: 10 },
  bat: { muzzleDist: 18, muzzleLat: 2, holsterSlot: 'back', holsterColor: '#b45309', holsterLen: 14 },
  katana: { muzzleDist: 20, muzzleLat: 1, holsterSlot: 'back', holsterColor: '#e2e8f0', holsterLen: 16 },
  taser: { muzzleDist: 17, muzzleLat: 2, holsterSlot: 'hip', holsterColor: '#38bdf8', holsterLen: 8 },
  pistol: { muzzleDist: 19, muzzleLat: 2, holsterSlot: 'hip', holsterColor: '#94a3b8', holsterLen: 9 },
  shotgun: { muzzleDist: 24, muzzleLat: 2, holsterSlot: 'back', holsterColor: '#64748b', holsterLen: 15 },
  smg: { muzzleDist: 20, muzzleLat: 2, holsterSlot: 'hip', holsterColor: '#475569', holsterLen: 10 },
  rifle: { muzzleDist: 26, muzzleLat: 2, holsterSlot: 'back', holsterColor: '#334155', holsterLen: 16 },
  flame: { muzzleDist: 24, muzzleLat: 2, holsterSlot: 'back', holsterColor: '#dc2626', holsterLen: 14 },
  molotov: { muzzleDist: 16, muzzleLat: 2, holsterSlot: 'hip', holsterColor: '#f97316', holsterLen: 7 },
  rocket: { muzzleDist: 28, muzzleLat: 2, holsterSlot: 'back', holsterColor: '#4d7c0f', holsterLen: 17 },
  plunger: { muzzleDist: 18, muzzleLat: 2, holsterSlot: 'back', holsterColor: '#ef4444', holsterLen: 13 },
  fish: { muzzleDist: 20, muzzleLat: 2, holsterSlot: 'back', holsterColor: '#38bdf8', holsterLen: 15 },
  banana: { muzzleDist: 18, muzzleLat: 2, holsterSlot: 'hip', holsterColor: '#facc15', holsterLen: 9 },
  confetti: { muzzleDist: 24, muzzleLat: 2, holsterSlot: 'back', holsterColor: '#f472b6', holsterLen: 14 },
  freeze: { muzzleDist: 23, muzzleLat: 2, holsterSlot: 'back', holsterColor: '#67e8f9', holsterLen: 13 },
  shrink: { muzzleDist: 22, muzzleLat: 2, holsterSlot: 'hip', holsterColor: '#c084fc', holsterLen: 11 },
  tesla: { muzzleDist: 24, muzzleLat: 2, holsterSlot: 'back', holsterColor: '#38bdf8', holsterLen: 14 },
  dubstep: { muzzleDist: 26, muzzleLat: 2, holsterSlot: 'back', holsterColor: '#22d3ee', holsterLen: 16 },
};

export const ROAD_CONFIG = {
  /** 4-tile arterial/street asphalt width (128px = 2 × 64px wide lanes) */
  tilesBeforeCenter: 1, // r - 1 .. r + 2 (total 4 tiles, centerline at (r + 1) * TILE_SIZE)
  tilesAfterCenter: 2,
  /** Sidewalk curb buffer kept 100% free of solid props (tiles from asphalt edge) */
  sidewalkSetbackTiles: 2,
  /** Traffic spawn spacing along roads (tiles) */
  spawnStepMin: 26,
  spawnStepMax: 38,
  /** Vehicle AI car-following and lane-filtering clearances (px) */
  pedCheckDist: 64,
  pedStopDist: 42,
  vehCheckBase: 96,
  vehStopMargin: 34,
  /** Fraction of combined widths for same-lane check (ignores oncoming lane cleanly) */
  sameLaneWidthMult: 0.42,
  /** Tighter corner hitbox multiplier so cars don't snag on curb corners */
  cornerHalfWidthMult: 0.36,
  cornerHalfLenMult: 0.40,
};

export const CRASH_CONFIG = {
  /** Impact speed (px/s) that launches the driver out through the windshield */
  ejectSpeedThreshold: 190,
  /** Impact speed (px/s) that sends struck pedestrians flying & tumbling */
  pedLaunchSpeedThreshold: 135,
  /** Duration of tumbling slide after windshield ejection (sec) */
  ejectDurationSec: 1.05,
  /** Upward launch arc speed & gravity (px/s, px/s²) */
  ejectLaunchVz: 155,
  ejectGravity: 540,
  /** Road-rash damage on hard windshield ejection */
  ejectDamageBase: 14,
  ejectDamagePer100: 6,
  /** Stun time after coming to a stop (sec) */
  postEjectStunSec: 0.55,
  /** Brief impact hitstop freeze frames (sec) for crunchy crashes */
  hitstopHardSec: 0.065,
  hitstopPropSec: 0.036,
  /** Minimum vehicle speed (px/s) to smash straight through Class 1-3 props */
  propSmashSpeedThreshold: 72,
  /** Speed retention multipliers by prop crash class */
  class1Retain: 0.94,
  class2Retain: 0.78,
  class3Retain: 0.48,
};

/**
 * Prop crash classes (Topic 17):
 * 1 = Light (flies apart instantly, almost zero slowdown)
 * 2 = Medium (smashes through with small slow + brief hitstop)
 * 3 = Breakable Hard (shatters/sprays with recoil)
 * 4 = Immovable (hard wall stop + possible windshield ejection)
 */
export const PROP_CRASH_CLASS: Partial<Record<PropType, 1 | 2 | 3 | 4>> = {
  // Class 1 — Light
  traffic_cone: 1, trashcan: 1, wheelie_bin: 1, potted_plant: 1,
  bush_flower: 1, reeds: 1, mushrooms: 1, trail_sign: 1, glass_window: 1, wood_fence: 1,
  // Class 2 — Medium
  crate: 2, table: 2, dining_set: 2, desk: 2, bench: 2, picnic_umbrella: 2,
  market_stall: 2, mailbox: 2, street_lamp: 2, phone_booth: 2, pallet_stack: 2,
  barricade: 2, door: 2, ac_unit: 2, planter_box: 2, utility_pole: 2, tv_stand: 2,
  // Class 3 — Breakable Hard
  hydrant: 3, traffic_light: 3, bus_stop: 3, vending: 3, atm: 3,
  dumpster: 3, statue: 3, generator: 3, barrel_explosive: 3, fire_barrel: 3, fuel_tank: 3,
  // Class 4 — Immovable
  brick_wall: 4, steel_wall: 4, wood_wall: 4, interior_wall: 4, jersey_barrier: 4,
  rock: 4, tree: 4, pine: 4, palm: 4, birch: 4, autumn_tree: 4, willow: 4,
  container_red: 4, container_blue: 4, container_yellow: 4, container_green: 4,
  smokestack: 4, crane_base: 4, fountain: 4, watchtower: 4, cargo_ship: 4,
  freight_car: 4, forklift: 4, safe: 4,
};

export const AUDIO_CONFIG = {
  radioStealthHearingRadius: 165,
  defaultMaster: 1.0,
  defaultSfx: 0.85,
  defaultBgm: 0.6,
  defaultAmbience: 0.7,
};

/** Vehicle Tuning Garage config (G1/G2): prices, multipliers, paint jobs & neon underglow */
export const VEHICLE_TUNING_CONFIG = {
  interactRadiusDriving: 112,
  interactRadiusFoot: 180,
  repairPrice: 45,
  bribePrice: 110,
  engine: [
    { lv: 1, price: 90, speedMult: 1.12, accelMult: 1.14, desc: '+12% top speed & +14% accel' },
    { lv: 2, price: 160, speedMult: 1.24, accelMult: 1.28, desc: '+24% top speed & +28% accel' },
    { lv: 3, price: 260, speedMult: 1.36, accelMult: 1.42, desc: '+36% top speed & +42% accel' },
  ],
  turbo: [
    { lv: 1, price: 120, speedMult: 1.14, accelMult: 1.18, desc: '+14% turbo spool speed' },
    { lv: 2, price: 220, speedMult: 1.28, accelMult: 1.34, desc: '+28% twin-turbo thrust' },
  ],
  armor: [
    { lv: 1, price: 85, hpBonus: 0.35, ramBonus: 0.3, desc: '+35% max HP & +0.3 ram' },
    { lv: 2, price: 155, hpBonus: 0.70, ramBonus: 0.6, desc: '+70% max HP & +0.6 ram' },
    { lv: 3, price: 250, hpBonus: 1.05, ramBonus: 0.9, desc: '+105% max HP & +0.9 ram' },
  ],
  tires: [
    { lv: 1, price: 75, turnMult: 1.15, desc: '+15% steering grip' },
    { lv: 2, price: 140, turnMult: 1.30, desc: '+30% sport drift grip' },
  ],
  paintPrice: 35,
  paints: [
    { id: 'crimson', name: 'Crimson Red', color: '#e8483c' },
    { id: 'midnight', name: 'Midnight Black', color: '#1e293b' },
    { id: 'cyan', name: 'Electric Cyan', color: '#06b6d4' },
    { id: 'gold', name: 'Championship Gold', color: '#facc15' },
    { id: 'emerald', name: 'Emerald Jade', color: '#10b981' },
    { id: 'pearl', name: 'Pearl White', color: '#f8fafc' },
  ],
  neonPrice: 55,
  neons: [
    { id: 'off', name: 'Underglow OFF', color: '' },
    { id: 'cyan', name: 'Neon Cyan', color: '#22d3ee' },
    { id: 'pink', name: 'Neon Pink', color: '#ec4899' },
    { id: 'amber', name: 'Neon Amber', color: '#f59e0b' },
    { id: 'lime', name: 'Neon Lime', color: '#84cc16' },
  ],
} as const;

export const HUD_LAYOUT_CONFIG = {
  storageKey: 'rogue_streets_hud_layout_v1',
  snapPx: 8,
  minScale: 0.75,
  maxScale: 1.45,
  minOpacity: 0.35,
  editableIds: [
    'joy-left', 'joy-right', 'tbtn-use',
    'tbtn-melee', 'tbtn-dash', 'tbtn-bomb', 'tbtn-swap',
    'tbtn-heal', 'tbtn-skill', 'tbtn-sneak', 'hotbar',
  ] as const,
  optionalIds: ['tbtn-sneak', 'tbtn-bomb', 'tbtn-skill', 'tbtn-heal'] as const,
};

export const MINIMAP_ZOOMS = [56, 96, 150] as const; // visible world width in tiles

const clamp01 = (v: unknown, fb: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fb;

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      quality:
        parsed.quality === 'potato' ||
        parsed.quality === 'low' ||
        parsed.quality === 'med' ||
        parsed.quality === 'high' ||
        parsed.quality === 'ultra'
          ? parsed.quality
          : DEFAULT_SETTINGS.quality,
      showFps: Boolean(parsed.showFps),
      autoFireSmg: Boolean(parsed.autoFireSmg),
      aimRelease: Boolean(parsed.aimRelease),
      autoPickup: parsed.autoPickup === 'off' || parsed.autoPickup === 'ammo' || parsed.autoPickup === 'all' ? parsed.autoPickup : DEFAULT_SETTINGS.autoPickup,
      gore: parsed.gore === 'off' || parsed.gore === 'low' || parsed.gore === 'normal' || parsed.gore === 'full' ? parsed.gore : DEFAULT_SETTINGS.gore,
      shake: parsed.shake !== undefined ? Boolean(parsed.shake) : DEFAULT_SETTINGS.shake,
      muted: Boolean(parsed.muted),
      hitstop: parsed.hitstop !== undefined ? Boolean(parsed.hitstop) : true,
      volMaster: clamp01(parsed.volMaster, AUDIO_CONFIG.defaultMaster),
      volSfx: clamp01(parsed.volSfx, AUDIO_CONFIG.defaultSfx),
      volBgm: clamp01(parsed.volBgm, AUDIO_CONFIG.defaultBgm),
      volAmbience: clamp01(parsed.volAmbience, AUDIO_CONFIG.defaultAmbience),
      shadows: parsed.shadows === 'off' || parsed.shadows === 'blob' || parsed.shadows === 'dynamic' ? parsed.shadows : DEFAULT_SETTINGS.shadows,
      lighting: parsed.lighting === 'off' || parsed.lighting === 'basic' || parsed.lighting === 'bloom' ? parsed.lighting : DEFAULT_SETTINGS.lighting,
      postFx: parsed.postFx !== undefined ? Boolean(parsed.postFx) : DEFAULT_SETTINGS.postFx,
      resScale:
        typeof parsed.resScale === 'number' && Number.isFinite(parsed.resScale)
          ? Math.max(0.65, Math.min(1.25, parsed.resScale))
          : DEFAULT_SETTINGS.resScale,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: GameSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // ignore storage quota errors
  }
}
