import { TILE_SIZE } from './constants';
import { Actor, GroundType, PropType, Station, Vehicle } from './types';

// ===== OFFSCREEN SPRITE & GLOW CACHES (ZERO PER-FRAME GRADIENT ALLOCS!) =====
let lampGlowCanvas: HTMLCanvasElement | null = null;
let headlightCanvas: HTMLCanvasElement | null = null;
const groundCache = new Map<string, HTMLCanvasElement>();

export function getLampGlow(): HTMLCanvasElement {
  if (lampGlowCanvas) return lampGlowCanvas;
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 192;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(96, 96, 6, 96, 96, 92);
  grad.addColorStop(0, 'rgba(255, 224, 138, 0.72)');
  grad.addColorStop(0.5, 'rgba(255, 200, 100, 0.25)');
  grad.addColorStop(1, 'rgba(255, 200, 100, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 192, 192);
  lampGlowCanvas = c;
  return c;
}

export function getHeadlightCone(): HTMLCanvasElement {
  if (headlightCanvas) return headlightCanvas;
  const c = document.createElement('canvas');
  c.width = 132;
  c.height = 88;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 44, 132, 44);
  grad.addColorStop(0, 'rgba(255, 244, 184, 0.55)');
  grad.addColorStop(1, 'rgba(255, 244, 184, 0)');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, 32);
  g.lineTo(132, 0);
  g.lineTo(132, 88);
  g.lineTo(0, 56);
  g.closePath();
  g.fill();
  headlightCanvas = c;
  return c;
}

