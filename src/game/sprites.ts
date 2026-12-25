import { TILE_SIZE } from './constants';
import {
  Actor,
  Animal,
  BuildingDef,
  CharacterAppearance,
  Corpse,
  GroundType,
  Pickup,
  PropType,
  Station,
  Tile,
  Vehicle,
  WeaponId,
} from './types';

export interface WallNeighborMask {
  n: boolean;
  s: boolean;
  e: boolean;
  w: boolean;
  isBath?: boolean;
}

export function getPropSortY(prop: PropType, ty: number, isDoorOpen?: boolean): number {
  const base = ty * TILE_SIZE;
  if (prop === 'rug' || prop === 'reeds' || prop === 'mushrooms') return base + 6;
  if (prop === 'door' && isDoorOpen) return base + 12;
  if (prop === 'cargo_ship') return base + TILE_SIZE + 14;
  return base + TILE_SIZE - 1;
}

// Cached procedural offscreen 2.5D pixel-art ground & prop stamps (zero blurry JPEG textures!)
const stampCache = new Map<string, HTMLCanvasElement>();
const propStampCache = new Map<string, HTMLCanvasElement>();
const glowCache = new Map<string, HTMLCanvasElement>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function getCachedPropStamp(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): HTMLCanvasElement {
  const hit = propStampCache.get(key);
  if (hit) return hit;
  // Render at 2x resolution with crisp pixel edges for razor-sharp 2.5D silhouettes
  const [c, ctx] = makeCanvas(w * 2, h * 2);
  ctx.scale(2, 2);
  draw(ctx);
  propStampCache.set(key, c);
  return c;
}

function shadeHex(hex: string, delta: number): string {
  if (!hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) return hex;
  const full =
    hex.length === 4
      ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
      : hex;
  const r = Math.max(0, Math.min(255, parseInt(full.slice(1, 3), 16) + delta));
  const g = Math.max(0, Math.min(255, parseInt(full.slice(3, 5), 16) + delta));
  const b = Math.max(0, Math.min(255, parseInt(full.slice(5, 7), 16) + delta));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function getGlowSprite(color: string, radius: number): HTMLCanvasElement {
  const key = `${color}_${radius}`;
  const hit = glowCache.get(key);
  if (hit) return hit;
  const size = radius * 2;
  const [c, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(radius, radius, 1, radius, radius, radius);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  glowCache.set(key, c);
  return c;
}

export function getGroundStamp(ground: GroundType, variant: number): HTMLCanvasElement {
  const key = `${ground}_${variant}`;
  const cached = stampCache.get(key);
  if (cached) return cached;

  const s = TILE_SIZE;
  const [c, ctx] = makeCanvas(s, s);
  const v = variant % 4;

  if (ground === 'grass' || ground === 'grass_flower') {
    const base = ['#4e8f3f', '#48853a', '#539543', '#4b8a3d'][v];
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, s, s);
    // Crisp stepped pixel grass tufts & clover blades
    ctx.fillStyle = '#68b352';
    ctx.fillRect((v * 7 + 3) % 24, (v * 5 + 3) % 24, 2, 3);
    ctx.fillRect((v * 7 + 5) % 25, (v * 5 + 2) % 24, 2, 2);
    ctx.fillRect((v * 11 + 11) % 26, (v * 9 + 9) % 26, 3, 2);
    ctx.fillRect((v * 13 + 17) % 27, (v * 3 + 20) % 27, 2, 3);
    ctx.fillStyle = '#36692b';
    ctx.fillRect((v * 5 + 5) % 26, (v * 13 + 6) % 26, 3, 2);
    ctx.fillRect((v * 9 + 19) % 27, (v * 7 + 15) % 27, 2, 2);
    ctx.fillStyle = '#80c966';
    ctx.fillRect((v * 6 + 9) % 28, (v * 4 + 12) % 28, 2, 1);
    if (ground === 'grass_flower') {
      ctx.fillStyle = 'rgba(12, 20, 10, 0.22)';
      ctx.fillRect(7 + v * 3, 10 + v * 2, 4, 2);
      ctx.fillStyle = v % 2 === 0 ? '#fde047' : '#f472b6';
      ctx.fillRect(6 + v * 3, 7 + v * 2, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(7 + v * 3, 8 + v * 2, 2, 2);
      ctx.fillStyle = v === 1 ? '#fb923c' : '#93c5fd';
      ctx.fillRect(21 - v * 2, 20 - v, 3, 3);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(22 - v * 2, 21 - v, 1, 1);
    }
  } else if (ground === 'dirt') {
    ctx.fillStyle = v % 2 === 0 ? '#8e6d4d' : '#856546';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#6c5036';
    ctx.fillRect((v * 6 + 3) % 26, (v * 11 + 2) % 26, 4, 2);
    ctx.fillRect((v * 13 + 10) % 27, (v * 5 + 15) % 27, 3, 2);
    ctx.fillStyle = '#b08e68';
    ctx.fillRect((v * 9 + 5) % 26, (v * 7 + 10) % 26, 3, 2);
    ctx.fillStyle = '#c8a782';
    ctx.fillRect((v * 4 + 13) % 28, (v * 8 + 4) % 28, 2, 1);
    if (v === 2) {
      // Grassy edge pebbles along dirt trail
      ctx.fillStyle = '#538d42';
      ctx.fillRect(2, 26, 5, 3);
      ctx.fillRect(22, 4, 4, 3);
    }
  } else if (ground === 'sand') {
    ctx.fillStyle = v % 2 === 0 ? '#e6ca8d' : '#dfc182';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#c8a15e';
    ctx.fillRect(3 + v * 4, 9, 8, 2);
    ctx.fillRect(14 - v * 2, 23, 7, 2);
    ctx.fillStyle = '#f3dfa7';
    ctx.fillRect(5 + v * 4, 8, 5, 1);
    ctx.fillRect(15 - v * 2, 22, 4, 1);
    if (v === 3) {
      ctx.fillStyle = '#fda4af';
      ctx.fillRect(20, 14, 3, 2); // tiny seashell
    }
  } else if (ground === 'water') {
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(0, (v * 8) % s, s, 6);
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(0, (v * 8 + 1) % s, s, 2);
    ctx.fillStyle = 'rgba(224,242,254,0.3)';
    ctx.fillRect(4 + v * 4, 8 + v * 3, 10, 2);
  } else if (ground === 'road_h' || ground === 'road_v' || ground === 'road_x') {
    ctx.fillStyle = v === 3 ? '#363c46' : v === 1 ? '#313741' : '#2e343d';
    ctx.fillRect(0, 0, s, s);
    // Crisp asphalt pixel aggregate grain
    ctx.fillStyle = '#242830';
    ctx.fillRect((v * 7 + 2) % 29, (v * 13 + 1) % 29, 2, 2);
    ctx.fillRect((v * 15 + 7) % 29, (v * 9 + 12) % 29, 2, 2);
    ctx.fillRect((v * 5 + 19) % 29, (v * 11 + 21) % 29, 2, 1);
    ctx.fillStyle = '#444b58';
    ctx.fillRect((v * 11 + 4) % 28, (v * 5 + 8) % 28, 2, 2);
    ctx.fillRect((v * 3 + 17) % 28, (v * 11 + 3) % 28, 2, 1);
    if (v === 2 && ground !== 'road_x') {
      ctx.fillStyle = '#1b1e25';
      ctx.fillRect(7, 10, 1, 7);
      ctx.fillRect(8, 17, 5, 1);
      ctx.fillRect(13, 18, 1, 5);
      ctx.fillStyle = '#495262';
      ctx.fillRect(8, 10, 1, 6);
    }
    if (v === 1 && ground !== 'road_x') {
      // Storm drain grate (matches Street Props sheet!)
      ctx.fillStyle = '#181c22';
      ctx.fillRect(18, 3, 10, 7);
      ctx.fillStyle = '#525d6b';
      ctx.fillRect(19, 4, 2, 5);
      ctx.fillRect(22, 4, 2, 5);
      ctx.fillRect(25, 4, 2, 5);
    }
  } else if (ground === 'sidewalk') {
    ctx.fillStyle = v % 2 === 0 ? '#b2b7c0' : '#a9aeb7';
    ctx.fillRect(0, 0, s, s);
    // Crisp paving slab highlight & expansion joints
    ctx.fillStyle = '#ccd1d9';
    ctx.fillRect(1, 1, s - 2, 2);
    ctx.fillRect(1, 1, 2, s - 2);
    ctx.fillStyle = '#7e848e';
    ctx.fillRect(0, s - 1, s, 1);
    ctx.fillRect(s - 1, 0, 1, s);
    ctx.fillStyle = '#9298a2';
    ctx.fillRect(s / 2, 1, 1, s - 2);
    ctx.fillRect(1, s / 2, s - 2, 1);
    if (v === 3) {
      ctx.fillStyle = '#8b919c';
      ctx.fillRect(4, 18, 8, 10);
      ctx.fillStyle = '#c2c7d0';
      ctx.fillRect(5, 19, 6, 8);
    }
  } else if (ground === 'brick_plaza') {
    // Crisp herringbone warm sandstone/terracotta plaza pavers
    ctx.fillStyle = '#a8694d';
    ctx.fillRect(0, 0, s, s);
    const cols = ['#c47d5a', '#b66e4e', '#cf8966', '#9d5d42'];
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        const ox = (gy % 2) * 4;
        ctx.fillStyle = cols[(gx + gy + v) % 4];
        ctx.fillRect((gx * 8 + ox) % s, gy * 8 + 1, 7, 6);
        ctx.fillStyle = 'rgba(254, 240, 210, 0.2)';
        ctx.fillRect((gx * 8 + ox) % s, gy * 8 + 1, 7, 1.5);
      }
    }
  } else if (ground === 'floor_wood') {
    ctx.fillStyle = v % 2 === 0 ? '#a67448' : '#9b6b41';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#ba875a';
    for (let y = 1; y < s; y += 8) ctx.fillRect(0, y, s, 1.5);
    ctx.fillStyle = '#6c4727';
    for (let y = 7; y < s; y += 8) ctx.fillRect(0, y, s, 1);
    ctx.fillRect((v * 8 + 5) % s, 0, 1, 8);
    ctx.fillRect((v * 8 + 19) % s, 16, 1, 8);
    ctx.fillRect((v * 6 + 11) % s, 24, 1, 8);
  } else if (ground === 'floor_tile') {
    ctx.fillStyle = v % 2 === 0 ? '#eaeef4' : '#dce2ec';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, s / 2, s / 2);
    ctx.fillRect(s / 2, s / 2, s / 2, s / 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, s / 2, s, 1);
    ctx.fillRect(s / 2, 0, 1, s);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(2, 2, 7, 2);
    ctx.fillRect(s / 2 + 2, 2, 6, 2);
  } else if (ground === 'floor_diner') {
    // Classic 2.5D checkerboard cream & charcoal diner tiles
    ctx.fillStyle = '#f5efe6';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#262930';
    ctx.fillRect(0, 0, s / 2, s / 2);
    ctx.fillRect(s / 2, s / 2, s / 2, s / 2);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(s / 2 + 2, 2, 10, 2);
    ctx.fillRect(2, s / 2 + 2, 10, 2);
  } else if (ground === 'floor_bath') {
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#f8fafc';
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        if ((gx + gy) % 2 === 0) ctx.fillRect(gx * 8 + 0.5, gy * 8 + 0.5, 7, 7);
      }
    }
    ctx.fillStyle = '#7dd3fc';
    for (let i = 0; i < s; i += 8) {
      ctx.fillRect(i, 0, 1, s);
      ctx.fillRect(0, i, s, 1);
    }
  } else if (ground === 'floor_concrete') {
    ctx.fillStyle = v % 2 === 0 ? '#747d89' : '#6c7480';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#858e9b';
    ctx.fillRect(1, 1, s - 2, 1);
    ctx.fillStyle = '#4f5662';
    ctx.fillRect(0, s - 1, s, 1);
    ctx.fillRect(s - 1, 0, 1, s);
    if (v === 3) {
      ctx.fillStyle = '#535a66';
      ctx.fillRect(6, 10, 6, 4);
      ctx.fillStyle = '#8e97a3';
      ctx.fillRect(18, 19, 4, 3);
    }
  } else if (ground === 'floor_diamond') {
    // Steel diamond-plate floor (matches Walls & Floors Asset Sheet!)
    ctx.fillStyle = '#646e7a';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#474f59';
    ctx.fillRect(0, 0, s, 1);
    ctx.fillRect(0, 0, 1, s);
    ctx.fillStyle = '#9aa5b4';
    for (let gy = 4; gy < s; gy += 8) {
      for (let gx = 4; gx < s; gx += 8) {
        ctx.fillRect(gx - 2, gy - 1, 4, 1);
        ctx.fillRect(gx - 1, gy, 1, 2);
      }
    }
    ctx.fillStyle = '#333942';
    for (let gy = 5; gy < s; gy += 8) {
      for (let gx = 4; gx < s; gx += 8) {
        ctx.fillRect(gx, gy, 2, 1);
      }
    }
  } else if (ground === 'highway_h' || ground === 'highway_v' || ground === 'highway_x') {
    ctx.fillStyle = v === 2 ? '#232830' : '#262c35';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#1b1f26';
    ctx.fillRect((v * 9) % 28, (v * 7 + 4) % 28, 3, 2);
    ctx.fillStyle = '#333a47';
    ctx.fillRect((v * 11 + 5) % 28, (v * 13 + 3) % 28, 2, 1);
    // Markings drawn accurately at road centerline & outer curbs inside getOrBuildChunk()
  } else if (ground === 'bridge') {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 4, s, s - 8);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 0, s, 4);
    ctx.fillRect(0, s - 4, s, 4);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 1, s, 1);
    ctx.fillRect(0, s - 3, s, 1);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(4, s / 2 - 1, 10, 2);
    ctx.fillRect(20, s / 2 - 1, 9, 2);
    ctx.fillStyle = '#1e293b';
    for (let x = 2; x < s; x += 10) {
      ctx.fillRect(x, 0, 2, 4);
      ctx.fillRect(x, s - 4, 2, 4);
    }
  } else if (ground === 'runway_h' || ground === 'runway_mark') {
    ctx.fillStyle = v % 2 === 0 ? '#2b3038' : '#2f353e';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#20242b';
    ctx.fillRect((v * 7) % 28, (v * 11) % 28, 3, 2);
    if (ground === 'runway_mark') {
      ctx.fillStyle = 'rgba(248,250,252,0.88)';
      ctx.fillRect(2, 12, 26, 8);
    }
  } else if (ground === 'rail_h' || ground === 'rail_v') {
    ctx.fillStyle = '#6b655e';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#4e4841';
    for (let i = 0; i < s; i += 6) ctx.fillRect((i * 5 + v * 3) % 28, (i * 7) % 28, 3, 2);
    if (ground === 'rail_h') {
      ctx.fillStyle = '#4a321f';
      for (let x = 2; x < s; x += 8) ctx.fillRect(x, 4, 4, s - 8);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 8, s, 4);
      ctx.fillRect(0, s - 12, s, 4);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 9, s, 2);
      ctx.fillRect(0, s - 11, s, 2);
    } else {
      ctx.fillStyle = '#4a321f';
      for (let y = 2; y < s; y += 8) ctx.fillRect(4, y, s - 8, 4);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(8, 0, 4, s);
      ctx.fillRect(s - 12, 0, 4, s);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(9, 0, 2, s);
      ctx.fillRect(s - 11, 0, 2, s);
    }
  } else if (ground === 'pool_water') {
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillRect(17, 17, 14, 14);
    ctx.fillStyle = '#0891b2';
    ctx.fillRect(0, 15, s, 1);
    ctx.fillRect(15, 0, 1, s);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(4 + v * 3, 5, 7, 2);
    ctx.fillRect(18 - v * 2, 22, 6, 2);
  } else if (ground === 'tennis') {
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#166534';
    ctx.fillRect(0, 0, s, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    if (v === 0) ctx.fillRect(0, s / 2 - 1, s, 2);
  } else if (ground === 'wood_dock') {
    ctx.fillStyle = v % 2 === 0 ? '#8c6239' : '#805731';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#5c3c1e';
    for (let y = 0; y < s; y += 8) ctx.fillRect(0, y, s, 1.5);
    ctx.fillStyle = '#b08253';
    for (let y = 2; y < s; y += 8) ctx.fillRect(1, y, s - 2, 1.5);
    ctx.fillStyle = '#2d1c0c';
    ctx.fillRect(4, 3, 2, 2);
    ctx.fillRect(s - 6, 11, 2, 2);
    ctx.fillRect(4, 19, 2, 2);
  } else if (ground === 'cobble') {
    ctx.fillStyle = '#8b8378';
    ctx.fillRect(0, 0, s, s);
    const cols = ['#b5aca0', '#a99f93', '#c1b8ac', '#9d9387'];
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        const ox = (gy % 2) * 4;
        ctx.fillStyle = cols[(gx + gy + v) % 4];
        ctx.fillRect((gx * 8 + ox) % s, gy * 8 + 1, 7, 6);
        ctx.fillStyle = 'rgba(255,250,240,0.22)';
        ctx.fillRect((gx * 8 + ox) % s, gy * 8 + 1, 7, 1.5);
      }
    }
  } else if (ground === 'floor_carpet') {
    ctx.fillStyle = '#8f1d1d';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(2, 2, s - 4, s - 4);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(4, 14, s - 8, 4);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(6, 15, s - 12, 2);
  } else {
    // Rubble & broken masonry
    ctx.fillStyle = '#4b4b54';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#71717a';
    ctx.fillRect(4, 6, 7, 5);
    ctx.fillRect(18, 18, 8, 6);
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(5, 6, 5, 2);
    ctx.fillStyle = '#2f2f36';
    ctx.fillRect(10, 14, 7, 4);
  }

  stampCache.set(key, c);
  return c;
}

export function drawTileGroundStatic(
  ctx: CanvasRenderingContext2D,
  tile: Tile,
  tx: number,
  ty: number
) {
  const px = tx * TILE_SIZE;
  const py = ty * TILE_SIZE;
  ctx.drawImage(getGroundStamp(tile.ground, tile.variant), px, py);

  if (tile.scorch > 0) {
    ctx.fillStyle = `rgba(15, 12, 10, ${Math.min(0.62, tile.scorch)})`;
    ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  }
}

export function drawTileGround(
  ctx: CanvasRenderingContext2D,
  tile: Tile,
  tx: number,
  ty: number,
  isWet: boolean,
  time: number
) {
  drawTileGroundStatic(ctx, tile, tx, ty);
  drawTileGroundDynamic(ctx, tile, tx, ty, isWet, time);
}

