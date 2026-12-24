import { TILE_SIZE } from './constants';
import { ATLAS } from './spriteAtlas';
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

// Cached procedural ground stamps & glow sprites for 60 FPS on Android WebView
const stampCache = new Map<string, HTMLCanvasElement>();
const glowCache = new Map<string, HTMLCanvasElement>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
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

function getGroundStamp(ground: GroundType, variant: number): HTMLCanvasElement {
  const key = `${ground}_${variant}`;
  const cached = stampCache.get(key);
  if (cached) return cached;

  const s = TILE_SIZE;
  const [c, ctx] = makeCanvas(s, s);
  const v = variant % 4;

  if (ground === 'grass' || ground === 'grass_flower') {
    ctx.fillStyle = v === 0 ? '#4d8f40' : v === 1 ? '#47863b' : v === 2 ? '#519444' : '#4a8b3e';
    ctx.fillRect(0, 0, s, s);
    // Multi-tone organic grass blades
    ctx.fillStyle = '#62a851';
    ctx.fillRect((v * 7 + 2) % 24, (v * 5 + 3) % 24, 3, 2);
    ctx.fillRect((v * 11 + 9) % 26, (v * 9 + 7) % 26, 4, 2);
    ctx.fillRect((v * 13 + 15) % 27, (v * 3 + 19) % 27, 2, 3);
    ctx.fillStyle = '#386e2e';
    ctx.fillRect((v * 5 + 4) % 26, (v * 13 + 5) % 26, 3, 2);
    ctx.fillRect((v * 9 + 18) % 27, (v * 7 + 14) % 27, 2, 2);
    // Tiny sunlight fleck
    if (v === 2) {
      ctx.fillStyle = 'rgba(254, 249, 195, 0.14)';
      ctx.fillRect(8, 8, 8, 6);
    }
    if (ground === 'grass_flower') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(7 + v * 3, 10 + v * 2, 3, 2);
      ctx.fillStyle = v % 2 === 0 ? '#fde047' : '#f472b6';
      ctx.fillRect(6 + v * 3, 8 + v * 2, 3, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(7 + v * 3, 9 + v * 2, 1, 1);
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(22 - v * 2, 20 - v, 3, 3);
    }
  } else if (ground === 'dirt') {
    ctx.fillStyle = v % 2 === 0 ? '#8d6e4e' : '#846648';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#6f5339';
    ctx.fillRect((v * 6 + 3) % 26, (v * 11) % 26, 4, 2);
    ctx.fillRect((v * 13 + 10) % 27, (v * 5 + 14) % 27, 3, 2);
    ctx.fillStyle = '#ad8c68';
    ctx.fillRect((v * 9 + 5) % 26, (v * 7 + 10) % 26, 3, 2);
    ctx.fillStyle = '#c4a482';
    ctx.fillRect((v * 4 + 12) % 28, (v * 8 + 4) % 28, 2, 1);
  } else if (ground === 'sand') {
    ctx.fillStyle = v % 2 === 0 ? '#e6cb8e' : '#dfc283';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#cda664';
    ctx.fillRect(3 + v * 4, 9, 8, 2);
    ctx.fillRect(14 - v * 2, 23, 7, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(5 + v * 4, 8, 5, 1);
    ctx.fillRect(15 - v * 2, 22, 4, 1);
  } else if (ground === 'water') {
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(0, (v * 8) % s, s, 6);
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(0, (v * 8 + 1) % s, s, 2);
    ctx.fillStyle = 'rgba(224,242,254,0.28)';
    ctx.fillRect(4 + v * 4, 8 + v * 3, 10, 2);
  } else if (ground === 'road_h' || ground === 'road_v' || ground === 'road_x') {
    ctx.fillStyle = v === 3 ? '#363b45' : v === 1 ? '#313640' : '#2f343d';
    ctx.fillRect(0, 0, s, s);
    // Fine asphalt aggregate grain
    ctx.fillStyle = '#252930';
    ctx.fillRect((v * 7) % 28, (v * 13) % 28, 3, 2);
    ctx.fillRect((v * 15 + 6) % 29, (v * 9 + 11) % 29, 2, 2);
    ctx.fillStyle = '#434a57';
    ctx.fillRect((v * 11 + 4) % 28, (v * 5 + 8) % 28, 2, 2);
    ctx.fillRect((v * 3 + 17) % 28, (v * 11 + 3) % 28, 2, 1);
    if (v === 2 && ground !== 'road_x') {
      ctx.fillStyle = '#1e2128';
      ctx.fillRect(8, 11, 1, 8);
      ctx.fillRect(9, 18, 5, 1);
      ctx.fillRect(14, 19, 1, 5);
      ctx.fillStyle = '#474f5e';
      ctx.fillRect(9, 11, 1, 7);
    }
    if (v === 1 && ground !== 'road_x') {
      ctx.fillStyle = '#282c34';
      ctx.fillRect(17, 5, 11, 9);
      ctx.fillStyle = '#3e4450';
      ctx.fillRect(18, 6, 9, 1);
    }
    if (ground === 'road_h') {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.65)';
      ctx.fillRect(3, s / 2 - 1, 11, 2);
      ctx.fillRect(19, s / 2 - 1, 11, 2);
      // Subtle edge trim lines
      ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
      ctx.fillRect(0, 1, s, 1);
      ctx.fillRect(0, s - 2, s, 1);
    } else if (ground === 'road_v') {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.65)';
      ctx.fillRect(s / 2 - 1, 3, 2, 11);
      ctx.fillRect(s / 2 - 1, 19, 2, 11);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
      ctx.fillRect(1, 0, 1, s);
      ctx.fillRect(s - 2, 0, 1, s);
    } else if (ground === 'road_x') {
      // Crisp worn crosswalk stripes
      ctx.fillStyle = 'rgba(241, 245, 249, 0.52)';
      for (let i = 3; i < s - 3; i += 7) {
        ctx.fillRect(i, 2, 4, 6);
        ctx.fillRect(i, s - 8, 4, 6);
      }
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.fillRect(0, 6, s, 1);
      ctx.fillRect(0, s - 3, s, 1);
    }
  } else if (ground === 'sidewalk') {
    ctx.fillStyle = v % 2 === 0 ? '#aeb3bc' : '#a6abb4';
    ctx.fillRect(0, 0, s, s);
    // Beveled concrete slab
    ctx.fillStyle = '#c6cbd3';
    ctx.fillRect(1, 1, s - 2, 2);
    ctx.fillRect(1, 1, 2, s - 2);
    ctx.fillStyle = '#828791';
    ctx.fillRect(0, s - 1, s, 1);
    ctx.fillRect(s - 1, 0, 1, s);
    ctx.fillStyle = '#969ca6';
    ctx.fillRect(s / 2, 1, 1, s - 2);
    if (v === 3) {
      ctx.fillStyle = '#8b919c';
      ctx.fillRect(5, 11, 5, 4);
    }
  } else if (ground === 'floor_wood') {
    ctx.fillStyle = v % 2 === 0 ? '#a17045' : '#96673f';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#b48256';
    for (let y = 1; y < s; y += 8) ctx.fillRect(0, y, s, 1);
    ctx.fillStyle = '#6c4727';
    for (let y = 7; y < s; y += 8) ctx.fillRect(0, y, s, 1);
    ctx.fillRect(v * 8 + 4, 0, 1, 8);
    ctx.fillRect((v * 8 + 18) % s, 16, 1, 8);
    ctx.fillRect((v * 6 + 11) % s, 24, 1, 8);
  } else if (ground === 'floor_tile') {
    ctx.fillStyle = v % 2 === 0 ? '#e5eaf0' : '#d6dde6';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 0, s / 2, s / 2);
    ctx.fillRect(s / 2, s / 2, s / 2, s / 2);
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.fillRect(2, 2, 7, 2);
    ctx.fillRect(s / 2 + 2, 2, 6, 2);
    ctx.fillRect(2, s / 2 + 2, 6, 2);
  } else if (ground === 'floor_concrete') {
    ctx.fillStyle = v % 2 === 0 ? '#707884' : '#68707c';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#818a96';
    ctx.fillRect(1, 1, s - 2, 1);
    ctx.fillStyle = '#505763';
    ctx.fillRect(0, s - 1, s, 1);
    ctx.fillRect(s - 1, 0, 1, s);
    if (v === 3) {
      ctx.fillStyle = '#525863';
      ctx.fillRect(6, 10, 6, 4);
      ctx.fillStyle = '#8c94a0';
      ctx.fillRect(18, 19, 4, 3);
    }
  } else if (ground === 'highway_h' || ground === 'highway_v' || ground === 'highway_x') {
    ctx.fillStyle = v === 2 ? '#232830' : '#262c35';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#1b1f26';
    ctx.fillRect((v * 9) % 28, (v * 7 + 4) % 28, 3, 2);
    ctx.fillStyle = '#333a47';
    ctx.fillRect((v * 11 + 5) % 28, (v * 13 + 3) % 28, 2, 1);
    if (ground === 'highway_h') {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 14, s, 1);
      ctx.fillRect(0, 17, s, 1);
      ctx.fillStyle = 'rgba(241,245,249,0.55)';
      ctx.fillRect(0, 2, s, 2);
      ctx.fillRect(0, s - 4, s, 2);
    } else if (ground === 'highway_v') {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(14, 0, 1, s);
      ctx.fillRect(17, 0, 1, s);
      ctx.fillStyle = 'rgba(241,245,249,0.55)';
      ctx.fillRect(2, 0, 2, s);
      ctx.fillRect(s - 4, 0, 2, s);
    } else {
      ctx.fillStyle = 'rgba(250,204,21,0.5)';
      ctx.fillRect(14, 2, 4, 4);
      ctx.fillRect(14, s - 6, 4, 4);
      ctx.fillRect(2, 14, 4, 4);
      ctx.fillRect(s - 6, 14, 4, 4);
    }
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
    // rubble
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