function getGroundStamp(ground: GroundType, vKey: number): HTMLCanvasElement {
  const key = `${ground}_${vKey}`;
  const cached = groundCache.get(key);
  if (cached) return cached;

  const s = TILE_SIZE;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  switch (ground) {
    case 'sand':
      ctx.fillStyle = vKey % 2 === 0 ? '#e3c882' : '#dcbd74';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#cfa95d';
      ctx.fillRect(((vKey * 7) % 24) + 2, ((vKey * 11) % 24) + 2, 3, 2);
      ctx.fillRect(((vKey * 13) % 22) + 4, ((vKey * 5) % 22) + 4, 2, 2);
      ctx.fillStyle = '#f2dca0';
      ctx.fillRect(((vKey * 9) % 20) + 6, ((vKey * 3) % 20) + 6, 3, 2);
      break;
    case 'grass':
    case 'grass_flower':
      ctx.fillStyle = vKey % 2 === 0 ? '#508939' : '#4a8034';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#62a046';
      ctx.fillRect(4 + (vKey % 8), 6 + (vKey % 6), 3, 4);
      ctx.fillRect(20 - (vKey % 5), 20 - (vKey % 5), 3, 4);
      ctx.fillStyle = '#3f6e2d';
      ctx.fillRect(14, 15 + (vKey % 6), 2, 3);
      if (ground === 'grass_flower') {
        ctx.fillStyle = vKey % 3 === 0 ? '#ffd166' : vKey % 3 === 1 ? '#f48fb1' : '#a8e6cf';
        ctx.fillRect(10 + (vKey % 8), 10 + (vKey % 6), 4, 4);
        ctx.fillStyle = '#fffde7';
        ctx.fillRect(11 + (vKey % 8), 11 + (vKey % 6), 2, 2);
      }
      break;
    case 'dirt':
      ctx.fillStyle = vKey % 2 === 0 ? '#8c6946' : '#805e3e';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#694b30';
      ctx.fillRect(6 + (vKey % 10), 12, 4, 3);
      ctx.fillRect(20, 6 + (vKey % 9), 3, 3);
      ctx.fillStyle = '#9e7954';
      ctx.fillRect(12, 24, 5, 2);
      break;
    case 'road_h':
    case 'road_v':
    case 'road_x':
      ctx.fillStyle = '#333842';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#292e36';
      if (vKey % 2 === 0) {
        ctx.fillRect(4, 4, 5, 4);
        ctx.fillRect(22, 20, 5, 4);
      }
      ctx.fillStyle = '#e5c158';
      if (ground === 'road_h' && vKey < 2) {
        ctx.fillRect(4, s / 2 - 2, s - 8, 4);
      } else if (ground === 'road_v' && vKey < 2) {
        ctx.fillRect(s / 2 - 2, 4, 4, s - 8);
      } else if (ground === 'road_x') {
        ctx.fillStyle = 'rgba(235, 238, 244, 0.24)';
        ctx.fillRect(2, 2, s - 4, 3);
        ctx.fillRect(2, s - 5, s - 4, 3);
      }
      break;
    case 'sidewalk':
      ctx.fillStyle = '#aeb4bf';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#949aa6';
      ctx.fillRect(0, 0, s, 2);
      ctx.fillRect(0, 0, 2, s);
      ctx.fillStyle = '#c8cdd6';
      ctx.fillRect(2, 2, s - 4, 2);
      ctx.fillStyle = '#828894';
      ctx.fillRect(0, s - 2, s, 2);
      break;
    case 'floor_wood':
      ctx.fillStyle = '#a06e41';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#82542d';
      ctx.fillRect(0, 7, s, 2);
      ctx.fillRect(0, 15, s, 2);
      ctx.fillRect(0, 23, s, 2);
      ctx.fillRect(0, 30, s, 2);
      ctx.fillStyle = '#b98350';
      ctx.fillRect(2, 2, 12, 3);
      ctx.fillRect(14, 10, 14, 3);
      break;
    case 'floor_tile':
      ctx.fillStyle = vKey % 2 === 0 ? '#dbd7cc' : '#c2bdb2';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, 0, s, 1);
      ctx.fillRect(0, 0, 1, s);
      break;
    case 'floor_concrete':
      ctx.fillStyle = '#7c828d';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#686e78';
      ctx.fillRect(0, 0, s, 2);
      ctx.fillRect(0, 0, 2, s);
      ctx.fillStyle = '#8d94a1';
      ctx.fillRect(4, 4, 6, 3);
      break;
    case 'rubble':
      ctx.fillStyle = '#666058';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#8f867b';
      ctx.fillRect(4, 6, 8, 6);
      ctx.fillRect(18, 18, 9, 7);
      ctx.fillStyle = '#47423c';
      ctx.fillRect(15, 8, 6, 5);
      ctx.fillRect(6, 22, 5, 4);
      break;
  }

  groundCache.set(key, c);
  return c;
}

export function drawGroundTile(
  ctx: CanvasRenderingContext2D,
  ground: GroundType,
  tx: number,
  ty: number,
  variant: number,
  scorch: number,
  time: number
) {
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  const s = TILE_SIZE;

  if (ground === 'water') {
    ctx.fillStyle = '#1d648f';
    ctx.fillRect(x, y, s, s);
    const wave = ((time * 1.4 + tx * 0.5 + ty * 0.35) % 2);
    ctx.fillStyle = '#2d84b5';
    if (wave > 1) {
      ctx.fillRect(x + 4, y + 8, 12, 3);
      ctx.fillRect(x + 16, y + 22, 10, 3);
    } else {
      ctx.fillRect(x + 10, y + 14, 14, 3);
    }
    return;
  }

  const vKey =
    ground === 'road_h'
      ? tx % 2 === 0
        ? 0
        : 2
      : ground === 'road_v'
        ? ty % 2 === 0
          ? 0
          : 2
        : ground === 'floor_tile'
          ? (tx + ty) % 2
          : variant % 4;

  ctx.drawImage(getGroundStamp(ground, vKey), x, y);

  if (scorch > 0.05) {
    ctx.fillStyle = `rgba(18, 14, 12, ${Math.min(0.62, scorch * 0.65)})`;
    ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
  }
}

