import { TILE_SIZE } from './constants';
import { Actor, GroundType, PropType, Vehicle } from './types';

function hash(x: number, y: number): number {
  let n = (x * 374761393 + y * 668265263) ^ 0x5bd1e995;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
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

  switch (ground) {
    case 'water': {
      ctx.fillStyle = '#1f6a96';
      ctx.fillRect(x, y, s, s);
      const wave = Math.sin(time * 2.2 + tx * 0.7 + ty * 0.5);
      ctx.fillStyle = '#2d85b8';
      if (wave > 0.1) {
        ctx.fillRect(x + 4, y + 8, 12, 3);
        ctx.fillRect(x + 16, y + 22, 10, 3);
      } else {
        ctx.fillRect(x + 10, y + 14, 14, 3);
      }
      return;
    }
    case 'sand':
      ctx.fillStyle = variant % 2 === 0 ? '#e3c882' : '#dcbd74';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = '#cfa95d';
      ctx.fillRect(x + ((variant * 7) % 24) + 2, y + ((variant * 11) % 24) + 2, 3, 2);
      ctx.fillRect(x + ((variant * 13) % 22) + 4, y + ((variant * 5) % 22) + 4, 2, 2);
      break;
    case 'grass':
    case 'grass_flower':
      ctx.fillStyle = variant % 2 === 0 ? '#558b3e' : '#4f8439';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = '#639d48';
      ctx.fillRect(x + 4 + (variant % 8), y + 6 + (variant % 6), 3, 4);
      ctx.fillRect(x + 20 - (variant % 6), y + 20 - (variant % 5), 3, 4);
      if (ground === 'grass_flower') {
        ctx.fillStyle = variant % 3 === 0 ? '#ffd166' : '#f48fb1';
        ctx.fillRect(x + 10 + (variant % 10), y + 10 + (variant % 8), 4, 4);
        ctx.fillStyle = '#fff9c4';
        ctx.fillRect(x + 11 + (variant % 10), y + 11 + (variant % 8), 2, 2);
      }
      break;
    case 'dirt':
      ctx.fillStyle = variant % 2 === 0 ? '#8c6946' : '#82603f';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = '#6e5034';
      ctx.fillRect(x + 6 + (variant % 10), y + 12, 4, 3);
      ctx.fillRect(x + 20, y + 6 + (variant % 9), 3, 3);
      break;
    case 'road_h':
    case 'road_v':
    case 'road_x':
      ctx.fillStyle = '#383d47';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = '#2e333c';
      if (hash(tx, ty) > 0.5) {
        ctx.fillRect(x + 4, y + 4, 6, 4);
        ctx.fillRect(x + 22, y + 20, 5, 4);
      }
      ctx.fillStyle = '#e5c158';
      if (ground === 'road_h' && tx % 2 === 0) {
        ctx.fillRect(x + 4, y + s / 2 - 2, s - 8, 4);
      } else if (ground === 'road_v' && ty % 2 === 0) {
        ctx.fillRect(x + s / 2 - 2, y + 4, 4, s - 8);
      } else if (ground === 'road_x') {
        ctx.fillStyle = 'rgba(235, 238, 244, 0.25)';
        ctx.fillRect(x + 2, y + 2, s - 4, 3);
        ctx.fillRect(x + 2, y + s - 5, s - 4, 3);
      }
      break;
    case 'sidewalk':
      ctx.fillStyle = '#aeb3bc';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = '#9aa0aa';
      ctx.fillRect(x, y, s, 2);
      ctx.fillRect(x, y, 2, s);
      ctx.fillStyle = '#c4c9d1';
      ctx.fillRect(x + 2, y + 2, s - 4, 2);
      break;
    case 'floor_wood':
      ctx.fillStyle = '#a06e41';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = '#855830';
      ctx.fillRect(x, y + 7, s, 2);
      ctx.fillRect(x, y + 15, s, 2);
      ctx.fillRect(x, y + 23, s, 2);
      ctx.fillRect(x, y + 30, s, 2);
      ctx.fillStyle = '#b6804e';
      ctx.fillRect(x + 2, y + 2, 12, 3);
      ctx.fillRect(x + 14, y + 10, 14, 3);
      break;
    case 'floor_tile':
      ctx.fillStyle = (tx + ty) % 2 === 0 ? '#d8d4c8' : '#c0bbb0';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, s, 1);
      ctx.fillRect(x, y, 1, s);
      break;
    case 'floor_concrete':
      ctx.fillStyle = '#7c828d';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = '#6c727d';
      ctx.fillRect(x, y, s, 2);
      ctx.fillRect(x, y, 2, s);
      break;
    case 'rubble':
      ctx.fillStyle = '#6b655e';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = '#8c8379';
      ctx.fillRect(x + 4, y + 6, 8, 6);
      ctx.fillRect(x + 18, y + 18, 9, 7);
      ctx.fillStyle = '#4a4540';
      ctx.fillRect(x + 15, y + 8, 6, 5);
      ctx.fillRect(x + 6, y + 22, 5, 4);
      break;
  }

  if (scorch > 0.05) {
    ctx.fillStyle = `rgba(18, 14, 12, ${Math.min(0.62, scorch * 0.65)})`;
    ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
    ctx.fillStyle = `rgba(38, 28, 22, ${Math.min(0.45, scorch * 0.45)})`;
    ctx.fillRect(x + 6, y + 6, s - 12, s - 12);
  }
}

