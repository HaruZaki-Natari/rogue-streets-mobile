import { TILE_SIZE } from './constants';
import {
  Actor,
  BuildingDef,
  CharacterAppearance,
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
    ctx.fillStyle = v % 2 === 0 ? '#4e8a42' : '#4a833e';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#5c9c4d';
    ctx.fillRect((v * 7) % 24, (v * 5) % 24, 4, 2);
    ctx.fillRect((v * 11 + 8) % 26, (v * 9 + 6) % 26, 3, 2);
    ctx.fillStyle = '#3d6f33';
    ctx.fillRect((v * 5 + 3) % 26, (v * 13 + 4) % 26, 2, 3);
    if (ground === 'grass_flower') {
      ctx.fillStyle = v % 2 === 0 ? '#fde047' : '#f472b6';
      ctx.fillRect(6 + v * 3, 8 + v * 2, 3, 3);
      ctx.fillStyle = '#fff';
      ctx.fillRect(7 + v * 3, 9 + v * 2, 1, 1);
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(22 - v * 2, 20 - v, 3, 3);
    }
  } else if (ground === 'dirt') {
    ctx.fillStyle = v % 2 === 0 ? '#8c6e50' : '#85674b';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#73573d';
    ctx.fillRect((v * 6 + 3) % 26, (v * 11) % 26, 3, 2);
    ctx.fillStyle = '#a08262';
    ctx.fillRect((v * 9 + 5) % 26, (v * 7 + 10) % 26, 2, 2);
  } else if (ground === 'sand') {
    ctx.fillStyle = v % 2 === 0 ? '#e3c78a' : '#dec082';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#cfa968';
    ctx.fillRect(4 + v * 5, 10, 6, 2);
    ctx.fillRect(14 - v * 2, 24, 5, 2);
  } else if (ground === 'water') {
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(0, (v * 8) % s, s, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(4 + v * 4, 8 + v * 3, 8, 2);
  } else if (ground === 'road_h' || ground === 'road_v' || ground === 'road_x') {
    ctx.fillStyle = v === 3 ? '#3b4048' : '#353a42';
    ctx.fillRect(0, 0, s, s);
    // Asphalt speckle & occasional crack/patch for city atmosphere
    ctx.fillStyle = '#2b2f36';
    ctx.fillRect((v * 7) % 28, (v * 13) % 28, 3, 2);
    ctx.fillStyle = '#474e59';
    ctx.fillRect((v * 11 + 4) % 28, (v * 5 + 8) % 28, 2, 2);
    if (v === 2 && ground !== 'road_x') {
      ctx.fillStyle = '#24272d';
      ctx.fillRect(8, 12, 1, 7);
      ctx.fillRect(9, 18, 4, 1);
      ctx.fillRect(13, 19, 1, 4);
    }
    if (v === 1 && ground !== 'road_x') {
      ctx.fillStyle = '#2f343c';
      ctx.fillRect(18, 6, 9, 8);
    }
    if (ground === 'road_h') {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.52)';
      ctx.fillRect(4, s / 2 - 1, 10, 2);
      ctx.fillRect(20, s / 2 - 1, 10, 2);
    } else if (ground === 'road_v') {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.52)';
      ctx.fillRect(s / 2 - 1, 4, 2, 10);
      ctx.fillRect(s / 2 - 1, 20, 2, 10);
    } else if (ground === 'road_x') {
      // Crosswalk faded white stripes
      ctx.fillStyle = 'rgba(241, 245, 249, 0.42)';
      for (let i = 3; i < s - 3; i += 7) {
        ctx.fillRect(i, 2, 4, 6);
        ctx.fillRect(i, s - 8, 4, 6);
      }
    }
  } else if (ground === 'sidewalk') {
    ctx.fillStyle = v % 2 === 0 ? '#a8adb5' : '#a1a6ae';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#8b9099';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, s - 1, s - 1);
    ctx.fillStyle = '#b9bec7';
    ctx.fillRect(2, 2, s - 4, 2);
  } else if (ground === 'floor_wood') {
    ctx.fillStyle = v % 2 === 0 ? '#9c6e44' : '#94673f';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#754f2d';
    for (let y = 7; y < s; y += 8) ctx.fillRect(0, y, s, 1);
    ctx.fillRect(v * 8 + 4, 0, 1, 8);
    ctx.fillRect((v * 8 + 18) % s, 16, 1, 8);
  } else if (ground === 'floor_tile') {
    ctx.fillStyle = v % 2 === 0 ? '#e2e8f0' : '#cbd5e1';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 0, s / 2, s / 2);
    ctx.fillRect(s / 2, s / 2, s / 2, s / 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(2, 2, 6, 2);
  } else if (ground === 'floor_concrete') {
    ctx.fillStyle = v % 2 === 0 ? '#6f7782' : '#69717c';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#5a626d';
    ctx.fillRect(0, s - 1, s, 1);
    ctx.fillRect(s - 1, 0, 1, s);
    if (v === 3) {
      ctx.fillStyle = '#525863';
      ctx.fillRect(6, 10, 5, 4);
    }
  } else if (ground === 'floor_carpet') {
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(2, 2, s - 4, s - 4);
    ctx.fillStyle = 'rgba(250,204,21,0.35)';
    ctx.fillRect(4, 14, s - 8, 4);
  } else {
    // rubble
    ctx.fillStyle = '#52525b';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#71717a';
    ctx.fillRect(4, 6, 6, 5);
    ctx.fillRect(18, 18, 8, 6);
    ctx.fillStyle = '#3f3f46';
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

  if (tile.ground === 'water') {
    const wave = Math.sin(time * 2.2 + tx * 0.7 + ty * 0.5) * 3;
    ctx.fillStyle = 'rgba(191,219,254,0.32)';
    ctx.fillRect(px + 6 + wave, py + 12, 12, 2);
  }

  // Subtle wet rain puddles reflecting sky light on roads & sidewalks
  if (
    isWet &&
    tile.variant === 0 &&
    !tile.buildingId &&
    (tile.ground === 'road_h' || tile.ground === 'road_v' || tile.ground === 'sidewalk')
  ) {
    ctx.fillStyle = 'rgba(147, 197, 253, 0.24)';
    ctx.beginPath();
    ctx.ellipse(px + 16, py + 18, 10, 6, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(px + 12, py + 16, 4, 1);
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
      const sway = Math.sin(time * 1.4 + tx * 0.9 + ty) * 1.8;
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(x + 12, y + 16, 8, 14);
      ctx.fillStyle = '#1b5e20';
      ctx.beginPath();
      ctx.arc(x + 16 + sway, y + 8, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2e7d32';
      ctx.beginPath();
      ctx.arc(x + 14 + sway, y + 5, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4caf50';
      ctx.beginPath();
      ctx.arc(x + 11 + sway, y + 2, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'pine': {
      const sway = Math.sin(time * 1.2 + tx) * 1.4;
      ctx.fillStyle = '#4e342e';
      ctx.fillRect(x + 13, y + 18, 6, 12);
      ctx.fillStyle = '#14452f';
      ctx.beginPath();
      ctx.moveTo(x + 16 + sway, y - 16);
      ctx.lineTo(x + 30, y + 18);
      ctx.lineTo(x + 2, y + 18);
      ctx.fill();
      ctx.fillStyle = '#1e6b45';
      ctx.beginPath();
      ctx.moveTo(x + 16 + sway, y - 16);
      ctx.lineTo(x + 25, y + 6);
      ctx.lineTo(x + 7, y + 6);
      ctx.fill();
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
    case 'crate':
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
    case 'barrel_explosive':
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(x + 7, y + 5, 18, 24);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x + 9, y + 7, 14, 20);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + 7, y + 14, 18, 5);
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(x + 13, y + 3, 6, 3);
      break;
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
    case 'hydrant':
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x + 11, y + 12, 10, 16);
      ctx.fillRect(x + 9, y + 15, 14, 4);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x + 12, y + 10, 8, 4);
      break;
    case 'trashcan':
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 8, y + 10, 16, 18);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x + 7, y + 8, 18, 4);
      break;
    case 'dumpster':
      ctx.fillStyle = lootCooldown && lootCooldown > 0 ? '#3f6212' : '#166534';
      ctx.fillRect(x + 1, y + 6, 30, 22);
      ctx.fillStyle = '#14532d';
      ctx.fillRect(x + 1, y + 4, 30, 5);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 4, y + 13, 24, 3);
      if (!lootCooldown || lootCooldown <= 0) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(x + 13, y + 2, 6, 2);
      }
      break;
    case 'bench':
      ctx.fillStyle = '#78350f';
      ctx.fillRect(x + 3, y + 12, 26, 6);
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(x + 3, y + 19, 26, 5);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 6, y + 24, 4, 4);
      ctx.fillRect(x + 22, y + 24, 4, 4);
      break;
    case 'barricade':
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + 2, y + 12, 28, 8);
      ctx.fillStyle = '#111827';
      ctx.fillRect(x + 6, y + 12, 5, 8);
      ctx.fillRect(x + 18, y + 12, 5, 8);
      break;
    case 'campfire': {
      const flick = Math.sin(time * 16 + tx) * 2;
      ctx.fillStyle = '#5c3a21';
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
  const roofLift = 20;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, b.roofAlpha));

  // Exterior wall upper facade covering bottom edge so interiors are 100% hidden when closed
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(px + 8, py + ph - 6, pw, 12);

  ctx.fillStyle = b.wallColor;
  ctx.fillRect(px, py + ph - 32, pw, 32);

  // Subtle brick/stucco courses on facade
  ctx.fillStyle = 'rgba(0,0,0,0.09)';
  for (let y = py + ph - 28; y < py + ph; y += 6) {
    ctx.fillRect(px, y, pw, 1);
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

  // Exterior windows (warm lit at night)
  const doorPx = b.doorTx * TILE_SIZE;
  for (let tx = b.tx + 1; tx < b.tx + b.tw - 1; tx += 2) {
    const wx = tx * TILE_SIZE + 6;
    if (Math.abs(tx - b.doorTx) < 1 && b.doorTy === b.ty + b.th - 1) continue;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(wx - 2, py + ph - 24, 22, 16);
    ctx.fillStyle = nightAlpha > 0.25 ? '#fde68a' : '#7dd3fc';
    ctx.fillRect(wx, py + ph - 22, 18, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(wx + 2, py + ph - 20, 4, 8);
  }

  // Closed door indicator on exterior facade
  if (b.doorTy === b.ty + b.th - 1) {
    ctx.fillStyle = '#451a03';
    ctx.fillRect(doorPx + 3, py + ph - 24, 26, 24);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(doorPx + 6, py + ph - 21, 20, 21);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(doorPx + 22, py + ph - 11, 3, 3);
  }

  // Shop / diner awning stripes on front facade
  if (b.awningColor) {
    ctx.fillStyle = b.awningColor;
    ctx.fillRect(px + 8, py + ph - 32, pw - 16, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let ax = px + 14; ax < px + pw - 16; ax += 18) {
      ctx.fillRect(ax, py + ph - 32, 7, 10);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(px + 8, py + ph - 22, pw - 16, 3);
  }

  // Fire escape ladder on side
  if (b.hasFireEscape) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(px + pw - 12, py - roofLift + 16, 10, ph - 18);
    ctx.fillStyle = '#475569';
    for (let ry = py - roofLift + 22; ry < py + ph - 12; ry += 10) {
      ctx.fillRect(px + pw - 10, ry, 6, 2);
    }
  }

  // Main Roof Deck
  ctx.fillStyle = b.roofColor;
  ctx.fillRect(px - 2, py - roofLift, pw + 4, ph - 10 + roofLift - 2);

  // Roof texture details
  if (b.roofStyle === 'tin') {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let rx = px; rx < px + pw; rx += 12) {
      ctx.fillRect(rx, py - roofLift, 2, ph - 12 + roofLift);
    }
    ctx.fillStyle = 'rgba(180,83,9,0.22)';
    ctx.fillRect(px + 20, py + 10, 44, 28);
  } else if (b.roofStyle === 'shingle') {
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    for (let ry = py - roofLift + 8; ry < py + ph - 32; ry += 10) {
      ctx.fillRect(px, ry, pw, 2);
    }
    // Roof ridge line
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(px, py + (ph - 30 - roofLift) / 2, pw, 5);
  } else if (b.roofStyle === 'brick_flat' || b.roofStyle === 'concrete') {
    // Raised parapet ledge
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 4;
    ctx.strokeRect(px + 4, py - roofLift + 4, pw - 8, ph - 18 + roofLift - 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 8, py - roofLift + 8, pw - 16, ph - 26 + roofLift - 2);
  } else if (b.roofStyle === 'skylight') {
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 5;
    ctx.strokeRect(px + 6, py - roofLift + 6, pw - 12, ph - 22 + roofLift - 2);
    const sx = px + pw * 0.25;
    const sy = py + ph * 0.14;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(sx, sy, pw * 0.5, ph * 0.38);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(sx + 8, sy + 6, 18, ph * 0.26);
  }

  // Rooftop props: AC unit
  if (b.hasAcUnit) {
    const ax = px + 20;
    const ay = py - roofLift + 22;
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ax, ay, 24, 18);
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(ax + 12, ay + 9, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rooftop water tank
  if (b.hasWaterTank) {
    const wx = px + pw - 42;
    const wy = py - roofLift + 20;
    ctx.fillStyle = '#475569';
    ctx.fillRect(wx, wy, 24, 24);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(wx + 12, wy + 12, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.arc(wx + 9, wy + 9, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Swaying rooftop clothesline
  if (b.hasClothesline) {
    const ly = py + 18;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px + 22, ly);
    ctx.lineTo(px + pw - 22, ly);
    ctx.stroke();
    const sway = Math.sin(time * 3.1 + b.id) * 2.5;
    const colors = ['#ef4444', '#38bdf8', '#facc15', '#f8fafc'];
    for (let i = 0; i < Math.min(4, Math.floor((pw - 50) / 26)); i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(px + 34 + i * 26 + sway, ly + 1, 14, 12);
    }
  }

  // Front roof sign plaque
  if (b.signText) {
    ctx.font = 'bold 12px monospace';
    const tw = ctx.measureText(b.signText).width + 14;
    const sx = px + pw / 2 - tw / 2;
    const sy = py + ph - 48;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(sx, sy, tw, 17);
    ctx.strokeStyle = b.awningColor || '#f59e0b';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx, sy, tw, 17);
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

export function drawVehicle(ctx: CanvasRenderingContext2D, v: Vehicle, time: number, nightAlpha: number) {
  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.rotate(v.angle);

  const l = v.length;
  const w = v.width;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.fillRect(-l / 2 + 2, -w / 2 + 4, l, w);

  if (v.type === 'bike') {
    ctx.fillStyle = '#111827';
    ctx.fillRect(-l / 2, -4, 9, 8);
    ctx.fillRect(l / 2 - 9, -4, 9, 8);
    ctx.fillStyle = v.destroyed ? '#3f3f46' : v.color;
    ctx.fillRect(-l / 2 + 4, -w / 2 + 2, l - 8, w - 4);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(l / 2 - 12, -w / 2 - 1, 3, w + 2);
  } else if (v.type === 'garbage') {
    ctx.fillStyle = '#111827';
    ctx.fillRect(-l / 2 + 4, -w / 2 - 2, 12, 4);
    ctx.fillRect(-l / 2 + 4, w / 2 - 2, 12, 4);
    ctx.fillRect(l / 2 - 16, -w / 2 - 2, 12, 4);
    ctx.fillRect(l / 2 - 16, w / 2 - 2, 12, 4);
    ctx.fillStyle = v.destroyed ? '#3f3f46' : v.color;
    ctx.fillRect(-l / 2, -w / 2, l - 16, w); // compactor body
    ctx.fillStyle = v.destroyed ? '#52525b' : '#cbd5e1';
    ctx.fillRect(l / 2 - 17, -w / 2 + 2, 17, w - 4); // cab
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(l / 2 - 8, -w / 2 + 4, 6, w - 8);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-l / 2 + 4, -w / 2 + 3, 5, w - 6);
  } else {
    // Tires
    ctx.fillStyle = '#111827';
    ctx.fillRect(-l / 2 + 6, -w / 2 - 2, 10, 4);
    ctx.fillRect(-l / 2 + 6, w / 2 - 2, 10, 4);
    ctx.fillRect(l / 2 - 16, -w / 2 - 2, 10, 4);
    ctx.fillRect(l / 2 - 16, w / 2 - 2, 10, 4);

    // Body
    ctx.fillStyle = v.destroyed ? '#3f3f46' : v.color;
    ctx.fillRect(-l / 2, -w / 2, l, w);

    // Windshield & rear window
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(4, -w / 2 + 4, 10, w - 8);
    ctx.fillRect(-14, -w / 2 + 4, 7, w - 8);

    // Roof
    if (v.type === 'truck') {
      ctx.fillStyle = '#27272a';
      ctx.fillRect(-l / 2 + 3, -w / 2 + 3, l * 0.44, w - 6);
    } else if (v.type === 'ambulance') {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-10, -3, 12, 6);
      ctx.fillRect(-7, -6, 6, 12);
    } else if (v.type === 'muscle') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-l / 2, -4, l, 3);
      ctx.fillRect(-l / 2, 2, l, 3);
    } else if (v.type === 'cop') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-12, -w / 2 + 2, 20, w - 4);
      const flash = Math.sin(time * 16 + v.sirenPhase) > 0;
      ctx.fillStyle = flash ? '#ef4444' : '#3b82f6';
      ctx.fillRect(-2, -8, 5, 7);
      ctx.fillStyle = flash ? '#3b82f6' : '#ef4444';
      ctx.fillRect(-2, 1, 5, 7);
    }
  }

  // Headlights
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(l / 2 - 2, -w / 2 + 3, 3, 5);
  ctx.fillRect(l / 2 - 2, w / 2 - 8, 3, 5);

  if (nightAlpha > 0.2 && !v.destroyed) {
    ctx.fillStyle = 'rgba(254, 240, 138, 0.14)';
    ctx.beginPath();
    ctx.moveTo(l / 2, -w / 2 + 4);
    ctx.lineTo(l / 2 + 120, -40);
    ctx.lineTo(l / 2 + 120, 40);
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