export function drawProp(
  ctx: CanvasRenderingContext2D,
  prop: PropType,
  tx: number,
  ty: number,
  hpRatio: number,
  time: number,
  nightAlpha: number
) {
  if (prop === 'none') return;
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  const s = TILE_SIZE;

  // Ground drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(x + 2, y + s - 4, s, 6);

  switch (prop) {
    case 'wood_fence':
      ctx.fillStyle = '#633917';
      ctx.fillRect(x + 2, y + 9, s - 4, 20);
      ctx.fillStyle = '#b0743c';
      ctx.fillRect(x + 3, y + 8, 6, 20);
      ctx.fillRect(x + 13, y + 8, 6, 20);
      ctx.fillRect(x + 23, y + 8, 6, 20);
      ctx.fillStyle = '#8b5a2f';
      ctx.fillRect(x, y + 14, s, 4);
      ctx.fillRect(x, y + 22, s, 4);
      break;
    case 'wood_wall':
      ctx.fillStyle = '#b57b45';
      ctx.fillRect(x, y - 10, s, 16);
      ctx.fillStyle = '#cf955c';
      ctx.fillRect(x + 2, y - 8, s - 4, 4);
      ctx.fillStyle = '#7c4d27';
      ctx.fillRect(x, y + 6, s, 26);
      ctx.fillStyle = '#5e381a';
      ctx.fillRect(x, y + 14, s, 2);
      ctx.fillRect(x, y + 23, s, 2);
      ctx.fillRect(x + 10, y + 6, 2, 26);
      ctx.fillRect(x + 22, y + 6, 2, 26);
      break;
    case 'brick_wall':
      ctx.fillStyle = '#5f6773';
      ctx.fillRect(x, y - 12, s, 16);
      ctx.fillStyle = '#848e9c';
      ctx.fillRect(x + 2, y - 10, s - 4, 5);
      ctx.fillStyle = '#a84a36';
      ctx.fillRect(x, y + 4, s, 28);
      ctx.fillStyle = '#783022';
      for (let row = 0; row < 4; row++) {
        const ry = y + 4 + row * 7;
        ctx.fillRect(x, ry, s, 2);
        const off = row % 2 === 0 ? 0 : 8;
        ctx.fillRect(x + off, ry, 2, 7);
        ctx.fillRect(x + off + 16, ry, 2, 7);
      }
      break;
    case 'steel_wall':
      ctx.fillStyle = '#485261';
      ctx.fillRect(x, y - 14, s, 18);
      ctx.fillStyle = '#717f94';
      ctx.fillRect(x + 2, y - 12, s - 4, 6);
      ctx.fillStyle = '#5c687a';
      ctx.fillRect(x, y + 4, s, 28);
      ctx.fillStyle = '#343c4a';
      ctx.fillRect(x, y + 4, s, 2);
      ctx.fillRect(x, y + 30, s, 2);
      ctx.fillStyle = '#b8c6d9';
      ctx.fillRect(x + 4, y + 8, 3, 3);
      ctx.fillRect(x + s - 7, y + 8, 3, 3);
      ctx.fillRect(x + 4, y + 23, 3, 3);
      ctx.fillRect(x + s - 7, y + 23, 3, 3);
      break;
    case 'glass_window':
      ctx.fillStyle = '#4c5666';
      ctx.fillRect(x, y - 8, s, 8);
      ctx.fillStyle = nightAlpha > 0.2 ? '#f6d57a' : '#5aa9d6';
      ctx.fillRect(x, y, s, 26);
      ctx.fillStyle = nightAlpha > 0.2 ? '#fff4bd' : '#b7ebff';
      ctx.fillRect(x + 4, y + 4, 8, 12);
      ctx.fillRect(x + 14, y + 10, 5, 10);
      ctx.fillStyle = '#3a424f';
      ctx.fillRect(x, y + 24, s, 8);
      ctx.fillRect(x + s / 2 - 1, y, 2, 26);
      break;
    case 'hedge':
      ctx.fillStyle = '#235220';
      ctx.fillRect(x + 1, y + 4, s - 2, s - 4);
      ctx.fillStyle = '#387c30';
      ctx.fillRect(x + 2, y - 2, s - 4, 22);
      ctx.fillStyle = '#58a845';
      ctx.fillRect(x + 5, y, 10, 7);
      ctx.fillRect(x + 18, y + 4, 9, 8);
      break;
    case 'tree':
      ctx.fillStyle = '#4e311c';
      ctx.fillRect(x + 11, y + 14, 10, 18);
      ctx.fillStyle = '#255721';
      ctx.fillRect(x - 4, y - 10, s + 8, 26);
      ctx.fillStyle = '#3a8431';
      ctx.fillRect(x + 1, y - 18, s - 2, 24);
      ctx.fillStyle = '#62b34c';
      ctx.fillRect(x + 5, y - 15, 13, 9);
      ctx.fillRect(x + 16, y - 6, 10, 8);
      ctx.fillStyle = '#82d166';
      ctx.fillRect(x + 7, y - 13, 6, 4);
      break;
    case 'pine':
      ctx.fillStyle = '#4d301b';
      ctx.fillRect(x + 12, y + 16, 8, 16);
      ctx.fillStyle = '#1b4528';
      ctx.fillRect(x, y + 2, s, 16);
      ctx.fillStyle = '#255e36';
      ctx.fillRect(x + 4, y - 8, s - 8, 14);
      ctx.fillStyle = '#357f4b';
      ctx.fillRect(x + 9, y - 19, s - 18, 14);
      break;
    case 'rock':
      ctx.fillStyle = '#5c636d';
      ctx.fillRect(x + 3, y + 8, s - 6, 22);
      ctx.fillStyle = '#89919c';
      ctx.fillRect(x + 6, y + 4, s - 12, 18);
      ctx.fillStyle = '#b6bec9';
      ctx.fillRect(x + 9, y + 6, 10, 6);
      break;
    case 'crate':
      ctx.fillStyle = '#754820';
      ctx.fillRect(x + 2, y + 1, s - 4, s - 2);
      ctx.fillStyle = '#b87f44';
      ctx.fillRect(x + 4, y + 3, s - 8, 11);
      ctx.fillStyle = '#996532';
      ctx.fillRect(x + 4, y + 15, s - 8, 12);
      ctx.fillStyle = '#5c3818';
      ctx.fillRect(x + 14, y + 3, 3, s - 6);
      ctx.fillRect(x + 4, y + 13, s - 8, 2);
      break;
    case 'barrel_explosive':
      ctx.fillStyle = '#7a1616';
      ctx.fillRect(x + 6, y + 2, 20, 28);
      ctx.fillStyle = '#d62828';
      ctx.fillRect(x + 8, y, 16, 26);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(x + 6, y + 10, 20, 7);
      ctx.fillStyle = '#1d1d1d';
      ctx.fillRect(x + 14, y + 11, 4, 5);
      if (Math.floor(time * 5 + tx + ty) % 2 === 0) {
        ctx.fillStyle = '#ff9f1c';
        ctx.fillRect(x + 12, y - 2, 8, 4);
      }
      break;
    case 'generator':
      ctx.fillStyle = '#2e3845';
      ctx.fillRect(x + 2, y - 6, 28, 36);
      ctx.fillStyle = '#4e5d70';
      ctx.fillRect(x + 4, y - 4, 24, 28);
      ctx.fillStyle = Math.floor(time * 6) % 2 === 0 ? '#38e89e' : '#25a36e';
      ctx.fillRect(x + 8, y + 1, 16, 10);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(x + 8, y + 15, 16, 4);
      ctx.fillStyle = '#1e242e';
      ctx.fillRect(x + 6, y + 23, 20, 4);
      break;
    case 'hydrant':
      ctx.fillStyle = '#9e1c1c';
      ctx.fillRect(x + 10, y + 10, 12, 19);
      ctx.fillStyle = '#e8483c';
      ctx.fillRect(x + 11, y + 6, 10, 18);
      ctx.fillRect(x + 7, y + 13, 18, 6);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(x + 13, y + 4, 6, 3);
      break;
    case 'trashcan':
      ctx.fillStyle = '#3c4552';
      ctx.fillRect(x + 7, y + 7, 18, 22);
      ctx.fillStyle = '#5c687a';
      ctx.fillRect(x + 9, y + 9, 14, 18);
      ctx.fillStyle = '#29303b';
      ctx.fillRect(x + 6, y + 5, 20, 4);
      break;
    case 'bench':
      ctx.fillStyle = '#4a301a';
      ctx.fillRect(x + 4, y + 18, 4, 10);
      ctx.fillRect(x + 24, y + 18, 4, 10);
      ctx.fillStyle = '#a86e3d';
      ctx.fillRect(x + 2, y + 10, 28, 10);
      ctx.fillStyle = '#c4864f';
      ctx.fillRect(x + 2, y + 11, 28, 3);
      break;
    case 'street_lamp':
      ctx.fillStyle = '#2d333d';
      ctx.fillRect(x + 13, y - 16, 6, 46);
      ctx.fillStyle = '#4e5869';
      ctx.fillRect(x + 10, y + 24, 12, 8);
      ctx.fillStyle = '#ffe599';
      ctx.fillRect(x + 9, y - 22, 14, 10);
      ctx.fillStyle = '#fff9db';
      ctx.fillRect(x + 11, y - 20, 10, 6);
      break;
    case 'vending':
      ctx.fillStyle = '#8a2323';
      ctx.fillRect(x + 3, y - 8, 26, 38);
      ctx.fillStyle = '#e8483c';
      ctx.fillRect(x + 5, y - 6, 22, 30);
      ctx.fillStyle = '#9be7ff';
      ctx.fillRect(x + 8, y - 2, 12, 16);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(x + 21, y + 2, 4, 6);
      break;
    case 'atm':
      ctx.fillStyle = '#263a4f';
      ctx.fillRect(x + 4, y - 6, 24, 36);
      ctx.fillStyle = '#3f6285';
      ctx.fillRect(x + 6, y - 4, 20, 26);
      ctx.fillStyle = '#4ef29c';
      ctx.fillRect(x + 9, y + 1, 14, 9);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 9, y + 13, 14, 5);
      break;
    case 'table':
      ctx.fillStyle = '#694022';
      ctx.fillRect(x + 4, y + 16, 5, 14);
      ctx.fillRect(x + s - 9, y + 16, 5, 14);
      ctx.fillStyle = '#a86e3d';
      ctx.fillRect(x + 2, y + 6, s - 4, 14);
      ctx.fillStyle = '#c9905a';
      ctx.fillRect(x + 4, y + 8, s - 8, 4);
      break;
    case 'sandbag':
      ctx.fillStyle = '#7d6c4e';
      ctx.fillRect(x + 2, y + 12, 28, 16);
      ctx.fillStyle = '#b5a078';
      ctx.fillRect(x + 3, y + 8, 13, 10);
      ctx.fillRect(x + 16, y + 10, 13, 10);
      break;
    case 'statue':
      ctx.fillStyle = '#676d78';
      ctx.fillRect(x + 1, y + 13, 30, 19);
      ctx.fillStyle = '#9aa1ad';
      ctx.fillRect(x + 3, y + 15, 26, 4);
      ctx.fillStyle = '#c48f1f';
      ctx.fillRect(x + 9, y - 10, 14, 26);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(x + 10, y - 20, 12, 12);
      ctx.fillStyle = '#fff0a6';
      ctx.fillRect(x + 10, y - 25, 3, 5);
      ctx.fillRect(x + 15, y - 27, 3, 7);
      ctx.fillRect(x + 19, y - 25, 3, 5);
      break;
  }

  if (hpRatio < 0.7) {
    ctx.strokeStyle = 'rgba(20, 16, 12, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 6);
    ctx.lineTo(x + 16, y + 15);
    ctx.lineTo(x + 12, y + 25);
    if (hpRatio < 0.38) {
      ctx.moveTo(x + 16, y + 15);
      ctx.lineTo(x + 26, y + 12);
      ctx.moveTo(x + 6, y + 20);
      ctx.lineTo(x + 14, y + 18);
    }
    ctx.stroke();
  }
}

