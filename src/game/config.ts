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
};

export const PERF_CONFIG = {
  minimapIntervalMs: 100, // 10 Hz throttle instead of 60 Hz
  buildingCacheMax: 48,
  lightmapThreshold: 0.08,
  lowParticleCap: 90,
  medParticleCap: 140,
  highParticleCap: 200,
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
      quality: parsed.quality === 'low' || parsed.quality === 'med' || parsed.quality === 'high' ? parsed.quality : DEFAULT_SETTINGS.quality,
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
