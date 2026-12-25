import type { GameSettings } from './types';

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
};

export const MINIMAP_ZOOMS = [56, 96, 150] as const; // visible world width in tiles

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