export function drawStationZone(ctx: CanvasRenderingContext2D, st: Station, time: number) {
  const pulse = 0.25 + Math.sin(time * 4) * 0.1;
  ctx.fillStyle = st.color;
  ctx.globalAlpha = pulse;
  ctx.fillRect(st.x - st.width / 2, st.y - st.height / 2, st.width, st.height);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = st.color;
  ctx.lineWidth = 2;
  ctx.strokeRect(st.x - st.width / 2, st.y - st.height / 2, st.width, st.height);

  // Floating sign badge
  const by = st.y - st.height / 2 - 12 + Math.sin(time * 3 + st.id) * 2;
  ctx.font = 'bold 10px ui-monospace, monospace';
  const tw = ctx.measureText(st.label).width + 12;
  ctx.fillStyle = 'rgba(13, 18, 28, 0.9)';
  ctx.fillRect(st.x - tw / 2, by - 9, tw, 15);
  ctx.strokeStyle = st.color;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(st.x - tw / 2, by - 9, tw, 15);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.fillText(st.label, st.x, by + 2);
}

export function drawActor(ctx: CanvasRenderingContext2D, a: Actor, time: number) {
  if (a.dead || a.vehicleId !== null) return;

  const bob = Math.sin(a.walkPhase) * 2.2;
  const x = Math.round(a.x);
  const y = Math.round(a.y);
  const scale = a.isBoss ? 1.18 : 1;

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 10 * scale, 5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  const flash = a.hurtTimer > 0;
  const shirt = flash ? '#ffffff' : a.shirtColor;
  const skin = flash ? '#ffd1d1' : a.bodyColor;
  const hat = flash ? '#ffffff' : a.hatColor;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(scale, scale);

  // Boss velvet cape!
  if (a.isBoss) {
    ctx.fillStyle = '#5e1111';
    ctx.fillRect(-11, -6, 22, 19);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(-9, -6, 18, 17);
  }

  // Animated Legs + Boots
  const stride = Math.sin(a.walkPhase) * 4;
  ctx.fillStyle = '#181c24';
  ctx.fillRect(-8, 4 + stride * 0.4, 7, 9);
  ctx.fillRect(1, 4 - stride * 0.4, 7, 9);
  ctx.fillStyle = a.faction === 'cop' ? '#1e2c45' : '#2f3542';
  ctx.fillRect(-7, 4 + stride * 0.4, 5, 6);
  ctx.fillRect(2, 4 - stride * 0.4, 5, 6);
  ctx.fillStyle = '#111';
  ctx.fillRect(-7, 10 + stride * 0.4, 5, 2);
  ctx.fillRect(2, 10 - stride * 0.4, 5, 2);

  // Torso with crisp dark outline + jacket lapel shading
  ctx.fillStyle = '#14171f';
  ctx.fillRect(-10, -9, 20, 15);
  ctx.fillStyle = shirt;
  ctx.fillRect(-9, -8, 18, 13);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(-9, -8, 18, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-1, -7, 2, 12);

  // Arms
  ctx.fillStyle = shirt;
  ctx.fillRect(-12, -7 - stride * 0.25, 3, 9);
  ctx.fillRect(9, -7 + stride * 0.25, 3, 9);
  ctx.fillStyle = skin;
  ctx.fillRect(-12, 1 - stride * 0.25, 3, 3);
  ctx.fillRect(9, 1 + stride * 0.25, 3, 3);

  // Rich citizen briefcase!
  if (a.isRich) {
    ctx.fillStyle = '#5c3416';
    ctx.fillRect(-16, 1, 7, 6);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-13, 3, 2, 2);
  }

  // Head with crisp outline & hair
  ctx.fillStyle = '#14171f';
  ctx.fillRect(-9, -23, 18, 15);
  ctx.fillStyle = skin;
  ctx.fillRect(-8, -22, 16, 13);
  ctx.fillStyle = a.hairColor;
  ctx.fillRect(-8, -22, 16, 4);

  // Eyes / Sunglasses
  const eyeOffX = Math.round(Math.cos(a.angle) * 2);
  const eyeOffY = Math.round(Math.sin(a.angle) * 1.1);
  if (a.sunglasses) {
    ctx.fillStyle = '#11161f';
    ctx.fillRect(-6 + eyeOffX, -17 + eyeOffY, 5, 3);
    ctx.fillRect(1 + eyeOffX, -17 + eyeOffY, 5, 3);
    ctx.fillRect(-1 + eyeOffX, -16 + eyeOffY, 2, 1);
  } else {
    ctx.fillStyle = '#14161c';
    ctx.fillRect(-4 + eyeOffX, -16 + eyeOffY, 2, 3);
    ctx.fillRect(2 + eyeOffX, -16 + eyeOffY, 2, 3);
  }

  // Mayor mustache
  if (a.isBoss) {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(-5 + eyeOffX, -12 + eyeOffY, 10, 3);
  }

  // Hat / Helmet / Crown / Bandana
  if (a.isBoss) {
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-9, -27, 18, 5);
    ctx.fillRect(-9, -32, 4, 5);
    ctx.fillRect(-2, -34, 4, 7);
    ctx.fillRect(5, -32, 4, 5);
    ctx.fillStyle = '#e8483c';
    ctx.fillRect(-1, -26, 2, 3);
  } else if (hat) {
    ctx.fillStyle = '#14171f';
    ctx.fillRect(-9, -25, 18, 5);
    ctx.fillStyle = hat;
    ctx.fillRect(-8, -24, 16, 4);
    if (a.faction === 'cop') {
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-2, -23, 4, 2);
    }
    if (a.faction === 'gang') {
      ctx.fillStyle = '#e8483c';
      ctx.fillRect(-8, -21, 16, 2);
    }
  }

  // Held weapon & melee swing arc
  ctx.save();
  ctx.translate(0, -3);
  const swingOff = a.swingTimer > 0 ? Math.sin(a.swingTimer * 24) * 1.1 : 0;
  ctx.rotate(a.angle + swingOff);
  if (a.weapon === 'fists') {
    if (a.swingTimer > 0) {
      ctx.fillStyle = skin;
      ctx.fillRect(10, -4, 7, 7);
    }
  } else if (a.weapon === 'bat') {
    ctx.fillStyle = '#633d1e';
    ctx.fillRect(5, -2, 6, 4);
    ctx.fillStyle = '#d4a36a';
    ctx.fillRect(11, -3, 12, 5);
  } else if (a.weapon === 'rocket') {
    ctx.fillStyle = '#3d4d38';
    ctx.fillRect(2, -4, 20, 8);
    ctx.fillStyle = '#e8483c';
    ctx.fillRect(19, -3, 5, 6);
  } else if (a.weapon === 'shotgun') {
    ctx.fillStyle = '#2d3138';
    ctx.fillRect(5, -2, 16, 5);
    ctx.fillStyle = '#8b5a2f';
    ctx.fillRect(3, -1, 7, 4);
  } else {
    ctx.fillStyle = '#242933';
    ctx.fillRect(6, -2, a.weapon === 'smg' ? 14 : 11, 4);
    ctx.fillStyle = '#8894a8';
    ctx.fillRect(8, -2, 6, 2);
  }
  ctx.restore();

  ctx.restore();

  // Status markers above NPCs
  if (a.isPlayer) {
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 13 + Math.sin(time * 6) * 1.2, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }

  if (a.isFollower) {
    ctx.font = 'bold 11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4ef29c';
    ctx.fillText('ALLY', x, y - 30);
  } else if (a.isBounty) {
    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5252';
    ctx.fillText('TARGET', x, y - 32 + Math.sin(time * 7) * 2);
  } else if (a.hasQuest) {
    ctx.font = 'bold 16px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('!', x, y - 30 + Math.sin(time * 6) * 2.5);
  }

  if (a.hp < a.maxHp && !a.isBoss) {
    const bw = 24;
    const bx = x - bw / 2;
    const by = y - 31;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(bx, by, bw, 4);
    ctx.fillStyle = a.isFollower
      ? '#4ef29c'
      : a.faction === 'gang'
        ? '#e8483c'
        : a.faction === 'cop'
          ? '#3abff8'
          : '#ffd166';
    ctx.fillRect(bx, by, bw * Math.max(0, a.hp / a.maxHp), 4);
  }
}