export function drawTileGround(
  ctx: CanvasRenderingContext2D,
  tile: Tile,
  tx: number,
  ty: number,
  isWet: boolean,
  time: number
) {
  const px = tx * TILE_SIZE;
  const py = ty * TILE_SIZE;
  ctx.drawImage(getGroundStamp(tile.ground, tile.variant), px, py);

  // Overlay real pre-rendered pixel-art material textures when atlas is ready
  if (ATLAS.ready) {
    if (
      ATLAS.patterns.asphalt &&
      (tile.ground === 'road_h' || tile.ground === 'road_v' || tile.ground === 'road_x' || tile.ground === 'runway_h')
    ) {
      ctx.save();
      ctx.globalAlpha = 0.56;
      ctx.fillStyle = ATLAS.patterns.asphalt;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.restore();
    } else if (
      ATLAS.patterns.sidewalk &&
      (tile.ground === 'sidewalk' || tile.ground === 'cobble' || tile.ground === 'floor_concrete')
    ) {
      ctx.save();
      ctx.globalAlpha = tile.ground === 'sidewalk' ? 0.58 : 0.36;
      ctx.fillStyle = ATLAS.patterns.sidewalk;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.restore();
    } else if (
      ATLAS.patterns.grass &&
      (tile.ground === 'grass' || tile.ground === 'grass_flower')
    ) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = ATLAS.patterns.grass;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.restore();
    } else if (ATLAS.patterns.water && tile.ground === 'water') {
      ctx.save();
      ctx.globalAlpha = 0.78;
      ctx.fillStyle = ATLAS.patterns.water;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.restore();
    } else if (ATLAS.patterns.woodFloor && tile.ground === 'floor_wood') {
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = ATLAS.patterns.woodFloor;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.restore();
    }
  }

  if (tile.ground === 'water') {
    const wave = Math.sin(time * 2.2 + tx * 0.7 + ty * 0.5) * 3;
    ctx.fillStyle = 'rgba(224,242,254,0.38)';
    ctx.fillRect(px + 6 + wave, py + 12, 13, 2);
    if (ty === 121) {
      ctx.fillStyle = 'rgba(255,255,255,0.52)';
      ctx.fillRect(px, py + Math.sin(time * 3 + tx) * 2, TILE_SIZE, 3);
    }
  }

  // Subtle wet rain puddles reflecting sky light + animated splash rings
  if (
    isWet &&
    tile.variant === 0 &&
    !tile.buildingId &&
    (tile.ground === 'road_h' || tile.ground === 'road_v' || tile.ground === 'sidewalk')
  ) {
    ctx.fillStyle = 'rgba(147, 197, 253, 0.28)';
    ctx.beginPath();
    ctx.ellipse(px + 16, py + 18, 11, 6, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.fillRect(px + 11, py + 15, 5, 1.5);
    const rip = (time * 1.9 + tx * 0.7 + ty * 1.1) % 1;
    if (rip < 0.75) {
      ctx.strokeStyle = `rgba(224,242,254,${(1 - rip / 0.75) * 0.55})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(px + 17, py + 18, 2 + rip * 7, 1 + rip * 3.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  if (tile.scorch > 0) {
    ctx.fillStyle = `rgba(15, 12, 10, ${Math.min(0.62, tile.scorch)})`;
    ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  }

  // Subtle ground burning flames
  if (tile.burning && tile.burning > 0) {
    const f = Math.sin(time * 18 + tx * 3 + ty) * 2;
    ctx.fillStyle = 'rgba(255,120,0,0.65)';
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
  lootCooldown?: number
) {
  if (prop === 'none') return;
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;

  // Soft 2.5D shadow for solid props
  if (prop !== 'rug' && prop !== 'campfire' && prop !== 'traffic_cone') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x + 4, y + 25, TILE_SIZE - 5, 7);
  }

  switch (prop) {
    case 'brick_wall':
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(x, y - 10, TILE_SIZE, TILE_SIZE + 10);
      ctx.fillStyle = '#b94e3a';
      ctx.fillRect(x + 1, y - 9, TILE_SIZE - 2, 18);
      ctx.fillStyle = '#993d2b';
      for (let r = 0; r < 3; r++) {
        ctx.fillRect(x, y - 2 + r * 9, TILE_SIZE, 1);
      }
      ctx.fillStyle = '#d6c2b4';
      ctx.fillRect(x, y - 10, TILE_SIZE, 3);
      break;
    case 'wood_wall':
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(x, y - 10, TILE_SIZE, TILE_SIZE + 10);
      ctx.fillStyle = '#9c6639';
      ctx.fillRect(x + 1, y - 9, TILE_SIZE - 2, TILE_SIZE + 6);
      ctx.fillStyle = '#754b28';
      ctx.fillRect(x, y + 4, TILE_SIZE, 2);
      ctx.fillRect(x, y + 18, TILE_SIZE, 2);
      ctx.fillStyle = '#c49363';
      ctx.fillRect(x, y - 10, TILE_SIZE, 3);
      break;
    case 'steel_wall':
      ctx.fillStyle = '#334155';
      ctx.fillRect(x, y - 10, TILE_SIZE, TILE_SIZE + 10);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x + 2, y - 8, TILE_SIZE - 4, 24);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x, y - 10, TILE_SIZE, 3);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 4, y - 2, 3, 3);
      ctx.fillRect(x + 25, y - 2, 3, 3);
      break;
    case 'glass_window':
      ctx.fillStyle = '#475569';
      ctx.fillRect(x, y - 6, TILE_SIZE, TILE_SIZE + 6);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(x + 3, y - 2, TILE_SIZE - 6, 20);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(x + 5, y, 5, 14);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 15, y - 2, 2, 20);
      break;
    case 'door':
      if (isDoorOpen) {
        ctx.fillStyle = '#451a03';
        ctx.fillRect(x + 2, y + 4, 6, 24);
      } else {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x + 2, y - 4, TILE_SIZE - 4, TILE_SIZE + 4);
        ctx.fillStyle = '#a16207';
        ctx.fillRect(x + 5, y - 1, TILE_SIZE - 10, TILE_SIZE - 2);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x + 22, y + 14, 3, 3);
      }
      break;
    case 'wood_fence':
      ctx.fillStyle = '#6b4226';
      ctx.fillRect(x + 2, y + 10, TILE_SIZE - 4, 5);
      ctx.fillRect(x + 2, y + 20, TILE_SIZE - 4, 5);
      ctx.fillStyle = '#9c6639';
      ctx.fillRect(x + 4, y + 5, 5, 24);
      ctx.fillRect(x + 22, y + 5, 5, 24);
      break;
    case 'hedge':
      ctx.fillStyle = '#1f5425';
      ctx.fillRect(x + 1, y + 4, TILE_SIZE - 2, 24);
      ctx.fillStyle = '#2d7a36';
      ctx.fillRect(x + 3, y + 2, TILE_SIZE - 6, 18);
      ctx.fillStyle = '#409e48';
      ctx.fillRect(x + 6, y + 4, 8, 6);
      break;
    case 'tree': {
      const sway = Math.sin(time * 1.4 + tx * 0.9 + ty) * 1.4;
      const sp = ATLAS.trees.tree;
      if (sp) {
        const drawH = 66;
        const drawW = Math.round((sp.w / sp.h) * drawH);
        // Grounded directional SE sun shadow + tight trunk contact AO
        ctx.fillStyle = 'rgba(6, 10, 14, 0.34)';
        ctx.beginPath();
        ctx.ellipse(x + 24, y + 29, 22, 9, 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(6, 10, 14, 0.38)';
        ctx.beginPath();
        ctx.ellipse(x + 16, y + 28, 9, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(x + 16, y + 29);
        ctx.rotate(sway * 0.014);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(sp.canvas, -drawW / 2, -drawH + 3, drawW, drawH);
        ctx.restore();
        break;
      }
      // Soft ground contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(x + 17, y + 27, 14, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Outlined bark trunk with root flare
      ctx.fillStyle = '#1f1209';
      ctx.fillRect(x + 11, y + 14, 10, 15);
      ctx.fillStyle = '#6b4226';
      ctx.fillRect(x + 12, y + 15, 8, 13);
      ctx.fillStyle = '#8b5a34';
      ctx.fillRect(x + 13, y + 15, 3, 12);
      // Multi-cluster dark-outlined canopy (Oak style)
      const cx = x + 16 + sway;
      const cy = y + 8;
      const lobes: [number, number, number][] = [
        [-9, 3, 9], [9, 3, 9], [-6, -5, 9], [6, -5, 9], [0, -8, 9], [0, 2, 10],
      ];
      ctx.fillStyle = '#0e2412';
      for (const [ox, oy, r] of lobes) {
        ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r + 1.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#1d5c28';
      for (const [ox, oy, r] of lobes) {
        ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#2e8537';
      for (const [ox, oy, r] of lobes) {
        ctx.beginPath(); ctx.arc(cx + ox - 1, cy + oy - 2, r * 0.72, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#5eb84d';
      ctx.beginPath(); ctx.arc(cx - 5, cy - 6, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 3, cy - 8, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx - 1, cy - 1, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8ee069';
      ctx.fillRect(cx - 7, cy - 8, 3, 2);
      ctx.fillRect(cx + 1, cy - 10, 3, 2);
      break;
    }
    case 'pine': {
      const sway = Math.sin(time * 1.2 + tx) * 1.1;
      const sp = ATLAS.trees.pine;
      if (sp) {
        const drawH = 74;
        const drawW = Math.round((sp.w / sp.h) * drawH);
        ctx.fillStyle = 'rgba(6, 10, 14, 0.34)';
        ctx.beginPath();
        ctx.ellipse(x + 24, y + 29, 20, 8, 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(x + 16, y + 29);
        ctx.rotate(sway * 0.012);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(sp.canvas, -drawW / 2, -drawH + 3, drawW, drawH);
        ctx.restore();
        break;
      }
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(x + 17, y + 27, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1c1008';
      ctx.fillRect(x + 12, y + 17, 8, 12);
      ctx.fillStyle = '#5d3a24';
      ctx.fillRect(x + 13, y + 17, 6, 11);
      // 3-tier dark-outlined conifer silhouette
      const tiers = [
        { top: y - 16, bot: y + 2, hw: 8, s: sway * 0.9 },
        { top: y - 8, bot: y + 11, hw: 12, s: sway * 0.55 },
        { top: y + 1, bot: y + 20, hw: 15, s: sway * 0.25 },
      ];
      for (const tr of tiers) {
        ctx.fillStyle = '#0c2017';
        ctx.beginPath();
        ctx.moveTo(x + 16 + tr.s, tr.top - 2);
        ctx.lineTo(x + 16 + tr.hw + 2, tr.bot + 1.5);
        ctx.lineTo(x + 16 - tr.hw - 2, tr.bot + 1.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#184e34';
        ctx.beginPath();
        ctx.moveTo(x + 16 + tr.s, tr.top);
        ctx.lineTo(x + 16 + tr.hw, tr.bot);
        ctx.lineTo(x + 16 - tr.hw, tr.bot);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#2d7a51';
        ctx.beginPath();
        ctx.moveTo(x + 16 + tr.s, tr.top);
        ctx.lineTo(x + 16 + tr.hw * 0.35, tr.bot - 4);
        ctx.lineTo(x + 16 - tr.hw * 0.8, tr.bot - 2);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'rock':
      ctx.fillStyle = '#57606f';
      ctx.beginPath();
      ctx.ellipse(x + 16, y + 19, 13, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9aa4b2';
      ctx.beginPath();
      ctx.ellipse(x + 13, y + 15, 8, 5, -0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'crate': {
      const sp = ATLAS.props.crate;
      if (sp) {
        const s = 34;
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(sp.canvas, x + 16 - s / 2, y + 30 - s, s, s);
        break;
      }
      ctx.fillStyle = '#7c4d25';
      ctx.fillRect(x + 4, y + 4, 24, 24);
      ctx.fillStyle = '#b4783e';
      ctx.fillRect(x + 6, y + 6, 20, 20);
      ctx.strokeStyle = '#5c3818';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 6, y + 6, 20, 20);
      ctx.beginPath();
      ctx.moveTo(x + 6, y + 6);
      ctx.lineTo(x + 26, y + 26);
      ctx.stroke();
      break;
    }
    case 'barrel_explosive': {
      const sp = ATLAS.props.barrel_explosive;
      if (sp) {
        const drawH = 34;
        const drawW = Math.round((sp.w / sp.h) * drawH);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(sp.canvas, x + 16 - drawW / 2, y + 30 - drawH, drawW, drawH);
        break;
      }
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(x + 7, y + 5, 18, 24);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x + 9, y + 7, 14, 20);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + 7, y + 14, 18, 5);
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(x + 13, y + 3, 6, 3);
      break;
    }
    case 'street_lamp':
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 14, y - 14, 4, 42);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x + 10, y - 14, 14, 4);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x + 18, y - 11, 6, 4);
      break;
    case 'utility_pole':
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(x + 13, y - 20, 6, 48);
      ctx.fillStyle = '#4e342e';
      ctx.fillRect(x + 2, y - 14, 28, 4);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 4, y - 16, 3, 3);
      ctx.fillRect(x + 25, y - 16, 3, 3);
      break;
    case 'phone_booth':
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(x + 7, y - 6, 18, 34);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(x + 10, y, 12, 18);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x + 6, y - 8, 20, 4);
      break;
    case 'traffic_cone':
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(x + 16, y + 10);
      ctx.lineTo(x + 24, y + 27);
      ctx.lineTo(x + 8, y + 27);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillRect(x + 12, y + 19, 8, 3);
      break;
    case 'vending':
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(x + 4, y - 4, 24, 34);
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(x + 7, y + 1, 13, 18);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(x + 9, y + 4, 4, 4);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(x + 14, y + 4, 4, 4);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 8, y + 22, 16, 5);
      break;
    case 'atm':
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 6, y - 2, 20, 32);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x + 9, y + 3, 14, 9);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(x + 10, y + 16, 12, 4);
      break;
    case 'table':
      ctx.fillStyle = '#6d4c41';
      ctx.fillRect(x + 3, y + 8, 26, 16);
      ctx.fillStyle = '#a1887f';
      ctx.fillRect(x + 5, y + 10, 22, 10);
      break;
    case 'desk':
      ctx.fillStyle = '#4e342e';
      ctx.fillRect(x + 2, y + 6, 28, 18);
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(x + 4, y + 8, 24, 12);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x + 8, y + 10, 7, 5); // paper
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 18, y + 9, 8, 6); // monitor
      break;
    case 'bed':
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(x + 2, y + 2, 28, 28);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x + 5, y + 5, 22, 8); // pillow
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(x + 4, y + 12, 24, 16); // blanket
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(x + 4, y + 22, 24, 6);
      break;
    case 'sofa':
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(x + 2, y + 8, 28, 18);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(x + 4, y + 11, 24, 12);
      ctx.fillStyle = '#c2410c';
      ctx.fillRect(x + 15, y + 11, 2, 12);
      break;
    case 'wardrobe':
      ctx.fillStyle = '#451a03';
      ctx.fillRect(x + 4, y - 4, 24, 32);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(x + 6, y - 2, 9, 28);
      ctx.fillRect(x + 17, y - 2, 9, 28);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + 13, y + 12, 2, 3);
      ctx.fillRect(x + 17, y + 12, 2, 3);
      break;
    case 'rug':
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(x + 2, y + 6, 28, 20);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + 4, y + 8, 24, 16);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(x + 6, y + 10, 20, 12);
      break;
    case 'shelf':
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(x + 3, y - 2, 26, 30);
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(x + 5, y + 2, 22, 5);
      ctx.fillRect(x + 5, y + 11, 22, 5);
      ctx.fillRect(x + 5, y + 20, 22, 5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x + 7, y + 1, 4, 5);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x + 13, y + 10, 5, 5);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(x + 20, y + 19, 4, 5);
      break;
    case 'safe':
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 5, y + 3, 22, 25);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 7, y + 5, 18, 21);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(x + 16, y + 15, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 15, y + 14, 2, 2);
      break;
    case 'potted_plant':
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(x + 10, y + 17, 12, 11);
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(x + 16, y + 12, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(x + 13, y + 9, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'punching_bag': {
      const swing = Math.sin(time * 2.5 + tx) * 1.2;
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 15, y - 6, 2, 12);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(x + 10 + swing, y + 5, 12, 21);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x + 11 + swing, y + 7, 5, 16);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x + 10 + swing, y + 12, 12, 3);
      break;
    }
    case 'counter':
      ctx.fillStyle = '#451a03';
      ctx.fillRect(x, y + 8, TILE_SIZE, 20);
      ctx.fillStyle = '#d6d3d1';
      ctx.fillRect(x, y + 8, TILE_SIZE, 8);
      break;
    case 'sandbag':
      ctx.fillStyle = '#a89060';
      ctx.fillRect(x + 2, y + 14, 28, 12);
      ctx.fillStyle = '#c4ab76';
      ctx.fillRect(x + 4, y + 10, 11, 8);
      ctx.fillRect(x + 17, y + 10, 11, 8);
      break;
    case 'statue':
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x + 6, y + 16, 20, 14);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 10, y - 2, 12, 18);
      ctx.beginPath();
      ctx.arc(x + 16, y - 6, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'generator':
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 3, y + 4, 26, 24);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(x + 5, y + 6, 22, 10);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(x + 8, y + 20, 5, 4);
      break;
    case 'hydrant': {
      const sp = ATLAS.props.hydrant;
      if (sp) {
        const drawH = 30;
        const drawW = Math.round((sp.w / sp.h) * drawH);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(sp.canvas, x + 16 - drawW / 2, y + 30 - drawH, drawW, drawH);
        break;
      }
      ctx.fillStyle = '#1a0b0b';
      ctx.fillRect(x + 10, y + 9, 12, 19);
      ctx.fillRect(x + 8, y + 14, 16, 6);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(x + 11, y + 12, 10, 15);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x + 12, y + 10, 8, 16);
      ctx.fillRect(x + 9, y + 15, 14, 4);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(x + 13, y + 11, 2, 11);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x + 9, y + 16, 2, 2);
      ctx.fillRect(x + 21, y + 16, 2, 2);
      break;
    }
    case 'trashcan':
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 6, y + 7, 20, 22);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 8, y + 10, 16, 17);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x + 9, y + 11, 4, 15);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 15, y + 11, 2, 15);
      ctx.fillRect(x + 19, y + 11, 2, 15);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 7, y + 8, 18, 4);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 13, y + 6, 6, 2);
      break;
    case 'dumpster': {
      const sp = ATLAS.props.dumpster;
      if (sp) {
        const drawW = 40;
        const drawH = Math.round((sp.h / sp.w) * drawW);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(sp.canvas, x + 16 - drawW / 2, y + 31 - drawH, drawW, drawH);
        if (!lootCooldown || lootCooldown <= 0) {
          ctx.fillStyle = '#fde047';
          ctx.fillRect(x + 13, y + 31 - drawH - 4, 6, 3);
        }
        break;
      }
      ctx.fillStyle = '#0b1410';
      ctx.fillRect(x, y + 3, 32, 26);
      ctx.fillStyle = lootCooldown && lootCooldown > 0 ? '#3f6212' : '#166534';
      ctx.fillRect(x + 1, y + 6, 30, 21);
      ctx.fillStyle = lootCooldown && lootCooldown > 0 ? '#4d7c0f' : '#15803d';
      ctx.fillRect(x + 2, y + 7, 14, 18);
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(x + 1, y + 4, 30, 5);
      ctx.fillStyle = '#374151';
      ctx.fillRect(x + 3, y + 5, 11, 3);
      ctx.fillRect(x + 18, y + 5, 11, 3);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 3, y + 13, 26, 3);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 4, y + 27, 4, 2);
      ctx.fillRect(x + 24, y + 27, 4, 2);
      if (!lootCooldown || lootCooldown <= 0) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(x + 13, y + 2, 6, 2);
      }
      break;
    }
    case 'bench':
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 2, y + 11, 28, 17);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(x + 3, y + 12, 26, 6);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(x + 3, y + 12, 26, 2);
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(x + 3, y + 19, 26, 5);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 5, y + 11, 3, 17);
      ctx.fillRect(x + 24, y + 11, 3, 17);
      break;
    case 'barricade':
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 1, y + 11, 30, 10);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + 2, y + 12, 28, 8);
      ctx.fillStyle = '#111827';
      ctx.fillRect(x + 6, y + 12, 5, 8);
      ctx.fillRect(x + 18, y + 12, 5, 8);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x + 4, y + 20, 3, 8);
      ctx.fillRect(x + 25, y + 20, 3, 8);
      break;
    case 'campfire': {
      const flick = Math.sin(time * 16 + tx) * 2;
      ctx.fillStyle = '#1a0e07';
      ctx.fillRect(x + 6, y + 17, 20, 7);
      ctx.fillStyle = '#6d4c41';
      ctx.fillRect(x + 7, y + 18, 18, 5);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(x + 16, y + 4 + flick);
      ctx.lineTo(x + 24, y + 22);
      ctx.lineTo(x + 8, y + 22);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(x + 16, y + 17, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'traffic_light': {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 13, y - 10, 6, 39);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 14, y - 10, 4, 38);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 9, y - 17, 14, 24);
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(x + 10, y - 16, 12, 22);
      const cyc = Math.floor(time * 0.5) % 3;
      ctx.fillStyle = cyc === 0 ? '#ef4444' : '#450a0a';
      ctx.fillRect(x + 13, y - 13, 6, 4);
      ctx.fillStyle = cyc === 1 ? '#facc15' : '#422006';
      ctx.fillRect(x + 13, y - 7, 6, 4);
      ctx.fillStyle = cyc === 2 ? '#22c55e' : '#052e16';
      ctx.fillRect(x + 13, y - 1, 6, 4);
      break;
    }
    case 'bus_stop':
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 1, y + 3, 30, 24);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 2, y + 4, 28, 22);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(x + 4, y + 6, 24, 14);
      ctx.fillStyle = 'rgba(255,255,255,0.52)';
      ctx.fillRect(x + 6, y + 8, 5, 10);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(x + 6, y + 20, 20, 4);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - 1, y, 34, 6);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(x, y + 1, 32, 4);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x, y + 1, 32, 1.5);
      break;
    case 'jersey_barrier':
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 1, y + 9, 30, 18);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x + 2, y + 14, 28, 12);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 4, y + 10, 24, 8);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 4, y + 10, 24, 2);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(x + 7, y + 12, 5, 5);
      ctx.fillRect(x + 19, y + 12, 5, 5);
      break;
    case 'mailbox':
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 9, y + 6, 14, 21);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(x + 10, y + 8, 12, 18);
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(x + 11, y + 7, 10, 6);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 12, y + 13, 8, 2);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x + 22, y + 10, 3, 6);
      break;
    case 'palm': {
      const sway = Math.sin(time * 1.8 + tx * 0.7) * 2.0;
      const sp = ATLAS.trees.palm;
      if (sp) {
        const drawH = 74;
        const drawW = Math.round((sp.w / sp.h) * drawH);
        ctx.fillStyle = 'rgba(6, 10, 14, 0.3)';
        ctx.beginPath();
        ctx.ellipse(x + 25, y + 29, 20, 7, 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(x + 16, y + 29);
        ctx.rotate(sway * 0.015);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(sp.canvas, -drawW / 2, -drawH + 3, drawW, drawH);
        ctx.restore();
        break;
      }
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(x + 18, y + 27, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2c180a';
      ctx.fillRect(x + 12, y + 3, 8, 27);
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(x + 13, y + 4, 6, 25);
      ctx.fillStyle = '#b07b42';
      for (let ry = 6; ry < 26; ry += 5) ctx.fillRect(x + 14, y + ry, 3, 2);
      const cx = x + 16 + sway;
      const cy = y + 2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a);
        ctx.fillStyle = '#0f2912';
        ctx.beginPath(); ctx.ellipse(10, 0, 12, 4.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#15803d';
        ctx.beginPath(); ctx.ellipse(10, 0, 10, 3.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(4, -2, 8, 1.5);
        ctx.restore();
      }
      ctx.fillStyle = '#713f12';
      ctx.beginPath(); ctx.arc(cx - 2, cy + 3, 2.5, 0, Math.PI * 2); ctx.arc(cx + 2, cy + 3, 2.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'birch': {
      const sway = Math.sin(time * 1.5 + tx) * 1.4;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(x + 18, y + 28, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1f2937'; ctx.fillRect(x + 12, y + 14, 8, 16);
      ctx.fillStyle = '#f1f5f9'; ctx.fillRect(x + 13, y + 15, 6, 14);
      ctx.fillStyle = '#334155'; ctx.fillRect(x + 14, y + 19, 3, 2); ctx.fillRect(x + 15, y + 24, 3, 2);
      const cx = x + 16 + sway;
      ctx.fillStyle = '#1a2e05';
      ctx.beginPath(); ctx.arc(cx, y + 7, 16, 0, Math.PI * 2); ctx.arc(cx - 8, y + 11, 10, 0, Math.PI * 2); ctx.arc(cx + 8, y + 10, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4d7c0f';
      ctx.beginPath(); ctx.arc(cx, y + 7, 14, 0, Math.PI * 2); ctx.arc(cx - 8, y + 11, 8.5, 0, Math.PI * 2); ctx.arc(cx + 8, y + 10, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#84cc16';
      ctx.beginPath(); ctx.arc(cx - 2, y + 4, 10, 0, Math.PI * 2); ctx.arc(cx + 5, y + 6, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#bef264';
      ctx.beginPath(); ctx.arc(cx - 5, y + 1, 5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'autumn_tree': {
      const sway = Math.sin(time * 1.3 + tx * 0.8) * 1.4;
      const sp = ATLAS.trees.autumn_tree;
      if (sp) {
        const drawH = 66;
        const drawW = Math.round((sp.w / sp.h) * drawH);
        ctx.fillStyle = 'rgba(6, 10, 14, 0.34)';
        ctx.beginPath();
        ctx.ellipse(x + 24, y + 29, 22, 9, 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(x + 16, y + 29);
        ctx.rotate(sway * 0.014);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(sp.canvas, -drawW / 2, -drawH + 3, drawW, drawH);
        ctx.restore();
        break;
      }
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(x + 18, y + 28, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#291508'; ctx.fillRect(x + 11, y + 15, 10, 15);
      ctx.fillStyle = '#6c3f1c'; ctx.fillRect(x + 12, y + 16, 8, 13);
      const cx = x + 16 + sway;
      ctx.fillStyle = '#431407';
      ctx.beginPath(); ctx.arc(cx, y + 7, 17, 0, Math.PI * 2); ctx.arc(cx - 9, y + 11, 10, 0, Math.PI * 2); ctx.arc(cx + 9, y + 11, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#9a3412';
      ctx.beginPath(); ctx.arc(cx, y + 7, 15, 0, Math.PI * 2); ctx.arc(cx - 9, y + 11, 8.5, 0, Math.PI * 2); ctx.arc(cx + 9, y + 11, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ea580c';
      ctx.beginPath(); ctx.arc(cx - 2, y + 4, 11, 0, Math.PI * 2); ctx.arc(cx + 6, y + 7, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(cx - 5, y + 1, 6, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'willow': {
      const sway = Math.sin(time * 1.1 + tx) * 2.0;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 29, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#291a0d'; ctx.fillRect(x + 11, y + 14, 10, 16);
      ctx.fillStyle = '#5c3d22'; ctx.fillRect(x + 12, y + 15, 8, 14);
      const cx = x + 16 + sway * 0.6;
      ctx.fillStyle = '#143318';
      ctx.beginPath(); ctx.arc(cx, y + 6, 17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#367532';
      ctx.beginPath(); ctx.arc(cx, y + 5, 15, 0, Math.PI * 2); ctx.fill();
      // Hanging willow drapes
      for (let dx = -12; dx <= 12; dx += 5) {
        ctx.fillStyle = '#1c421e';
        ctx.fillRect(cx + dx - 1 + sway * 0.5, y + 8, 4, 19);
        ctx.fillStyle = '#65a30d';
        ctx.fillRect(cx + dx + sway * 0.5, y + 8, 2, 17);
      }
      ctx.fillStyle = '#a3e635';
      ctx.beginPath(); ctx.arc(cx - 4, y + 1, 6, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'dead_tree':
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 27, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1e1610'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(x + 16, y + 28); ctx.lineTo(x + 16, y + 8); ctx.moveTo(x + 16, y + 16); ctx.lineTo(x + 6, y + 5); ctx.moveTo(x + 16, y + 14); ctx.lineTo(x + 26, y + 4); ctx.stroke();
      ctx.strokeStyle = '#5c4632'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 16, y + 28); ctx.lineTo(x + 16, y + 8); ctx.moveTo(x + 16, y + 16); ctx.lineTo(x + 6, y + 5); ctx.moveTo(x + 16, y + 14); ctx.lineTo(x + 26, y + 4); ctx.stroke();
      break;
    case 'log':
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.fillRect(x + 4, y + 20, 26, 8);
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
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(x + 3, y + 10, 32, 26);
      // Dark steel outline frame
      ctx.fillStyle = '#0f1419';
      ctx.fillRect(x - 1, y - 6, 34, 38);
      // Main corrugated box
      ctx.fillStyle = mid;
      ctx.fillRect(x, y - 5, 32, 24);
      ctx.fillStyle = dark;
      ctx.fillRect(x, y + 19, 32, 12);
      // Corrugated vertical ribs
      for (let rx = x + 3; rx < x + 30; rx += 5) {
        ctx.fillStyle = dark; ctx.fillRect(rx, y - 4, 2, 22);
        ctx.fillStyle = hi; ctx.fillRect(rx + 2, y - 4, 1, 22);
      }
      ctx.fillStyle = hi;
      ctx.fillRect(x, y - 5, 32, 2);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 11, y + 20, 2, 10);
      ctx.fillRect(x + 19, y + 20, 2, 10);
      break;
    }
    case 'crane_base':
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(x + 2, y + 6, 32, 26);
      ctx.fillStyle = '#0f1419';
      ctx.fillRect(x, y - 34, 32, 62);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(x + 2, y - 32, 6, 58);
      ctx.fillRect(x + 24, y - 32, 6, 58);
      ctx.fillRect(x + 2, y - 32, 28, 8);
      ctx.fillStyle = '#713f12';
      for (let ry = y - 20; ry < y + 24; ry += 10) {
        ctx.fillRect(x + 6, ry, 20, 3);
      }
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x - 14, y - 36, 62, 6);
      break;
    case 'smokestack':
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(x + 8, y + 10, 22, 22);
      ctx.fillStyle = '#0f1419';
      ctx.fillRect(x + 5, y - 32, 22, 62);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(x + 6, y - 30, 20, 58);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x + 6, y - 26, 20, 8);
      ctx.fillRect(x + 6, y - 8, 20, 8);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x + 6, y - 18, 20, 10);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 8, y - 32, 16, 4);
      // Rising smoke puff
      const sy = ((time * 18 + tx * 9) % 24);
      ctx.fillStyle = `rgba(203,213,225,${0.55 - sy / 48})`;
      ctx.beginPath(); ctx.arc(x + 16 + Math.sin(time * 2 + tx) * 4, y - 36 - sy, 7 + sy * 0.25, 0, Math.PI * 2); ctx.fill();
      break;
    case 'fuel_tank':
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(x + 18, y + 26, 15, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f1419';
      ctx.fillRect(x + 1, y - 2, 30, 28);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x + 2, y, 28, 24);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(x + 2, y + 10, 28, 6);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.ellipse(x + 16, y, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f1419'; ctx.lineWidth = 1.5; ctx.stroke();
      break;
    case 'watchtower':
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(x + 6, y + 12, 24, 20);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 4, y - 16, 5, 44);
      ctx.fillRect(x + 23, y - 16, 5, 44);
      ctx.fillStyle = '#4d5d46';
      ctx.fillRect(x, y - 26, 32, 16);
      ctx.strokeStyle = '#0f1419'; ctx.lineWidth = 2; ctx.strokeRect(x, y - 26, 32, 16);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x + 6, y - 20, 20, 5);
      break;
    case 'fountain':
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 20, 18, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 16, 17, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 16, 15, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 15, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 12, y + 2, 8, 14);
      const sp = Math.sin(time * 8 + tx) * 2;
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.arc(x + 16, y + 1 + sp, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(x + 10, y + 10, 4, 2); ctx.fillRect(x + 19, y + 12, 4, 2);
      break;
    case 'yacht': {
      const bob = Math.sin(time * 2.1 + tx) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath(); ctx.ellipse(x + 18, y + 20 + bob, 28, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.moveTo(x - 10, y + 14 + bob); ctx.lineTo(x + 26, y + 4 + bob); ctx.lineTo(x + 48, y + 14 + bob); ctx.lineTo(x + 26, y + 26 + bob); ctx.lineTo(x - 10, y + 24 + bob); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.moveTo(x - 8, y + 15 + bob); ctx.lineTo(x + 25, y + 6 + bob); ctx.lineTo(x + 44, y + 15 + bob); ctx.lineTo(x + 25, y + 24 + bob); ctx.lineTo(x - 8, y + 22 + bob); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.fillRect(x - 2, y + 11 + bob, 16, 10);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(x + 14, y + 10 + bob, 14, 11);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(x + 22, y + 11 + bob, 4, 8);
      break;
    }
  }

  // Damage cracks on hurt props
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

export function drawBuildingExteriorAndRoof(
  ctx: CanvasRenderingContext2D,
  b: BuildingDef,
  time: number,
  nightAlpha: number
) {
  if (b.roofAlpha <= 0.02) return;

  const px = b.tx * TILE_SIZE;
  const py = b.ty * TILE_SIZE;
  const pw = b.tw * TILE_SIZE;
  const ph = b.th * TILE_SIZE;
  // Tall 3/4 oblique building extrusion heights (residential → commercial → downtown skyline)
  const roofLift = b.th >= 8 ? 50 : b.tw >= 7 ? 42 : 34;
  const wallH = roofLift + 16;
  const wallTop = py + ph - wallH;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, b.roofAlpha));

  // Deep directional 2.5D south-east cast shadow polygon (gives true physical volume!)
  const shX = Math.round(roofLift * 0.62);
  const shY = Math.round(roofLift * 0.42);
  ctx.fillStyle = 'rgba(6, 9, 18, 0.34)';
  ctx.beginPath();
  ctx.moveTo(px + pw, py - roofLift + 12);
  ctx.lineTo(px + pw + shX, py - roofLift + 12 + shY);
  ctx.lineTo(px + pw + shX, py + ph + shY);
  ctx.lineTo(px + shX, py + ph + shY);
  ctx.lineTo(px, py + ph);
  ctx.lineTo(px + pw, py + ph);
  ctx.closePath();
  ctx.fill();

  // Tall exterior wall dark ink border + base color
  ctx.fillStyle = '#0a0e14';
  ctx.fillRect(px - 2, wallTop - 2, pw + 4, wallH + 4);
  ctx.fillStyle = b.wallColor;
  ctx.fillRect(px, wallTop, pw, wallH);

  // Real running-bond pixel-art brick texture overlay on tall facade
  if (ATLAS.ready && ATLAS.patterns.brick) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, b.roofAlpha)) * (b.roofStyle === 'skylight' ? 0.28 : 0.62);
    ctx.fillStyle = ATLAS.patterns.brick;
    ctx.fillRect(px, wallTop, pw, wallH);
    ctx.restore();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    for (let y = wallTop + 5; y < py + ph; y += 6) ctx.fillRect(px, y, pw, 1);
  }

  // Facade side pilasters, vertical drainpipe & street-level ambient occlusion gradient
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(px, wallTop, 5, wallH);
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.fillRect(px + pw - 5, wallTop, 5, wallH);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(px + pw - 8, wallTop, 4, wallH);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(px + pw - 7, wallTop, 1.5, wallH);
  const aoGrad = ctx.createLinearGradient(0, py + ph - 16, 0, py + ph);
  aoGrad.addColorStop(0, 'rgba(6, 9, 14, 0)');
  aoGrad.addColorStop(1, 'rgba(6, 9, 14, 0.52)');
  ctx.fillStyle = aoGrad;
  ctx.fillRect(px, py + ph - 16, pw, 16);
  // Dark concrete baseboard plinth
  ctx.fillStyle = '#2c333d';
  ctx.fillRect(px, py + ph - 5, pw, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(px, py + ph - 5, pw, 1);

  // Horizontal cornice band separating upper floor & ground floor
  if (wallH >= 52) {
    ctx.fillStyle = 'rgba(10, 14, 20, 0.65)';
    ctx.fillRect(px, py + ph - 32, pw, 4);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(px, py + ph - 31, pw, 2);
  }

  // Graffiti on slum / alley exteriors
  if (b.hasGraffiti) {
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(px + 14, py + ph - 22, 18, 6);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(px + 20, py + ph - 18, 16, 4);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(px + 16, py + ph - 25, 8, 3);
  }

  // Recessed mullioned exterior windows — 2 full stories on tall facades!
  const doorPx = b.doorTx * TILE_SIZE;
  const drawWindow = (wx: number, wy: number) => {
    ctx.fillStyle = '#090d12';
    ctx.fillRect(wx - 2, wy - 2, 22, 16);
    // Stone lintel top + protruding stone sill bottom
    ctx.fillStyle = '#64748b';
    ctx.fillRect(wx - 3, wy - 3, 24, 2.5);
    ctx.fillStyle = nightAlpha > 0.25 ? '#fde68a' : '#7dd3fc';
    ctx.fillRect(wx, wy, 18, 12);
    // Inner recessed shadow strip
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.fillRect(wx, wy, 18, 2);
    // Mullion crossbars
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(wx + 8, wy, 2, 12);
    ctx.fillRect(wx, wy + 5, 18, 1.5);
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.fillRect(wx + 2, wy + 2, 4, 7);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(wx - 3, wy + 12, 24, 3);
    if (nightAlpha > 0.22) {
      ctx.drawImage(getGlowSprite('rgba(254, 240, 138, 0.22)', 26), wx - 17, wy);
    }
  };
  for (let tx = b.tx + 1; tx < b.tx + b.tw - 1; tx += 2) {
    const wx = tx * TILE_SIZE + 6;
    if (!(Math.abs(tx - b.doorTx) < 1 && b.doorTy === b.ty + b.th - 1)) {
      drawWindow(wx, py + ph - 22);
    }
    if (wallH >= 52) {
      drawWindow(wx, wallTop + 10);
    }
  }

  // Closed door indicator on exterior facade
  if (b.doorTy === b.ty + b.th - 1) {
    ctx.fillStyle = '#0f1419';
    ctx.fillRect(doorPx + 1, py + ph - 26, 30, 26);
    ctx.fillStyle = '#3b1806';
    ctx.fillRect(doorPx + 2, py + ph - 25, 28, 25);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(doorPx + 5, py + ph - 22, 22, 22);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(doorPx + 8, py + ph - 19, 16, 8);
    ctx.fillRect(doorPx + 8, py + ph - 9, 16, 7);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(doorPx + 22, py + ph - 11, 3, 3);
  }

  // Projecting shop / diner striped awning casting downward shadow over facade
  if (b.awningColor) {
    const ay = py + ph - 32;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(px + 8, ay + 12, pw - 16, 5);
    ctx.fillStyle = '#0f1419';
    ctx.fillRect(px + 6, ay - 1, pw - 12, 13);
    ctx.fillStyle = b.awningColor;
    ctx.fillRect(px + 8, ay, pw - 16, 11);
    ctx.fillStyle = 'rgba(255,255,255,0.54)';
    for (let ax = px + 14; ax < px + pw - 16; ax += 18) {
      ctx.fillRect(ax, ay, 7, 11);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(px + 8, ay + 8, pw - 16, 3);
  }

  // Fire escape ladder on side
  if (b.hasFireEscape) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(px + pw - 13, py - roofLift + 14, 12, ph - 14 + roofLift - 14);
    ctx.fillStyle = '#64748b';
    for (let ry = py - roofLift + 20; ry < py + ph - 10; ry += 10) {
      ctx.fillRect(px + pw - 11, ry, 8, 2);
    }
  }

  // Raised Roof Deck lifted by roofLift (completely hides interiors when closed!)
  const roofH = ph - wallH + roofLift;
  ctx.fillStyle = '#0a0e14';
  ctx.fillRect(px - 4, py - roofLift - 3, pw + 8, roofH + 5);
  ctx.fillStyle = b.roofColor;
  ctx.fillRect(px - 2, py - roofLift, pw + 4, roofH);

  // Real generated tar-gravel commercial roof texture
  if (ATLAS.ready && ATLAS.patterns.roof) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, b.roofAlpha)) * (b.roofStyle === 'shingle' ? 0.25 : 0.62);
    ctx.fillStyle = ATLAS.patterns.roof;
    ctx.fillRect(px - 2, py - roofLift, pw + 4, roofH);
    ctx.restore();
  }

  // Raised 3D parapet rim wall + sunlight bevel + inner recess shadow
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(px - 2, py - roofLift, pw + 4, 4);
  ctx.fillRect(px - 2, py - roofLift, 4, roofH);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(px - 2, wallTop - 4, pw + 4, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(px + 2, py - roofLift + 4, pw - 4, 5);

  // Roof texture details
  if (b.roofStyle === 'tin') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let rx = px; rx < px + pw; rx += 12) {
      ctx.fillRect(rx, py - roofLift, 2, roofH);
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(rx + 2, py - roofLift, 2, roofH);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
    }
    ctx.fillStyle = 'rgba(180,83,9,0.26)';
    ctx.fillRect(px + 20, py - roofLift + 16, 46, 28);
  } else if (b.roofStyle === 'shingle') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let ry = py - roofLift + 10; ry < wallTop - 4; ry += 10) {
      ctx.fillRect(px, ry, pw, 2);
    }
    const ridgeY = py - roofLift + roofH / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(px, ridgeY - 2, pw, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(px, ridgeY + 2, pw, 4);
  } else if (b.roofStyle === 'brick_flat' || b.roofStyle === 'concrete') {
    ctx.strokeStyle = 'rgba(255,255,255,0.26)';
    ctx.lineWidth = 5;
    ctx.strokeRect(px + 4, py - roofLift + 4, pw - 8, Math.max(8, roofH - 8));
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 8, py - roofLift + 8, pw - 16, Math.max(4, roofH - 16));
  } else if (b.roofStyle === 'skylight') {
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 5;
    ctx.strokeRect(px + 5, py - roofLift + 5, pw - 10, Math.max(10, roofH - 10));
    const sx = px + pw * 0.24;
    const sy = py - roofLift + roofH * 0.24;
    const sw = pw * 0.52;
    const sh = Math.max(18, roofH * 0.5);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(sx, sy, sw, sh);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(sx + 8, sy + 6, 18, sh - 12);
    ctx.fillRect(sx + 34, sy + 6, 8, sh - 12);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx, sy, sw, sh);
  }

  // Rooftop props: AC unit with animated spinning fan blades
  if (b.hasAcUnit) {
    const ax = px + 20;
    const ay = py - roofLift + 22;
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(ax + 3, ay + 4, 24, 18);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ax, ay, 24, 18);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(ax, ay, 24, 2);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(ax + 12, ay + 9, 6, 0, Math.PI * 2);
    ctx.fill();
    // Spinning blades
    const ang = time * 8 + b.id;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ax + 12 - Math.cos(ang) * 5, ay + 9 - Math.sin(ang) * 5);
    ctx.lineTo(ax + 12 + Math.cos(ang) * 5, ay + 9 + Math.sin(ang) * 5);
    ctx.moveTo(ax + 12 + Math.sin(ang) * 5, ay + 9 - Math.cos(ang) * 5);
    ctx.lineTo(ax + 12 - Math.sin(ang) * 5, ay + 9 + Math.cos(ang) * 5);
    ctx.stroke();
  }

  // Rooftop water tank with shadow & metallic rim
  if (b.hasWaterTank) {
    const wx = px + pw - 44;
    const wy = py - roofLift + 18;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(wx + 4, wy + 5, 24, 24);
    ctx.fillStyle = '#334155';
    ctx.fillRect(wx, wy, 24, 24);
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.arc(wx + 12, wy + 12, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.arc(wx + 9, wy + 9, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Swaying rooftop clothesline
  if (b.hasClothesline) {
    const ly = py - roofLift + Math.max(24, roofH * 0.58);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px + 22, ly);
    ctx.lineTo(px + pw - 22, ly);
    ctx.stroke();
    const sway = Math.sin(time * 3.1 + b.id) * 2.5;
    const colors = ['#ef4444', '#38bdf8', '#facc15', '#f8fafc'];
    for (let i = 0; i < Math.min(4, Math.floor((pw - 50) / 26)); i++) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(px + 37 + i * 26 + sway, ly + 4, 14, 12);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(px + 34 + i * 26 + sway, ly + 1, 14, 12);
    }
  }

  // Front roof sign plaque with night neon glow
  if (b.signText) {
    ctx.font = 'bold 12px monospace';
    const tw = ctx.measureText(b.signText).width + 16;
    const sx = px + pw / 2 - tw / 2;
    const sy = wallTop - 12;
    const accent = b.awningColor || '#f59e0b';
    if (nightAlpha > 0.18) {
      ctx.drawImage(getGlowSprite('rgba(250, 204, 21, 0.25)', 44), sx + tw / 2 - 44, sy + 9 - 44);
    }
    ctx.fillStyle = '#090d16';
    ctx.fillRect(sx, sy, tw, 18);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(sx, sy, tw, 18);
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.signText, sx + tw / 2, sy + 9);
  }

  ctx.restore();
}

export function drawStation(ctx: CanvasRenderingContext2D, st: Station, time: number) {
  const pulse = 0.65 + Math.sin(time * 4 + st.id) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = st.color;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(st.x - st.width / 2, st.y - st.height / 2, st.width, st.height);
  ctx.fillStyle = `${st.color}28`;
  ctx.fillRect(st.x - st.width / 2, st.y - st.height / 2, st.width, st.height);
  ctx.restore();

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(st.x - 20, st.y - 10, 40, 17);
  ctx.strokeStyle = st.color;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(st.x - 20, st.y - 10, 40, 17);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(st.shortIcon, st.x, st.y - 1);
}

// Reusable 12+ layer pixel character renderer used BOTH in-game & in Character Customizer preview
export function drawLayeredCharacter(
  ctx: CanvasRenderingContext2D,
  app: CharacterAppearance,
  x: number,
  y: number,
  opts: { scale?: number; walkPhase?: number; angle?: number; weapon?: WeaponId; swinging?: boolean } = {}
) {
  const scale = opts.scale ?? 1;
  const wp = opts.walkPhase ?? 0;
  const stride = Math.sin(wp) * 3.5;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // 1. Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 11, 10, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Backpack layer behind torso
  if (app.hasBackpack) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(-10, -7, 5, 11);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-9, -5, 3, 4);
  }

  // 3. Legs / pants & shoes
  ctx.fillStyle = app.pantsColor;
  ctx.fillRect(-5, 3 + stride * 0.4, 4, 7);
  ctx.fillRect(1, 3 - stride * 0.4, 4, 7);
  ctx.fillStyle = app.shoesColor;
  ctx.fillRect(-5, 9 + stride * 0.4, 5, 3);
  ctx.fillRect(1, 9 - stride * 0.4, 5, 3);

  // 4. Torso / top style
  ctx.fillStyle = app.topColor;
  ctx.fillRect(-7, -7, 14, 12);
  if (app.top === 'tank') {
    ctx.fillStyle = app.skinColor;
    ctx.fillRect(-7, -6, 2, 7);
    ctx.fillRect(5, -6, 2, 7);
  } else if (app.top === 'jacket' || app.top === 'suit') {
    ctx.fillStyle = app.top === 'suit' ? '#f8fafc' : '#1e293b';
    ctx.fillRect(-2, -6, 4, 10);
    if (app.top === 'suit') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-1, -5, 2, 7);
    }
  } else if (app.top === 'hoodie') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(-4, -3, 8, 5);
  } else if (app.top === 'shirt') {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-6, -6, 12, 2);
  }

  // 5. Armor layer
  if (app.armor === 'vest') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-6, -6, 12, 9);
    ctx.fillStyle = '#475569';
    ctx.fillRect(-4, -4, 8, 5);
  } else if (app.armor === 'heavy') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-8, -7, 16, 11);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-6, -5, 12, 7);
  }

  // 6. Head & skin
  ctx.fillStyle = app.skinColor;
  ctx.fillRect(-6, -18, 12, 11);

  // 7. Scar
  if (app.scar) {
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(2, -15, 1, 5);
    ctx.fillRect(1, -14, 3, 1);
  }

  // 8. Hair back/sides & top
  ctx.fillStyle = app.hairColor;
  if (app.hairStyle === 'short') {
    ctx.fillRect(-6, -20, 12, 4);
    ctx.fillRect(-7, -18, 2, 5);
    ctx.fillRect(5, -18, 2, 5);
  } else if (app.hairStyle === 'mullet') {
    ctx.fillRect(-6, -20, 12, 4);
    ctx.fillRect(-7, -17, 2, 9);
    ctx.fillRect(5, -17, 2, 9);
  } else if (app.hairStyle === 'wolf') {
    ctx.fillRect(-7, -20, 14, 5);
    ctx.fillRect(-8, -15, 3, 7);
    ctx.fillRect(5, -15, 3, 7);
  } else if (app.hairStyle === 'braids') {
    ctx.fillRect(-6, -20, 12, 4);
    ctx.fillRect(-8, -15, 2, 10);
    ctx.fillRect(6, -15, 2, 10);
  } else if (app.hairStyle === 'rock') {
    ctx.fillRect(-2, -24, 4, 6);
    ctx.fillRect(-4, -21, 8, 3);
  }

  // 9. Beard
  if (app.beard === 'stubble') {
    ctx.fillStyle = 'rgba(20,20,20,0.45)';
    ctx.fillRect(-5, -10, 10, 3);
  } else if (app.beard === 'beard') {
    ctx.fillStyle = app.hairColor;
    ctx.fillRect(-6, -11, 12, 5);
  }

  // 10. Expression (eyes & mouth)
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-4, -14, 2, 2);
  ctx.fillRect(2, -14, 2, 2);
  if (app.expression === 'angry') {
    ctx.fillRect(-5, -16, 3, 1);
    ctx.fillRect(2, -16, 3, 1);
    ctx.fillRect(-2, -10, 4, 1);
  } else if (app.expression === 'smirk') {
    ctx.fillRect(-1, -10, 4, 1);
    ctx.fillRect(2, -11, 1, 1);
  } else if (app.expression === 'hurt') {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-3, -10, 5, 2);
  } else {
    ctx.fillRect(-2, -10, 4, 1);
  }

  // 11. Mask
  if (app.mask === 'surgical') {
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(-5, -12, 10, 4);
  } else if (app.mask === 'bandana') {
    ctx.fillStyle = app.hatColor;
    ctx.fillRect(-6, -12, 12, 5);
    ctx.fillStyle = '#fff';
    ctx.fillRect(-2, -11, 2, 2);
  } else if (app.mask === 'gas') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-6, -14, 12, 7);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(-4, -13, 3, 3);
    ctx.fillRect(1, -13, 3, 3);
  } else if (app.mask === 'clown') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-6, -16, 12, 8);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-1, -13, 3, 3);
  }

  // 12. Glasses
  if (app.glasses === 'shades') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-5, -15, 4, 3);
    ctx.fillRect(1, -15, 4, 3);
    ctx.fillRect(-1, -14, 2, 1);
  } else if (app.glasses === 'nerd') {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.strokeRect(-5, -15, 4, 3);
    ctx.strokeRect(1, -15, 4, 3);
  } else if (app.glasses === 'visor') {
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-6, -15, 12, 3);
  }

  // 13. Hat
  if (app.hat === 'cap') {
    ctx.fillStyle = app.hatColor;
    ctx.fillRect(-6, -21, 12, 5);
    ctx.fillRect(-6, -17, 15, 2);
  } else if (app.hat === 'beanie') {
    ctx.fillStyle = app.hatColor;
    ctx.fillRect(-6, -22, 12, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-6, -17, 12, 2);
  } else if (app.hat === 'helmet') {
    ctx.fillStyle = app.hatColor;
    ctx.beginPath();
    ctx.arc(0, -16, 8, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-8, -16, 16, 4);
  } else if (app.hat === 'cop_hat') {
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(-7, -22, 14, 5);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-6, -17, 14, 2);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-2, -21, 4, 3);
  } else if (app.hat === 'crown') {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-6, -21, 12, 4);
    ctx.fillRect(-6, -24, 2, 3);
    ctx.fillRect(-1, -25, 2, 4);
    ctx.fillRect(4, -24, 2, 3);
  }

  // Weapon hint in hand
  if (opts.weapon && opts.weapon !== 'fists') {
    ctx.save();
    ctx.rotate(opts.angle ?? 0);
    if (opts.swinging) ctx.rotate(-0.8);
    drawWeaponSprite(ctx, opts.weapon);
    ctx.restore();
  }

  ctx.restore();
}

function drawWeaponSprite(ctx: CanvasRenderingContext2D, weapon: WeaponId) {
  switch (weapon) {
    case 'pipe':
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(6, 2, 15, 3);
      break;
    case 'bat':
      ctx.fillStyle = '#d4a373';
      ctx.fillRect(6, 2, 17, 4);
      break;
    case 'katana':
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(6, 1, 22, 2.5);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(7, -1, 2, 6);
      break;
    case 'taser':
      ctx.fillStyle = '#facc15';
      ctx.fillRect(6, 1, 10, 5);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(15, 2, 3, 2);
      break;
    case 'pistol':
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(6, 1, 12, 4);
      break;
    case 'shotgun':
      ctx.fillStyle = '#78350f';
      ctx.fillRect(4, 2, 8, 4);
      ctx.fillStyle = '#334155';
      ctx.fillRect(10, 1, 13, 3.5);
      break;
    case 'smg':
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(6, 1, 13, 5);
      ctx.fillRect(11, 5, 3, 4);
      break;
    case 'rifle':
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(4, 1, 20, 4);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(10, -1, 6, 2);
      break;
    case 'flame':
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(4, 0, 16, 6);
      ctx.fillStyle = '#334155';
      ctx.fillRect(18, 2, 6, 3);
      break;
    case 'molotov':
      ctx.fillStyle = '#b45309';
      ctx.fillRect(8, 0, 5, 8);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(9, -3, 3, 3);
      break;
    case 'rocket':
      ctx.fillStyle = '#4d7c0f';
      ctx.fillRect(2, -1, 22, 6);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(22, 0, 4, 4);
      break;
    default:
      break;
  }
}

export function drawActor(ctx: CanvasRenderingContext2D, a: Actor, time: number) {
  if (a.dead || a.vehicleId !== null) return;

  if (a.appearance) {
    drawLayeredCharacter(ctx, a.appearance, a.x, a.y, {
      scale: a.isBoss ? 1.25 : 1,
      walkPhase: a.walkPhase,
      angle: a.angle,
      weapon: a.weapon,
      swinging: a.swingTimer > 0,
    });
  } else {
    // NPC fast layered draw
    const stride = Math.sin(a.walkPhase) * 2.5;
    ctx.save();
    ctx.translate(a.x, a.y);
    if (a.isBoss) ctx.scale(1.25, 1.25);

    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-5, 3 + stride * 0.4, 4, 6);
    ctx.fillRect(1, 3 - stride * 0.4, 4, 6);

    ctx.fillStyle = a.hurtTimer > 0 ? '#ffffff' : a.shirtColor;
    ctx.fillRect(-7, -6, 14, 11);

    ctx.fillStyle = a.bodyColor;
    ctx.fillRect(-5, -16, 10, 10);

    if (a.hatColor) {
      ctx.fillStyle = a.hatColor;
      ctx.fillRect(-6, -19, 12, 4);
    } else {
      ctx.fillStyle = a.hairColor;
      ctx.fillRect(-5, -18, 10, 3);
    }

    if (a.sunglasses) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-4, -13, 8, 2.5);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-3, -13, 2, 2);
      ctx.fillRect(1, -13, 2, 2);
    }

    if (a.weapon !== 'fists') {
      ctx.save();
      ctx.rotate(a.angle);
      if (a.swingTimer > 0) ctx.rotate(-0.8);
      drawWeaponSprite(ctx, a.weapon);
      ctx.restore();
    }

    ctx.restore();
  }

  // Status effects (stunned / burning)
  if (a.stunTimer && a.stunTimer > 0) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(a.x, a.y - 12, 10 + Math.sin(time * 24) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (a.burnTimer && a.burnTimer > 0) {
    ctx.fillStyle = '#f97316';
    ctx.fillRect(a.x - 4, a.y - 20 + Math.sin(time * 20) * 2, 8, 8);
  }

  // Quest giver gold marker
  if (a.hasQuest) {
    const bob = Math.sin(time * 6) * 3;
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('!', a.x, a.y - 28 + bob);
  }

  // Health bar when damaged or boss
  if (!a.isPlayer && (a.hp < a.maxHp || a.isBoss || a.isBounty)) {
    const bw = a.isBoss ? 36 : 22;
    const bh = 4;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(a.x - bw / 2, a.y - 25, bw, bh);
    ctx.fillStyle = a.isBoss ? '#f59e0b' : a.faction === 'cop' ? '#38bdf8' : '#ef4444';
    ctx.fillRect(a.x - bw / 2, a.y - 25, bw * Math.max(0, a.hp / a.maxHp), bh);
  }

  // Emotion icon above head (witness eye/phone, honk, alert, heart, etc.)
  if (a.emotion && a.emotionTimer && a.emotionTimer > 0) {
    const badgeY = a.y - 34;
    let bg = '#0f172a';
    let fg = '#facc15';
    let sym: string = a.emotion;
    if (a.emotion === 'eye') {
      bg = '#7c2d12';
      fg = '#fde047';
      sym = 'EYE';
    } else if (a.emotion === 'phone') {
      bg = '#991b1b';
      fg = '#ffffff';
      sym = '911';
    } else if (a.emotion === 'heart') {
      bg = '#9d174d';
      fg = '#fbcfe8';
      sym = '♥';
    } else if (a.emotion === 'honk') {
      bg = '#b45309';
      fg = '#fef08a';
      sym = '!!';
    } else if (a.emotion === 'angry') {
      bg = '#7f1d1d';
      fg = '#fca5a5';
      sym = '><';
    }
    ctx.font = 'bold 9px monospace';
    const w = Math.max(16, ctx.measureText(sym).width + 8);
    ctx.fillStyle = bg;
    ctx.fillRect(a.x - w / 2, badgeY - 7, w, 13);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 1;
    ctx.strokeRect(a.x - w / 2, badgeY - 7, w, 13);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sym, a.x, badgeY);
  }

  // Short speech bubble
  if (a.speech && a.speechTimer && a.speechTimer > 0) {
    ctx.font = 'bold 10px sans-serif';
    const w = ctx.measureText(a.speech).width + 12;
    const by = a.y - (a.emotion && a.emotionTimer && a.emotionTimer > 0 ? 52 : 34);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(a.x - w / 2, by - 9, w, 16);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(a.x - w / 2, by - 9, w, 16);
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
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

export function drawVehicle(ctx: CanvasRenderingContext2D, v: Vehicle, time: number, nightAlpha: number) {
  const l = v.length;
  const w = v.width;

  // Use pre-rendered sculpted 2.5D pixel-art vehicle sprite for core vehicles when ready
  const spriteKey: keyof typeof ATLAS.vehicles | null =
    v.type === 'taxi'
      ? 'taxi'
      : v.type === 'cop'
        ? 'cop'
        : v.type === 'armored_van' || v.type === 'swat_van'
          ? 'armored_van'
          : v.type === 'muscle'
            ? 'muscle'
            : v.type === 'firetruck'
              ? 'firetruck'
              : v.type === 'ambulance'
                ? 'ambulance'
                : v.type === 'garbage'
                  ? 'garbage'
                  : v.type === 'sedan'
                    ? 'car'
                    : null;
  const sp = spriteKey ? ATLAS.vehicles[spriteKey] : null;
  if (sp) {
    // Fixed world-space SE cast shadow so the sun direction stays grounded as vehicles turn
    ctx.save();
    ctx.translate(v.x + 5, v.y + 7);
    ctx.rotate(v.angle);
    ctx.fillStyle = 'rgba(6, 9, 14, 0.42)';
    fillRoundBox(ctx, -l / 2, -w / 2, l * 1.12, w * 1.08, 6);
    ctx.restore();

    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(v.angle);
    // Keep 3/4 side doors and rubber wheels facing downward when driving left
    if (Math.cos(v.angle) < -0.05) {
      ctx.scale(1, -1);
    }
    const drawL = Math.max(l * 1.18, 64);
    const drawH = Math.round((sp.h / sp.w) * drawL);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sp.canvas, -drawL / 2, -drawH / 2 - 2, drawL, drawH);

    // Subtle color tint for muscle cars / destroyed char overlay
    if (v.destroyed) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(20, 18, 16, 0.62)';
      ctx.fillRect(-drawL / 2, -drawH / 2 - 2, drawL, drawH);
      ctx.globalCompositeOperation = 'source-over';
    }

    // Dynamic police / SWAT siren glow
    if ((v.type === 'cop' || v.type === 'swat_van') && !v.destroyed) {
      const flash = Math.sin(time * 16 + v.sirenPhase) > 0;
      ctx.drawImage(getGlowSprite(flash ? 'rgba(239,68,68,0.4)' : 'rgba(59,130,246,0.38)', 30), -30, -30);
    }

    // Night headlight cones
    if (nightAlpha > 0.16 && !v.destroyed) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.18)';
      ctx.beginPath();
      ctx.moveTo(l / 2 + 2, -w / 2 + 4);
      ctx.lineTo(l / 2 + 145, -46);
      ctx.lineTo(l / 2 + 145, 46);
      ctx.lineTo(l / 2 + 2, w / 2 - 4);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.rotate(v.angle);

  const isHeavy = v.type === 'swat_van' || v.type === 'armored_van' || v.type === 'firetruck' || v.type === 'ambulance' || v.type === 'icecream' || v.type === 'garbage';
  const corner = isHeavy ? 4 : 6;

  // Crisp soft drop shadow under chassis
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  fillRoundBox(ctx, -l / 2 + 3, -w / 2 + 5, l, w, corner);

  if (v.type === 'bike') {
    ctx.fillStyle = '#090d12';
    fillRoundBox(ctx, -l / 2 - 1, -4.5, 11, 9, 3);
    fillRoundBox(ctx, l / 2 - 10, -4.5, 11, 9, 3);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(-l / 2 + 1, -3, 7, 6);
    ctx.fillRect(l / 2 - 8, -3, 7, 6);
    ctx.fillStyle = '#090d12';
    fillRoundBox(ctx, -l / 2 + 3, -w / 2 + 1, l - 6, w - 2, 4);
    ctx.fillStyle = v.destroyed ? '#3f3f46' : v.color;
    fillRoundBox(ctx, -l / 2 + 4, -w / 2 + 2, l - 8, w - 4, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(-4, -2, 8, 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(l / 2 - 11, -w / 2 - 2, 3, w + 4);
    ctx.fillStyle = '#111827';
    ctx.fillRect(-6, -3.5, 8, 7); // seat
  } else if (v.type === 'garbage') {
    ctx.fillStyle = '#0b0f14';
    ctx.fillRect(-l / 2 + 4, -w / 2 - 2.5, 12, 4.5);
    ctx.fillRect(-l / 2 + 4, w / 2 - 2, 12, 4.5);
    ctx.fillRect(l / 2 - 16, -w / 2 - 2.5, 12, 4.5);
    ctx.fillRect(l / 2 - 16, w / 2 - 2, 12, 4.5);
    ctx.fillStyle = '#0b0f14';
    fillRoundBox(ctx, -l / 2 - 1.5, -w / 2 - 1.5, l + 3, w + 3, 4);
    ctx.fillStyle = v.destroyed ? '#3f3f46' : v.color;
    fillRoundBox(ctx, -l / 2, -w / 2, l - 16, w, 3);
    // Compactor ribs
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let rx = -l / 2 + 10; rx < l / 2 - 20; rx += 8) ctx.fillRect(rx, -w / 2 + 2, 2, w - 4);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(-l / 2 + 2, -w / 2 + 2, l - 22, 4);
    ctx.fillStyle = v.destroyed ? '#52525b' : '#cbd5e1';
    fillRoundBox(ctx, l / 2 - 17, -w / 2 + 1.5, 17, w - 3, 3);
    ctx.fillStyle = '#1e293b';
    fillRoundBox(ctx, l / 2 - 9, -w / 2 + 3.5, 7, w - 7, 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(l / 2 - 8, -w / 2 + 4.5, 5, w - 9);
    ctx.fillStyle = 'rgba(224,242,254,0.7)';
    ctx.fillRect(l / 2 - 7, -w / 2 + 5, 2, w - 12);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-l / 2 + 3, -w / 2 + 3, 5, w - 6);
  } else {
    // Tires with crisp edges
    ctx.fillStyle = '#090d12';
    ctx.fillRect(-l / 2 + 6, -w / 2 - 2.5, 11, 4.5);
    ctx.fillRect(-l / 2 + 6, w / 2 - 2, 11, 4.5);
    ctx.fillRect(l / 2 - 17, -w / 2 - 2.5, 11, 4.5);
    ctx.fillRect(l / 2 - 17, w / 2 - 2, 11, 4.5);

    // Side mirrors
    ctx.fillStyle = '#0b0f14';
    ctx.fillRect(6, -w / 2 - 3, 4, 3);
    ctx.fillRect(6, w / 2, 4, 3);

    // Crisp dark rounded chassis outline
    ctx.fillStyle = '#0b0f14';
    fillRoundBox(ctx, -l / 2 - 1.5, -w / 2 - 1.5, l + 3, w + 3, corner + 1);

    // Main body fill + metallic roof shading
    ctx.fillStyle = v.destroyed ? '#3f3f46' : v.color;
    fillRoundBox(ctx, -l / 2, -w / 2, l, w, corner);
    if (!v.destroyed) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(-l / 2 + 3, -w / 2 + 1.5, l - 6, 4);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(-l / 2 + 3, w / 2 - 4, l - 6, 3);
    }

    // Hood contour lines & chrome front/rear bumpers
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(l / 2 - 14, -w / 2 + 4, 1, w - 8);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(l / 2 - 12, -w / 2 + 4, 8, 4);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(l / 2 - 2.5, -w / 2 + 3, 2.5, w - 6);
    ctx.fillRect(-l / 2, -w / 2 + 3, 2.5, w - 6);

    // Framed tinted windshield & rear glass with diagonal specular streak
    ctx.fillStyle = '#0f172a';
    fillRoundBox(ctx, 3, -w / 2 + 3, 12, w - 6, 2);
    fillRoundBox(ctx, -16, -w / 2 + 3, 9, w - 6, 2);
    ctx.fillStyle = '#38bdf8';
    fillRoundBox(ctx, 4.5, -w / 2 + 4.5, 9, w - 9, 1.5);
    fillRoundBox(ctx, -14.5, -w / 2 + 4.5, 6, w - 9, 1.5);
    ctx.fillStyle = 'rgba(224,242,254,0.75)';
    ctx.fillRect(6, -w / 2 + 5.5, 3, w - 13);
    ctx.fillRect(10.5, -w / 2 + 5.5, 1.5, w - 15);
    ctx.fillRect(-13, -w / 2 + 5.5, 2, w - 13);

    // Roof panel bevel
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    fillRoundBox(ctx, -7, -w / 2 + 4, 10, w - 8, 2);

    // Roof accents by vehicle type
    if (v.type === 'truck') {
      ctx.fillStyle = '#18181b';
      fillRoundBox(ctx, -l / 2 + 2.5, -w / 2 + 3, l * 0.46, w - 6, 2);
      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(-l / 2 + 5, -w / 2 + 4.5, l * 0.38, 2);
      ctx.fillStyle = '#71717a';
      ctx.fillRect(-l / 2 + 5, w / 2 - 6.5, l * 0.38, 1.5);
    } else if (v.type === 'taxi') {
      ctx.fillStyle = '#0f172a';
      fillRoundBox(ctx, -6, -4.5, 12, 9, 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-4, -3, 8, 6);
    } else if (v.type === 'swat_van' || v.type === 'armored_van') {
      ctx.fillStyle = '#0f172a';
      fillRoundBox(ctx, -l / 2 + 4, -w / 2 + 3.5, l - 19, w - 7, 2);
      ctx.fillStyle = v.type === 'armored_van' ? '#cbd5e1' : '#334155';
      fillRoundBox(ctx, -l / 2 + 5.5, -w / 2 + 5, l - 22, w - 10, 1.5);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-9, -w / 2 + 7, 14, 2.5);
      ctx.fillRect(-9, w / 2 - 9.5, 14, 2.5);
      if (v.type === 'swat_van') {
        const flash = Math.sin(time * 16 + v.sirenPhase) > 0;
        ctx.fillStyle = flash ? '#ef4444' : '#3b82f6';
        ctx.fillRect(-1, -7, 4, 6);
        ctx.fillStyle = flash ? '#3b82f6' : '#ef4444';
        ctx.fillRect(-1, 1, 4, 6);
        ctx.drawImage(getGlowSprite(flash ? 'rgba(59,130,246,0.36)' : 'rgba(239,68,68,0.36)', 28), -28, -28);
      } else {
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(-l / 2 + 9, -4.5, 11, 9);
        ctx.fillStyle = '#bbf7d0';
        ctx.fillRect(-l / 2 + 12, -2, 5, 4);
      }
    } else if (v.type === 'firetruck') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-l / 2 + 5, -w / 2 + 2, l - 22, 3);
      ctx.fillRect(-l / 2 + 5, w / 2 - 5, l - 22, 3);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-l / 2 + 8, -4.5, l - 26, 9);
      ctx.fillStyle = '#334155';
      for (let lx = -l / 2 + 12; lx < l / 2 - 20; lx += 5.5) ctx.fillRect(lx, -3.5, 2, 7);
      const flash = Math.sin(time * 15 + v.sirenPhase) > 0;
      ctx.drawImage(getGlowSprite(flash ? 'rgba(239,68,68,0.4)' : 'rgba(254,240,138,0.32)', 30), -30, -30);
    } else if (v.type === 'icecream') {
      ctx.fillStyle = '#f472b6';
      fillRoundBox(ctx, -l / 2 + 4, -w / 2 + 4, l - 18, w - 8, 2);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(-6, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ec4899';
      ctx.beginPath(); ctx.arc(-6, 0, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (v.type === 'ambulance') {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-10, -3, 12, 6);
      ctx.fillRect(-7, -6, 6, 12);
      const flash = Math.sin(time * 14 + v.sirenPhase) > 0;
      ctx.drawImage(getGlowSprite(flash ? 'rgba(239,68,68,0.34)' : 'rgba(59,130,246,0.3)', 26), -26, -26);
    } else if (v.type === 'muscle') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-l / 2 + 1, -4, l - 2, 2.8);
      ctx.fillRect(-l / 2 + 1, 1.5, l - 2, 2.8);
      ctx.fillStyle = '#0b0f14';
      ctx.fillRect(-l / 2 + 1.5, -w / 2 + 1, 4.5, w - 2); // spoiler
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(l / 2 - 11, -3, 5, 6); // hood scoop
    } else if (v.type === 'cop') {
      ctx.fillStyle = '#f8fafc';
      fillRoundBox(ctx, -11, -w / 2 + 2, 19, w - 4, 2);
      const flash = Math.sin(time * 16 + v.sirenPhase) > 0;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-3, -8.5, 6, 17);
      ctx.fillStyle = flash ? '#ef4444' : '#3b82f6';
      ctx.fillRect(-2, -7.5, 4, 6.5);
      ctx.fillStyle = flash ? '#3b82f6' : '#ef4444';
      ctx.fillRect(-2, 1, 4, 6.5);
      ctx.drawImage(getGlowSprite(flash ? 'rgba(239,68,68,0.36)' : 'rgba(59,130,246,0.34)', 28), -28, -28);
    }
  }

  // Headlights & red taillights
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(l / 2 - 2.5, -w / 2 + 3.5, 3, 5);
  ctx.fillRect(l / 2 - 2.5, w / 2 - 8.5, 3, 5);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(-l / 2 - 1, -w / 2 + 3.5, 2.5, 5);
  ctx.fillRect(-l / 2 - 1, w / 2 - 8.5, 2.5, 5);

  if (nightAlpha > 0.16 && !v.destroyed) {
    ctx.fillStyle = 'rgba(254, 240, 138, 0.16)';
    ctx.beginPath();
    ctx.moveTo(l / 2, -w / 2 + 4);
    ctx.lineTo(l / 2 + 140, -44);
    ctx.lineTo(l / 2 + 140, 44);
    ctx.lineTo(l / 2, w / 2 - 4);
    ctx.fill();
  }

  ctx.restore();
}

export function drawPickup(ctx: CanvasRenderingContext2D, p: Pickup, time: number) {
  const bob = Math.sin(time * 4 + p.bobPhase) * 2.5;
  ctx.save();
  ctx.translate(p.x, p.y + bob);

  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 7 - bob, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const colors: Record<Pickup['kind'], string> = {
    cash: '#22c55e',
    scrap: '#94a3b8',
    medkit: '#f8fafc',
    ammo: '#f59e0b',
    grenade: '#4d7c0f',
    armor: '#38bdf8',
    soda: '#f43f5e',
    weapon: '#a855f7',
  };
  ctx.fillStyle = colors[p.kind];
  ctx.fillRect(-7, -6, 14, 12);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-7, -6, 14, 12);

  if (p.kind === 'medkit') {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-2, -4, 4, 8);
    ctx.fillRect(-4, -2, 8, 4);
  } else if (p.kind === 'cash') {
    ctx.fillStyle = '#064e3b';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 1);
  }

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
  ctx.strokeStyle = activeColor;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(angle) * range, y + Math.sin(angle) * range);
  ctx.stroke();

  if (spread > 0.1) {
    ctx.strokeStyle = 'rgba(250,204,21,0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle - spread / 2) * range * 0.85, y + Math.sin(angle - spread / 2) * range * 0.85);
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle + spread / 2) * range * 0.85, y + Math.sin(angle + spread / 2) * range * 0.85);
    ctx.stroke();
  }

  ctx.setLineDash([]);
  const rx = x + Math.cos(angle) * Math.min(range, 210);
  const ry = y + Math.sin(angle) * Math.min(range, 210);
  ctx.strokeStyle = activeColor;
  ctx.beginPath();
  ctx.arc(rx, ry, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawAnimal(ctx: CanvasRenderingContext2D, a: Animal, time: number) {
  const sp = ATLAS.animals[a.species];
  const moving = Math.hypot(a.vx, a.vy) > 6;
  const hop = moving ? Math.abs(Math.sin(time * (a.species === 'pigeon' ? 14 : 9) + a.hopPhase)) * (a.species === 'pigeon' ? 4 : 3) : 0;
  const faceLeft = Math.cos(a.angle) < -0.05;

  // Soft ground contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(a.x, a.y + 4, a.species === 'deer' ? 13 : a.species === 'pigeon' ? 6 : 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(a.x, a.y - hop);
  if (faceLeft) ctx.scale(-1, 1);

  if (sp) {
    const drawH = a.species === 'deer' ? 34 : a.species === 'dog' ? 24 : a.species === 'cat' ? 20 : 16;
    const drawW = Math.round((sp.w / sp.h) * drawH);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sp.canvas, -drawW / 2, -drawH + 6, drawW, drawH);
    if (a.hurtTimer > 0) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(239, 68, 68, 0.5)';
      ctx.fillRect(-drawW / 2, -drawH + 6, drawW, drawH);
      ctx.globalCompositeOperation = 'source-over';
    }
  } else {
    ctx.fillStyle = a.species === 'dog' ? '#d4a359' : a.species === 'cat' ? '#f97316' : a.species === 'deer' ? '#9a6337' : '#94a3b8';
    ctx.beginPath();
    ctx.ellipse(0, -4, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawCorpse(ctx: CanvasRenderingContext2D, c: Corpse) {
  ctx.save();
  ctx.translate(c.x, c.y);

  // Stylized crimson blood pool underneath body
  ctx.fillStyle = 'rgba(127, 29, 29, 0.72)';
  ctx.beginPath();
  ctx.ellipse(2, 2, c.bloodRadius, c.bloodRadius * 0.65, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(185, 28, 28, 0.58)';
  ctx.beginPath();
  ctx.ellipse(-2, 1, c.bloodRadius * 0.58, c.bloodRadius * 0.42, -0.2, 0, Math.PI * 2);
  ctx.fill();

  if (c.isAnimal && c.species) {
    ctx.rotate(c.angle + Math.PI / 2);
    const sp = ATLAS.animals[c.species];
    if (sp) {
      const drawH = c.species === 'deer' ? 28 : c.species === 'pigeon' ? 14 : 18;
      const drawW = Math.round((sp.w / sp.h) * drawH);
      ctx.globalAlpha = 0.85;
      ctx.drawImage(sp.canvas, -drawW / 2, -drawH / 2, drawW, drawH);
    }
    ctx.restore();
    return;
  }

  // Lying flat human corpse with crisp dark outline
  ctx.rotate(c.angle);
  ctx.fillStyle = '#0f1419';
  ctx.fillRect(-13, -6, 26, 12);
  // Legs
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-12, -4, 9, 8);
  // Torso shirt
  ctx.fillStyle = c.shirtColor;
  ctx.fillRect(-3, -5, 10, 10);
  // Head
  ctx.fillStyle = c.skinColor;
  ctx.beginPath();
  ctx.arc(10, 0, 4.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.hairColor;
  ctx.fillRect(9, -4.5, 4, 9);
  if (c.hatColor && c.hatColor !== 'transparent') {
    ctx.fillStyle = c.hatColor;
    ctx.fillRect(8, -5, 5, 6);
  }
  ctx.restore();
}