export function drawTileGroundDynamic(
  ctx: CanvasRenderingContext2D,
  tile: Tile,
  tx: number,
  ty: number,
  isWet: boolean,
  time: number
) {
  const px = tx * TILE_SIZE;
  const py = ty * TILE_SIZE;

  if (tile.ground === 'water') {
    const wave = Math.sin(time * 2.2 + tx * 0.7 + ty * 0.5) * 3;
    ctx.fillStyle = 'rgba(224,242,254,0.38)';
    ctx.fillRect(px + 6 + wave, py + 12, 13, 2);
    if (ty === 187 || ty === 188) {
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.fillRect(px, py + Math.sin(time * 3 + tx) * 2, TILE_SIZE, 3);
    }
  } else if (tile.ground === 'pool_water') {
    const shimmer = Math.sin(time * 3 + tx + ty) * 2;
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.fillRect(px + 6 + shimmer, py + 8, 10, 2);
  }

  if (
    isWet &&
    tile.variant === 0 &&
    !tile.buildingId &&
    (tile.ground === 'road_h' || tile.ground === 'road_v' || tile.ground === 'sidewalk')
  ) {
    ctx.fillStyle = 'rgba(147, 197, 253, 0.26)';
    ctx.beginPath();
    ctx.ellipse(px + 16, py + 18, 11, 6, 0.2, 0, Math.PI * 2);
    ctx.fill();
    const rip = (time * 1.9 + tx * 0.7 + ty * 1.1) % 1;
    if (rip < 0.75) {
      ctx.strokeStyle = `rgba(224,242,254,${(1 - rip / 0.75) * 0.55})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(px + 17, py + 18, 2 + rip * 7, 1 + rip * 3.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  if (tile.burning && tile.burning > 0) {
    const f = Math.sin(time * 18 + tx * 3 + ty) * 2;
    ctx.fillStyle = 'rgba(255,120,0,0.68)';
    ctx.fillRect(px + 6, py + 10 + f, 8, 14);
    ctx.fillRect(px + 18, py + 14 - f, 7, 12);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(px + 8, py + 14 + f, 4, 7);
  }
}

export function drawProp(
  ctx: CanvasRenderingContext2D,
  prop: PropType,
  tx: number,
  ty: number,
  hpRatio: number,
  time: number,
  isDoorOpen?: boolean,
  lootCooldown?: number,
  mask?: WallNeighborMask,
  facing: 0 | 1 | 2 | 3 = 0
) {
  if (prop === 'none') return;
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  const m = mask ?? { n: false, s: false, e: false, w: false, isBath: false };

  const isWallProp =
    prop === 'brick_wall' ||
    prop === 'wood_wall' ||
    prop === 'interior_wall' ||
    prop === 'steel_wall' ||
    prop === 'glass_window' ||
    prop === 'door';

  const noShadow =
    isWallProp ||
    prop === 'rug' ||
    prop === 'campfire' ||
    prop === 'traffic_cone' ||
    prop === 'reeds' ||
    prop === 'mushrooms' ||
    prop === 'cargo_ship' ||
    prop === 'tree' ||
    prop === 'pine' ||
    prop === 'palm' ||
    prop === 'birch' ||
    prop === 'autumn_tree' ||
    prop === 'willow' ||
    prop === 'dead_tree';
  if (!noShadow) {
    ctx.fillStyle = 'rgba(6, 9, 14, 0.28)';
    ctx.fillRect(x + 3, y + 25, TILE_SIZE - 4, 7);
  }

  switch (prop) {
    case 'brick_wall': {
      // Auto-tiled 2.5D extruded brick wall matching Walls Asset Sheet
      if (!m.s) {
        ctx.fillStyle = 'rgba(6, 9, 14, 0.34)';
        ctx.fillRect(x, y + TILE_SIZE, TILE_SIZE + (m.e ? 0 : 4), 6);
      }
      // Crisp outer dark border only on un-welded sides
      ctx.fillStyle = '#0c0f14';
      ctx.fillRect(m.w ? x : x - 1, m.n ? y - 12 : y - 13, TILE_SIZE + (m.w ? 0 : 1) + (m.e ? 0 : 1), TILE_SIZE + 13);

      // South vertical brick facade (visible unless covered by wall south or thin junction)
      const faceY = y + 8;
      const faceH = TILE_SIZE - 8;
      ctx.fillStyle = '#b44835';
      ctx.fillRect(x, faceY, TILE_SIZE, faceH);
      // Warm alternating brick palette & recessed mortar courses
      ctx.fillStyle = '#993a29';
      ctx.fillRect(x + 2, faceY + 2, 12, 5);
      ctx.fillRect(x + 17, faceY + 9, 13, 5);
      ctx.fillStyle = '#c85b45';
      ctx.fillRect(x + 15, faceY + 2, 14, 5);
      ctx.fillRect(x + 1, faceY + 9, 14, 5);
      ctx.fillStyle = '#7c2b1d';
      for (let r = 0; r < 3; r++) {
        ctx.fillRect(x, faceY + r * 7 + 6, TILE_SIZE, 1.5);
        const off = r % 2 === 0 ? 14 : 7;
        ctx.fillRect(x + off, faceY + r * 7, 1.5, 6);
        ctx.fillRect(x + ((off + 16) % TILE_SIZE), faceY + r * 7, 1.5, 6);
      }
      // Stone plinth trim along base
      ctx.fillStyle = '#525b68';
      ctx.fillRect(x, y + TILE_SIZE - 4, TILE_SIZE, 4);
      ctx.fillStyle = '#6f7987';
      ctx.fillRect(x, y + TILE_SIZE - 4, TILE_SIZE, 1.5);

      // 2.5D Stone Coping Top Cap (connects cleanly N/S/E/W)
      const topY = y - 12;
      const topH = 20;
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x, topY, TILE_SIZE, topH);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + (m.w ? 0 : 1), topY + (m.n ? 0 : 1), TILE_SIZE - (m.w ? 0 : 1) - (m.e ? 0 : 1), 4);
      if (!m.w) ctx.fillRect(x + 1, topY + 1, 3, topH - 2);
      ctx.fillStyle = '#64748b';
      if (!m.s) ctx.fillRect(x, faceY - 2, TILE_SIZE, 2);
      if (!m.e) ctx.fillRect(x + TILE_SIZE - 2, topY + 1, 2, topH - 2);
      break;
    }

    case 'wood_wall': {
      if (!m.s) {
        ctx.fillStyle = 'rgba(6, 9, 14, 0.3)';
        ctx.fillRect(x, y + TILE_SIZE, TILE_SIZE + 2, 5);
      }
      ctx.fillStyle = '#0c0f14';
      ctx.fillRect(m.w ? x : x - 1, y - 12, TILE_SIZE + (m.w ? 0 : 1) + (m.e ? 0 : 1), TILE_SIZE + 12);
      // Plank front face
      ctx.fillStyle = '#8b5730';
      ctx.fillRect(x, y + 7, TILE_SIZE, TILE_SIZE - 7);
      ctx.fillStyle = '#5e391e';
      for (let px = x + 6; px < x + TILE_SIZE; px += 8) ctx.fillRect(px, y + 7, 1.5, TILE_SIZE - 7);
      ctx.fillStyle = '#a66d3f';
      ctx.fillRect(x + 1, y + 9, 4, TILE_SIZE - 11);
      ctx.fillRect(x + 17, y + 9, 4, TILE_SIZE - 11);
      ctx.fillStyle = '#6b4223';
      ctx.fillRect(x, y + 13, TILE_SIZE, 3);
      ctx.fillRect(x, y + 24, TILE_SIZE, 3);
      // Iron rivets
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 3, y + 14, 2, 2); ctx.fillRect(x + 19, y + 14, 2, 2);
      ctx.fillRect(x + 11, y + 25, 2, 2); ctx.fillRect(x + 27, y + 25, 2, 2);
      // Top beam cap
      ctx.fillStyle = '#c48d57';
      ctx.fillRect(x, y - 11, TILE_SIZE, 18);
      ctx.fillStyle = '#deb07e';
      ctx.fillRect(x, y - 11, TILE_SIZE, 3);
      ctx.fillStyle = '#734824';
      ctx.fillRect(x, y + 5, TILE_SIZE, 2);
      break;
    }

    case 'interior_wall': {
      // Auto-tiled 2.5D drywall partition OR glossy tiled bathroom wainscoting!
      if (!m.s) {
        ctx.fillStyle = 'rgba(6, 9, 14, 0.24)';
        ctx.fillRect(x, y + TILE_SIZE, TILE_SIZE, 4);
      }
      ctx.fillStyle = '#0c0f14';
      ctx.fillRect(m.w ? x : x - 1, y - 11, TILE_SIZE + (m.w ? 0 : 1) + (m.e ? 0 : 1), TILE_SIZE + 11);

      const faceY = y + 7;
      if (m.isBath) {
        // Ceramic sky-blue & crisp white bathroom tile wall (from Asset Sheet!)
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(x, faceY, TILE_SIZE, TILE_SIZE - 7);
        for (let gy = 0; gy < 3; gy++) {
          for (let gx = 0; gx < 4; gx++) {
            ctx.fillStyle = gy >= 2 ? ((gx + gy) % 2 === 0 ? '#0284c7' : '#38bdf8') : ((gx + gy) % 2 === 0 ? '#f8fafc' : '#bae6fd');
            ctx.fillRect(x + gx * 8 + 0.5, faceY + gy * 8 + 0.5, 7, 7);
          }
        }
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(x, y + TILE_SIZE - 2, TILE_SIZE, 2);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x, y - 10, TILE_SIZE, 17);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(x, faceY - 2, TILE_SIZE, 2);
      } else {
        // Warm beige drywall + oak baseboard trim (cutaway interior reference!)
        ctx.fillStyle = '#e5dccb';
        ctx.fillRect(x, faceY, TILE_SIZE, TILE_SIZE - 7);
        ctx.fillStyle = '#d3c7b2';
        ctx.fillRect(x, faceY, TILE_SIZE, 3);
        ctx.fillStyle = '#926741';
        ctx.fillRect(x, y + TILE_SIZE - 6, TILE_SIZE, 6);
        ctx.fillStyle = '#b4885d';
        ctx.fillRect(x, y + TILE_SIZE - 6, TILE_SIZE, 2);
        // Clean cutaway wall-top cap
        ctx.fillStyle = '#f7f3eb';
        ctx.fillRect(x, y - 10, TILE_SIZE, 17);
        ctx.fillStyle = '#c9beab';
        ctx.fillRect(x, faceY - 2, TILE_SIZE, 2);
        if (!m.w) { ctx.fillStyle = '#d6ccb9'; ctx.fillRect(x, y - 10, 2, 17); }
        if (!m.e) { ctx.fillStyle = '#a89d8a'; ctx.fillRect(x + TILE_SIZE - 2, y - 10, 2, 17); }
      }
      break;
    }

    case 'steel_wall': {
      if (!m.s) {
        ctx.fillStyle = 'rgba(6, 9, 14, 0.34)';
        ctx.fillRect(x, y + TILE_SIZE, TILE_SIZE, 5);
      }
      ctx.fillStyle = '#0c0f14';
      ctx.fillRect(m.w ? x : x - 1, y - 12, TILE_SIZE + (m.w ? 0 : 1) + (m.e ? 0 : 1), TILE_SIZE + 12);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x, y + 7, TILE_SIZE, TILE_SIZE - 7);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x + 2, y + 9, TILE_SIZE - 4, TILE_SIZE - 12);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 2, y + TILE_SIZE - 4, TILE_SIZE - 4, 3);
      // Heavy industrial rivets
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 4, y + 11, 2, 2); ctx.fillRect(x + 26, y + 11, 2, 2);
      ctx.fillRect(x + 4, y + 25, 2, 2); ctx.fillRect(x + 26, y + 25, 2, 2);
      // Bevel top steel coping
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x, y - 11, TILE_SIZE, 18);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x, y - 11, TILE_SIZE, 3);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x, y + 5, TILE_SIZE, 2);
      break;
    }

    case 'glass_window': {
      ctx.fillStyle = '#0c0f14';
      ctx.fillRect(x, y - 11, TILE_SIZE, TILE_SIZE + 11);
      // Brick/concrete sill base + stone coping lintel
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x, y - 10, TILE_SIZE, 9);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x, y - 10, TILE_SIZE, 3);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 1, y - 1, TILE_SIZE - 2, 24);
      // Reflective cyan storefront/house glass panes
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(x + 3, y + 1, TILE_SIZE - 6, 19);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(x + 5, y + 3, 5, 14);
      ctx.fillRect(x + 12, y + 3, 2, 9);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 15, y + 1, 2, 19);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x, y + 20, TILE_SIZE, 5);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x, y + 25, TILE_SIZE, 7);
      break;
    }

    case 'door':
      if (isDoorOpen) {
        // Swung-open wooden door leaf tucked to jamb + warm threshold sill
        ctx.fillStyle = '#78716c';
        ctx.fillRect(x + 2, y + 26, TILE_SIZE - 4, 4);
        ctx.fillStyle = '#0c0f14';
        ctx.fillRect(x + 1, y - 4, 8, 32);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(x + 2, y - 3, 6, 30);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x + 6, y + 12, 2, 3);
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(x + 2, y + TILE_SIZE, TILE_SIZE - 4, 4);
        ctx.fillStyle = '#0c0f14';
        ctx.fillRect(x, y - 10, TILE_SIZE, TILE_SIZE + 10);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(x, y - 9, TILE_SIZE, 8);
        ctx.fillStyle = '#5c2d10';
        ctx.fillRect(x + 2, y - 1, TILE_SIZE - 4, TILE_SIZE + 1);
        ctx.fillStyle = '#854d0e';
        ctx.fillRect(x + 4, y + 1, TILE_SIZE - 8, TILE_SIZE - 3);
        ctx.fillStyle = '#a16207';
        ctx.fillRect(x + 7, y + 3, TILE_SIZE - 14, 10);
        ctx.fillRect(x + 7, y + 16, TILE_SIZE - 14, 10);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x + 21, y + 13, 3, 4);
      }
      break;

    case 'wood_fence': {
      const stamp = getCachedPropStamp('prop_wood_fence', 36, 36, (sctx) => {
        sctx.fillStyle = '#1f1209'; sctx.fillRect(2, 11, 32, 18);
        sctx.fillStyle = '#7c4b27'; sctx.fillRect(3, 12, 30, 5); sctx.fillRect(3, 21, 30, 5);
        sctx.fillStyle = '#9c6639'; sctx.fillRect(5, 5, 5, 26); sctx.fillRect(25, 5, 5, 26);
        sctx.fillStyle = '#d4a373'; sctx.fillRect(5, 5, 5, 2); sctx.fillRect(25, 5, 5, 2);
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'hedge': {
      const stamp = getCachedPropStamp('prop_hedge', 36, 36, (sctx) => {
        sctx.fillStyle = '#0c1f10';
        fillRoundBox(sctx, 1, 3, 34, 30, 7);
        sctx.fillStyle = '#1d5424';
        fillRoundBox(sctx, 2, 4, 32, 27, 6);
        sctx.fillStyle = '#2d7a36';
        fillRoundBox(sctx, 3, 4, 30, 19, 6);
        sctx.fillStyle = '#5eb84d';
        sctx.fillRect(6, 7, 8, 5); sctx.fillRect(19, 8, 8, 4); sctx.fillRect(12, 13, 7, 4);
        sctx.fillStyle = '#8ee069';
        sctx.fillRect(7, 7, 4, 2); sctx.fillRect(20, 8, 4, 2);
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'tree': {
      const sway = Math.sin(time * 1.4 + tx * 0.9 + ty) * 1.3;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath(); ctx.ellipse(x + 17, y + 29, 16, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1f1209'; ctx.fillRect(x + 11, y + 12, 10, 17);
      ctx.fillStyle = '#6b4226'; ctx.fillRect(x + 12, y + 13, 8, 15);
      ctx.fillStyle = '#8b5a34'; ctx.fillRect(x + 13, y + 13, 3, 14);
      const canopy = getCachedPropStamp(`tree_oak_${(tx + ty) % 2}`, 48, 44, (sctx) => {
        const lobes: [number, number, number][] = [
          [14, 24, 10], [34, 24, 10], [17, 15, 10], [31, 15, 10], [24, 11, 10.5], [24, 22, 11],
        ];
        sctx.fillStyle = '#0b1e0f';
        for (const [ox, oy, r] of lobes) { sctx.beginPath(); sctx.arc(ox, oy, r + 1.8, 0, Math.PI * 2); sctx.fill(); }
        sctx.fillStyle = '#1a4f22';
        for (const [ox, oy, r] of lobes) { sctx.beginPath(); sctx.arc(ox, oy, r, 0, Math.PI * 2); sctx.fill(); }
        sctx.fillStyle = '#2d8237';
        for (const [ox, oy, r] of lobes) { sctx.beginPath(); sctx.arc(ox - 1, oy - 2, r * 0.76, 0, Math.PI * 2); sctx.fill(); }
        sctx.fillStyle = '#5eb84d';
        sctx.beginPath(); sctx.arc(18, 13, 6, 0, Math.PI * 2); sctx.arc(28, 12, 5.5, 0, Math.PI * 2); sctx.arc(21, 19, 5, 0, Math.PI * 2); sctx.fill();
        sctx.fillStyle = '#9ae675';
        sctx.fillRect(15, 10, 4, 2); sctx.fillRect(26, 9, 4, 2); sctx.fillRect(19, 16, 3, 2);
      });
      ctx.drawImage(canopy, x - 8 + sway, y - 18, 48, 44);
      break;
    }

    case 'pine': {
      const sway = Math.sin(time * 1.2 + tx) * 1.1;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath(); ctx.ellipse(x + 17, y + 28, 14, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1c1008'; ctx.fillRect(x + 12, y + 17, 8, 12);
      ctx.fillStyle = '#5d3a24'; ctx.fillRect(x + 13, y + 17, 6, 11);
      const canopy = getCachedPropStamp('tree_pine', 42, 46, (sctx) => {
        const tiers = [
          { top: 21, bot: 40, hw: 16 },
          { top: 12, bot: 30, hw: 13 },
          { top: 4, bot: 20, hw: 9 },
        ];
        for (const tr of tiers) {
          sctx.fillStyle = '#091b13';
          sctx.beginPath(); sctx.moveTo(21, tr.top - 2); sctx.lineTo(21 + tr.hw + 2, tr.bot + 2); sctx.lineTo(21 - tr.hw - 2, tr.bot + 2); sctx.closePath(); sctx.fill();
          sctx.fillStyle = '#164a31';
          sctx.beginPath(); sctx.moveTo(21, tr.top); sctx.lineTo(21 + tr.hw, tr.bot); sctx.lineTo(21 - tr.hw, tr.bot); sctx.closePath(); sctx.fill();
          sctx.fillStyle = '#2b7a50';
          sctx.beginPath(); sctx.moveTo(21, tr.top); sctx.lineTo(21 + tr.hw * 0.25, tr.bot - 4); sctx.lineTo(21 - tr.hw * 0.85, tr.bot - 2); sctx.closePath(); sctx.fill();
          sctx.fillStyle = '#52b77d';
          sctx.beginPath(); sctx.moveTo(21, tr.top + 1); sctx.lineTo(18, tr.top + 7); sctx.lineTo(14, tr.top + 6); sctx.closePath(); sctx.fill();
        }
      });
      ctx.drawImage(canopy, x - 5 + sway, y - 21, 42, 46);
      break;
    }

    case 'palm': {
      const sway = Math.sin(time * 1.8 + tx * 0.7) * 2.0;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(x + 18, y + 28, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2c180a'; ctx.fillRect(x + 12, y + 3, 8, 27);
      ctx.fillStyle = '#8b5a2b'; ctx.fillRect(x + 13, y + 4, 6, 25);
      ctx.fillStyle = '#b07b42';
      for (let ry = 6; ry < 26; ry += 5) ctx.fillRect(x + 14, y + ry, 3, 2);
      const crown = getCachedPropStamp('tree_palm_crown', 48, 44, (sctx) => {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.25;
          sctx.save();
          sctx.translate(24, 22);
          sctx.rotate(a);
          sctx.fillStyle = '#0c2410';
          sctx.beginPath(); sctx.ellipse(11, 0, 12.5, 4.8, 0, 0, Math.PI * 2); sctx.fill();
          sctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#15803d';
          sctx.beginPath(); sctx.ellipse(11, 0, 10.5, 3.4, 0, 0, Math.PI * 2); sctx.fill();
          sctx.fillStyle = '#4ade80';
          sctx.fillRect(5, -2, 8, 1.5);
          sctx.restore();
        }
        sctx.fillStyle = '#713f12';
        sctx.beginPath(); sctx.arc(22, 24, 2.5, 0, Math.PI * 2); sctx.arc(26, 24, 2.5, 0, Math.PI * 2); sctx.fill();
      });
      ctx.drawImage(crown, x - 8 + sway, y - 20, 48, 44);
      break;
    }

    case 'bamboo': {
      const sway = Math.sin(time * 1.9 + tx * 0.6) * 2.2;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 28, 12, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      const stalks = [-6, 0, 6];
      for (let i = 0; i < stalks.length; i++) {
        const sx = x + 16 + stalks[i];
        const sTop = sx + sway * (0.7 + i * 0.25);
        ctx.strokeStyle = '#0c1f10'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(sx, y + 28); ctx.lineTo(sTop, y - 6 + i * 3); ctx.stroke();
        ctx.strokeStyle = i === 1 ? '#22c55e' : '#16a34a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(sx, y + 28); ctx.lineTo(sTop, y - 6 + i * 3); ctx.stroke();
        ctx.fillStyle = '#14532d';
        for (let ny = y + 2; ny < y + 24; ny += 7) {
          ctx.fillRect(sx - 2 + sway * ((y + 28 - ny) / 34) * 0.8, ny, 4, 1.5);
        }
      }
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(x + 6 + sway, y - 5, 8, 3);
      ctx.fillRect(x + 16 + sway, y - 8, 9, 3);
      ctx.fillRect(x + 11 + sway, y - 1, 7, 3);
      break;
    }

    case 'birch': {
      const sway = Math.sin(time * 1.5 + tx) * 1.3;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(x + 18, y + 28, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1f2937'; ctx.fillRect(x + 12, y + 14, 8, 16);
      ctx.fillStyle = '#f1f5f9'; ctx.fillRect(x + 13, y + 15, 6, 14);
      ctx.fillStyle = '#334155'; ctx.fillRect(x + 14, y + 19, 3, 2); ctx.fillRect(x + 15, y + 24, 3, 2);
      const canopy = getCachedPropStamp('tree_birch', 48, 42, (sctx) => {
        sctx.fillStyle = '#162705';
        sctx.beginPath(); sctx.arc(24, 21, 16.5, 0, Math.PI * 2); sctx.arc(15, 25, 10.5, 0, Math.PI * 2); sctx.arc(33, 24, 10.5, 0, Math.PI * 2); sctx.fill();
        sctx.fillStyle = '#4d7c0f';
        sctx.beginPath(); sctx.arc(24, 21, 14.5, 0, Math.PI * 2); sctx.arc(15, 25, 9, 0, Math.PI * 2); sctx.arc(33, 24, 9, 0, Math.PI * 2); sctx.fill();
        sctx.fillStyle = '#84cc16';
        sctx.beginPath(); sctx.arc(22, 18, 10.5, 0, Math.PI * 2); sctx.arc(29, 20, 7.5, 0, Math.PI * 2); sctx.fill();
        sctx.fillStyle = '#bef264';
        sctx.beginPath(); sctx.arc(19, 14, 5.5, 0, Math.PI * 2); sctx.fill();
      });
      ctx.drawImage(canopy, x - 8 + sway, y - 16, 48, 42);
      break;
    }

    case 'autumn_tree': {
      const sway = Math.sin(time * 1.3 + tx * 0.8) * 1.3;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(x + 18, y + 28, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#291508'; ctx.fillRect(x + 11, y + 15, 10, 15);
      ctx.fillStyle = '#6c3f1c'; ctx.fillRect(x + 12, y + 16, 8, 13);
      const canopy = getCachedPropStamp('tree_autumn', 48, 42, (sctx) => {
        sctx.fillStyle = '#431407';
        sctx.beginPath(); sctx.arc(24, 21, 17, 0, Math.PI * 2); sctx.arc(14, 25, 10.5, 0, Math.PI * 2); sctx.arc(34, 25, 10.5, 0, Math.PI * 2); sctx.fill();
        sctx.fillStyle = '#9a3412';
        sctx.beginPath(); sctx.arc(24, 21, 15, 0, Math.PI * 2); sctx.arc(14, 25, 9, 0, Math.PI * 2); sctx.arc(34, 25, 9, 0, Math.PI * 2); sctx.fill();
        sctx.fillStyle = '#ea580c';
        sctx.beginPath(); sctx.arc(22, 18, 11, 0, Math.PI * 2); sctx.arc(30, 21, 7.5, 0, Math.PI * 2); sctx.fill();
        sctx.fillStyle = '#facc15';
        sctx.beginPath(); sctx.arc(19, 14, 6, 0, Math.PI * 2); sctx.fill();
      });
      ctx.drawImage(canopy, x - 8 + sway, y - 16, 48, 42);
      break;
    }

    case 'willow': {
      const sway = Math.sin(time * 1.1 + tx) * 1.8;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 29, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#291a0d'; ctx.fillRect(x + 11, y + 14, 10, 16);
      ctx.fillStyle = '#5c3d22'; ctx.fillRect(x + 12, y + 15, 8, 14);
      const canopy = getCachedPropStamp('tree_willow', 48, 44, (sctx) => {
        sctx.fillStyle = '#122c16'; sctx.beginPath(); sctx.arc(24, 19, 17.5, 0, Math.PI * 2); sctx.fill();
        sctx.fillStyle = '#2f6d2b'; sctx.beginPath(); sctx.arc(24, 18, 15.5, 0, Math.PI * 2); sctx.fill();
        for (let dx = -12; dx <= 12; dx += 5) {
          sctx.fillStyle = '#1b401d'; sctx.fillRect(24 + dx - 1, 20, 4, 20);
          sctx.fillStyle = '#65a30d'; sctx.fillRect(24 + dx, 20, 2, 18);
        }
        sctx.fillStyle = '#a3e635'; sctx.beginPath(); sctx.arc(20, 14, 6.5, 0, Math.PI * 2); sctx.fill();
      });
      ctx.drawImage(canopy, x - 8 + sway * 0.65, y - 14, 48, 44);
      break;
    }

    case 'dead_tree': {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 27, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
      const stamp = getCachedPropStamp('tree_dead', 36, 36, (sctx) => {
        sctx.strokeStyle = '#1e1610'; sctx.lineWidth = 6;
        sctx.beginPath(); sctx.moveTo(18, 30); sctx.lineTo(18, 10); sctx.moveTo(18, 18); sctx.lineTo(8, 7); sctx.moveTo(18, 16); sctx.lineTo(28, 6); sctx.stroke();
        sctx.strokeStyle = '#5c4632'; sctx.lineWidth = 3;
        sctx.beginPath(); sctx.moveTo(18, 30); sctx.lineTo(18, 10); sctx.moveTo(18, 18); sctx.lineTo(8, 7); sctx.moveTo(18, 16); sctx.lineTo(28, 6); sctx.stroke();
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'log':
      ctx.fillStyle = '#29170a'; ctx.fillRect(x + 2, y + 14, 28, 12);
      ctx.fillStyle = '#6c4223'; ctx.fillRect(x + 3, y + 15, 26, 10);
      ctx.fillStyle = '#b07b4a'; ctx.fillRect(x + 3, y + 16, 4, 8);
      ctx.fillStyle = '#4d7c0f'; ctx.fillRect(x + 14, y + 13, 8, 4);
      break;

    case 'bush_flower':
      ctx.fillStyle = '#143318';
      ctx.beginPath(); ctx.arc(x + 10, y + 20, 9, 0, Math.PI * 2); ctx.arc(x + 22, y + 20, 9, 0, Math.PI * 2); ctx.arc(x + 16, y + 15, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#227031';
      ctx.beginPath(); ctx.arc(x + 10, y + 20, 7.5, 0, Math.PI * 2); ctx.arc(x + 22, y + 20, 7.5, 0, Math.PI * 2); ctx.arc(x + 16, y + 15, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(x + 11, y + 11, 5, 3);
      ctx.fillStyle = '#f472b6'; ctx.fillRect(x + 9, y + 17, 3, 3); ctx.fillRect(x + 21, y + 16, 3, 3);
      ctx.fillStyle = '#fde047'; ctx.fillRect(x + 15, y + 13, 3, 3);
      break;

    case 'reeds': {
      const sw = Math.sin(time * 2.5 + tx + ty) * 2;
      ctx.fillStyle = 'rgba(22, 101, 52, 0.45)';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 25, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
      const xs = [9, 15, 22];
      for (let i = 0; i < xs.length; i++) {
        ctx.strokeStyle = '#15803d'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + xs[i], y + 26); ctx.lineTo(x + xs[i] + sw, y + 7 + (i % 2) * 3); ctx.stroke();
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x + xs[i] + sw - 1.5, y + 7 + (i % 2) * 3, 3, 6);
      }
      break;
    }

    case 'mushrooms':
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(x + 11, y + 18, 4, 7);
      ctx.fillRect(x + 19, y + 20, 3, 6);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x + 12, y + 18, 2, 7);
      ctx.fillRect(x + 20, y + 20, 1.5, 6);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.arc(x + 13, y + 17, 6, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 21, y + 19, 4.5, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#fef2f2';
      ctx.fillRect(x + 10, y + 13, 2, 2);
      ctx.fillRect(x + 14, y + 14, 2, 2);
      ctx.fillRect(x + 20, y + 16, 1.5, 1.5);
      break;

    case 'trail_sign':
      ctx.fillStyle = '#0c0f14';
      ctx.fillRect(x + 13, y + 5, 6, 23);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(x + 14, y + 6, 4, 21);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(x + 5, y + 7, 22, 6);
      ctx.fillRect(x + 7, y + 15, 18, 5);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(x + 8, y + 9, 14, 2);
      ctx.fillRect(x + 10, y + 17, 11, 1.5);
      break;

    case 'rock':
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 19, 14, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#57606f';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 19, 12.5, 9.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#9aa4b2';
      ctx.beginPath(); ctx.ellipse(x + 13, y + 15, 7.5, 4.5, -0.2, 0, Math.PI * 2); ctx.fill();
      break;

    case 'crate': {
      const stamp = getCachedPropStamp('prop_crate_25d', 36, 38, (sctx) => {
        sctx.fillStyle = 'rgba(0,0,0,0.34)'; sctx.fillRect(4, 24, 28, 9);
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(3, 2, 30, 30);
        // Dark front face (2.5D extruded vertical wall)
        sctx.fillStyle = '#5c3618'; sctx.fillRect(4, 18, 28, 13);
        sctx.fillStyle = '#472810'; sctx.fillRect(7, 20, 22, 9);
        // Top sunlit wooden lid
        sctx.fillStyle = '#b4783e'; sctx.fillRect(4, 3, 28, 15);
        sctx.fillStyle = '#d4a373'; sctx.fillRect(5, 4, 26, 3);
        sctx.strokeStyle = '#5c3618'; sctx.lineWidth = 2;
        sctx.strokeRect(6, 5, 24, 11);
        sctx.beginPath(); sctx.moveTo(6, 5); sctx.lineTo(30, 16); sctx.stroke();
      });
      ctx.drawImage(stamp, x - 2, y - 3, 36, 38);
      break;
    }

    case 'pallet_stack':
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(x + 2, y + 8, 28, 20);
      for (let py = 18; py >= 8; py -= 5) {
        ctx.fillStyle = '#854d0e'; ctx.fillRect(x + 3, y + py, 26, 4);
        ctx.fillStyle = '#b45309'; ctx.fillRect(x + 4, y + py, 24, 2);
        ctx.fillStyle = '#451a03';
        ctx.fillRect(x + 6, y + py + 2, 4, 2);
        ctx.fillRect(x + 14, y + py + 2, 4, 2);
        ctx.fillRect(x + 22, y + py + 2, 4, 2);
      }
      break;

    case 'barrel_explosive':
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(x + 6, y + 3, 20, 27);
      ctx.fillStyle = '#991b1b'; ctx.fillRect(x + 7, y + 5, 18, 24);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(x + 8, y + 6, 12, 21);
      ctx.fillStyle = '#facc15'; ctx.fillRect(x + 7, y + 14, 18, 5);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(x + 14, y + 15, 4, 3);
      ctx.fillStyle = '#334155'; ctx.fillRect(x + 9, y + 3, 14, 3);
      break;

    case 'fire_barrel': {
      const fl = Math.sin(time * 15 + tx * 3) * 2.5;
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(x + 6, y + 7, 20, 23);
      ctx.fillStyle = '#7f1d1d'; ctx.fillRect(x + 7, y + 9, 18, 19);
      ctx.fillStyle = '#b45309'; ctx.fillRect(x + 8, y + 10, 10, 16);
      ctx.fillStyle = '#334155'; ctx.fillRect(x + 7, y + 16, 18, 2);
      // Burning fire leaping out of drum top!
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.moveTo(x + 16 + fl * 0.5, y - 3); ctx.lineTo(x + 24, y + 11); ctx.lineTo(x + 8, y + 11); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(x + 16, y + 7 + fl * 0.3, 4.5, 0, Math.PI * 2); ctx.fill();
      break;
    }

    case 'street_lamp': {
      // Orient lamp pole away from road and cantilever arm + bulb toward nearest road (0=S,1=E,2=N,3=W)
      const poleX = facing === 1 ? x + 8 : facing === 3 ? x + 18 : x + 13;
      const poleBaseY = facing === 0 ? y - 16 : facing === 2 ? y - 12 : y - 15;
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(poleX, poleBaseY, 6, 44);
      ctx.fillStyle = '#475569'; ctx.fillRect(poleX + 1, poleBaseY + 1, 4, 42);
      ctx.fillStyle = '#64748b';
      if (facing === 1) {
        // Arm leans East (right toward road)
        ctx.fillRect(poleX + 1, y - 15, 16, 4);
        ctx.fillStyle = '#fef08a'; ctx.fillRect(poleX + 11, y - 11, 6, 4);
      } else if (facing === 3) {
        // Arm leans West (left toward road)
        ctx.fillRect(poleX - 11, y - 15, 16, 4);
        ctx.fillStyle = '#fef08a'; ctx.fillRect(poleX - 11, y - 11, 6, 4);
      } else if (facing === 2) {
        // Arm leans North (up toward road)
        ctx.fillRect(poleX - 1, y - 18, 8, 8);
        ctx.fillStyle = '#fef08a'; ctx.fillRect(poleX, y - 16, 6, 3);
      } else {
        // Arm leans South (down toward road)
        ctx.fillRect(poleX - 1, y - 15, 8, 7);
        ctx.fillStyle = '#fef08a'; ctx.fillRect(poleX, y - 8, 6, 4);
      }
      ctx.fillStyle = '#334155';
      ctx.fillRect(poleX - 1, y + 25, 8, 4);
      break;
    }

    case 'utility_pole':
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(x + 12, y - 21, 8, 50);
      ctx.fillStyle = '#5d4037'; ctx.fillRect(x + 13, y - 20, 6, 48);
      ctx.fillStyle = '#4e342e'; ctx.fillRect(x + 2, y - 14, 28, 4);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(x + 4, y - 16, 3, 3); ctx.fillRect(x + 25, y - 16, 3, 3);
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x - 10, y - 12);
      ctx.quadraticCurveTo(x + 8, y - 6, x + 16, y - 13);
      ctx.quadraticCurveTo(x + 26, y - 7, x + 42, y - 12);
      ctx.stroke();
      break;

    case 'phone_booth':
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(x + 6, y - 9, 20, 38);
      ctx.fillStyle = '#1d4ed8'; ctx.fillRect(x + 7, y - 6, 18, 34);
      ctx.fillStyle = '#bae6fd'; ctx.fillRect(x + 10, y, 12, 18);
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(x + 11, y + 2, 3, 12);
      ctx.fillStyle = '#3b82f6'; ctx.fillRect(x + 6, y - 8, 20, 4);
      break;

    case 'traffic_cone':
      ctx.fillStyle = '#c2410c'; ctx.fillRect(x + 7, y + 25, 18, 4);
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.moveTo(x + 16, y + 9); ctx.lineTo(x + 24, y + 27); ctx.lineTo(x + 8, y + 27); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(x + 12, y + 18, 8, 3);
      break;

    case 'vending': {
      const red = ((tx * 13 + ty * 7) & 1) === 1;
      const stamp = getCachedPropStamp(`prop_vending_${red ? 'r' : 'b'}_f${facing}`, 36, 44, (sctx) => {
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(5, 3, 26, 38);
        sctx.fillStyle = red ? '#b91c1c' : '#1d4ed8'; sctx.fillRect(6, 4, 24, 36);
        sctx.fillStyle = red ? '#f87171' : '#60a5fa'; sctx.fillRect(6, 4, 24, 3);
        if (facing === 2) {
          // Rear ventilation grilles
          sctx.fillStyle = '#1e293b'; sctx.fillRect(9, 10, 18, 20);
          sctx.fillStyle = '#334155';
          for (let ry = 12; ry <= 26; ry += 4) sctx.fillRect(11, ry, 14, 2);
        } else if (facing === 1 || facing === 3) {
          const flip = facing === 3;
          sctx.fillStyle = red ? '#991b1b' : '#1e3a8a'; sctx.fillRect(flip ? 18 : 6, 7, 12, 33);
          sctx.fillStyle = '#93c5fd'; sctx.fillRect(flip ? 7 : 20, 9, 8, 18);
          sctx.fillStyle = '#facc15'; sctx.fillRect(flip ? 9 : 22, 12, 4, 4);
          sctx.fillStyle = '#22c55e'; sctx.fillRect(flip ? 9 : 22, 18, 4, 4);
          sctx.fillStyle = '#0f172a'; sctx.fillRect(flip ? 7 : 20, 30, 8, 6);
        } else {
          sctx.fillStyle = '#93c5fd'; sctx.fillRect(9, 9, 14, 18);
          sctx.fillStyle = '#f43f5e'; sctx.fillRect(11, 12, 4, 4);
          sctx.fillStyle = '#22c55e'; sctx.fillRect(17, 12, 4, 4);
          sctx.fillStyle = '#facc15'; sctx.fillRect(11, 18, 4, 4);
          sctx.fillStyle = '#38bdf8'; sctx.fillRect(17, 18, 4, 4);
          sctx.fillStyle = '#0f172a'; sctx.fillRect(9, 30, 18, 6);
          sctx.fillStyle = '#e2e8f0'; sctx.fillRect(24, 13, 3, 8);
        }
      });
      ctx.drawImage(stamp, x - 2, y - 8, 36, 44);
      break;
    }

    case 'atm': {
      const stamp = getCachedPropStamp(`prop_atm_f${facing}`, 36, 40, (sctx) => {
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(7, 3, 22, 34);
        sctx.fillStyle = '#1e293b'; sctx.fillRect(8, 4, 20, 32);
        if (facing === 2) {
          sctx.fillStyle = '#334155'; sctx.fillRect(10, 7, 16, 22);
          sctx.fillStyle = '#0f172a'; sctx.fillRect(12, 10, 12, 8);
        } else if (facing === 1 || facing === 3) {
          const left = facing === 3;
          sctx.fillStyle = '#475569'; sctx.fillRect(left ? 9 : 15, 5, 12, 18);
          sctx.fillStyle = '#0ea5e9'; sctx.fillRect(left ? 9 : 21, 7, 6, 9);
          sctx.fillStyle = '#22c55e'; sctx.fillRect(left ? 9 : 20, 18, 7, 4);
          sctx.fillStyle = '#94a3b8'; sctx.fillRect(left ? 9 : 19, 25, 8, 5);
        } else {
          sctx.fillStyle = '#475569'; sctx.fillRect(9, 5, 18, 18);
          sctx.fillStyle = '#0ea5e9'; sctx.fillRect(11, 7, 14, 9);
          sctx.fillStyle = '#bae6fd'; sctx.fillRect(13, 9, 6, 2);
          sctx.fillStyle = '#22c55e'; sctx.fillRect(12, 18, 12, 4);
          sctx.fillStyle = '#94a3b8'; sctx.fillRect(11, 25, 14, 5);
        }
      });
      ctx.drawImage(stamp, x - 2, y - 6, 36, 40);
      break;
    }

    case 'table': {
      const stamp = getCachedPropStamp('prop_table_25d', 36, 38, (sctx) => {
        sctx.fillStyle = 'rgba(0,0,0,0.3)'; sctx.fillRect(5, 23, 26, 8);
        sctx.fillStyle = '#2d1a0b'; sctx.fillRect(6, 20, 4, 10); sctx.fillRect(26, 20, 4, 10);
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(3, 5, 30, 21);
        sctx.fillStyle = '#5c3818'; sctx.fillRect(4, 18, 28, 7);
        sctx.fillStyle = '#a17a55'; sctx.fillRect(4, 6, 28, 13);
        sctx.fillStyle = '#d4ad83'; sctx.fillRect(5, 7, 26, 3);
        sctx.fillStyle = '#7c532d'; sctx.fillRect(6, 13, 24, 1);
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 38);
      break;
    }

    case 'dining_set': {
      const stamp = getCachedPropStamp('prop_dining_25d', 36, 38, (sctx) => {
        sctx.fillStyle = 'rgba(0,0,0,0.28)'; sctx.fillRect(4, 22, 28, 9);
        sctx.fillStyle = '#451a03';
        sctx.fillRect(3, 13, 5, 11); sctx.fillRect(28, 13, 5, 11); sctx.fillRect(13, 4, 10, 5);
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(7, 8, 22, 20);
        sctx.fillStyle = '#6b340a'; sctx.fillRect(8, 20, 20, 7);
        sctx.fillStyle = '#b45309'; sctx.fillRect(8, 9, 20, 12);
        sctx.fillStyle = '#e69f45'; sctx.fillRect(9, 9, 18, 2);
        sctx.fillStyle = '#f8fafc'; sctx.fillRect(11, 12, 5, 5); sctx.fillRect(20, 12, 5, 5);
        sctx.fillStyle = '#94a3b8'; sctx.fillRect(12, 13, 3, 3); sctx.fillRect(21, 13, 3, 3);
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 38);
      break;
    }

    case 'desk': {
      const vert = facing === 1 || facing === 3;
      const stamp = getCachedPropStamp(`prop_desk_25d_f${facing}`, 36, 38, (sctx) => {
        if (vert) {
          sctx.fillStyle = 'rgba(0,0,0,0.32)'; sctx.fillRect(8, 26, 20, 8);
          sctx.fillStyle = '#0c0f14'; sctx.fillRect(7, 3, 22, 29);
          sctx.fillStyle = '#3e2723'; sctx.fillRect(8, 24, 20, 7);
          sctx.fillStyle = '#8d6e63'; sctx.fillRect(8, 4, 20, 20);
          sctx.fillStyle = '#bcaaa4'; sctx.fillRect(8, 4, 20, 2);
          sctx.fillStyle = '#f8fafc'; sctx.fillRect(12, 15, 7, 5);
          sctx.fillStyle = '#0f172a'; sctx.fillRect(facing === 1 ? 10 : 19, 6, 7, 10);
          sctx.fillStyle = '#38bdf8'; sctx.fillRect(facing === 1 ? 11 : 20, 7, 5, 8);
        } else {
          sctx.fillStyle = 'rgba(0,0,0,0.32)'; sctx.fillRect(4, 24, 28, 8);
          sctx.fillStyle = '#0c0f14'; sctx.fillRect(3, 5, 30, 25);
          sctx.fillStyle = '#3e2723'; sctx.fillRect(4, 19, 28, 10);
          if (facing === 0) {
            sctx.fillStyle = '#5d4037'; sctx.fillRect(6, 21, 10, 6); sctx.fillRect(20, 21, 10, 6);
            sctx.fillStyle = '#facc15'; sctx.fillRect(10, 23, 2, 2); sctx.fillRect(24, 23, 2, 2);
          }
          sctx.fillStyle = '#8d6e63'; sctx.fillRect(4, 6, 28, 13);
          sctx.fillStyle = '#bcaaa4'; sctx.fillRect(5, 6, 26, 2);
          sctx.fillStyle = '#f8fafc'; sctx.fillRect(7, 10, 7, 5);
          sctx.fillStyle = '#0f172a'; sctx.fillRect(18, 7, 11, 8);
          sctx.fillStyle = facing === 2 ? '#334155' : '#38bdf8'; sctx.fillRect(19, 8, 9, 5);
        }
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 38);
      break;
    }

    case 'bookshelf': {
      const stamp = getCachedPropStamp('prop_bookshelf', 36, 40, (sctx) => {
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(4, 2, 28, 34);
        sctx.fillStyle = '#5c3a21'; sctx.fillRect(5, 3, 26, 32);
        sctx.fillStyle = '#8c5d37'; sctx.fillRect(5, 3, 26, 3);
        for (let ry = 8; ry <= 26; ry += 9) {
          sctx.fillStyle = '#3b2414'; sctx.fillRect(7, ry, 22, 6);
          sctx.fillStyle = '#ef4444'; sctx.fillRect(8, ry, 4, 5);
          sctx.fillStyle = '#38bdf8'; sctx.fillRect(13, ry + 1, 3, 4);
          sctx.fillStyle = '#facc15'; sctx.fillRect(17, ry, 4, 5);
          sctx.fillStyle = '#22c55e'; sctx.fillRect(22, ry + 1, 5, 4);
        }
      });
      ctx.drawImage(stamp, x - 2, y - 6, 36, 40);
      break;
    }

    case 'freezer_case': {
      const stamp = getCachedPropStamp('prop_freezer', 36, 40, (sctx) => {
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(4, 2, 28, 35);
        sctx.fillStyle = '#cbd5e1'; sctx.fillRect(5, 3, 26, 33);
        sctx.fillStyle = '#f8fafc'; sctx.fillRect(5, 3, 26, 3);
        sctx.fillStyle = '#bae6fd'; sctx.fillRect(7, 7, 22, 20);
        sctx.fillStyle = '#e0f2fe'; sctx.fillRect(9, 9, 18, 16);
        sctx.fillStyle = '#ef4444'; sctx.fillRect(10, 11, 4, 4); sctx.fillRect(15, 11, 4, 4);
        sctx.fillStyle = '#22c55e'; sctx.fillRect(21, 11, 4, 4);
        sctx.fillStyle = '#3b82f6'; sctx.fillRect(10, 18, 5, 4); sctx.fillRect(18, 18, 5, 4);
        sctx.fillStyle = '#334155'; sctx.fillRect(17, 7, 2, 20);
      });
      ctx.drawImage(stamp, x - 2, y - 6, 36, 40);
      break;
    }

    case 'fridge': {
      const stamp = getCachedPropStamp(`prop_fridge_f${facing}`, 36, 40, (sctx) => {
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(7, 2, 22, 34);
        sctx.fillStyle = '#e2e8f0'; sctx.fillRect(8, 3, 20, 32);
        sctx.fillStyle = '#f8fafc'; sctx.fillRect(9, 4, 16, 10);
        if (facing !== 2) {
          sctx.fillStyle = '#94a3b8'; sctx.fillRect(8, 15, 20, 2);
          const hx = facing === 3 ? 10 : 24;
          sctx.fillStyle = '#475569'; sctx.fillRect(hx, 7, 2, 5); sctx.fillRect(hx, 19, 2, 7);
        } else {
          sctx.fillStyle = '#cbd5e1'; sctx.fillRect(10, 12, 16, 18);
        }
      });
      ctx.drawImage(stamp, x - 2, y - 6, 36, 40);
      break;
    }

    case 'stove': {
      const stamp = getCachedPropStamp(`prop_stove_f${facing}`, 36, 36, (sctx) => {
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(5, 4, 26, 26);
        sctx.fillStyle = '#94a3b8'; sctx.fillRect(6, 5, 24, 24);
        sctx.fillStyle = '#e2e8f0'; sctx.fillRect(6, 5, 24, 12);
        sctx.fillStyle = '#0f172a';
        sctx.beginPath();
        sctx.arc(12, 9, 3, 0, Math.PI * 2); sctx.arc(24, 9, 3, 0, Math.PI * 2);
        sctx.arc(12, 15, 2.5, 0, Math.PI * 2); sctx.arc(24, 15, 2.5, 0, Math.PI * 2);
        sctx.fill();
        if (facing === 0) {
          sctx.fillStyle = '#1e293b'; sctx.fillRect(9, 20, 18, 7);
          sctx.fillStyle = '#cbd5e1'; sctx.fillRect(10, 18, 16, 1.5);
        } else if (facing === 1 || facing === 3) {
          sctx.fillStyle = '#1e293b'; sctx.fillRect(facing === 1 ? 24 : 7, 19, 5, 8);
        }
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'bathtub': {
      const stamp = getCachedPropStamp('prop_bathtub', 36, 36, (sctx) => {
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(3, 5, 30, 25);
        sctx.fillStyle = '#f8fafc'; sctx.fillRect(4, 6, 28, 23);
        sctx.fillStyle = '#e2e8f0'; sctx.fillRect(4, 24, 28, 5);
        sctx.fillStyle = '#38bdf8'; sctx.fillRect(7, 10, 22, 13);
        sctx.fillStyle = '#bae6fd'; sctx.fillRect(9, 12, 14, 4);
        sctx.fillStyle = '#94a3b8'; sctx.fillRect(27, 14, 4, 5);
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'tv_stand': {
      const stamp = getCachedPropStamp('prop_tv', 36, 36, (sctx) => {
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(4, 6, 28, 22);
        sctx.fillStyle = '#5c3a21'; sctx.fillRect(5, 13, 26, 14);
        sctx.fillStyle = '#0f172a'; sctx.fillRect(8, 6, 20, 11);
        sctx.fillStyle = '#38bdf8'; sctx.fillRect(10, 8, 16, 7);
        sctx.fillStyle = '#fef08a'; sctx.fillRect(12, 9, 4, 3);
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'toilet': {
      const stamp = getCachedPropStamp(`prop_toilet_f${facing}`, 36, 36, (sctx) => {
        sctx.fillStyle = '#0c0f14';
        if (facing === 1) {
          sctx.fillRect(5, 9, 25, 18);
          sctx.fillStyle = '#cbd5e1'; sctx.fillRect(6, 10, 8, 16);
          sctx.fillStyle = '#f8fafc'; sctx.beginPath(); sctx.ellipse(21, 18, 8, 7, 0, 0, Math.PI * 2); sctx.fill();
          sctx.fillStyle = '#bae6fd'; sctx.beginPath(); sctx.ellipse(21, 18, 5, 4, 0, 0, Math.PI * 2); sctx.fill();
        } else if (facing === 3) {
          sctx.fillRect(6, 9, 25, 18);
          sctx.fillStyle = '#cbd5e1'; sctx.fillRect(22, 10, 8, 16);
          sctx.fillStyle = '#f8fafc'; sctx.beginPath(); sctx.ellipse(15, 18, 8, 7, 0, 0, Math.PI * 2); sctx.fill();
          sctx.fillStyle = '#bae6fd'; sctx.beginPath(); sctx.ellipse(15, 18, 5, 4, 0, 0, Math.PI * 2); sctx.fill();
        } else if (facing === 2) {
          sctx.fillRect(9, 5, 18, 25);
          sctx.fillStyle = '#cbd5e1'; sctx.fillRect(10, 21, 16, 8);
          sctx.fillStyle = '#f8fafc'; sctx.beginPath(); sctx.ellipse(18, 14, 7, 8, 0, 0, Math.PI * 2); sctx.fill();
          sctx.fillStyle = '#bae6fd'; sctx.beginPath(); sctx.ellipse(18, 14, 4, 5, 0, 0, Math.PI * 2); sctx.fill();
        } else {
          sctx.fillRect(9, 5, 18, 25);
          sctx.fillStyle = '#cbd5e1'; sctx.fillRect(10, 6, 16, 8);
          sctx.fillStyle = '#f8fafc'; sctx.beginPath(); sctx.ellipse(18, 21, 7, 8, 0, 0, Math.PI * 2); sctx.fill();
          sctx.fillStyle = '#bae6fd'; sctx.beginPath(); sctx.ellipse(18, 21, 4, 5, 0, 0, Math.PI * 2); sctx.fill();
        }
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'ac_unit': {
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(x + 3, y + 5, 26, 21);
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(x + 4, y + 6, 24, 19);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(x + 4, y + 6, 24, 3);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(x + 13, y + 16, 6, 0, Math.PI * 2); ctx.fill();
      const ang = time * 10 + tx;
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 13 - Math.cos(ang) * 4.5, y + 16 - Math.sin(ang) * 4.5);
      ctx.lineTo(x + 13 + Math.cos(ang) * 4.5, y + 16 + Math.sin(ang) * 4.5);
      ctx.stroke();
      ctx.fillStyle = '#64748b'; ctx.fillRect(x + 21, y + 11, 5, 9);
      break;
    }

    case 'planter_box': {
      const v = (tx * 31 + ty * 17) & 3;
      const vert = facing === 1 || facing === 3;
      const stamp = getCachedPropStamp(`prop_planter_v${v}_${vert ? 'v' : 'h'}`, 36, 36, (sctx) => {
        const boxCols = ['#78716c', '#9a3412', '#5c3a21', '#475569'];
        const topCols = ['#a8a29e', '#c2410c', '#854d0e', '#64748b'];
        sctx.fillStyle = 'rgba(0,0,0,0.28)';
        if (vert) {
          sctx.fillRect(10, 26, 16, 7);
          sctx.fillStyle = '#0c0f14'; sctx.fillRect(9, 4, 18, 26);
          sctx.fillStyle = boxCols[v]; sctx.fillRect(10, 8, 16, 21);
          sctx.fillStyle = topCols[v]; sctx.fillRect(10, 5, 16, 4);
        } else {
          sctx.fillRect(4, 24, 28, 7);
          sctx.fillStyle = '#0c0f14'; sctx.fillRect(3, 10, 30, 19);
          sctx.fillStyle = boxCols[v]; sctx.fillRect(4, 14, 28, 14);
          sctx.fillStyle = topCols[v]; sctx.fillRect(4, 11, 28, 4);
        }
        // Distinct foliage/flower variants (0=rose/yellow, 1=lavender bush, 2=palm fern, 3=trimmed topiary)
        if (v === 0) {
          sctx.fillStyle = '#16a34a';
          sctx.beginPath();
          if (vert) {
            sctx.arc(18, 10, 6, 0, Math.PI * 2); sctx.arc(18, 20, 6, 0, Math.PI * 2);
          } else {
            sctx.arc(11, 13, 6, 0, Math.PI * 2); sctx.arc(25, 13, 6, 0, Math.PI * 2); sctx.arc(18, 11, 7, 0, Math.PI * 2);
          }
          sctx.fill();
          sctx.fillStyle = '#f43f5e'; sctx.fillRect(12, 10, 3, 3);
          sctx.fillStyle = '#fde047'; sctx.fillRect(21, 11, 3, 3);
        } else if (v === 1) {
          sctx.fillStyle = '#15803d';
          sctx.beginPath(); sctx.arc(14, 12, 7, 0, Math.PI * 2); sctx.arc(22, 13, 6.5, 0, Math.PI * 2); sctx.fill();
          sctx.fillStyle = '#c084fc'; sctx.fillRect(11, 8, 3, 4); sctx.fillRect(18, 7, 3, 4); sctx.fillRect(23, 10, 3, 3);
          sctx.fillStyle = '#f0abfc'; sctx.fillRect(15, 11, 3, 3);
        } else if (v === 2) {
          sctx.fillStyle = '#14532d'; sctx.fillRect(16, 4, 4, 10);
          sctx.fillStyle = '#22c55e';
          sctx.fillRect(8, 6, 10, 3); sctx.fillRect(18, 5, 10, 3);
          sctx.fillRect(10, 10, 7, 3); sctx.fillRect(19, 10, 7, 3);
          sctx.fillStyle = '#4ade80'; sctx.fillRect(13, 3, 10, 3);
        } else {
          sctx.fillStyle = '#14532d';
          sctx.beginPath(); sctx.arc(13, 12, 6, 0, Math.PI * 2); sctx.arc(23, 12, 6, 0, Math.PI * 2); sctx.fill();
          sctx.fillStyle = '#22c55e';
          sctx.beginPath(); sctx.arc(12, 10, 4.5, 0, Math.PI * 2); sctx.arc(22, 10, 4.5, 0, Math.PI * 2); sctx.fill();
          sctx.fillStyle = '#f8fafc'; sctx.fillRect(12, 9, 2, 2); sctx.fillRect(23, 11, 2, 2);
        }
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'work_board': {
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(x + 2, y - 4, 28, 32);
      ctx.fillStyle = '#451a03'; ctx.fillRect(x + 4, y + 18, 4, 10); ctx.fillRect(x + 24, y + 18, 4, 10);
      ctx.fillStyle = '#78350f'; ctx.fillRect(x + 3, y - 3, 26, 22);
      ctx.fillStyle = '#b45309'; ctx.fillRect(x + 5, y - 1, 22, 18);
      ctx.fillStyle = '#fef08a'; ctx.fillRect(x + 7, y + 1, 7, 7);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(x + 17, y + 2, 7, 6);
      ctx.fillStyle = '#bae6fd'; ctx.fillRect(x + 9, y + 10, 12, 5);
      const p = 0.7 + Math.sin(time * 5) * 0.3;
      ctx.fillStyle = `rgba(250, 204, 21, ${p})`;
      ctx.fillRect(x + 10, y - 10, 12, 4);
      break;
    }

    case 'metro_kiosk': {
      const pulse = 0.65 + Math.sin(time * 4 + tx) * 0.35;
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(x + 3, y - 10, 26, 39);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(x + 4, y - 9, 24, 37);
      ctx.fillStyle = '#0284c7'; ctx.fillRect(x + 6, y - 7, 20, 11);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('M', x + 16, y + 1.5);
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.fillRect(x + 7, y + 7, 18, 12);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + 10, y + 22, 12, 3);
      break;
    }

    case 'market_stall':
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(x + 1, y - 2, 30, 30);
      ctx.fillStyle = '#78350f'; ctx.fillRect(x + 3, y + 15, 26, 11);
      ctx.fillStyle = '#facc15'; ctx.fillRect(x + 5, y + 17, 6, 5);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(x + 13, y + 17, 6, 5);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(x + 21, y + 17, 6, 5);
      ctx.fillStyle = '#ea580c'; ctx.fillRect(x + 2, y, 28, 12);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x + 6, y, 5, 12);
      ctx.fillRect(x + 16, y, 5, 12);
      ctx.fillRect(x + 26, y, 4, 12);
      break;

    case 'neon_sign': {
      const pulse = Math.sin(time * 6 + tx) > -0.6;
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(x + 5, y - 6, 22, 34);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(x + 6, y - 5, 20, 32);
      ctx.fillStyle = pulse ? '#ec4899' : '#831843'; ctx.fillRect(x + 8, y - 2, 16, 12);
      ctx.fillStyle = pulse ? '#38bdf8' : '#0c4a6e'; ctx.fillRect(x + 8, y + 12, 16, 10);
      break;
    }

    case 'bed': {
      const stamp = getCachedPropStamp('prop_bed', 36, 36, (sctx) => {
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(3, 3, 30, 30);
        sctx.fillStyle = '#5c3a21'; sctx.fillRect(4, 4, 28, 28);
        sctx.fillStyle = '#8b5a34'; sctx.fillRect(4, 4, 28, 4);
        sctx.fillStyle = '#f8fafc'; sctx.fillRect(7, 8, 22, 7);
        sctx.fillStyle = '#cbd5e1'; sctx.fillRect(17, 8, 2, 7);
        sctx.fillStyle = '#3b82f6'; sctx.fillRect(6, 15, 24, 15);
        sctx.fillStyle = '#1d4ed8'; sctx.fillRect(6, 24, 24, 6);
        sctx.fillStyle = '#93c5fd'; sctx.fillRect(6, 15, 24, 2);
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'sofa': {
      const alt = ((tx * 7 + ty * 13) & 1) === 1;
      const stamp = getCachedPropStamp(`prop_sofa_${alt ? 't' : 'o'}_f${facing}`, 36, 36, (sctx) => {
        const dark = alt ? '#115e59' : '#7c2d12';
        const mid = alt ? '#0d9488' : '#ea580c';
        const hi = alt ? '#5eead4' : '#fb923c';
        const arm = alt ? '#0f766e' : '#9a3412';
        sctx.fillStyle = '#0c0f14';
        if (facing === 1 || facing === 3) {
          sctx.fillRect(8, 3, 20, 30);
          sctx.fillStyle = dark; sctx.fillRect(9, 4, 18, 28);
          sctx.fillStyle = mid; sctx.fillRect(facing === 1 ? 13 : 11, 7, 12, 22);
          sctx.fillStyle = hi; sctx.fillRect(facing === 1 ? 14 : 12, 8, 4, 9); sctx.fillRect(facing === 1 ? 14 : 12, 19, 4, 9);
          sctx.fillStyle = arm; sctx.fillRect(9, 4, 18, 4); sctx.fillRect(9, 28, 18, 4);
        } else if (facing === 2) {
          sctx.fillRect(3, 8, 30, 21);
          sctx.fillStyle = dark; sctx.fillRect(4, 9, 28, 19);
          sctx.fillStyle = arm; sctx.fillRect(4, 21, 28, 7);
          sctx.fillStyle = mid; sctx.fillRect(7, 11, 22, 9);
          sctx.fillStyle = hi; sctx.fillRect(8, 12, 9, 3); sctx.fillRect(19, 12, 9, 3);
        } else {
          sctx.fillRect(3, 8, 30, 21);
          sctx.fillStyle = dark; sctx.fillRect(4, 9, 28, 19);
          sctx.fillStyle = mid; sctx.fillRect(6, 13, 24, 12);
          sctx.fillStyle = hi; sctx.fillRect(7, 14, 10, 4); sctx.fillRect(19, 14, 10, 4);
          sctx.fillStyle = arm; sctx.fillRect(4, 9, 4, 16); sctx.fillRect(28, 9, 4, 16);
        }
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'wardrobe': {
      const stamp = getCachedPropStamp('prop_wardrobe', 36, 40, (sctx) => {
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(5, 2, 26, 34);
        sctx.fillStyle = '#451a03'; sctx.fillRect(6, 3, 24, 32);
        sctx.fillStyle = '#854d0e'; sctx.fillRect(6, 3, 24, 3);
        sctx.fillStyle = '#78350f'; sctx.fillRect(8, 6, 9, 27); sctx.fillRect(19, 6, 9, 27);
        sctx.fillStyle = '#facc15'; sctx.fillRect(15, 19, 2, 3); sctx.fillRect(19, 19, 2, 3);
      });
      ctx.drawImage(stamp, x - 2, y - 6, 36, 40);
      break;
    }

    case 'rug':
      ctx.fillStyle = '#7f1d1d'; ctx.fillRect(x + 2, y + 6, 28, 20);
      ctx.fillStyle = '#facc15'; ctx.fillRect(x + 4, y + 8, 24, 16);
      ctx.fillStyle = '#b91c1c'; ctx.fillRect(x + 6, y + 10, 20, 12);
      break;

    case 'shelf': {
      const stamp = getCachedPropStamp('prop_shelf', 36, 40, (sctx) => {
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(4, 2, 28, 33);
        sctx.fillStyle = '#5c3a21'; sctx.fillRect(5, 3, 26, 31);
        sctx.fillStyle = '#8d6e63';
        sctx.fillRect(7, 8, 22, 5); sctx.fillRect(7, 17, 22, 5); sctx.fillRect(7, 26, 22, 5);
        sctx.fillStyle = '#ef4444'; sctx.fillRect(9, 7, 4, 5);
        sctx.fillStyle = '#38bdf8'; sctx.fillRect(15, 16, 5, 5);
        sctx.fillStyle = '#22c55e'; sctx.fillRect(22, 25, 4, 5);
      });
      ctx.drawImage(stamp, x - 2, y - 6, 36, 40);
      break;
    }

    case 'safe': {
      const stamp = getCachedPropStamp('prop_safe', 36, 36, (sctx) => {
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(6, 4, 24, 27);
        sctx.fillStyle = '#1e293b'; sctx.fillRect(7, 5, 22, 25);
        sctx.fillStyle = '#475569'; sctx.fillRect(9, 7, 18, 21);
        sctx.fillStyle = '#94a3b8'; sctx.fillRect(7, 5, 22, 2);
        sctx.fillStyle = '#facc15'; sctx.beginPath(); sctx.arc(18, 17, 4, 0, Math.PI * 2); sctx.fill();
        sctx.fillStyle = '#0f172a'; sctx.fillRect(17, 16, 2, 2);
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'potted_plant': {
      const v = (tx * 31 + ty * 17) & 3;
      const stamp = getCachedPropStamp(`prop_plant_v${v}`, 36, 36, (sctx) => {
        const pots = ['#9a3412', '#0369a1', '#cbd5e1', '#334155'];
        const rims = ['#c2410c', '#38bdf8', '#f8fafc', '#64748b'];
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(11, 18, 14, 13);
        sctx.fillStyle = pots[v]; sctx.fillRect(12, 19, 12, 11);
        sctx.fillStyle = rims[v]; sctx.fillRect(11, 18, 14, 3);
        if (v === 0) {
          // Classic round leafy bush
          sctx.fillStyle = '#14532d'; sctx.beginPath(); sctx.arc(18, 13, 10, 0, Math.PI * 2); sctx.fill();
          sctx.fillStyle = '#16a34a'; sctx.beginPath(); sctx.arc(18, 13, 8.5, 0, Math.PI * 2); sctx.fill();
          sctx.fillStyle = '#4ade80'; sctx.beginPath(); sctx.arc(15, 10, 4, 0, Math.PI * 2); sctx.fill();
        } else if (v === 1) {
          // Tall tropical snake plant blades
          sctx.fillStyle = '#15803d';
          sctx.fillRect(12, 4, 3, 15); sctx.fillRect(16, 2, 4, 17); sctx.fillRect(21, 5, 3, 14);
          sctx.fillStyle = '#86efac';
          sctx.fillRect(13, 5, 1, 12); sctx.fillRect(17, 3, 1.5, 14); sctx.fillRect(22, 6, 1, 11);
        } else if (v === 2) {
          // Blooming floral shrub
          sctx.fillStyle = '#166534'; sctx.beginPath(); sctx.arc(18, 13, 9, 0, Math.PI * 2); sctx.fill();
          sctx.fillStyle = '#22c55e'; sctx.beginPath(); sctx.arc(18, 12, 7.5, 0, Math.PI * 2); sctx.fill();
          sctx.fillStyle = '#ec4899'; sctx.fillRect(12, 9, 3.5, 3.5); sctx.fillRect(20, 8, 3.5, 3.5);
          sctx.fillStyle = '#fde047'; sctx.fillRect(16, 13, 3.5, 3.5);
        } else {
          // Mini-fern / arching palm fronds
          sctx.fillStyle = '#14532d'; sctx.fillRect(17, 9, 2, 10);
          sctx.fillStyle = '#16a34a';
          sctx.fillRect(7, 9, 10, 3); sctx.fillRect(19, 8, 10, 3);
          sctx.fillRect(9, 13, 8, 2.5); sctx.fillRect(19, 13, 8, 2.5);
          sctx.fillStyle = '#4ade80'; sctx.fillRect(13, 5, 10, 3);
        }
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'punching_bag': {
      const swing = Math.sin(time * 2.5 + tx) * 1.4;
      ctx.fillStyle = '#334155'; ctx.fillRect(x + 15, y - 6, 2, 12);
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(x + 9 + swing, y + 4, 14, 23);
      ctx.fillStyle = '#b91c1c'; ctx.fillRect(x + 10 + swing, y + 5, 12, 21);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(x + 11 + swing, y + 7, 5, 16);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(x + 10 + swing, y + 12, 12, 3);
      break;
    }

    case 'counter': {
      const stamp = getCachedPropStamp('prop_counter_25d', 36, 36, (sctx) => {
        sctx.fillStyle = 'rgba(0,0,0,0.32)'; sctx.fillRect(1, 23, 34, 8);
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(1, 5, 34, 25);
        sctx.fillStyle = '#451a03'; sctx.fillRect(2, 16, 32, 13);
        sctx.fillStyle = '#78350f'; sctx.fillRect(4, 18, 12, 9); sctx.fillRect(20, 18, 12, 9);
        sctx.fillStyle = '#f5f5f4'; sctx.fillRect(2, 6, 32, 10);
        sctx.fillStyle = '#ffffff'; sctx.fillRect(2, 6, 32, 3);
        sctx.fillStyle = '#334155'; sctx.fillRect(11, 8, 10, 6);
        sctx.fillStyle = '#facc15'; sctx.fillRect(13, 10, 6, 2);
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'sandbag':
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x + 2, y + 21, 28, 7);
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(x + 1, y + 7, 30, 20);
      ctx.fillStyle = '#856e43'; ctx.fillRect(x + 2, y + 16, 28, 10);
      ctx.fillStyle = '#a89060'; ctx.fillRect(x + 3, y + 12, 12, 7); ctx.fillRect(x + 17, y + 12, 12, 7);
      ctx.fillStyle = '#d4bd8a'; ctx.fillRect(x + 5, y + 8, 10, 6); ctx.fillRect(x + 17, y + 8, 10, 6);
      break;

    case 'statue':
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 28, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(x + 4, y + 11, 24, 19);
      ctx.fillStyle = '#475569'; ctx.fillRect(x + 5, y + 18, 22, 11);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(x + 5, y + 12, 22, 6);
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(x + 9, y - 9, 14, 23);
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(x + 10, y - 3, 12, 16);
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(x + 16, y - 7, 5.5, 0, Math.PI * 2); ctx.fill();
      break;

    case 'generator':
      ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.fillRect(x + 3, y + 24, 26, 7);
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(x + 2, y + 1, 28, 29);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(x + 3, y + 16, 26, 13);
      ctx.fillStyle = '#eab308'; ctx.fillRect(x + 3, y + 2, 26, 14);
      ctx.fillStyle = '#fef08a'; ctx.fillRect(x + 4, y + 3, 24, 3);
      ctx.fillStyle = '#334155'; ctx.fillRect(x + 16, y + 18, 10, 8);
      ctx.fillStyle = Math.sin(time * 8 + tx) > 0 ? '#22c55e' : '#15803d';
      ctx.fillRect(x + 7, y + 20, 6, 4);
      break;

    case 'hydrant': {
      const stamp = getCachedPropStamp('prop_hydrant', 36, 36, (sctx) => {
        sctx.fillStyle = '#1a0b0b'; sctx.fillRect(12, 11, 12, 19); sctx.fillRect(10, 16, 16, 6);
        sctx.fillStyle = '#b91c1c'; sctx.fillRect(13, 14, 10, 15);
        sctx.fillStyle = '#ef4444'; sctx.fillRect(14, 12, 8, 16); sctx.fillRect(11, 17, 14, 4);
        sctx.fillStyle = '#fca5a5'; sctx.fillRect(15, 13, 2, 11);
        sctx.fillStyle = '#e2e8f0'; sctx.fillRect(11, 18, 2, 2); sctx.fillRect(23, 18, 2, 2);
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'trashcan': {
      const stamp = getCachedPropStamp('prop_trashcan', 36, 36, (sctx) => {
        sctx.fillStyle = '#0f172a'; sctx.fillRect(8, 9, 20, 22);
        sctx.fillStyle = '#475569'; sctx.fillRect(10, 12, 16, 17);
        sctx.fillStyle = '#64748b'; sctx.fillRect(11, 13, 4, 15);
        sctx.fillStyle = '#334155'; sctx.fillRect(17, 13, 2, 15); sctx.fillRect(21, 13, 2, 15);
        sctx.fillStyle = '#94a3b8'; sctx.fillRect(9, 10, 18, 4);
        sctx.fillStyle = '#0f172a'; sctx.fillRect(15, 8, 6, 2);
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'wheelie_bin': {
      const green = (tx + ty) % 2 === 0;
      const stamp = getCachedPropStamp(`prop_wbin_${green ? 'g' : 'b'}`, 36, 36, (sctx) => {
        sctx.fillStyle = '#0c0f14'; sctx.fillRect(9, 6, 18, 25);
        sctx.fillStyle = green ? '#16a34a' : '#2563eb'; sctx.fillRect(10, 9, 16, 20);
        sctx.fillStyle = green ? '#15803d' : '#1d4ed8'; sctx.fillRect(18, 9, 8, 20);
        sctx.fillStyle = '#1e293b'; sctx.fillRect(9, 7, 18, 4);
        sctx.fillStyle = '#0f172a'; sctx.fillRect(11, 28, 4, 4); sctx.fillRect(21, 28, 4, 4);
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'dumpster': {
      const looted = Boolean(lootCooldown && lootCooldown > 0);
      const stamp = getCachedPropStamp(`prop_dump_${looted ? '1' : '0'}`, 36, 36, (sctx) => {
        sctx.fillStyle = '#0b1410'; sctx.fillRect(2, 5, 32, 26);
        sctx.fillStyle = looted ? '#3f6212' : '#166534'; sctx.fillRect(3, 8, 30, 21);
        sctx.fillStyle = looted ? '#4d7c0f' : '#15803d'; sctx.fillRect(4, 9, 14, 18);
        sctx.fillStyle = '#1f2937'; sctx.fillRect(3, 6, 30, 5);
        sctx.fillStyle = '#374151'; sctx.fillRect(5, 7, 11, 3); sctx.fillRect(20, 7, 11, 3);
        sctx.fillStyle = '#94a3b8'; sctx.fillRect(5, 15, 26, 3);
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      if (!looted) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(x + 13, y + 1 + Math.sin(time * 5 + tx) * 1.2, 6, 3);
      }
      break;
    }

    case 'bench': {
      const stamp = getCachedPropStamp(`prop_bench_f${facing}`, 36, 36, (sctx) => {
        if (facing === 1 || facing === 3) {
          // Vertical bench aligned parallel to N-S road; backrest on far side from road
          const backX = facing === 1 ? 10 : 21;
          const seatX = facing === 1 ? 16 : 13;
          sctx.fillStyle = '#0f172a'; sctx.fillRect(9, 4, 18, 28);
          sctx.fillStyle = '#78350f'; sctx.fillRect(backX, 5, 5, 26);
          sctx.fillStyle = '#b45309'; sctx.fillRect(backX, 5, 2, 26);
          sctx.fillStyle = '#9a3412'; sctx.fillRect(seatX, 5, 7, 26);
          sctx.fillStyle = '#1e293b'; sctx.fillRect(9, 7, 18, 3); sctx.fillRect(9, 26, 18, 3);
        } else if (facing === 2) {
          // Facing North (backrest nearest viewer at bottom)
          sctx.fillStyle = '#0f172a'; sctx.fillRect(4, 12, 28, 18);
          sctx.fillStyle = '#9a3412'; sctx.fillRect(5, 13, 26, 6);
          sctx.fillStyle = '#78350f'; sctx.fillRect(5, 20, 26, 8);
          sctx.fillStyle = '#b45309'; sctx.fillRect(5, 20, 26, 2);
          sctx.fillStyle = '#1e293b'; sctx.fillRect(7, 12, 3, 18); sctx.fillRect(26, 12, 3, 18);
        } else {
          // Facing South (default)
          sctx.fillStyle = '#0f172a'; sctx.fillRect(4, 13, 28, 17);
          sctx.fillStyle = '#78350f'; sctx.fillRect(5, 14, 26, 6);
          sctx.fillStyle = '#b45309'; sctx.fillRect(5, 14, 26, 2);
          sctx.fillStyle = '#9a3412'; sctx.fillRect(5, 21, 26, 5);
          sctx.fillStyle = '#1e293b'; sctx.fillRect(7, 13, 3, 17); sctx.fillRect(26, 13, 3, 17);
        }
      });
      ctx.drawImage(stamp, x - 2, y - 2, 36, 36);
      break;
    }

    case 'picnic_umbrella': {
      const warm = (tx + ty) % 2 === 0;
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath(); ctx.ellipse(x + 17, y + 22, 16, 8, 0, 0, Math.PI * 2); ctx.fill();
      const stamp = getCachedPropStamp(`prop_umbrella_${warm ? 'w' : 'c'}`, 40, 40, (sctx) => {
        sctx.fillStyle = '#94a3b8'; sctx.fillRect(9, 24, 22, 7);
        sctx.fillStyle = '#334155'; sctx.fillRect(19, 12, 2, 16);
        sctx.fillStyle = '#0f172a'; sctx.beginPath(); sctx.ellipse(20, 11, 16, 10, 0, 0, Math.PI * 2); sctx.fill();
        sctx.fillStyle = warm ? '#ea580c' : '#2563eb'; sctx.beginPath(); sctx.ellipse(20, 10, 14.5, 9, 0, 0, Math.PI * 2); sctx.fill();
        sctx.fillStyle = '#f8fafc';
        sctx.beginPath();
        sctx.moveTo(20, 10); sctx.lineTo(10, 5); sctx.lineTo(15, 2); sctx.closePath();
        sctx.moveTo(20, 10); sctx.lineTo(30, 5); sctx.lineTo(25, 2); sctx.closePath();
        sctx.fill();
      });
      ctx.drawImage(stamp, x - 4, y - 6, 40, 40);
      break;
    }

    case 'barricade':
      ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fillRect(x + 2, y + 21, 28, 7);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(x + 1, y + 8, 30, 20);
      ctx.fillStyle = '#64748b'; ctx.fillRect(x + 4, y + 18, 3, 9); ctx.fillRect(x + 25, y + 18, 3, 9);
      ctx.fillStyle = '#eab308'; ctx.fillRect(x + 2, y + 10, 28, 9);
      ctx.fillStyle = '#fef08a'; ctx.fillRect(x + 2, y + 9, 28, 3);
      ctx.fillStyle = '#111827'; ctx.fillRect(x + 6, y + 10, 5, 9); ctx.fillRect(x + 18, y + 10, 5, 9);
      break;

    case 'campfire': {
      const flick = Math.sin(time * 16 + tx) * 2;
      ctx.fillStyle = '#1a0e07'; ctx.fillRect(x + 6, y + 17, 20, 7);
      ctx.fillStyle = '#6d4c41'; ctx.fillRect(x + 7, y + 18, 18, 5);
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.moveTo(x + 16, y + 4 + flick); ctx.lineTo(x + 24, y + 22); ctx.lineTo(x + 8, y + 22); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(x + 16, y + 17, 5, 0, Math.PI * 2); ctx.fill();
      break;
    }

    case 'traffic_light': {
      const armDir = facing === 3 ? -1 : facing === 1 ? 1 : 0;
      const headX = armDir === -1 ? x + 1 : armDir === 1 ? x + 17 : x + 9;
      ctx.fillStyle = '#0f172a'; ctx.fillRect(x + 13, y - 10, 6, 39);
      ctx.fillStyle = '#475569'; ctx.fillRect(x + 14, y - 10, 4, 38);
      if (armDir !== 0) {
        ctx.fillStyle = '#475569';
        ctx.fillRect(armDir === 1 ? x + 14 : x + 5, y - 15, 12, 4);
      }
      ctx.fillStyle = '#0f172a'; ctx.fillRect(headX, y - 17, 14, 24);
      ctx.fillStyle = '#1f2937'; ctx.fillRect(headX + 1, y - 16, 12, 22);
      const cyc = Math.floor(time * 0.5) % 3;
      ctx.fillStyle = cyc === 0 ? '#ef4444' : '#450a0a'; ctx.fillRect(headX + 4, y - 13, 6, 4);
      ctx.fillStyle = cyc === 1 ? '#facc15' : '#422006'; ctx.fillRect(headX + 4, y - 7, 6, 4);
      ctx.fillStyle = cyc === 2 ? '#22c55e' : '#052e16'; ctx.fillRect(headX + 4, y - 1, 6, 4);
      break;
    }

    case 'bus_stop':
      ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.fillRect(x + 1, y + 23, 32, 7);
      if (facing === 1 || facing === 3) {
        // Side-facing shelter open toward East (1) or West (3)
        const glassX = facing === 1 ? x + 3 : x + 22;
        const benchX = facing === 1 ? x + 8 : x + 17;
        ctx.fillStyle = '#0f172a'; ctx.fillRect(x + 2, y + 1, 28, 28);
        ctx.fillStyle = '#334155'; ctx.fillRect(x + 3, y + 2, 26, 26);
        ctx.fillStyle = '#38bdf8'; ctx.fillRect(glassX, y + 5, 7, 20);
        ctx.fillStyle = '#78350f'; ctx.fillRect(benchX, y + 6, 5, 18);
        ctx.fillStyle = '#0f172a'; ctx.fillRect(x + 1, y - 3, 30, 7);
        ctx.fillStyle = '#0284c7'; ctx.fillRect(x + 2, y - 2, 28, 5);
        ctx.fillStyle = '#bae6fd'; ctx.fillRect(x + 2, y - 2, 28, 2);
      } else if (facing === 2) {
        // Facing North (rear glass wall toward viewer)
        ctx.fillStyle = '#0f172a'; ctx.fillRect(x + 1, y + 2, 30, 26);
        ctx.fillStyle = '#334155'; ctx.fillRect(x + 2, y + 3, 28, 24);
        ctx.fillStyle = '#78350f'; ctx.fillRect(x + 5, y + 8, 22, 4);
        ctx.fillStyle = '#0ea5e9'; ctx.fillRect(x + 4, y + 11, 24, 13);
        ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(x + 6, y + 12, 6, 10);
        ctx.fillStyle = '#0f172a'; ctx.fillRect(x - 1, y - 3, 34, 8);
        ctx.fillStyle = '#0284c7'; ctx.fillRect(x, y - 2, 32, 6);
        ctx.fillStyle = '#bae6fd'; ctx.fillRect(x, y - 2, 32, 2);
      } else {
        // Facing South (default)
        ctx.fillStyle = '#0f172a'; ctx.fillRect(x + 1, y + 2, 30, 26);
        ctx.fillStyle = '#334155'; ctx.fillRect(x + 2, y + 3, 28, 24);
        ctx.fillStyle = '#38bdf8'; ctx.fillRect(x + 4, y + 6, 24, 14);
        ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(x + 6, y + 7, 6, 11);
        ctx.fillStyle = '#78350f'; ctx.fillRect(x + 5, y + 21, 22, 4);
        ctx.fillStyle = '#0f172a'; ctx.fillRect(x - 1, y - 3, 34, 8);
        ctx.fillStyle = '#0284c7'; ctx.fillRect(x, y - 2, 32, 6);
        ctx.fillStyle = '#bae6fd'; ctx.fillRect(x, y - 2, 32, 2);
      }
      break;

    case 'jersey_barrier':
      ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.fillRect(x + 1, y + 22, 30, 7);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(x + 1, y + 7, 30, 21);
      ctx.fillStyle = '#64748b'; ctx.fillRect(x + 2, y + 16, 28, 11);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(x + 4, y + 9, 24, 8);
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(x + 4, y + 8, 24, 3);
      ctx.fillStyle = '#f97316'; ctx.fillRect(x + 7, y + 12, 5, 5); ctx.fillRect(x + 19, y + 12, 5, 5);
      break;

    case 'mailbox':
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x + 9, y + 24, 14, 5);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(x + 9, y + 4, 14, 24);
      ctx.fillStyle = '#1e3a8a'; ctx.fillRect(x + 10, y + 11, 12, 16);
      ctx.fillStyle = '#3b82f6'; ctx.fillRect(x + 10, y + 5, 12, 7);
      ctx.fillStyle = '#93c5fd'; ctx.fillRect(x + 11, y + 6, 10, 2);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(x + 22, y + 9, 3, 6);
      break;

    case 'container_red':
    case 'container_blue':
    case 'container_yellow':
    case 'container_green': {
      const cMap: Record<string, [string, string, string]> = {
        container_red: ['#7f1d1d', '#dc2626', '#f87171'],
        container_blue: ['#1e3a8a', '#2563eb', '#60a5fa'],
        container_yellow: ['#854d0e', '#eab308', '#fef08a'],
        container_green: ['#14532d', '#16a34a', '#4ade80'],
      };
      const [dark, mid, hi] = cMap[prop];
      ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.fillRect(x + 3, y + 10, 32, 26);
      ctx.fillStyle = '#0f1419'; ctx.fillRect(x - 1, y - 6, 34, 38);
      ctx.fillStyle = mid; ctx.fillRect(x, y - 5, 32, 24);
      ctx.fillStyle = dark; ctx.fillRect(x, y + 19, 32, 12);
      for (let rx = x + 3; rx < x + 30; rx += 5) {
        ctx.fillStyle = dark; ctx.fillRect(rx, y - 4, 2, 22);
        ctx.fillStyle = hi; ctx.fillRect(rx + 2, y - 4, 1, 22);
      }
      ctx.fillStyle = hi; ctx.fillRect(x, y - 5, 32, 2);
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(x + 11, y + 20, 2, 10); ctx.fillRect(x + 19, y + 20, 2, 10);
      break;
    }

    case 'forklift':
      ctx.fillStyle = '#0f1419'; ctx.fillRect(x + 3, y + 5, 22, 22);
      ctx.fillStyle = '#eab308'; ctx.fillRect(x + 4, y + 6, 20, 20);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(x + 8, y + 9, 10, 12);
      ctx.fillStyle = '#facc15'; ctx.fillRect(x + 6, y + 4, 14, 4);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 24, y + 10, 8, 3);
      ctx.fillRect(x + 24, y + 20, 8, 3);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(x + 23, y + 4, 3, 24);
      break;

    case 'freight_car': {
      // Multi-tile spanning railroad cargo boxcar along tracks!
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(x - 24, y + 8, 86, 24);
      ctx.fillStyle = '#0f1419';
      ctx.fillRect(x - 27, y - 7, 86, 36);
      const col = (tx + ty) % 2 === 0 ? '#991b1b' : '#1e3a8a';
      const hi = (tx + ty) % 2 === 0 ? '#dc2626' : '#2563eb';
      ctx.fillStyle = hi;
      ctx.fillRect(x - 25, y - 5, 82, 22);
      ctx.fillStyle = col;
      ctx.fillRect(x - 25, y + 17, 82, 10);
      // Corrugated ribs & center sliding door
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let rx = x - 20; rx < x + 52; rx += 7) ctx.fillRect(rx, y - 4, 2, 20);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 8, y + 2, 16, 22);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 15, y + 2, 2, 22);
      // Steel wheels
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x - 18, y + 26, 12, 4);
      ctx.fillRect(x + 36, y + 26, 12, 4);
      break;
    }

    case 'cargo_ship': {
      // Massive moored port container ship deck spanning harbor water!
      const bob = Math.sin(time * 1.4 + tx) * 1.5;
      ctx.fillStyle = 'rgba(0,0,0,0.36)';
      ctx.fillRect(x - 58, y - 16 + bob, 168, 60);
      // Dark steel hull
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(x - 62, y - 22 + bob);
      ctx.lineTo(x + 84, y - 22 + bob);
      ctx.lineTo(x + 114, y + 8 + bob);
      ctx.lineTo(x + 84, y + 38 + bob);
      ctx.lineTo(x - 62, y + 38 + bob);
      ctx.closePath();
      ctx.fill();
      // Red lower waterline & dark navy deck
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(x - 58, y + 28 + bob, 140, 8);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x - 56, y - 18 + bob, 138, 46);
      // Containers loaded on ship deck
      const shipBoxes: [number, number, string][] = [
        [-48, -14, '#dc2626'], [-18, -14, '#eab308'], [12, -14, '#2563eb'], [42, -14, '#16a34a'],
        [-48, 8, '#2563eb'], [-18, 8, '#16a34a'], [12, 8, '#dc2626'], [42, 8, '#eab308'],
      ];
      for (const [bx, by, bc] of shipBoxes) {
        ctx.fillStyle = '#090d14'; ctx.fillRect(x + bx - 1, y + by - 1 + bob, 26, 18);
        ctx.fillStyle = bc; ctx.fillRect(x + bx, y + by + bob, 24, 16);
        ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x + bx, y + by + bob, 24, 2);
      }
      // White wheelhouse bridge at stern
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(x - 56, y - 16 + bob, 14, 42);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(x - 46, y - 10 + bob, 4, 30);
      break;
    }

    case 'crane_base':
      ctx.fillStyle = '#0f1419'; ctx.fillRect(x, y - 34, 32, 62);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(x + 2, y - 32, 6, 58); ctx.fillRect(x + 24, y - 32, 6, 58); ctx.fillRect(x + 2, y - 32, 28, 8);
      ctx.fillStyle = '#713f12';
      for (let ry = y - 20; ry < y + 24; ry += 10) ctx.fillRect(x + 6, ry, 20, 3);
      ctx.fillStyle = '#facc15'; ctx.fillRect(x - 14, y - 36, 62, 6);
      break;

    case 'smokestack': {
      ctx.fillStyle = '#0f1419'; ctx.fillRect(x + 5, y - 32, 22, 62);
      ctx.fillStyle = '#b45309'; ctx.fillRect(x + 6, y - 30, 20, 58);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(x + 6, y - 26, 20, 8); ctx.fillRect(x + 6, y - 8, 20, 8);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(x + 6, y - 18, 20, 10);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(x + 8, y - 32, 16, 4);
      const sy = (time * 18 + tx * 9) % 24;
      ctx.fillStyle = `rgba(203,213,225,${0.55 - sy / 48})`;
      ctx.beginPath(); ctx.arc(x + 16 + Math.sin(time * 2 + tx) * 4, y - 36 - sy, 7 + sy * 0.25, 0, Math.PI * 2); ctx.fill();
      break;
    }

    case 'fuel_tank':
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(x + 18, y + 26, 15, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f1419'; ctx.fillRect(x + 1, y - 2, 30, 28);
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(x + 2, y, 28, 24);
      ctx.fillStyle = '#f59e0b'; ctx.fillRect(x + 2, y + 10, 28, 6);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.ellipse(x + 16, y, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f1419'; ctx.lineWidth = 1.5; ctx.stroke();
      break;

    case 'watchtower':
      ctx.fillStyle = '#1e293b'; ctx.fillRect(x + 4, y - 16, 5, 44); ctx.fillRect(x + 23, y - 16, 5, 44);
      ctx.fillStyle = '#4d5d46'; ctx.fillRect(x, y - 26, 32, 16);
      ctx.strokeStyle = '#0f1419'; ctx.lineWidth = 2; ctx.strokeRect(x, y - 26, 32, 16);
      ctx.fillStyle = '#fef08a'; ctx.fillRect(x + 6, y - 20, 20, 5);
      break;

    case 'fountain': {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 20, 18, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 16, 17, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 16, 15, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 15, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(x + 12, y + 2, 8, 14);
      const sp = Math.sin(time * 8 + tx) * 2;
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.arc(x + 16, y + 1 + sp, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(x + 10, y + 10, 4, 2); ctx.fillRect(x + 19, y + 12, 4, 2);
      break;
    }

    case 'yacht': {
      const bob = Math.sin(time * 2.1 + tx) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath(); ctx.ellipse(x + 18, y + 20 + bob, 28, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.moveTo(x - 10, y + 14 + bob); ctx.lineTo(x + 26, y + 4 + bob); ctx.lineTo(x + 48, y + 14 + bob); ctx.lineTo(x + 26, y + 26 + bob); ctx.lineTo(x - 10, y + 24 + bob); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.moveTo(x - 8, y + 15 + bob); ctx.lineTo(x + 25, y + 6 + bob); ctx.lineTo(x + 44, y + 15 + bob); ctx.lineTo(x + 25, y + 24 + bob); ctx.lineTo(x - 8, y + 22 + bob); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#92400e'; ctx.fillRect(x - 2, y + 11 + bob, 16, 10);
      ctx.fillStyle = '#0ea5e9'; ctx.fillRect(x + 14, y + 10 + bob, 14, 11);
      ctx.fillStyle = '#e0f2fe'; ctx.fillRect(x + 22, y + 11 + bob, 4, 8);
      break;
    }

    case 'factory_bench': {
      const pulse = Math.sin(time * 7 + tx) > 0;
      ctx.fillStyle = 'rgba(0,0,0,0.36)'; ctx.fillRect(x + 2, y + 11, 30, 19);
      ctx.fillStyle = '#0f1419'; ctx.fillRect(x + 1, y + 2, 30, 26);
      ctx.fillStyle = '#475569'; ctx.fillRect(x + 2, y + 3, 28, 16);
      ctx.fillStyle = '#334155'; ctx.fillRect(x + 2, y + 19, 28, 8);
      // Hazard stripe & hydraulic press head
      ctx.fillStyle = '#facc15'; ctx.fillRect(x + 3, y + 17, 26, 3);
      ctx.fillStyle = '#0f172a';
      for (let hx = x + 5; hx < x + 27; hx += 6) ctx.fillRect(hx, y + 17, 3, 3);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(x + 9, y + 4, 14, 8);
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(x + 11, y + 5, 10, 4);
      ctx.fillStyle = pulse ? '#22c55e' : '#f59e0b';
      ctx.fillRect(x + 24, y + 5, 4, 4);
      break;
    }

    case 'timber_pile':
      ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fillRect(x + 3, y + 14, 28, 15);
      ctx.fillStyle = '#0f1419'; ctx.fillRect(x + 2, y + 6, 28, 22);
      // Stacked cut pine logs with bright wood-ring ends
      for (const [lx, ly] of [[4, 18], [13, 18], [21, 18], [8, 11], [17, 11], [12, 5]] as const) {
        ctx.fillStyle = '#78350f'; ctx.fillRect(x + lx, y + ly, 8, 8);
        ctx.fillStyle = '#92400e'; ctx.fillRect(x + lx + 1, y + ly + 1, 6, 6);
        ctx.fillStyle = '#f5d0a9'; ctx.fillRect(x + lx + 2, y + ly + 2, 4, 4);
        ctx.fillStyle = '#b45309'; ctx.fillRect(x + lx + 3, y + ly + 3, 2, 2);
      }
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(x + 22, y + 8, 6, 2);
      break;
  }

  if (hpRatio < 0.7 && hpRatio > 0 && prop !== 'rug' && prop !== 'door') {
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 6);
    ctx.lineTo(x + 16, y + 16);
    ctx.lineTo(x + 24, y + 12);
    ctx.stroke();
  }
}


export function drawStation(_ctx: CanvasRenderingContext2D, _st: Station, _time: number) {
  // No floating floor pads — players talk to NPC shopkeepers, board Metro kiosks, and read work_board!
}

type FacingDir8 = 's' | 'se' | 'e' | 'ne' | 'n' | 'nw' | 'w' | 'sw';
function facingFromAngle(angle: number): FacingDir8 {
  const a = Math.atan2(Math.sin(angle), Math.cos(angle));
  const deg = (a * 180) / Math.PI;
  if (deg >= -22.5 && deg < 22.5) return 'e';
  if (deg >= 22.5 && deg < 67.5) return 'se';
  if (deg >= 67.5 && deg < 112.5) return 's';
  if (deg >= 112.5 && deg < 157.5) return 'sw';
  if (deg >= -67.5 && deg < -22.5) return 'ne';
  if (deg >= -112.5 && deg < -67.5) return 'n';
  if (deg >= -157.5 && deg < -112.5) return 'nw';
  return 'w';
}

export function drawLayeredCharacter(
  ctx: CanvasRenderingContext2D,
  app: CharacterAppearance,
  x: number,
  y: number,
  opts: {
    scale?: number;
    walkPhase?: number;
    angle?: number;
    weapon?: WeaponId;
    swinging?: boolean;
    punchProgress?: number;
    punchHand?: 0 | 1;
    chargeRatio?: number;
    hurtFlash?: boolean;
  } = {}
) {
  const scale = opts.scale ?? 1;
  const wp = opts.walkPhase ?? 0;
  const stride = Math.sin(wp) * 3.8;
  const bob = Math.abs(Math.sin(wp)) * 1.5;
  const ang = opts.angle ?? Math.PI / 2;
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  const dir = facingFromAngle(ang);
  const isUp = dir === 'n' || dir === 'ne' || dir === 'nw';
  const isDiagonal = dir === 'se' || dir === 'sw' || dir === 'ne' || dir === 'nw';
  const isPureSide = dir === 'e' || dir === 'w';
  const facingSign = cos >= -0.05 ? 1 : -1;
  const punchP = opts.punchProgress ?? 0;
  const punchHand = opts.punchHand ?? 0;
  const chargeRatio = opts.chargeRatio ?? 0;

  // Oblique 2.5D shoulder/hip axis perpendicular to view vector
  const shHalf = isPureSide ? 2.5 : isDiagonal ? 5.6 : 6.6;
  const perpX = -sin;
  const perpY = cos * 0.35;
  const lShX = perpX * -shHalf;
  const lShY = perpY * -shHalf;
  const rShX = perpX * shHalf;
  const rShY = perpY * shHalf;
  // Screen Z-order: shoulder further north (-y) draws behind torso, further south (+y) draws in front!
  const leftIsBack = lShY < rShY;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (chargeRatio > 0.08) {
    ctx.strokeStyle = chargeRatio >= 0.45 ? 'rgba(249, 115, 22, 0.85)' : 'rgba(250, 204, 21, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 6, 13 + chargeRatio * 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, chargeRatio));
    ctx.stroke();
  }

  // Z=0 Ground contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.36)';
  ctx.beginPath();
  ctx.ellipse(cos * 1.2, 11.5, isPureSide ? 9 : 10.5, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();

  const windup = chargeRatio > 0.08 ? -4.2 * Math.min(1, chargeRatio) : 0;
  const drawArmAt = (sx: number, sy: number, legStride: number, ext: number, isBackLimb: boolean) => {
    const ax = sx + cos * (legStride * 0.45 + ext + windup);
    const ay = -5 - bob + sy + sin * (legStride * 0.25 + ext * 0.55 + windup * 0.4);
    ctx.fillStyle = '#0c0f14';
    ctx.fillRect(ax - 2.6, ay - 0.6, 5.2, 8.2);
    ctx.fillStyle = isBackLimb ? shadeHex(app.skinColor, -22) : app.skinColor;
    ctx.fillRect(ax - 1.8, ay + 0.2, 3.6, 6.6);
    // Sleeve cuff near shoulder
    ctx.fillStyle = app.top === 'tank' ? (isBackLimb ? shadeHex(app.skinColor, -20) : app.skinColor) : (isBackLimb ? shadeHex(app.topColor, -26) : app.topColor);
    ctx.fillRect(ax - 2, ay, 4, 3);
    if (ext > 2.5) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ax + cos * 3 - 1.5, ay + sin * 2, 3.5, 3.5);
    }
  };

  const leftExt = opts.weapon === 'fists' && punchP > 0 && punchHand === 0 ? punchP * 8.5 : 0;
  const rightExt = opts.weapon === 'fists' && punchP > 0 && punchHand === 1 ? punchP * 8.5 : 0;

  // Back-side weapon when facing north/northeast/northwest
  if (isUp && opts.weapon && opts.weapon !== 'fists') {
    const wRecoil = chargeRatio > 0.08 ? -0.68 * Math.min(1, chargeRatio) : 0;
    ctx.save();
    ctx.translate(0, -bob - 2);
    ctx.rotate(ang + wRecoil);
    if (opts.swinging) ctx.rotate(0.85);
    drawWeaponSprite(ctx, opts.weapon);
    ctx.restore();
  }

  // Z-stacked Backpack behind torso when facing north/side/diagonal
  if (app.hasBackpack && sin <= 0.45) {
    const bx = -cos * 5.6;
    const by = -7 - bob - sin * 2.2;
    const bw = isPureSide ? 6 : isDiagonal ? 9 : 12;
    const bh = 12;
    ctx.fillStyle = '#0c0f14'; ctx.fillRect(bx - bw / 2 - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = '#334155'; ctx.fillRect(bx - bw / 2, by, bw, bh);
    ctx.fillStyle = '#64748b'; ctx.fillRect(bx - bw / 2 + 1, by + 1, bw - 2, 4);
    ctx.fillStyle = '#1e293b'; ctx.fillRect(bx - bw / 2 + 1, by + 7, bw - 2, 4);
  }

  // Back arm drawn behind torso
  if (leftIsBack) drawArmAt(lShX, lShY, -stride, leftExt, true);
  else drawArmAt(rShX, rShY, stride, rightExt, true);

  // Z=1..5: Oblique 2.5D Striding Legs & Sneakers
  const legSpread = isPureSide ? 1.8 : isDiagonal ? 3.0 : 3.4;
  const drawLeg = (sign: number, st: number, shade: number) => {
    const lx = perpX * sign * legSpread + cos * st * 0.65;
    const ly = 3 - bob + perpY * sign * legSpread + sin * st * 0.35;
    ctx.fillStyle = '#0c0f14'; ctx.fillRect(lx - 2.6, ly - 0.5, 5.2, 9.5);
    ctx.fillStyle = shadeHex(app.pantsColor, shade); ctx.fillRect(lx - 2, ly, 4, 6.5);
    ctx.fillStyle = shadeHex(app.shoesColor, shade); ctx.fillRect(lx - 2.2, ly + 6, 4.8, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(lx - 1.5, ly + 6, 2.5, 1);
  };
  if (perpY * -1 < perpY * 1) {
    drawLeg(-1, -stride, -16);
    drawLeg(1, stride, 4);
  } else {
    drawLeg(1, stride, -16);
    drawLeg(-1, -stride, 4);
  }

  // Z=5..13: True 2.5D Z-Stacked Torso (skirt bottom, oblique shaded main chest, sunlit collar top)
  const torsoW = isPureSide ? 11 : isDiagonal ? 13 : 14;
  const tx0 = -torsoW / 2;
  const ty0 = -8 - bob;
  const topCol = opts.hurtFlash ? '#ffffff' : app.topColor;
  ctx.fillStyle = '#0c0f14'; ctx.fillRect(tx0 - 1, ty0 - 1, torsoW + 2, 14);
  ctx.fillStyle = opts.hurtFlash ? '#ffffff' : shadeHex(app.topColor, -34);
  ctx.fillRect(tx0, ty0 + 8, torsoW, 4); // Z lower edge
  ctx.fillStyle = topCol;
  ctx.fillRect(tx0, ty0, torsoW, 10); // mid torso
  // 3/4 diagonal sunlit highlight & far-side shadow plane
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(tx0, ty0, torsoW, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(facingSign > 0 ? tx0 : tx0 + torsoW - 3, ty0 + 1, 3, 10);

  if (sin >= -0.35) {
    const fShift = Math.round(cos * 2.2);
    if (app.top === 'tank') {
      ctx.fillStyle = app.skinColor;
      ctx.fillRect(tx0, ty0 + 1, 2.5, 7);
      ctx.fillRect(tx0 + torsoW - 2.5, ty0 + 1, 2.5, 7);
    } else if (app.top === 'jacket' || app.top === 'suit') {
      ctx.fillStyle = app.top === 'suit' ? '#f8fafc' : '#1e293b';
      ctx.fillRect(fShift - 2, ty0 + 1, 4, 10);
      if (app.top === 'suit') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(fShift - 1, ty0 + 2, 2, 7);
      }
    } else if (app.top === 'hoodie') {
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.fillRect(fShift - 3, ty0 + 4, 6, 5);
    } else if (app.top === 'shirt') {
      ctx.fillStyle = 'rgba(255,255,255,0.26)';
      ctx.fillRect(tx0 + 1, ty0 + 1, torsoW - 2, 2);
    }
  }

  if (app.armor === 'vest') {
    ctx.fillStyle = '#1e293b'; ctx.fillRect(tx0 + 1, ty0 + 1, torsoW - 2, 9);
    ctx.fillStyle = '#475569'; ctx.fillRect(tx0 + 2, ty0 + 2, torsoW - 4, 5);
  } else if (app.armor === 'heavy') {
    ctx.fillStyle = '#0f172a'; ctx.fillRect(tx0 - 1, ty0, torsoW + 2, 11);
    ctx.fillStyle = '#64748b'; ctx.fillRect(tx0 + 1, ty0 + 2, torsoW - 2, 7);
  }

  if (app.hasBackpack && sin > 0.45) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(tx0 - 1, ty0 + 1, 3, 9);
    ctx.fillRect(tx0 + torsoW - 2, ty0 + 1, 3, 9);
  }

  // Front arm drawn OVER torso
  if (leftIsBack) drawArmAt(rShX, rShY, stride, rightExt, false);
  else drawArmAt(lShX, lShY, -stride, leftExt, false);

  // Z=13..22: Rounded 2.5D Volumetric Head with smooth 8-way oblique feature shifts!
  const hw = isPureSide ? 11 : 12.5;
  const hx0 = -hw / 2 + cos * 0.8;
  const hy0 = -19.5 - bob;
  const fx = cos * 3.4;
  const fy = sin * 1.1;

  // Chin ambient occlusion shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fillRect(hx0 + 1, hy0 + 10, hw - 2, 3);
  ctx.fillStyle = '#0c0f14'; ctx.fillRect(hx0 - 1, hy0 - 1, hw + 2, 13);
  ctx.fillStyle = opts.hurtFlash ? '#ffffff' : shadeHex(app.skinColor, -24);
  ctx.fillRect(hx0, hy0 + 8, hw, 3); // lower jaw 2.5D plane
  ctx.fillStyle = opts.hurtFlash ? '#ffffff' : app.skinColor;
  ctx.fillRect(hx0, hy0, hw, 10);
  // Subtle ear pixel on the back-side cheek when turned diagonally or sideways
  if (Math.abs(cos) > 0.3) {
    const earX = cos > 0 ? hx0 - 1 : hx0 + hw - 1;
    ctx.fillStyle = shadeHex(app.skinColor, -26);
    ctx.fillRect(earX, hy0 + 4, 2, 3);
  }

  if (sin < -0.55) {
    // Mostly back of head + glimpse of side hair/ear
    ctx.fillStyle = '#0c0f14'; ctx.fillRect(hx0 - 1, hy0 - 2, hw + 2, 13);
    ctx.fillStyle = app.hairStyle === 'bald' ? app.skinColor : app.hairColor;
    ctx.fillRect(hx0, hy0 - 1, hw, 11);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(hx0 + 1, hy0 - 1, hw - 2, 2);
  } else {
    if (app.scar && sin > 0.25) {
      ctx.fillStyle = '#b91c1c'; ctx.fillRect(fx + 2, hy0 + 3 + fy, 1.5, 4.5);
    }
    // Hairstyles with 2.5D crown & back-head taper
    ctx.fillStyle = app.hairColor;
    const hairBackX = cos > 0 ? hx0 - 1 : hx0 + hw - 3;
    if (app.hairStyle === 'short') {
      ctx.fillRect(hx0, hy0 - 2, hw, 4);
      ctx.fillRect(hairBackX, hy0, 4, 6);
    } else if (app.hairStyle === 'mullet') {
      ctx.fillRect(hx0, hy0 - 2, hw, 4);
      ctx.fillRect(hairBackX - cos * 1.2, hy0, 4.5, 11);
    } else if (app.hairStyle === 'wolf') {
      ctx.fillRect(hx0 - 1, hy0 - 2, hw + 2, 5);
      ctx.fillRect(hairBackX, hy0 + 1, 4.5, 8);
    } else if (app.hairStyle === 'braids') {
      ctx.fillRect(hx0, hy0 - 2, hw, 4);
      ctx.fillRect(hx0 - 1, hy0 + 2, 3, 10);
      ctx.fillRect(hx0 + hw - 2, hy0 + 2, 3, 10);
    } else if (app.hairStyle === 'rock') {
      ctx.fillRect(fx * 0.4 - 2.5, hy0 - 6, 5, 6);
      ctx.fillRect(fx * 0.3 - 4, hy0 - 3, 8, 3);
    }

    // Beard shifted smoothly along face normal
    if (app.beard === 'stubble') {
      ctx.fillStyle = 'rgba(20,20,20,0.45)';
      ctx.fillRect(fx - 3.5, hy0 + 7.5 + fy * 0.4, 7, 3);
    } else if (app.beard === 'beard') {
      ctx.fillStyle = app.hairColor;
      ctx.fillRect(fx - 4.5, hy0 + 6.5 + fy * 0.4, 9, 5);
    }

    // Facial features & expressions visible whenever not facing straight north
    if (sin > -0.45) {
      ctx.fillStyle = '#0f172a';
      const eyeSpread = Math.max(1.5, 3.0 * (1 - Math.abs(cos) * 0.48));
      const eY = hy0 + 3.8 + fy * 0.7;
      ctx.fillRect(fx - eyeSpread - 0.8, eY, 2, 2);
      if (Math.abs(cos) < 0.82) ctx.fillRect(fx + eyeSpread - 0.8, eY, 2, 2);
      if (app.expression === 'angry') {
        ctx.fillRect(fx - eyeSpread - 1.5, eY - 2, 3, 1);
        ctx.fillRect(fx - 1.5, eY + 3.5, 3, 1);
      } else if (app.expression === 'smirk') {
        ctx.fillRect(fx - 1, eY + 3.5, 3.5, 1);
      } else if (app.expression === 'hurt') {
        ctx.fillStyle = '#dc2626'; ctx.fillRect(fx - 2, eY + 3, 4, 2);
      } else {
        ctx.fillRect(fx - 1.5, eY + 3.5, 3, 1);
      }
    }

    // Masks shifted along face direction
    if (app.mask === 'surgical') {
      ctx.fillStyle = '#e0f2fe'; ctx.fillRect(fx - 4, hy0 + 6 + fy * 0.5, 8, 4);
    } else if (app.mask === 'bandana') {
      ctx.fillStyle = app.hatColor; ctx.fillRect(fx - 4.5, hy0 + 5.5 + fy * 0.5, 9, 5);
    } else if (app.mask === 'gas') {
      ctx.fillStyle = '#1e293b'; ctx.fillRect(fx - 4.5, hy0 + 3.5 + fy * 0.5, 9, 7);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(fx - 3, hy0 + 4.5 + fy * 0.5, 2.5, 2.5); ctx.fillRect(fx + 0.5, hy0 + 4.5 + fy * 0.5, 2.5, 2.5);
    } else if (app.mask === 'clown') {
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(fx - 4.5, hy0 + 2.5 + fy * 0.5, 9, 7.5);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(fx - 1.2, hy0 + 5 + fy * 0.5, 2.5, 2.5);
    }

    // Glasses shifted smoothly for all 8 angles
    const glY = hy0 + 3 + fy * 0.7;
    if (app.glasses === 'shades') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(fx - 4.5, glY, 9, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(fx - 3.5, glY + 0.5, 2, 1.5);
    } else if (app.glasses === 'nerd') {
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1;
      ctx.strokeRect(fx - 4, glY, 3.5, 3);
      if (Math.abs(cos) < 0.85) ctx.strokeRect(fx + 0.5, glY, 3.5, 3);
    } else if (app.glasses === 'visor') {
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(fx - 5, glY, 10, 3);
      ctx.fillStyle = '#e0f2fe'; ctx.fillRect(fx - 3, glY + 0.5, 4, 1);
    }
  }

  // Z=22..26: Volumetric 3D Hats with directional visor brim!
  if (app.hat === 'cap') {
    ctx.fillStyle = '#0c0f14'; ctx.fillRect(-6.5, hy0 - 4, 13, 6);
    ctx.fillStyle = app.hatColor; ctx.fillRect(-5.5, hy0 - 3, 11, 5);
    ctx.fillStyle = shadeHex(app.hatColor, 26); ctx.fillRect(-5, hy0 - 3, 10, 2);
    // Brim points out seamlessly along (cos, sin)
    ctx.fillStyle = shadeHex(app.hatColor, -22);
    ctx.fillRect(cos * 5.2 - 4, hy0 + sin * 2.2 + 0.5, 8, 2.5);
  } else if (app.hat === 'beanie') {
    ctx.fillStyle = '#0c0f14'; ctx.fillRect(-6.5, hy0 - 5, 13, 7);
    ctx.fillStyle = app.hatColor; ctx.fillRect(-5.5, hy0 - 4, 11, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(-5.5, hy0 + 0.5, 11, 2);
  } else if (app.hat === 'helmet') {
    ctx.fillStyle = '#0c0f14';
    ctx.beginPath(); ctx.arc(0, hy0 + 2, 8.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = app.hatColor;
    ctx.beginPath(); ctx.arc(0, hy0 + 2, 7.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(-7.5, hy0 + 1, 15, 3);
  } else if (app.hat === 'cop_hat') {
    ctx.fillStyle = '#0c0f14'; ctx.fillRect(-7.5, hy0 - 5, 15, 7);
    ctx.fillStyle = '#1e3a8a'; ctx.fillRect(-6.5, hy0 - 4, 13, 5);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(cos * 4.5 - 4.5, hy0 + sin * 1.8 + 0.5, 9, 2.5);
    if (sin > -0.3) {
      ctx.fillStyle = '#facc15'; ctx.fillRect(cos * 3 - 1.5, hy0 - 3, 3, 2.5);
    }
  } else if (app.hat === 'crown') {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-6, hy0 - 3, 12, 4);
    ctx.fillRect(-6, hy0 - 6, 2, 3); ctx.fillRect(-1, hy0 - 7, 2, 4); ctx.fillRect(4, hy0 - 6, 2, 3);
  }

  // Front weapon + slash arc / punch gleam
  if (!isUp && opts.weapon && opts.weapon !== 'fists') {
    const wRecoil = chargeRatio > 0.08 ? -0.68 * Math.min(1, chargeRatio) : 0;
    ctx.save();
    ctx.translate(0, -bob - 2);
    ctx.rotate(ang + wRecoil);
    if (opts.swinging) ctx.rotate(0.85);
    drawWeaponSprite(ctx, opts.weapon);
    ctx.restore();
  }

  if (opts.weapon === 'fists' && punchP > 0.15) {
    ctx.save();
    ctx.rotate(ang);
    const sideOffset = punchHand === 0 ? -4.5 : 4.5;
    ctx.fillStyle = '#0c0f14';
    ctx.fillRect(5 + punchP * 8, sideOffset - 3, 6, 6);
    ctx.fillStyle = app.skinColor;
    ctx.fillRect(6 + punchP * 8, sideOffset - 2, 4, 4);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.78)';
    ctx.fillRect(10 + punchP * 10, sideOffset - 2.5, 5, 5);
    ctx.restore();
  } else if (opts.swinging && opts.weapon && opts.weapon !== 'fists') {
    ctx.save();
    ctx.rotate(ang);
    ctx.strokeStyle = opts.weapon === 'katana' ? 'rgba(224, 242, 254, 0.85)' : 'rgba(254, 240, 138, 0.78)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(4, 0, 22, -0.75, 0.75);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawWeaponSprite(ctx: CanvasRenderingContext2D, weapon: WeaponId) {
  switch (weapon) {
    case 'pipe':
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(6, 2, 15, 3); break;
    case 'bat':
      ctx.fillStyle = '#d4a373'; ctx.fillRect(6, 2, 17, 4); break;
    case 'katana':
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(6, 1, 22, 2.5);
      ctx.fillStyle = '#facc15'; ctx.fillRect(7, -1, 2, 6); break;
    case 'taser':
      ctx.fillStyle = '#facc15'; ctx.fillRect(6, 1, 10, 5);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(15, 2, 3, 2); break;
    case 'pistol':
      ctx.fillStyle = '#1e293b'; ctx.fillRect(6, 1, 12, 4); break;
    case 'shotgun':
      ctx.fillStyle = '#78350f'; ctx.fillRect(4, 2, 8, 4);
      ctx.fillStyle = '#334155'; ctx.fillRect(10, 1, 13, 3.5); break;
    case 'smg':
      ctx.fillStyle = '#0f172a'; ctx.fillRect(6, 1, 13, 5);
      ctx.fillRect(11, 5, 3, 4); break;
    case 'rifle':
      ctx.fillStyle = '#1f2937'; ctx.fillRect(4, 1, 20, 4);
      ctx.fillStyle = '#64748b'; ctx.fillRect(10, -1, 6, 2); break;
    case 'flame':
      ctx.fillStyle = '#ea580c'; ctx.fillRect(4, 0, 16, 6);
      ctx.fillStyle = '#334155'; ctx.fillRect(18, 2, 6, 3); break;
    case 'molotov':
      ctx.fillStyle = '#b45309'; ctx.fillRect(8, 0, 5, 8);
      ctx.fillStyle = '#f97316'; ctx.fillRect(9, -3, 3, 3); break;
    case 'rocket':
      ctx.fillStyle = '#4d7c0f'; ctx.fillRect(2, -1, 22, 6);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(22, 0, 4, 4); break;
    default: break;
  }
}

const textWidthCache = new Map<string, number>();
function measureTextCached(ctx: CanvasRenderingContext2D, font: string, text: string): number {
  const key = `${font}|${text}`;
  const hit = textWidthCache.get(key);
  if (hit !== undefined) return hit;
  ctx.font = font;
  const w = ctx.measureText(text).width;
  if (textWidthCache.size > 256) textWidthCache.clear();
  textWidthCache.set(key, w);
  return w;
}

export function drawActor(ctx: CanvasRenderingContext2D, a: Actor, time: number) {
  if (a.dead || a.vehicleId !== null) return;

  const punchP = a.punchTimer && a.punchTimer > 0 ? Math.min(1, a.punchTimer / 0.14) : 0;
  const ejecting = Boolean(a.ejectTimer && a.ejectTimer > 0);
  if (ejecting) {
    // Grounded contact shadow while tumbling through the air after windshield ejection!
    const h = Math.max(0, a.ejectHeight ?? 0);
    const sScale = Math.max(0.45, 1 - h * 0.016);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(a.x, a.y + 8, 12 * sScale, 5.5 * sScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(a.x, a.y - h);
    ctx.rotate(a.ejectSpin ?? 0);
    ctx.translate(-a.x, -a.y);
  }

  if (a.appearance) {
    drawLayeredCharacter(ctx, a.appearance, a.x, a.y, {
      scale: a.isBoss ? 1.25 : 1,
      walkPhase: a.walkPhase,
      angle: a.angle,
      weapon: a.weapon,
      swinging: a.swingTimer > 0,
      punchProgress: punchP,
      punchHand: a.punchHand ?? 0,
      chargeRatio: a.chargeRatio ?? 0,
      hurtFlash: a.hurtTimer > 0,
    });
  } else {
    const dir = facingFromAngle(a.angle);
    const cos = Math.cos(a.angle);
    const sin = Math.sin(a.angle);
    const isUp = dir === 'n' || dir === 'ne' || dir === 'nw';
    const isDiagonal = dir === 'se' || dir === 'sw' || dir === 'ne' || dir === 'nw';
    const isPureSide = dir === 'e' || dir === 'w';
    const stride = Math.sin(a.walkPhase) * 3.0;
    const bob = Math.abs(Math.sin(a.walkPhase)) * 1.2;
    const shHalf = isPureSide ? 2.4 : isDiagonal ? 5.2 : 6.2;
    const perpX = -sin;
    const perpY = cos * 0.34;
    const lShX = perpX * -shHalf;
    const lShY = perpY * -shHalf;
    const rShX = perpX * shHalf;
    const rShY = perpY * shHalf;
    const leftIsBack = lShY < rShY;

    ctx.save();
    ctx.translate(a.x, a.y);
    if (a.isBoss) ctx.scale(1.25, 1.25);

    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath(); ctx.ellipse(cos, 11, isPureSide ? 8.5 : 9.8, 4.2, 0, 0, Math.PI * 2); ctx.fill();

    if (isUp && a.weapon !== 'fists') {
      ctx.save();
      ctx.translate(0, -bob - 2);
      ctx.rotate(a.angle);
      if (a.swingTimer > 0) ctx.rotate(-0.8);
      drawWeaponSprite(ctx, a.weapon);
      ctx.restore();
    }

    const drawNpcArm = (sx: number, sy: number, legSt: number, ext: number, back: boolean) => {
      const ax = sx + cos * (legSt * 0.4 + ext);
      const ay = -4 - bob + sy + sin * (legSt * 0.25 + ext * 0.5);
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(ax - 2.2, ay - 0.5, 4.4, 7.5);
      ctx.fillStyle = back ? shadeHex(a.bodyColor, -22) : a.bodyColor;
      ctx.fillRect(ax - 1.5, ay, 3, 6);
    };
    const armExt = a.weapon === 'fists' && punchP > 0 ? punchP * 6.5 : 0;
    const lExt = (a.punchHand ?? 0) === 0 ? armExt : 0;
    const rExt = (a.punchHand ?? 0) === 1 ? armExt : 0;

    if (leftIsBack) drawNpcArm(lShX, lShY, -stride, lExt, true);
    else drawNpcArm(rShX, rShY, stride, rExt, true);

    // 2.5D striding legs
    const legSpread = isPureSide ? 1.6 : 3.0;
    for (const [sign, st, sh] of [[-1, -stride, -12], [1, stride, 4]] as const) {
      const lx = perpX * sign * legSpread + cos * st * 0.6;
      const ly = 3 - bob + perpY * sign * legSpread + sin * st * 0.3;
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(lx - 2.3, ly - 0.5, 4.6, 8);
      ctx.fillStyle = sh < 0 ? '#0f172a' : '#1e293b'; ctx.fillRect(lx - 1.8, ly, 3.6, 6.5);
    }

    const tw = isPureSide ? 10.5 : isDiagonal ? 12.5 : 13.5;
    const tx0 = -tw / 2;
    const ty0 = -7 - bob;
    const col = a.hurtTimer > 0 ? '#ffffff' : a.shirtColor;
    ctx.fillStyle = '#0c0f14'; ctx.fillRect(tx0 - 1, ty0 - 1, tw + 2, 13);
    ctx.fillStyle = a.hurtTimer > 0 ? '#ffffff' : shadeHex(a.shirtColor, -30);
    ctx.fillRect(tx0, ty0 + 7, tw, 4);
    ctx.fillStyle = col; ctx.fillRect(tx0, ty0, tw, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(tx0, ty0, tw, 2);

    if (leftIsBack) drawNpcArm(rShX, rShY, stride, rExt, false);
    else drawNpcArm(lShX, lShY, -stride, lExt, false);

    // 2.5D volumetric head + directional hair/hat/shades
    const hw = isPureSide ? 9.5 : 11;
    const hx0 = -hw / 2 + cos * 0.7;
    const hy0 = -17.5 - bob;
    const fx = cos * 3.0;
    const fy = sin * 0.9;
    ctx.fillStyle = '#0c0f14'; ctx.fillRect(hx0 - 1, hy0 - 1, hw + 2, 12);
    ctx.fillStyle = shadeHex(a.bodyColor, -20); ctx.fillRect(hx0, hy0 + 7, hw, 3);
    ctx.fillStyle = a.bodyColor; ctx.fillRect(hx0, hy0, hw, 8.5);

    if (sin < -0.55) {
      ctx.fillStyle = a.hatColor || a.hairColor;
      ctx.fillRect(hx0, hy0 - 1, hw, 10);
    } else {
      if (a.hatColor) {
        ctx.fillStyle = a.hatColor; ctx.fillRect(hx0 - 1, hy0 - 3, hw + 2, 4.5);
        ctx.fillStyle = shadeHex(a.hatColor, -20);
        ctx.fillRect(cos * 4 - 3.5, hy0 + sin * 1.5, 7, 2);
      } else {
        ctx.fillStyle = a.hairColor; ctx.fillRect(hx0, hy0 - 2, hw, 3.5);
      }
      if (sin > -0.4) {
        if (a.sunglasses) {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(fx - 3.8, hy0 + 2.5 + fy * 0.6, 7.6, 2.5);
        } else {
          ctx.fillStyle = '#0f172a';
          const sp = Math.max(1.4, 2.4 * (1 - Math.abs(cos) * 0.45));
          ctx.fillRect(fx - sp - 0.5, hy0 + 3 + fy * 0.6, 1.8, 2);
          if (Math.abs(cos) < 0.8) ctx.fillRect(fx + sp - 0.5, hy0 + 3 + fy * 0.6, 1.8, 2);
        }
      }
    }

    if (!isUp && a.weapon !== 'fists') {
      ctx.save();
      ctx.translate(0, -bob - 2);
      ctx.rotate(a.angle);
      if (a.swingTimer > 0) ctx.rotate(-0.8);
      drawWeaponSprite(ctx, a.weapon);
      ctx.restore();
    }

    ctx.restore();
  }
  if (ejecting) {
    ctx.restore();
  }

  if (a.stunTimer && a.stunTimer > 0) {
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(a.x, a.y - 12, 10 + Math.sin(time * 24) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  if (a.burnTimer && a.burnTimer > 0) {
    ctx.fillStyle = '#f97316';
    ctx.fillRect(a.x - 4, a.y - 20 + Math.sin(time * 20) * 2, 8, 8);
  }

  if (a.hasQuest) {
    const bob = Math.sin(time * 6) * 3;
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('!', a.x, a.y - 28 + bob);
  } else if ((a.shopType || a.isTravelAgent) && !a.hostileToPlayer && (!a.emotion || !a.emotionTimer || a.emotionTimer <= 0)) {
    const tag = a.isTravelAgent ? 'METRO' : a.shopLabel?.split(' ')[0] || 'SHOP';
    ctx.font = 'bold 8px monospace';
    const tw = Math.max(24, measureTextCached(ctx, 'bold 8px monospace', tag) + 8);
    ctx.fillStyle = a.isTravelAgent ? '#0369a1' : '#141210';
    ctx.fillRect(a.x - tw / 2, a.y - 31, tw, 11);
    ctx.strokeStyle = a.isTravelAgent ? '#7dd3fc' : '#f59e0b';
    ctx.lineWidth = 1;
    ctx.strokeRect(a.x - tw / 2, a.y - 31, tw, 11);
    ctx.fillStyle = a.isTravelAgent ? '#e0f2fe' : '#fef08a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, a.x, a.y - 25.5);
  }

  if (!a.isPlayer && (a.hp < a.maxHp || a.isBoss || a.isBounty)) {
    const bw = a.isBoss ? 36 : 22;
    const bh = 4;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(a.x - bw / 2, a.y - 25, bw, bh);
    ctx.fillStyle = a.isBoss ? '#f59e0b' : a.faction === 'cop' ? '#38bdf8' : '#ef4444';
    ctx.fillRect(a.x - bw / 2, a.y - 25, bw * Math.max(0, a.hp / a.maxHp), bh);
  }

  if (a.emotion && a.emotionTimer && a.emotionTimer > 0) {
    const badgeY = a.y - 34;
    let bg = '#0f172a';
    let fg = '#facc15';
    let sym: string = a.emotion;
    if (a.emotion === 'eye') { bg = '#7c2d12'; fg = '#fde047'; sym = 'EYE'; }
    else if (a.emotion === 'phone') { bg = '#991b1b'; fg = '#ffffff'; sym = '911'; }
    else if (a.emotion === 'heart') { bg = '#9d174d'; fg = '#fbcfe8'; sym = '♥'; }
    else if (a.emotion === 'honk') { bg = '#b45309'; fg = '#fef08a'; sym = '!!'; }
    else if (a.emotion === 'angry') { bg = '#7f1d1d'; fg = '#fca5a5'; sym = '><'; }
    ctx.font = 'bold 9px monospace';
    const w = Math.max(16, measureTextCached(ctx, 'bold 9px monospace', sym) + 8);
    ctx.fillStyle = bg; ctx.fillRect(a.x - w / 2, badgeY - 7, w, 13);
    ctx.strokeStyle = fg; ctx.lineWidth = 1; ctx.strokeRect(a.x - w / 2, badgeY - 7, w, 13);
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(sym, a.x, badgeY);
  }

  if (a.speech && a.speechTimer && a.speechTimer > 0) {
    ctx.font = 'bold 10px sans-serif';
    const w = measureTextCached(ctx, 'bold 10px sans-serif', a.speech) + 12;
    const by = a.y - (a.emotion && a.emotionTimer && a.emotionTimer > 0 ? 52 : 34);
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fillRect(a.x - w / 2, by - 9, w, 16);
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.2; ctx.strokeRect(a.x - w / 2, by - 9, w, 16);
    ctx.fillStyle = '#0f172a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(a.speech, a.x, by - 1);
  }
}

function fillRoundBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
  ctx.fill();
}

function resolveVehicleRider(v: Vehicle, driver?: Actor): CharacterAppearance | null {
  if (driver) {
    if (driver.appearance) return driver.appearance;
    return {
      name: driver.name || 'RIDER',
      skinColor: driver.bodyColor || '#f1c27d',
      hairStyle: 'short',
      hairColor: driver.hairColor || '#1f1612',
      beard: 'none',
      expression: 'calm',
      hat: driver.role === 'cop' || driver.role === 'swat' ? 'cop_hat' : 'none',
      hatColor: driver.hatColor || '#1e3a8a',
      mask: 'none',
      glasses: 'shades',
      top: 'jacket',
      topColor: driver.shirtColor || '#3b82c4',
      armor: driver.role === 'cop' ? 'vest' : 'none',
      pantsColor: '#1e293b',
      shoesColor: '#0f172a',
      hasBackpack: false,
      scar: false,
    };
  }
  if (!v.aiDriver) return null;
  const skins = ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642'];
  const jackets = ['#1e293b', '#991b1b', '#0f766e', '#78350f', '#334155'];
  const helmets = ['#0f172a', '#dc2626', '#facc15', '#38bdf8', '#f8fafc'];
  return {
    name: 'RIDER',
    skinColor: skins[v.id % skins.length],
    hairStyle: 'short',
    hairColor: '#1f1612',
    beard: 'none',
    expression: 'calm',
    hat: 'helmet',
    hatColor: helmets[v.id % helmets.length],
    mask: 'none',
    glasses: 'visor',
    top: 'jacket',
    topColor: jackets[v.id % jackets.length],
    armor: 'none',
    pantsColor: '#1e293b',
    shoesColor: '#0f172a',
    hasBackpack: v.id % 3 === 0,
    scar: false,
  };
}

function drawSeatedBikeRider(
  ctx: CanvasRenderingContext2D,
  app: CharacterAppearance,
  bikeLength: number,
  bikeWidth: number,
  steer: number,
  lean: number,
  worldAngle: number,
  bounce: number,
  isBike: boolean
) {
  const cos = Math.cos(worldAngle);
  const sin = Math.sin(worldAngle);
  // Rider sits slightly aft of handlebars in rotated vehicle space (front = +X)
  const seatX = isBike ? -2 : 4;
  const gripX = isBike ? bikeLength / 2 - 10 : bikeLength / 2 - 8;
  const gripY = isBike ? bikeWidth / 2 + 0.5 : 6.5;

  // Seated legs & riding boots straddling the frame (in vehicle space)
  if (isBike) {
    ctx.fillStyle = '#0c0f14';
    ctx.fillRect(seatX - 2, -6.8 + lean * 0.4, 8, 3.6);
    ctx.fillRect(seatX - 2, 3.2 + lean * 0.4, 8, 3.6);
    ctx.fillStyle = app.pantsColor;
    ctx.fillRect(seatX - 1, -6.2 + lean * 0.4, 6.5, 2.5);
    ctx.fillRect(seatX - 1, 3.7 + lean * 0.4, 6.5, 2.5);
    ctx.fillStyle = app.shoesColor;
    ctx.fillRect(seatX + 3.5, -6.4 + lean * 0.4, 3, 2.8);
    ctx.fillRect(seatX + 3.5, 3.6 + lean * 0.4, 3, 2.8);
  }

  // Arms reaching forward onto turning handlebars
  const barSin = Math.sin(steer * 0.65) * 2.2;
  ctx.strokeStyle = '#0c0f14';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(seatX, -4.5 + lean * 0.7);
  ctx.lineTo(gripX - barSin, -gripY + lean * 0.3);
  ctx.moveTo(seatX, 4.5 + lean * 0.7);
  ctx.lineTo(gripX + barSin, gripY + lean * 0.3);
  ctx.stroke();

  ctx.strokeStyle = app.top === 'tank' ? app.skinColor : app.topColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(seatX, -4.5 + lean * 0.7);
  ctx.lineTo(gripX - barSin, -gripY + lean * 0.3);
  ctx.moveTo(seatX, 4.5 + lean * 0.7);
  ctx.lineTo(gripX + barSin, gripY + lean * 0.3);
  ctx.stroke();

  // Gloves / hands on grips
  ctx.fillStyle = app.skinColor;
  ctx.fillRect(gripX - barSin - 1.5, -gripY + lean * 0.3 - 1.5, 3, 3);
  ctx.fillRect(gripX + barSin - 1.5, gripY + lean * 0.3 - 1.5, 3, 3);

  // Backpack & leaning torso
  if (app.hasBackpack) {
    ctx.fillStyle = '#0c0f14';
    fillRoundBox(ctx, seatX - 7.5, -4.5 + lean * 0.7, 5, 9, 2);
    ctx.fillStyle = '#334155';
    fillRoundBox(ctx, seatX - 6.8, -3.8 + lean * 0.7, 3.8, 7.6, 1.5);
  }
  ctx.fillStyle = '#0c0f14';
  fillRoundBox(ctx, seatX - 4.5, -6 + lean * 0.8, 9.5, 12, 3.5);
  ctx.fillStyle = shadeHex(app.topColor, -20);
  fillRoundBox(ctx, seatX - 3.6, -5 + lean * 0.8, 7.8, 10, 2.8);
  ctx.fillStyle = app.topColor;
  fillRoundBox(ctx, seatX - 2.6, -4.5 + lean * 0.8, 6.2, 9, 2.2);

  // Head / Helmet / Hair upright in 2.5D world-projected offset above bike!
  const worldHeadX = seatX + 1.5;
  const worldHeadY = lean;
  ctx.save();
  ctx.translate(worldHeadX, worldHeadY);
  // Undo bike rotation briefly so head draws vertically upright in 2.5D oblique projection!
  ctx.rotate(-worldAngle);
  const hx = cos * 1.2;
  const hy = -9.5 - bounce * 0.3 + sin * 0.8;

  ctx.fillStyle = '#0c0f14';
  ctx.beginPath();
  ctx.arc(hx, hy, 5.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = app.skinColor;
  ctx.beginPath();
  ctx.arc(hx, hy, 4.7, 0, Math.PI * 2);
  ctx.fill();

  if (app.hat === 'helmet' || app.hat === 'cop_hat') {
    ctx.fillStyle = app.hat === 'cop_hat' ? '#1e3a8a' : app.hatColor;
    ctx.beginPath();
    ctx.arc(hx, hy - 0.5, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(hx - 2.5, hy - 4, 4, 1.8);
    // Visor / brim pointing toward riding direction
    if (sin > -0.65) {
      ctx.fillStyle = app.hat === 'helmet' ? '#38bdf8' : '#0f172a';
      ctx.fillRect(hx + cos * 1.5 - 3, hy + sin * 1.4 - 0.5, 6, 2.4);
    }
  } else {
    ctx.fillStyle = app.hairStyle === 'bald' ? app.skinColor : app.hairColor;
    ctx.fillRect(hx - 4.5, hy - 5, 9, sin < -0.5 ? 9 : 4);
    if (app.hat === 'cap' || app.hat === 'beanie' || app.hat === 'crown') {
      ctx.fillStyle = app.hat === 'crown' ? '#facc15' : app.hatColor;
      ctx.fillRect(hx - 4.5, hy - 5.8, 9, 4.2);
      if (app.hat === 'cap') {
        ctx.fillRect(hx + cos * 2.5 - 3.5, hy - 2.5 + sin * 1.4, 7, 2.2);
      }
    }
    if (sin > -0.5) {
      if (app.glasses !== 'none') {
        ctx.fillStyle = app.glasses === 'visor' ? '#38bdf8' : '#0f172a';
        ctx.fillRect(hx + cos * 2.2 - 3.5, hy - 0.8 + sin * 1.2, 7, 2.2);
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(hx + cos * 2.2 - 2.2, hy - 0.5 + sin * 1.2, 1.6, 1.6);
        ctx.fillRect(hx + cos * 2.2 + 0.8, hy - 0.5 + sin * 1.2, 1.6, 1.6);
      }
    }
  }
  ctx.restore();
}

export function drawVehicle(
  ctx: CanvasRenderingContext2D,
  v: Vehicle,
  time: number,
  nightAlpha: number,
  driver?: Actor,
  sunDx = 0.58,
  sunDy = 0.4
) {
  const l = v.length;
  const w = v.width;
  const moving = Math.abs(v.speed) > 12;
  const bounce = moving ? Math.sin(time * 26 + v.id) * 0.85 : Math.sin(time * 6 + v.id) * 0.2;
  const steer = v.steerAngle ?? 0;

  const isHeavy =
    v.type === 'swat_van' || v.type === 'armored_van' || v.type === 'firetruck' ||
    v.type === 'ambulance' || v.type === 'icecream' || v.type === 'garbage' || v.type === 'bus';
  const corner = isHeavy ? 4 : 6;
  const baseCol = v.destroyed ? '#3f3f46' : v.color;
  const darkCol = shadeHex(baseCol, -36);
  const topCol = shadeHex(baseCol, 22);
  const damaged = !v.destroyed && v.hp < v.maxHp * 0.55;
  const shOffX = sunDx * 5.5;
  const shOffY = sunDy * 5.5 + 2;

  // World-space Z-stacked extrusion helper: shifts each layer straight UP (-z) BEFORE rotation!
  const slice = (z: number, fn: () => void) => {
    ctx.save();
    ctx.translate(v.x, v.y + bounce - z);
    ctx.rotate(v.angle);
    fn();
    ctx.restore();
  };

  const drawTurningTire = (tx: number, ty: number, tw: number, th: number, ang: number) => {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(ang);
    ctx.fillStyle = '#090d12'; ctx.fillRect(-tw / 2, -th / 2, tw, th);
    ctx.fillStyle = '#475569'; ctx.fillRect(-tw / 2 + 2, -th / 2 + 1, tw - 4, th - 2);
    ctx.restore();
  };

  if (v.type === 'monkey') {
    const riderApp = resolveVehicleRider(v, driver);
    const hop = moving ? Math.abs(Math.sin(time * 18 + v.id)) * 4 : Math.sin(time * 4 + v.id) * 0.8;
    const armSwing = moving ? Math.sin(time * 18 + v.id) * 5 : 0;
    ctx.save();
    ctx.translate(v.x + shOffX * 0.6, v.y + shOffY * 0.6);
    ctx.rotate(v.angle);
    ctx.fillStyle = `rgba(0,0,0,${0.36 - nightAlpha * 0.1})`;
    fillRoundBox(ctx, -12, -9, 24, 18, 8);
    ctx.restore();
    slice(hop, () => {
      // Swinging curly tail
      ctx.strokeStyle = '#5c3a1a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.quadraticCurveTo(-20, Math.sin(time * 12 + v.id) * 6, -24, -Math.sin(time * 8) * 5);
      ctx.stroke();
      // Arms/legs
      ctx.fillStyle = baseCol;
      fillRoundBox(ctx, 2 + armSwing, -12, 10, 5, 2);
      fillRoundBox(ctx, 2 - armSwing, 7, 10, 5, 2);
      fillRoundBox(ctx, -10 - armSwing * 0.5, -11, 8, 5, 2);
      fillRoundBox(ctx, -10 + armSwing * 0.5, 6, 8, 5, 2);
      // Body
      ctx.fillStyle = '#2d1c0c';
      fillRoundBox(ctx, -12, -9, 24, 18, 7);
      ctx.fillStyle = baseCol;
      fillRoundBox(ctx, -10, -7, 20, 14, 6);
      // Head + ears + lighter face
      ctx.fillStyle = '#2d1c0c';
      fillRoundBox(ctx, 4, -8, 13, 16, 6);
      ctx.fillStyle = baseCol;
      fillRoundBox(ctx, 5, -11, 5, 4, 2);
      fillRoundBox(ctx, 5, 7, 5, 4, 2);
      fillRoundBox(ctx, 5, -7, 11, 14, 5);
      ctx.fillStyle = '#e7c6a5';
      fillRoundBox(ctx, 9, -5, 6, 10, 3);
      ctx.fillStyle = '#111';
      ctx.fillRect(12, -3, 2, 2);
      ctx.fillRect(12, 1, 2, 2);
    });
    if (riderApp && !v.destroyed) {
      slice(8 + hop, () => {
        ctx.fillStyle = '#090d12';
        fillRoundBox(ctx, -7, -6, 12, 12, 4);
        ctx.fillStyle = riderApp.topColor;
        fillRoundBox(ctx, -6, -5, 10, 10, 3);
        ctx.fillStyle = riderApp.skinColor;
        ctx.beginPath(); ctx.arc(-1, 0, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = riderApp.hat !== 'none' ? riderApp.hatColor : riderApp.hairColor;
        ctx.beginPath(); ctx.arc(-1, 0, 4.2, 0, Math.PI * 2); ctx.fill();
      });
    }
    return;
  }

  if (v.type === 'wheelchair') {
    const riderApp = resolveVehicleRider(v, driver);
    ctx.save();
    ctx.translate(v.x + shOffX * 0.7, v.y + shOffY * 0.7);
    ctx.rotate(v.angle);
    ctx.fillStyle = `rgba(0,0,0,${0.36 - nightAlpha * 0.1})`;
    fillRoundBox(ctx, -14, -12, 28, 24, 5);
    ctx.restore();
    slice(1, () => {
      // Big chrome wheels
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-10, -13, 18, 4); ctx.fillRect(-10, 9, 18, 4);
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-7, -12.5, 12, 2.5); ctx.fillRect(-7, 10, 12, 2.5);
      // Small front casters
      drawTurningTire(12, -9, 6, 3, steer * 0.6);
      drawTurningTire(12, 9, 6, 3, steer * 0.6);
      // Seat & frame
      ctx.fillStyle = '#cbd5e1'; fillRoundBox(ctx, -10, -10, 22, 20, 3);
      ctx.fillStyle = baseCol; fillRoundBox(ctx, -8, -8, 16, 16, 2);
      // Twin turbo rockets!
      ctx.fillStyle = '#334155'; ctx.fillRect(-15, -7, 7, 4); ctx.fillRect(-15, 3, 7, 4);
      if (moving && !v.destroyed) {
        const fl = 6 + Math.sin(time * 40) * 3;
        ctx.fillStyle = '#38bdf8'; ctx.fillRect(-15 - fl, -6.5, fl, 3); ctx.fillRect(-15 - fl, 3.5, fl, 3);
        ctx.fillStyle = '#fef08a'; ctx.fillRect(-15 - fl * 0.5, -6, fl * 0.5, 2); ctx.fillRect(-15 - fl * 0.5, 4, fl * 0.5, 2);
      }
    });
    if (riderApp && !v.destroyed) {
      slice(6, () => {
        ctx.fillStyle = riderApp.topColor; fillRoundBox(ctx, -5, -6, 10, 12, 3);
        ctx.fillStyle = riderApp.skinColor; ctx.beginPath(); ctx.arc(1, 0, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = riderApp.hat !== 'none' ? riderApp.hatColor : riderApp.hairColor;
        ctx.beginPath(); ctx.arc(1, 0, 4.1, 0, Math.PI * 2); ctx.fill();
      });
    }
    return;
  }

  if (v.type === 'hoverboard') {
    const riderApp = resolveVehicleRider(v, driver);
    const hover = 3 + Math.sin(time * 8 + v.id) * 1.6;
    ctx.save();
    ctx.translate(v.x + shOffX * 0.5, v.y + shOffY * 0.5 + 3);
    ctx.rotate(v.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    fillRoundBox(ctx, -16, -7, 32, 14, 7);
    ctx.restore();
    slice(hover, () => {
      ctx.drawImage(getGlowSprite(baseCol === '#ec4899' ? 'rgba(236,72,153,0.42)' : 'rgba(34,211,238,0.42)', 26), -26, -26);
      ctx.fillStyle = '#0f172a'; fillRoundBox(ctx, -17, -8, 34, 16, 8);
      ctx.fillStyle = baseCol; fillRoundBox(ctx, -15, -6, 30, 12, 6);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-10, -2, 20, 4);
    });
    if (riderApp && !v.destroyed) {
      slice(hover + 4, () => {
        ctx.fillStyle = riderApp.topColor; fillRoundBox(ctx, -5, -7, 10, 14, 3);
        ctx.fillStyle = riderApp.skinColor; ctx.beginPath(); ctx.arc(0, 0, 4.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = riderApp.hat !== 'none' ? riderApp.hatColor : riderApp.hairColor;
        ctx.beginPath(); ctx.arc(0, 0, 4.4, 0, Math.PI * 2); ctx.fill();
      });
    }
    return;
  }

  if (v.type === 'golfcart') {
    const riderApp = resolveVehicleRider(v, driver);
    ctx.save();
    ctx.translate(v.x + shOffX, v.y + shOffY);
    ctx.rotate(v.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    fillRoundBox(ctx, -l / 2, -w / 2, l, w, 5);
    ctx.restore();
    slice(0, () => {
      drawTurningTire(-l / 2 + 8, -w / 2 - 1, 9, 5, 0);
      drawTurningTire(-l / 2 + 8, w / 2 + 1, 9, 5, 0);
      drawTurningTire(l / 2 - 8, -w / 2 - 1, 9, 5, steer * 0.6);
      drawTurningTire(l / 2 - 8, w / 2 + 1, 9, 5, steer * 0.6);
    });
    slice(4, () => {
      ctx.fillStyle = '#1e293b'; fillRoundBox(ctx, -l / 2, -w / 2, l, w, 5);
      ctx.fillStyle = baseCol; fillRoundBox(ctx, -l / 2 + 2, -w / 2 + 2, l - 4, w - 4, 4);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(-10, -w / 2 + 4, 14, w - 8);
    });
    if (riderApp && !v.destroyed) {
      slice(7, () => {
        ctx.fillStyle = riderApp.topColor; fillRoundBox(ctx, -4, -6, 9, 10, 3);
        ctx.fillStyle = riderApp.skinColor; ctx.beginPath(); ctx.arc(1, -1, 4.2, 0, Math.PI * 2); ctx.fill();
      });
    }
    slice(11, () => {
      ctx.fillStyle = '#fefce8'; fillRoundBox(ctx, -l / 2 + 3, -w / 2 + 2, l - 12, w - 4, 4);
      ctx.fillStyle = '#ca8a04'; ctx.fillRect(-l / 2 + 5, -w / 2 + 4, l - 16, 2);
    });
    return;
  }

  if (v.type === 'tank') {
    ctx.save();
    ctx.translate(v.x + shOffX * 1.1, v.y + shOffY * 1.1);
    ctx.rotate(v.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    fillRoundBox(ctx, -l / 2, -w / 2, l, w, 4);
    ctx.restore();
    slice(0, () => {
      // Heavy treads
      ctx.fillStyle = '#111827';
      ctx.fillRect(-l / 2, -w / 2 - 2, l, 9);
      ctx.fillRect(-l / 2, w / 2 - 7, l, 9);
      ctx.fillStyle = '#374151';
      for (let i = -l / 2 + 4; i < l / 2 - 4; i += 8) {
        ctx.fillRect(i, -w / 2 - 1, 3, 7);
        ctx.fillRect(i, w / 2 - 6, 3, 7);
      }
    });
    slice(4, () => {
      ctx.fillStyle = '#090d12'; fillRoundBox(ctx, -l / 2 + 2, -w / 2 + 5, l - 4, w - 10, 4);
      ctx.fillStyle = baseCol; fillRoundBox(ctx, -l / 2 + 4, -w / 2 + 7, l - 8, w - 14, 3);
      ctx.fillStyle = topCol; ctx.fillRect(l / 2 - 18, -w / 2 + 9, 10, w - 18);
    });
    slice(10, () => {
      // Turret + long barrel
      ctx.fillStyle = '#090d12'; fillRoundBox(ctx, -14, -12, 26, 24, 6);
      ctx.fillStyle = darkCol; fillRoundBox(ctx, -12, -10, 22, 20, 5);
      ctx.fillStyle = '#1f2937'; ctx.fillRect(8, -3, 30, 6);
      ctx.fillStyle = '#9ca3af'; ctx.fillRect(34, -4, 5, 8);
      ctx.fillStyle = '#facc15'; ctx.fillRect(-4, -3, 6, 6);
    });
    return;
  }

  if (v.type === 'monster') {
    ctx.save();
    ctx.translate(v.x + shOffX * 1.15, v.y + shOffY * 1.15);
    ctx.rotate(v.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    fillRoundBox(ctx, -l / 2, -w / 2, l, w, 6);
    ctx.restore();
    slice(0, () => {
      // Giant knobby tires!
      drawTurningTire(-l / 2 + 12, -w / 2 - 3, 20, 11, 0);
      drawTurningTire(-l / 2 + 12, w / 2 + 3, 20, 11, 0);
      drawTurningTire(l / 2 - 12, -w / 2 - 3, 20, 11, steer * 0.55);
      drawTurningTire(l / 2 - 12, w / 2 + 3, 20, 11, steer * 0.55);
    });
    slice(6, () => {
      ctx.fillStyle = '#090d12'; fillRoundBox(ctx, -l / 2 + 4, -w / 2 + 6, l - 8, w - 12, 6);
      ctx.fillStyle = baseCol; fillRoundBox(ctx, -l / 2 + 6, -w / 2 + 8, l - 12, w - 16, 5);
      // Racing stripes + roll cage
      ctx.fillStyle = '#fef08a'; ctx.fillRect(-l / 2 + 8, -4, l - 16, 8);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-8, -w / 2 + 10, 16, w - 20);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(10, -w / 2 + 11, 7, w - 22);
      // Bullbar
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(l / 2 - 4, -w / 2 + 8, 5, w - 16);
    });
    return;
  }

  if (v.type === 'bike') {
    const lean = Math.max(-1, Math.min(1, steer * 2.2)) * Math.min(1, Math.abs(v.speed) / 210) * 3.2;
    const riderApp = resolveVehicleRider(v, driver);
    ctx.save();
    ctx.translate(v.x + shOffX, v.y + shOffY);
    ctx.rotate(v.angle);
    ctx.fillStyle = `rgba(0,0,0,${0.4 - nightAlpha * 0.14})`;
    fillRoundBox(ctx, -l / 2, -w / 2, l, w, 4);
    ctx.restore();

    slice(0, () => {
      drawTurningTire(-l / 2 + 4, 0, 10, 6.5, 0);
      drawTurningTire(l / 2 - 5, 0, 10, 6.5, steer * 0.7);
    });
    slice(3, () => {
      // Chrome twin exhaust & chassis
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(-l / 2 + 1, -w / 2 + 1.5, 11, 2);
      ctx.fillStyle = '#090d12'; fillRoundBox(ctx, -l / 2 + 3, -w / 2 + 1 + lean * 0.25, l - 6, w - 2, 4);
      ctx.fillStyle = baseCol; fillRoundBox(ctx, -l / 2 + 4, -w / 2 + 2 + lean * 0.25, l - 8, w - 4, 3);
    });
    slice(6, () => {
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(l / 2 - 11, -w / 2 - 2 + lean * 0.35, 3, w + 4);
      ctx.fillStyle = '#111827'; ctx.fillRect(-7, -3.5 + lean * 0.3, 9, 7);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(l / 2 - 10, -2.5 + lean * 0.35, 3, 5);
      // Single motorcycle headlight & brake taillight
      if (!v.destroyed) {
        ctx.fillStyle = '#fef08a'; ctx.fillRect(l / 2 - 2, -2 + lean * 0.35, 2.5, 4);
        const braking = Boolean(v.braking || v.speed < -5);
        ctx.fillStyle = braking ? '#ff4444' : '#991b1b';
        ctx.fillRect(-l / 2, -2 + lean * 0.25, 2, 4);
        if (braking) ctx.drawImage(getGlowSprite('rgba(239, 68, 68, 0.34)', 14), -l / 2 - 14, -14);
      }
    });
    if (riderApp && !v.destroyed) {
      slice(7, () => {
        drawSeatedBikeRider(ctx, riderApp, l, w, steer, lean, v.angle, bounce, true);
      });
    }
    return;
  }

  if (v.type === 'tuktuk') {
    const riderApp = resolveVehicleRider(v, driver);
    ctx.save();
    ctx.translate(v.x + shOffX, v.y + shOffY);
    ctx.rotate(v.angle);
    ctx.fillStyle = `rgba(0,0,0,${0.4 - nightAlpha * 0.14})`;
    fillRoundBox(ctx, -l / 2, -w / 2, l, w, 5);
    ctx.restore();

    slice(0, () => {
      drawTurningTire(-l / 2 + 6, -w / 2 - 1, 9, 4, 0);
      drawTurningTire(-l / 2 + 6, w / 2 + 1, 9, 4, 0);
      drawTurningTire(l / 2 - 5, 0, 9, 4.5, steer);
    });
    slice(3, () => {
      ctx.fillStyle = '#0b0f14'; fillRoundBox(ctx, -l / 2 - 1.5, -w / 2 - 1.5, l + 3, w + 3, 6);
      ctx.fillStyle = darkCol; fillRoundBox(ctx, -l / 2, -w / 2, l, w, 5);
    });
    slice(7, () => {
      ctx.fillStyle = baseCol; fillRoundBox(ctx, -l / 2, -w / 2, l, w, 5);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(6, -w / 2 + 4, 5, w - 8);
      if (!v.destroyed) {
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(l / 2 - 1, 0, 3, 0, Math.PI * 2); ctx.fill();
        const braking = Boolean(v.braking || v.speed < -5);
        ctx.fillStyle = braking ? '#ff4444' : '#991b1b';
        ctx.fillRect(-l / 2 - 1, -w / 2 + 3, 2, 4);
        ctx.fillRect(-l / 2 - 1, w / 2 - 7, 2, 4);
      }
    });
    if (riderApp && !v.destroyed) {
      slice(8, () => {
        drawSeatedBikeRider(ctx, riderApp, l, w, steer, 0, v.angle, bounce, false);
      });
    }
    slice(11.5, () => {
      ctx.fillStyle = '#f8fafc'; fillRoundBox(ctx, -l / 2 + 2, -w / 2 + 2, l * 0.56, w - 4, 3);
      ctx.fillStyle = baseCol;
      ctx.fillRect(-l / 2 + 4, -w / 2 + 2, l * 0.5, 3);
      ctx.fillRect(-l / 2 + 4, w / 2 - 5, l * 0.5, 3);
    });
    return;
  }

  // Z=0: Dynamic sun shadow + optional neon underglow + 4 turning wheels
  ctx.save();
  ctx.translate(v.x + shOffX, v.y + shOffY);
  ctx.rotate(v.angle);
  ctx.fillStyle = `rgba(0,0,0,${0.44 - nightAlpha * 0.14})`;
  fillRoundBox(ctx, -l / 2, -w / 2, l + 1, w + 1, corner);
  ctx.restore();

  if (v.underglow && !v.destroyed) {
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(v.angle);
    ctx.globalAlpha = 0.28 + nightAlpha * 0.55;
    const gsz = Math.round(l * 0.86);
    const glow = getGlowSprite(v.underglow, gsz);
    ctx.drawImage(glow, -gsz * 0.65, -w * 0.85, gsz * 1.3, w * 1.7);
    ctx.restore();
  }

  slice(0, () => {
    const wheelOff = l / 2 - 11;
    drawTurningTire(-wheelOff, -w / 2 - 1, 11, 4.5, 0);
    drawTurningTire(-wheelOff, w / 2 + 1, 11, 4.5, 0);
    drawTurningTire(wheelOff, -w / 2 - 1, 11, 4.5, steer);
    drawTurningTire(wheelOff, w / 2 + 1, 11, 4.5, steer);
  });

  // Z=2: Lower chassis skirt & chrome bumpers
  slice(2, () => {
    ctx.fillStyle = '#0b0f14';
    fillRoundBox(ctx, -l / 2 - 1.5, -w / 2 - 1.5, l + 3, w + 3, corner + 1);
    ctx.fillStyle = '#1e293b';
    fillRoundBox(ctx, -l / 2, -w / 2, l, w, corner);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(l / 2 - 2.5, -w / 2 + 3, 2.5, w - 6);
    ctx.fillRect(-l / 2, -w / 2 + 3, 2.5, w - 6);
  });

  // Z=4.5: Shaded lower door body + headlights + taillights (volumetric cones handled by engine lighting shader!)
  slice(4.5, () => {
    ctx.fillStyle = '#0b0f14';
    ctx.fillRect(6, -w / 2 - 3, 4, 3);
    ctx.fillRect(6, w / 2, 4, 3);
    fillRoundBox(ctx, -l / 2 - 1, -w / 2 - 1, l + 2, w + 2, corner);
    ctx.fillStyle = darkCol;
    fillRoundBox(ctx, -l / 2, -w / 2, l, w, corner);
    // Headlights & brake lights
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(l / 2 - 2.5, -w / 2 + 3.5, 3, 5);
    ctx.fillRect(l / 2 - 2.5, w / 2 - 8.5, 3, 5);
    const braking = Boolean(v.braking || v.speed < -5);
    ctx.fillStyle = braking ? '#ff4444' : '#991b1b';
    ctx.fillRect(-l / 2 - 1, -w / 2 + 3.5, 2.5, 5);
    ctx.fillRect(-l / 2 - 1, w / 2 - 8.5, 2.5, 5);
    if (braking && !v.destroyed) {
      ctx.drawImage(getGlowSprite('rgba(239, 68, 68, 0.35)', 16), -l / 2 - 16, -16);
    }
  });

  // Z=7: Upper beltline body shell + trim + hood detail
  slice(7, () => {
    ctx.fillStyle = baseCol;
    fillRoundBox(ctx, -l / 2 + 0.5, -w / 2 + 0.5, l - 1, w - 1, Math.max(2, corner - 1));
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(-l / 2 + 3, -w / 2 + 1.5, l - 6, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(l / 2 - 14, -w / 2 + 4, 1, w - 8);
    if (v.type === 'truck') {
      ctx.fillStyle = '#18181b';
      fillRoundBox(ctx, -l / 2 + 2.5, -w / 2 + 3, l * 0.45, w - 6, 2);
    } else if (v.type === 'muscle') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-l / 2 + 2, -4, l - 4, 2.5);
      ctx.fillRect(-l / 2 + 2, 1.5, l - 4, 2.5);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(l / 2 - 11, -3, 5, 6);
    } else if (v.type === 'cop') {
      ctx.fillStyle = '#f8fafc';
      fillRoundBox(ctx, -12, -w / 2 + 1, 21, w - 2, 2);
    }
  });

  // Z=9.5: Cabin windshield & wrap-around glass
  slice(9.5, () => {
    if (v.type === 'bus' || v.type === 'garbage') {
      ctx.fillStyle = '#0f172a';
      fillRoundBox(ctx, l / 2 - 12, -w / 2 + 2, 10, w - 4, 2);
      ctx.fillStyle = '#38bdf8';
      fillRoundBox(ctx, l / 2 - 10.5, -w / 2 + 3.5, 7, w - 7, 1.5);
    } else {
      ctx.fillStyle = '#0f172a';
      fillRoundBox(ctx, 2, -w / 2 + 3, 12, w - 6, 2);
      fillRoundBox(ctx, -16, -w / 2 + 3, 9, w - 6, 2);
      ctx.fillStyle = '#38bdf8';
      fillRoundBox(ctx, 3.5, -w / 2 + 4.5, 9, w - 9, 1.5);
      fillRoundBox(ctx, -14.5, -w / 2 + 4.5, 6, w - 9, 1.5);
      ctx.fillStyle = 'rgba(224,242,254,0.82)';
      ctx.fillRect(5, -w / 2 + 5.5, 3, w - 13);
      ctx.fillRect(-13, -w / 2 + 5.5, 2, w - 13);
    }
  });

  // Z=11.5: Roof Deck, Emergency Lightbars, Ladders, Scooters, Damage Crumple
  slice(11.5, () => {
    if (v.type === 'bus') {
      ctx.fillStyle = topCol; fillRoundBox(ctx, -l / 2 + 2, -w / 2 + 2, l - 12, w - 4, 3);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(-l / 2 + 5, -w / 2 + 4, l - 18, w - 8);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(-16, -6, 12, 12); ctx.fillRect(6, -6, 12, 12);
    } else if (v.type === 'garbage') {
      ctx.fillStyle = topCol; fillRoundBox(ctx, -l / 2 + 1, -w / 2 + 1.5, l - 16, w - 3, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let rx = -l / 2 + 9; rx < l / 2 - 20; rx += 8) ctx.fillRect(rx, -w / 2 + 3, 2, w - 6);
      ctx.fillStyle = '#cbd5e1'; fillRoundBox(ctx, l / 2 - 16, -w / 2 + 2, 14, w - 4, 2);
      ctx.fillStyle = '#facc15'; ctx.fillRect(-l / 2 + 3, -w / 2 + 3, 4, w - 6);
    } else if (v.type === 'swat_van' || v.type === 'armored_van') {
      ctx.fillStyle = '#0f172a'; fillRoundBox(ctx, -l / 2 + 3, -w / 2 + 3, l - 17, w - 6, 2);
      ctx.fillStyle = v.type === 'armored_van' ? '#cbd5e1' : '#334155';
      fillRoundBox(ctx, -l / 2 + 4.5, -w / 2 + 4.5, l - 20, w - 9, 1.5);
      if (v.type === 'swat_van') {
        const flash = Math.sin(time * 16 + v.sirenPhase) > 0;
        ctx.fillStyle = flash ? '#ef4444' : '#3b82f6'; ctx.fillRect(-1, -7, 4, 6);
        ctx.fillStyle = flash ? '#3b82f6' : '#ef4444'; ctx.fillRect(-1, 1, 4, 6);
        ctx.drawImage(getGlowSprite(flash ? 'rgba(59,130,246,0.36)' : 'rgba(239,68,68,0.36)', 28), -28, -28);
      } else {
        ctx.fillStyle = '#16a34a'; ctx.fillRect(-l / 2 + 9, -4.5, 11, 9);
      }
    } else if (v.type === 'firetruck') {
      ctx.fillStyle = topCol; fillRoundBox(ctx, -l / 2 + 2, -w / 2 + 2, l - 15, w - 4, 2);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(-l / 2 + 5, -w / 2 + 2.5, l - 22, 2.5); ctx.fillRect(-l / 2 + 5, w / 2 - 5, l - 22, 2.5);
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-l / 2 + 8, -4.5, l - 26, 9);
      ctx.fillStyle = '#334155';
      for (let lx = -l / 2 + 12; lx < l / 2 - 20; lx += 5.5) ctx.fillRect(lx, -3.5, 2, 7);
      const flash = Math.sin(time * 15 + v.sirenPhase) > 0;
      ctx.drawImage(getGlowSprite(flash ? 'rgba(239,68,68,0.4)' : 'rgba(254,240,138,0.32)', 30), -30, -30);
    } else if (v.type === 'ambulance') {
      ctx.fillStyle = '#f8fafc'; fillRoundBox(ctx, -l / 2 + 2, -w / 2 + 2.5, l - 15, w - 5, 2);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(-10, -3, 12, 6); ctx.fillRect(-7, -6, 6, 12);
      const flash = Math.sin(time * 14 + v.sirenPhase) > 0;
      ctx.drawImage(getGlowSprite(flash ? 'rgba(239,68,68,0.34)' : 'rgba(59,130,246,0.3)', 26), -26, -26);
    } else if (v.type === 'icecream') {
      ctx.fillStyle = '#f472b6'; fillRoundBox(ctx, -l / 2 + 4, -w / 2 + 3.5, l - 18, w - 7, 2);
      ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(-6, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ec4899'; ctx.beginPath(); ctx.arc(-6, 0, 3.5, 0, Math.PI * 2); ctx.fill();
    } else {
      // Standard coupe / sedan / taxi / cop roof deck
      ctx.fillStyle = v.type === 'cop' ? '#f8fafc' : topCol;
      fillRoundBox(ctx, -10, -w / 2 + 3.5, 16, w - 7, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(-8, -w / 2 + 4.5, 12, 2);
      if (v.type === 'taxi') {
        ctx.fillStyle = '#0f172a'; fillRoundBox(ctx, -5, -4.5, 9, 9, 2);
        ctx.fillStyle = '#fef08a'; ctx.fillRect(-3.5, -3, 6, 6);
      } else if (v.type === 'cop') {
        const flash = Math.sin(time * 16 + v.sirenPhase) > 0;
        ctx.fillStyle = '#0f172a'; ctx.fillRect(-3, -8.5, 6, 17);
        ctx.fillStyle = flash ? '#ef4444' : '#3b82f6'; ctx.fillRect(-2, -7.5, 4, 6.5);
        ctx.fillStyle = flash ? '#3b82f6' : '#ef4444'; ctx.fillRect(-2, 1, 4, 6.5);
        ctx.drawImage(getGlowSprite(flash ? 'rgba(239,68,68,0.36)' : 'rgba(59,130,246,0.34)', 28), -28, -28);
      }
    }

    if (v.destroyed || damaged) {
      ctx.fillStyle = v.destroyed ? 'rgba(15,15,20,0.65)' : 'rgba(15,15,20,0.35)';
      ctx.fillRect(4, -w / 2 + 4, 8, w - 8);
      ctx.strokeStyle = '#18181b'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(4, 2); ctx.lineTo(10, -3); ctx.stroke();
    }
  });
}

export function drawPickup(ctx: CanvasRenderingContext2D, p: Pickup, time: number) {
  const bob = Math.sin(time * 4 + p.bobPhase) * 2.5;
  ctx.save();
  ctx.translate(p.x, p.y + bob);

  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 7 - bob, 8, 3.5, 0, 0, Math.PI * 2); ctx.fill();

  const colors: Record<Pickup['kind'], string> = {
    cash: '#22c55e', scrap: '#94a3b8', medkit: '#f8fafc', ammo: '#f59e0b',
    grenade: '#4d7c0f', armor: '#38bdf8', soda: '#f43f5e', weapon: '#a855f7',
  };
  ctx.fillStyle = colors[p.kind]; ctx.fillRect(-7, -6, 14, 12);
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5; ctx.strokeRect(-7, -6, 14, 12);

  if (p.kind === 'medkit') {
    ctx.fillStyle = '#ef4444'; ctx.fillRect(-2, -4, 4, 8); ctx.fillRect(-4, -2, 8, 4);
  } else if (p.kind === 'cash') {
    ctx.fillStyle = '#064e3b'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 1);
  }

  ctx.restore();
}

export function drawMeleeChargePreview(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  chargeRatio: number,
  range: number
) {
  if (chargeRatio <= 0.05) return;
  const isPowered = chargeRatio >= 0.22;
  const isMax = chargeRatio >= 0.85;
  const col = isMax ? '#ef4444' : isPowered ? '#f97316' : '#facc15';
  const lungeDist = isPowered ? 28 + chargeRatio * 56 : range * 0.6;
  const ex = x + Math.cos(angle) * lungeDist;
  const ey = y + Math.sin(angle) * lungeDist;

  ctx.save();
  // Ground ring filling clockwise around character feet
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y + 6, 15 + chargeRatio * 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, chargeRatio));
  ctx.stroke();

  // Trajectory lunge dash arrow + strike impact zone
  ctx.strokeStyle = col;
  ctx.globalAlpha = 0.82;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = col;
  ctx.globalAlpha = 0.22 + chargeRatio * 0.24;
  ctx.beginPath();
  ctx.arc(ex, ey, isPowered ? 16 : 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.moveTo(ex + Math.cos(angle) * 7, ey + Math.sin(angle) * 7);
  ctx.lineTo(ex + Math.cos(angle + 2.3) * 7, ey + Math.sin(angle + 2.3) * 7);
  ctx.lineTo(ex + Math.cos(angle - 2.3) * 7, ey + Math.sin(angle - 2.3) * 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawAimPreview(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  range: number,
  spread: number,
  activeColor = 'rgba(250,204,21,0.55)'
) {
  ctx.save();
  ctx.strokeStyle = activeColor; ctx.lineWidth = 2; ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(angle) * range, y + Math.sin(angle) * range); ctx.stroke();

  if (spread > 0.1) {
    ctx.strokeStyle = 'rgba(250,204,21,0.28)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(angle - spread / 2) * range * 0.85, y + Math.sin(angle - spread / 2) * range * 0.85);
    ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(angle + spread / 2) * range * 0.85, y + Math.sin(angle + spread / 2) * range * 0.85);
    ctx.stroke();
  }

  ctx.setLineDash([]);
  const rx = x + Math.cos(angle) * Math.min(range, 210);
  const ry = y + Math.sin(angle) * Math.min(range, 210);
  ctx.strokeStyle = activeColor;
  ctx.beginPath(); ctx.arc(rx, ry, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

export function drawAnimal(ctx: CanvasRenderingContext2D, a: Animal, time: number) {
  const moving = a.state !== 'idle';
  const phase = moving ? a.hopPhase : time * 2.5;
  const stride = moving ? Math.sin(phase) * 3.4 : 0;
  const hop = moving ? Math.abs(Math.sin(phase)) * (a.species === 'pigeon' ? 4.5 : 2.5) : 0;
  const cos = Math.cos(a.angle);
  const sin = Math.sin(a.angle);
  const dir = facingFromAngle(a.angle);
  const faceLeft = cos < -0.05;
  const flash = a.hurtTimer > 0;
  // Oblique 3/4 depth foreshortening when moving diagonally/vertically
  const depthTilt = Math.abs(sin) * 0.34;
  const depthShiftY = sin * 2.2;

  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(a.x, a.y + 4, (a.species === 'deer' ? 12 : a.species === 'pigeon' ? 6 : 9) * (1 - depthTilt * 0.35), 4.0, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(a.x, a.y - hop);
  if (dir === 'w' || dir === 'nw' || dir === 'sw' || (Math.abs(cos) <= 0.15 && faceLeft)) ctx.scale(-1, 1);
  ctx.scale(1 - depthTilt * 0.25, 1);

  if (a.species === 'dog') {
    const wag = Math.sin(time * 13 + a.id) * 3;
    ctx.strokeStyle = '#0c0f14'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-7, -5 - depthShiftY * 0.4); ctx.lineTo(-12, -9 + wag); ctx.stroke();
    ctx.strokeStyle = flash ? '#fff' : '#b45309'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-7, -5 - depthShiftY * 0.4); ctx.lineTo(-12, -9 + wag); ctx.stroke();
    ctx.fillStyle = '#0c0f14'; ctx.fillRect(-7 - stride * 0.5, -1, 3.5, 6); ctx.fillRect(3 + stride * 0.5, -1, 3.5, 6);
    ctx.fillStyle = flash ? '#fff' : '#d97706'; ctx.fillRect(-6 - stride * 0.5, -1, 2.5, 5); ctx.fillRect(4 + stride * 0.5, -1, 2.5, 5);
    ctx.fillStyle = '#0c0f14'; fillRoundBox(ctx, -9, -10, 17, 10, 4);
    ctx.fillStyle = flash ? '#fff' : '#b45309'; fillRoundBox(ctx, -8, -5, 15, 4, 2);
    ctx.fillStyle = flash ? '#fff' : '#d97706'; fillRoundBox(ctx, -8, -9, 15, 6, 3);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(4, -9, 2.5, 7);
    ctx.fillStyle = '#0c0f14'; fillRoundBox(ctx, 3, -15 + depthShiftY * 0.4, 10, 9, 3);
    ctx.fillStyle = flash ? '#fff' : '#f59e0b'; fillRoundBox(ctx, 4, -14 + depthShiftY * 0.4, 8, 7, 2.5);
    ctx.fillStyle = '#78350f'; ctx.fillRect(4, -12 + depthShiftY * 0.4, 3, 5);
    if (sin > -0.6) { ctx.fillStyle = '#0f172a'; ctx.fillRect(10, -11 + depthShiftY * 0.4, 2.5, 2); ctx.fillRect(8, -13 + depthShiftY * 0.4, 1.5, 1.5); }
  } else if (a.species === 'cat') {
    const swish = Math.sin(time * 6 + a.id) * 3.5;
    ctx.strokeStyle = '#0c0f14'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(-6, -4); ctx.quadraticCurveTo(-12, -10 + swish, -10, -14 + swish); ctx.stroke();
    ctx.strokeStyle = flash ? '#fff' : '#fb923c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-6, -4); ctx.quadraticCurveTo(-12, -10 + swish, -10, -14 + swish); ctx.stroke();
    ctx.fillStyle = flash ? '#fff' : '#f97316'; ctx.fillRect(-5 - stride * 0.4, -1, 2.5, 5); ctx.fillRect(3 + stride * 0.4, -1, 2.5, 5);
    ctx.fillStyle = '#0c0f14'; fillRoundBox(ctx, -7, -8, 13, 8, 3.5);
    ctx.fillStyle = flash ? '#fff' : '#ea580c'; fillRoundBox(ctx, -6, -5, 11, 4, 2);
    ctx.fillStyle = flash ? '#fff' : '#fb923c'; fillRoundBox(ctx, -6, -8, 11, 5, 2.5);
    ctx.fillStyle = '#0c0f14'; fillRoundBox(ctx, 2, -13 + depthShiftY * 0.35, 8, 7, 2.5);
    ctx.fillStyle = flash ? '#fff' : '#fdba74'; fillRoundBox(ctx, 3, -12 + depthShiftY * 0.35, 6, 5, 2);
    ctx.fillStyle = '#ea580c'; ctx.fillRect(3, -15 + depthShiftY * 0.35, 2, 3); ctx.fillRect(7, -15 + depthShiftY * 0.35, 2, 3);
    if (sin > -0.6) { ctx.fillStyle = '#0f172a'; ctx.fillRect(7, -10 + depthShiftY * 0.35, 1.5, 1.5); }
  } else if (a.species === 'deer') {
    ctx.fillStyle = flash ? '#fff' : '#78350f';
    ctx.fillRect(-8 - stride * 0.65, -2, 3, 8); ctx.fillRect(-4 + stride * 0.5, -2, 3, 8);
    ctx.fillRect(4 + stride * 0.65, -2, 3, 8); ctx.fillRect(7 - stride * 0.5, -2, 3, 8);
    ctx.fillStyle = '#0c0f14'; fillRoundBox(ctx, -10, -12, 20, 11, 4);
    ctx.fillStyle = flash ? '#fff' : '#78350f'; fillRoundBox(ctx, -9, -7, 18, 5, 2.5);
    ctx.fillStyle = flash ? '#fff' : '#a16207'; fillRoundBox(ctx, -9, -11, 18, 6, 3);
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(-4, -9, 2, 2); ctx.fillRect(1, -10, 2, 2); ctx.fillRect(-11, -9, 3, 4);
    ctx.fillStyle = flash ? '#fff' : '#b45309'; ctx.fillRect(5, -19 + depthShiftY * 0.4, 5, 9); fillRoundBox(ctx, 6, -22 + depthShiftY * 0.4, 9, 6, 2.5);
    ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(7, -22 + depthShiftY * 0.4); ctx.lineTo(4, -27 + depthShiftY * 0.4); ctx.moveTo(8, -22 + depthShiftY * 0.4); ctx.lineTo(10, -27 + depthShiftY * 0.4); ctx.stroke();
    if (sin > -0.6) { ctx.fillStyle = '#0f172a'; ctx.fillRect(12, -20 + depthShiftY * 0.4, 2, 2); }
  } else if (a.species === 'monkey') {
    const tailCurl = Math.sin(time * 7 + a.id) * 3;
    ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-6, -5); ctx.bezierCurveTo(-14, -6, -15, -16 + tailCurl, -10, -17 + tailCurl); ctx.stroke();
    ctx.fillStyle = flash ? '#fff' : '#78350f'; ctx.fillRect(-5 - stride * 0.5, -2, 3, 6); ctx.fillRect(3 + stride * 0.5, -2, 3, 6);
    ctx.fillStyle = '#0c0f14'; fillRoundBox(ctx, -7, -11, 13, 10, 4);
    ctx.fillStyle = flash ? '#fff' : '#92400e'; fillRoundBox(ctx, -6, -10, 11, 8, 3);
    ctx.fillStyle = '#f1c27d'; ctx.fillRect(-2, -9, 5, 5);
    ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(4, -14 + depthShiftY * 0.35, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f1c27d'; ctx.fillRect(4, -15 + depthShiftY * 0.35, 5, 4);
    if (sin > -0.6) { ctx.fillStyle = '#0f172a'; ctx.fillRect(6, -14 + depthShiftY * 0.35, 1.5, 1.5); }
  } else {
    const peck = moving ? 0 : Math.max(0, Math.sin(time * 8 + a.id * 3)) * 2.5;
    const flap = moving ? Math.sin(time * 24 + a.id) * 5 : 0;
    ctx.fillStyle = '#f97316'; ctx.fillRect(-1 - stride * 0.25, -1, 1.5, 3); ctx.fillRect(2 + stride * 0.25, -1, 1.5, 3);
    ctx.fillStyle = '#0c0f14'; ctx.beginPath(); ctx.ellipse(0, -4, 6.5, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#94a3b8'; ctx.beginPath(); ctx.ellipse(0, -4, 5.5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.ellipse(-1, -5 - Math.abs(flap) * 0.6, 4.5, 2.2, -flap * 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.arc(4, -7 + peck + depthShiftY * 0.25, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#facc15'; ctx.fillRect(6.5, -7 + peck + depthShiftY * 0.25, 2.5, 1.5);
  }

  ctx.restore();
}

export function drawCorpse(ctx: CanvasRenderingContext2D, c: Corpse) {
  ctx.save();
  ctx.translate(c.x, c.y);

  ctx.fillStyle = 'rgba(127, 29, 29, 0.72)';
  ctx.beginPath(); ctx.ellipse(2, 2, c.bloodRadius, c.bloodRadius * 0.65, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(185, 28, 28, 0.58)';
  ctx.beginPath(); ctx.ellipse(-2, 1, c.bloodRadius * 0.58, c.bloodRadius * 0.42, -0.2, 0, Math.PI * 2); ctx.fill();

  if (c.isAnimal) {
    ctx.rotate(c.angle + Math.PI / 2);
    ctx.fillStyle = '#5c4033';
    ctx.beginPath(); ctx.ellipse(0, 0, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }

  ctx.rotate(c.angle);
  ctx.fillStyle = '#0f1419'; ctx.fillRect(-13, -6, 26, 12);
  ctx.fillStyle = '#1e293b'; ctx.fillRect(-12, -4, 9, 8);
  ctx.fillStyle = c.shirtColor; ctx.fillRect(-3, -5, 10, 10);
  ctx.fillStyle = c.skinColor; ctx.beginPath(); ctx.arc(10, 0, 4.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.hairColor; ctx.fillRect(7, -4.5, 4, 9);
  ctx.restore();
}