export function drawVehicle(ctx: CanvasRenderingContext2D, v: Vehicle, nightAlpha: number, time: number) {
  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.rotate(v.angle);

  const hl = v.length / 2;
  const hw = v.width / 2;

  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fillRect(-hl + 3, -hw + 5, v.length, v.width);

  ctx.fillStyle = '#11151d';
  ctx.fillRect(hl - 16, -hw - 3, 12, 5);
  ctx.fillRect(hl - 16, hw - 2, 12, 5);
  ctx.fillRect(-hl + 6, -hw - 3, 12, 5);
  ctx.fillRect(-hl + 6, hw - 2, 12, 5);

  ctx.fillStyle = '#0f131a';
  ctx.fillRect(-hl, -hw, v.length, v.width);
  ctx.fillStyle = v.destroyed ? '#3a3430' : v.color;
  ctx.fillRect(-hl + 2, -hw + 2, v.length - 4, v.width - 4);

  if (v.type === 'truck') {
    ctx.fillStyle = '#e6ecf5';
    ctx.fillRect(hl - 20, -hw + 5, 10, v.width - 10);
    ctx.fillStyle = '#3b424c';
    ctx.fillRect(-hl + 4, -hw + 4, v.length - 28, v.width - 8);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(hl - 2, -hw + 1, 6, v.width - 2);
  } else {
    ctx.fillStyle = '#9be7ff';
    ctx.fillRect(hl - 19, -hw + 5, 8, v.width - 10);
    ctx.fillStyle = v.type === 'cop' ? '#f1f5f9' : 'rgba(255,255,255,0.22)';
    ctx.fillRect(-hl + 12, -hw + 5, v.length - 30, v.width - 10);
    ctx.fillStyle = '#5386a6';
    ctx.fillRect(-hl + 7, -hw + 5, 5, v.width - 10);
    if (v.type === 'muscle' && !v.destroyed) {
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(-hl + 3, -3, v.length - 6, 6);
    }
  }

  if (v.type === 'cop' && !v.destroyed) {
    const flash = Math.sin(time * 16 + v.sirenPhase) > 0;
    ctx.fillStyle = flash ? '#ff3b30' : '#7a1c17';
    ctx.fillRect(-2, -hw + 6, 5, 8);
    ctx.fillStyle = !flash ? '#3abff8' : '#174863';
    ctx.fillRect(-2, hw - 14, 5, 8);
  }

  ctx.fillStyle = '#fff3b0';
  ctx.fillRect(hl - 3, -hw + 4, 3, 6);
  ctx.fillRect(hl - 3, hw - 10, 3, 6);
  ctx.fillStyle = '#e8483c';
  ctx.fillRect(-hl, -hw + 4, 3, 6);
  ctx.fillRect(-hl, hw - 10, 3, 6);

  // Fast cached headlight sprite!
  if (!v.destroyed && (nightAlpha > 0.12 || v.driverId !== null)) {
    ctx.globalAlpha = Math.min(1, 0.45 + nightAlpha * 0.85);
    ctx.drawImage(getHeadlightCone(), hl, -44);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}