export function drawProp(
  ctx: CanvasRenderingContext2D,
  prop: PropType,
  tx: number,
  ty: number,
  hpRatio: number,
  time: number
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
      ctx.fillStyle = '#734621';
      ctx.fillRect(x + 2, y + 10, s - 4, 18);
      ctx.fillStyle = '#a86f3b';
      ctx.fillRect(x + 3, y + 8, 6, 20);
      ctx.fillRect(x + 13, y + 8, 6, 20);
      ctx.fillRect(x + 23, y + 8, 6, 20);
      ctx.fillStyle = '#8b5a2f';
      ctx.fillRect(x, y + 14, s, 4);
      ctx.fillRect(x, y + 22, s, 4);
      break;
    case 'wood_wall':
      // 3/4 oblique top cap + front facade
      ctx.fillStyle = '#b57b45';
      ctx.fillRect(x, y - 10, s, 16);
      ctx.fillStyle = '#c98e55';
      ctx.fillRect(x + 2, y - 8, s - 4, 4);
      ctx.fillStyle = '#7c4d27';
      ctx.fillRect(x, y + 6, s, 26);
      ctx.fillStyle = '#633c1d';
      ctx.fillRect(x, y + 14, s, 2);
      ctx.fillRect(x, y + 23, s, 2);
      ctx.fillRect(x + 10, y + 6, 2, 26);
      ctx.fillRect(x + 22, y + 6, 2, 26);
      break;
    case 'brick_wall':
      ctx.fillStyle = '#6c737d';
      ctx.fillRect(x, y - 12, s, 16);
      ctx.fillStyle = '#878f9c';
      ctx.fillRect(x + 2, y - 10, s - 4, 5);
      ctx.fillStyle = '#a64b37';
      ctx.fillRect(x, y + 4, s, 28);
      // Brick pattern
      ctx.fillStyle = '#7d3426';
      for (let row = 0; row < 4; row++) {
        const ry = y + 4 + row * 7;
        ctx.fillRect(x, ry, s, 2);
        const off = row % 2 === 0 ? 0 : 8;
        ctx.fillRect(x + off, ry, 2, 7);
        ctx.fillRect(x + off + 16, ry, 2, 7);
      }
      break;
    case 'steel_wall':
      ctx.fillStyle = '#4c5666';
      ctx.fillRect(x, y - 14, s, 18);
      ctx.fillStyle = '#717f94';
      ctx.fillRect(x + 2, y - 12, s - 4, 6);
      ctx.fillStyle = '#5c687a';
      ctx.fillRect(x, y + 4, s, 28);
      ctx.fillStyle = '#3b4452';
      ctx.fillRect(x, y + 4, s, 2);
      ctx.fillRect(x, y + 30, s, 2);
      // Rivets
      ctx.fillStyle = '#b0bdcf';
      ctx.fillRect(x + 4, y + 8, 3, 3);
      ctx.fillRect(x + s - 7, y + 8, 3, 3);
      ctx.fillRect(x + 4, y + 23, 3, 3);
      ctx.fillRect(x + s - 7, y + 23, 3, 3);
      break;
    case 'glass_window':
      ctx.fillStyle = '#4c5666';
      ctx.fillRect(x, y - 8, s, 8);
      ctx.fillStyle = '#5aa9d6';
      ctx.fillRect(x, y, s, 26);
      ctx.fillStyle = '#b7ebff';
      ctx.fillRect(x + 4, y + 4, 8, 12);
      ctx.fillRect(x + 14, y + 10, 5, 10);
      ctx.fillStyle = '#3a424f';
      ctx.fillRect(x, y + 24, s, 8);
      ctx.fillRect(x + s / 2 - 1, y, 2, 26);
      break;
    case 'hedge':
      ctx.fillStyle = '#255422';
      ctx.fillRect(x + 1, y + 4, s - 2, s - 4);
      ctx.fillStyle = '#397d31';
      ctx.fillRect(x + 2, y - 2, s - 4, 22);
      ctx.fillStyle = '#56a343';
      ctx.fillRect(x + 5, y, 10, 7);
      ctx.fillRect(x + 18, y + 4, 9, 8);
      break;
    case 'tree':
      ctx.fillStyle = '#5e3c23';
      ctx.fillRect(x + 11, y + 14, 10, 18);
      ctx.fillStyle = '#2b6127';
      ctx.fillRect(x - 2, y - 10, s + 4, 26);
      ctx.fillStyle = '#3f8a36';
      ctx.fillRect(x + 2, y - 16, s - 4, 24);
      ctx.fillStyle = '#62b34c';
      ctx.fillRect(x + 6, y - 14, 12, 9);
      ctx.fillRect(x + 16, y - 6, 10, 8);
      break;
    case 'pine':
      ctx.fillStyle = '#52341e';
      ctx.fillRect(x + 12, y + 16, 8, 16);
      ctx.fillStyle = '#1e4a2b';
      ctx.fillRect(x + 1, y + 2, s - 2, 16);
      ctx.fillStyle = '#266137';
      ctx.fillRect(x + 5, y - 8, s - 10, 14);
      ctx.fillStyle = '#357d49';
      ctx.fillRect(x + 9, y - 18, s - 18, 13);
      break;
    case 'rock':
      ctx.fillStyle = '#676e78';
      ctx.fillRect(x + 3, y + 8, s - 6, 22);
      ctx.fillStyle = '#8b939e';
      ctx.fillRect(x + 6, y + 4, s - 12, 18);
      ctx.fillStyle = '#aeb6c2';
      ctx.fillRect(x + 9, y + 6, 10, 6);
      break;
    case 'crate':
      ctx.fillStyle = '#8f5d2d';
      ctx.fillRect(x + 3, y + 2, s - 6, s - 4);
      ctx.fillStyle = '#b87f44';
      ctx.fillRect(x + 5, y + 4, s - 10, 10);
      ctx.fillStyle = '#6b421c';
      ctx.fillRect(x + 5, y + 14, s - 10, 2);
      ctx.fillRect(x + 14, y + 4, 3, s - 8);
      ctx.fillStyle = '#c99357';
      ctx.fillRect(x + 7, y + 18, 5, 5);
      break;
    case 'barrel_explosive': {
      ctx.fillStyle = '#8f1d1d';
      ctx.fillRect(x + 6, y + 2, 20, 28);
      ctx.fillStyle = '#d62828';
      ctx.fillRect(x + 8, y, 16, 26);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(x + 6, y + 10, 20, 7);
      // Hazard diamond
      ctx.fillStyle = '#1d1d1d';
      ctx.fillRect(x + 14, y + 11, 4, 5);
      // Blink top cap
      if (Math.sin(time * 6 + tx + ty) > 0.3) {
        ctx.fillStyle = '#ff9f1c';
        ctx.fillRect(x + 12, y - 2, 8, 4);
      }
      break;
    }
    case 'street_lamp':
      ctx.fillStyle = '#363d4a';
      ctx.fillRect(x + 13, y - 16, 6, 46);
      ctx.fillStyle = '#4e5869';
      ctx.fillRect(x + 10, y + 24, 12, 8);
      ctx.fillStyle = '#ffe599';
      ctx.fillRect(x + 9, y - 22, 14, 10);
      ctx.fillStyle = '#fff9db';
      ctx.fillRect(x + 11, y - 20, 10, 6);
      break;
    case 'vending':
      ctx.fillStyle = '#b02e2e';
      ctx.fillRect(x + 4, y - 8, 24, 38);
      ctx.fillStyle = '#e8483c';
      ctx.fillRect(x + 6, y - 6, 20, 30);
      ctx.fillStyle = '#9be7ff';
      ctx.fillRect(x + 8, y - 2, 12, 16);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(x + 21, y + 2, 3, 6);
      break;
    case 'atm':
      ctx.fillStyle = '#2d445c';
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
      ctx.fillStyle = '#8c7a5b';
      ctx.fillRect(x + 2, y + 12, 28, 16);
      ctx.fillStyle = '#b5a078';
      ctx.fillRect(x + 3, y + 8, 13, 10);
      ctx.fillRect(x + 16, y + 10, 13, 10);
      break;
    case 'statue':
      // Golden Mayor statue!
      ctx.fillStyle = '#737882';
      ctx.fillRect(x + 2, y + 14, 28, 18);
      ctx.fillStyle = '#d49d2a';
      ctx.fillRect(x + 9, y - 10, 14, 26);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(x + 10, y - 20, 12, 12);
      // Crown
      ctx.fillStyle = '#fff0a6';
      ctx.fillRect(x + 10, y - 25, 3, 5);
      ctx.fillRect(x + 15, y - 27, 3, 7);
      ctx.fillRect(x + 19, y - 25, 3, 5);
      break;
  }

  // Damage cracks overlay!
  if (hpRatio < 0.7) {
    ctx.strokeStyle = 'rgba(20, 16, 12, 0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 6);
    ctx.lineTo(x + 16, y + 15);
    ctx.lineTo(x + 12, y + 25);
    if (hpRatio < 0.38) {
      ctx.moveTo(x + 16, y + 15);
      ctx.lineTo(x + 26, y + 12);
      ctx.moveTo(x + 22, y + 2);
      ctx.lineTo(x + 18, y + 11);
      ctx.moveTo(x + 6, y + 20);
      ctx.lineTo(x + 14, y + 18);
    }
    ctx.stroke();
  }
}

export function drawActor(ctx: CanvasRenderingContext2D, a: Actor, time: number) {
  if (a.dead || a.vehicleId !== null) return;

  const bob = Math.sin(a.walkPhase) * 2.2;
  const x = Math.round(a.x);
  const y = Math.round(a.y);

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(x, y + 11, 10, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const flash = a.hurtTimer > 0;
  const shirt = flash ? '#ffffff' : a.shirtColor;
  const skin = flash ? '#ffd1d1' : a.bodyColor;
  const hat = flash ? '#ffffff' : a.hatColor;

  ctx.save();
  ctx.translate(x, y + bob);

  // Legs
  const stride = Math.sin(a.walkPhase) * 4;
  ctx.fillStyle = '#242933';
  ctx.fillRect(-7, 4 + stride * 0.4, 5, 8);
  ctx.fillRect(2, 4 - stride * 0.4, 5, 8);

  // Torso
  ctx.fillStyle = '#181c24';
  ctx.fillRect(-9, -8, 18, 14);
  ctx.fillStyle = shirt;
  ctx.fillRect(-8, -7, 16, 12);

  // Head
  ctx.fillStyle = '#181c24';
  ctx.fillRect(-8, -21, 16, 14);
  ctx.fillStyle = skin;
  ctx.fillRect(-7, -20, 14, 12);

  // Eyes pointing toward angle
  const eyeOffX = Math.round(Math.cos(a.angle) * 2);
  const eyeOffY = Math.round(Math.sin(a.angle) * 1.2);
  ctx.fillStyle = '#14161c';
  ctx.fillRect(-4 + eyeOffX, -15 + eyeOffY, 2, 3);
  ctx.fillRect(2 + eyeOffX, -15 + eyeOffY, 2, 3);

  // Hat / helmet / crown
  if (a.isBoss) {
    // Golden crown!
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-8, -25, 16, 5);
    ctx.fillRect(-8, -30, 4, 5);
    ctx.fillRect(-2, -32, 4, 7);
    ctx.fillRect(4, -30, 4, 5);
    ctx.fillStyle = '#e8483c';
    ctx.fillRect(-1, -24, 2, 3);
  } else {
    ctx.fillStyle = hat;
    ctx.fillRect(-8, -23, 16, 5);
    if (a.faction === 'cop') {
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-2, -22, 4, 3);
    }
  }

  // Weapon held pointing at angle
  ctx.save();
  ctx.translate(0, -3);
  ctx.rotate(a.angle);
  if (a.weapon === 'bat') {
    ctx.fillStyle = '#c99357';
    ctx.fillRect(6, -2, 16, 4);
  } else if (a.weapon === 'rocket') {
    ctx.fillStyle = '#4a5a44';
    ctx.fillRect(2, -4, 20, 8);
    ctx.fillStyle = '#e8483c';
    ctx.fillRect(19, -3, 5, 6);
  } else if (a.weapon === 'shotgun') {
    ctx.fillStyle = '#3b3f47';
    ctx.fillRect(5, -2, 16, 5);
    ctx.fillStyle = '#8b5a2f';
    ctx.fillRect(3, -1, 7, 4);
  } else {
    ctx.fillStyle = '#2e3440';
    ctx.fillRect(6, -2, a.weapon === 'smg' ? 14 : 11, 4);
    ctx.fillStyle = '#707b8f';
    ctx.fillRect(8, -2, 6, 2);
  }
  ctx.restore();

  // Player selection indicator ring
  if (a.isPlayer) {
    ctx.restore();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 11, 13 + Math.sin(time * 6) * 1.2, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }

  ctx.restore();

  // NPC Health bar when hurt
  if (a.hp < a.maxHp && !a.isBoss) {
    const bw = 24;
    const bx = x - bw / 2;
    const by = y - 31;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(bx, by, bw, 4);
    ctx.fillStyle = a.faction === 'gang' ? '#e8483c' : a.faction === 'cop' ? '#3abff8' : '#7ee787';
    ctx.fillRect(bx, by, bw * Math.max(0, a.hp / a.maxHp), 4);
  }
}

export function drawVehicle(ctx: CanvasRenderingContext2D, v: Vehicle, nightAlpha: number, time: number) {
  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.rotate(v.angle);

  const hl = v.length / 2;
  const hw = v.width / 2;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fillRect(-hl + 3, -hw + 5, v.length, v.width);

  // Wheels
  ctx.fillStyle = '#14171c';
  ctx.fillRect(hl - 16, -hw - 3, 12, 5);
  ctx.fillRect(hl - 16, hw - 2, 12, 5);
  ctx.fillRect(-hl + 6, -hw - 3, 12, 5);
  ctx.fillRect(-hl + 6, hw - 2, 12, 5);

  // Body
  ctx.fillStyle = '#11151d';
  ctx.fillRect(-hl, -hw, v.length, v.width);
  ctx.fillStyle = v.destroyed ? '#3a3430' : v.color;
  ctx.fillRect(-hl + 2, -hw + 2, v.length - 4, v.width - 4);

  if (v.type === 'truck') {
    // Cab
    ctx.fillStyle = '#e6ecf5';
    ctx.fillRect(hl - 20, -hw + 5, 10, v.width - 10);
    // Cargo bed
    ctx.fillStyle = '#3b424c';
    ctx.fillRect(-hl + 4, -hw + 4, v.length - 28, v.width - 8);
    // Ramming bumper!
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(hl - 2, -hw + 1, 6, v.width - 2);
  } else {
    // Windshield
    ctx.fillStyle = '#9be7ff';
    ctx.fillRect(hl - 19, -hw + 5, 8, v.width - 10);
    // Roof
    ctx.fillStyle = v.type === 'cop' ? '#f1f5f9' : 'rgba(255,255,255,0.22)';
    ctx.fillRect(-hl + 12, -hw + 5, v.length - 30, v.width - 10);
    // Rear window
    ctx.fillStyle = '#5386a6';
    ctx.fillRect(-hl + 7, -hw + 5, 5, v.width - 10);
  }

  // Police siren bar
  if (v.type === 'cop' && !v.destroyed) {
    const flash = Math.sin(time * 16 + v.sirenPhase) > 0;
    ctx.fillStyle = flash ? '#ff3b30' : '#7a1c17';
    ctx.fillRect(-2, -hw + 6, 5, 8);
    ctx.fillStyle = !flash ? '#3abff8' : '#174863';
    ctx.fillRect(-2, hw - 14, 5, 8);
  }

  // Headlights & brake lights
  ctx.fillStyle = '#fff3b0';
  ctx.fillRect(hl - 3, -hw + 4, 3, 6);
  ctx.fillRect(hl - 3, hw - 10, 3, 6);
  ctx.fillStyle = '#e8483c';
  ctx.fillRect(-hl, -hw + 4, 3, 6);
  ctx.fillRect(-hl, hw - 10, 3, 6);

  // Night headlight cones
  if (!v.destroyed && (nightAlpha > 0.12 || v.driverId !== null)) {
    const g = ctx.createLinearGradient(hl, 0, hl + 120, 0);
    g.addColorStop(0, `rgba(255, 244, 180, ${0.22 + nightAlpha * 0.35})`);
    g.addColorStop(1, 'rgba(255, 244, 180, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(hl, -hw + 4);
    ctx.lineTo(hl + 125, -hw - 26);
    ctx.lineTo(hl + 125, hw + 26);
    ctx.lineTo(hl, hw - 4);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}
