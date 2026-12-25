/** ภายนอกอาคาร: หลังคา 6 แบบ ชายคา หน้าจั่ว ปล่องไฟ ระเบียง — พร้อม LRU offscreen stamp cache เพื่อ 60 FPS */
import { PERF_CONFIG } from './config';
import { TILE_SIZE } from './constants';
import { getGlowSprite } from './sprites';
import { BuildingDef } from './types';

type Ctx = CanvasRenderingContext2D;
const OUT = '#0a0e14';

interface BuildingStamp {
  canvas: HTMLCanvasElement;
  padX: number;
  padTop: number;
  ox: number;
  oy: number;
}

const stampCache = new Map<string, BuildingStamp>();

function poly(ctx: Ctx, pts: number[][], fill: string, stroke = true) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke(); }
}
const rect = (ctx: Ctx, c: string, x: number, y: number, w: number, h: number) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
const disc = (ctx: Ctx, c: string, x: number, y: number, r: number) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function getOrBakeBuildingStamp(b: BuildingDef, nightOn: boolean, qSunDx: number, qSunDy: number): BuildingStamp {
  const key = `${b.id}_${nightOn ? 1 : 0}_${qSunDx}_${qSunDy}`;
  const cached = stampCache.get(key);
  if (cached) {
    // Refresh LRU order
    stampCache.delete(key);
    stampCache.set(key, cached);
    return cached;
  }

  const pw = b.tw * TILE_SIZE;
  const ph = b.th * TILE_SIZE;
  const lift = b.th >= 10 ? 54 : b.th >= 8 ? 48 : b.tw >= 7 ? 42 : 34;
  const wallH = lift + 16;
  const sunDx = qSunDx * 0.45;
  const sunDy = qSunDy * 0.36;
  const nightAlpha = nightOn ? 0.65 : 0;

  // Compute safe padding for shadow, overhangs, chimney, water tank, dome spire, sign glow
  const sx = lift * sunDx;
  const sy = lift * sunDy;
  const padLeft = Math.max(38, Math.ceil(Math.max(0, -sx) + 18));
  const padRight = Math.max(46, Math.ceil(Math.max(0, sx) + 20));
  const padTop = lift + 56;
  const padBottom = Math.max(28, Math.ceil(Math.max(0, sy) + 18));

  const cw = pw + padLeft + padRight;
  const ch = ph + padTop + padBottom;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  const px = padLeft;
  const py = padTop;
  const bottom = py + ph;
  const wallTop = bottom - wallH;
  const top = py - lift;
  const cx = px + pw / 2;
  const v = (b.id * 7) % 5;
  const homey = b.kind === 'house' || b.kind === 'slum_shack';

  // เงาอาคาร
  poly(
    ctx,
    [
      [px, top + 20],
      [px + pw, top + 20],
      [px + pw + sx, top + 20 + sy],
      [px + pw + sx, bottom + sy],
      [px + sx, bottom + sy],
      [px, bottom],
    ],
    `rgba(6,9,20,${nightOn ? 0.2 : 0.34})`,
    false
  );

  // ผนังหน้า
  rect(ctx, OUT, px - 2, wallTop - 2, pw + 4, wallH + 4);
  rect(ctx, b.wallColor, px, wallTop, pw, wallH);
  const courses = b.roofStyle === 'shingle' || b.roofStyle === 'tin' ? 8 : 6;
  for (let y = wallTop + 5; y < bottom; y += courses) {
    rect(ctx, 'rgba(0,0,0,0.13)', px, y, pw, 1);
    if (courses === 6) {
      for (let x = px + (Math.round((y - wallTop) / 6) % 2 ? 6 : 14); x < px + pw - 2; x += 16) {
        rect(ctx, 'rgba(0,0,0,0.13)', x, y - 5, 1, 5);
      }
    }
  }
  // เสาแบ่งช่วงหน้าตึก
  for (let x = px; x <= px + pw - 8; x += 96) {
    rect(ctx, shade(b.wallColor, 0.22), x, wallTop, 8, wallH);
    rect(ctx, 'rgba(0,0,0,0.22)', x + 6, wallTop, 2, wallH);
  }
  rect(ctx, shade(b.wallColor, -0.45), px, bottom - 7, pw, 7);

  // หน้าต่าง
  const lit = (i: number) => nightAlpha > 0.25 && (b.id + i) % 4 !== 0;
  const doorOffsetPx = (b.doorTx - b.tx) * TILE_SIZE;
  const doorPx = px + doorOffsetPx;
  const southDoor = b.doorTy === b.ty + b.th - 1;
  const window_ = (x: number, y: number, i: number) => {
    const arched = v === 1 || b.kind === 'bank' || b.kind === 'city_hall';
    rect(ctx, OUT, x - 2, y - 2, 22, 18);
    if (arched) {
      disc(ctx, OUT, x + 9, y, 11);
      disc(ctx, lit(i) ? '#fde68a' : '#7dd3fc', x + 9, y, 8);
    }
    rect(ctx, lit(i) ? '#fde68a' : '#7dd3fc', x, y, 18, 14);
    rect(ctx, 'rgba(255,255,255,0.55)', x + 2, y + 2, 4, 8);
    rect(ctx, '#1e293b', x + 8, y, 2, 14);
    rect(ctx, '#1e293b', x, y + 6, 18, 1.5);
    if (homey) {
      rect(ctx, shade(b.roofColor, 0.1), x - 6, y - 1, 4, 16);
      rect(ctx, shade(b.roofColor, 0.1), x + 20, y - 1, 4, 16);
    }
    rect(ctx, '#e2e8f0', x - 3, y + 14, 24, 3);
    if ((homey || v === 2) && (i + b.id) % 2 === 0) {
      rect(ctx, '#78350f', x - 2, y + 17, 22, 4);
      for (let k = 0; k < 5; k++) disc(ctx, k % 2 ? '#f472b6' : '#4ade80', x + 1 + k * 4, y + 16, 2.5);
    }
    if (lit(i)) ctx.drawImage(getGlowSprite('rgba(254, 240, 138, 0.22)', 26), x - 17, y - 2);
  };
  let i = 0;
  for (let tx = 1; tx < b.tw - 1; tx += 2, i++) {
    const x = px + tx * TILE_SIZE + 6;
    if (!(southDoor && Math.abs(b.tx + tx - b.doorTx) <= 1)) window_(x, bottom - 27, i);
    if (wallH >= 52) window_(x, wallTop + 9, i + 1);
  }

  // ประตูกรอบโค้ง + บันได
  if (southDoor) {
    disc(ctx, OUT, doorPx + 16, bottom - 25, 16);
    disc(ctx, '#fde68a', doorPx + 16, bottom - 25, 12);
    rect(ctx, OUT, doorPx, bottom - 25, 32, 25);
    rect(ctx, '#78350f', doorPx + 4, bottom - 23, 24, 23);
    rect(ctx, '#451a03', doorPx + 15, bottom - 23, 2, 23);
    rect(ctx, '#facc15', doorPx + 19, bottom - 12, 3, 3);
    rect(ctx, '#94a3b8', doorPx - 3, bottom, 38, 3);
    rect(ctx, '#cbd5e1', doorPx - 7, bottom + 3, 46, 3);
  }

  // กันสาดชายหยัก
  if (b.awningColor) {
    const ay = bottom - 40;
    rect(ctx, 'rgba(0,0,0,0.3)', px + 8, ay + 13, pw - 16, 6);
    poly(ctx, [[px + 12, ay], [px + pw - 12, ay], [px + pw - 4, ay + 12], [px + 4, ay + 12]], b.awningColor);
    const n = Math.max(4, Math.floor((pw - 8) / 14));
    const step = (pw - 8) / n;
    for (let k = 0; k < n; k++) {
      const x = px + 4 + k * step;
      const c = k % 2 ? '#f8fafc' : b.awningColor;
      if (k % 2) rect(ctx, 'rgba(255,255,255,0.6)', x + 1, ay + 1, step - 2, 10);
      disc(ctx, c, x + step / 2, ay + 12, step / 2.3);
    }
  }

  // ระเบียงมีเสา (บ้าน)
  if (homey && southDoor) {
    for (const x of [doorPx - 26, doorPx + 54]) {
      rect(ctx, OUT, x - 1, bottom - 36, 7, 36);
      rect(ctx, '#e7d3b0', x, bottom - 35, 5, 35);
    }
    poly(ctx, [[doorPx - 36, bottom - 34], [doorPx + 16, bottom - 58], [doorPx + 68, bottom - 34]], shade(b.roofColor, 0.16));
    disc(ctx, lit(1) ? '#fde68a' : '#bae6fd', doorPx + 16, bottom - 42, 5);
  }

  if (b.hasGraffiti) {
    disc(ctx, '#ec4899', px + 22, bottom - 16, 7);
    disc(ctx, '#38bdf8', px + 34, bottom - 13, 6);
    rect(ctx, '#facc15', px + 18, bottom - 26, 18, 3);
  }

  // ---------------- หลังคา ----------------
  const edge = wallTop - 2;
  const rh = edge - top;
  const over = 7;
  const body: number[][] = [
    [px - over, top + 12],
    [px + 8, top - 2],
    [px + pw - 8, top - 2],
    [px + pw + over, top + 12],
    [px + pw + over, edge],
    [px - over, edge],
  ];
  rect(ctx, 'rgba(0,0,0,0.35)', px, edge, pw, 7);
  const rc = b.roofColor;

  if (b.roofStyle === 'shingle' || (b.roofStyle === 'tin' && homey)) {
    const inset = Math.min(pw * 0.22, rh * 0.5);
    const ry = top + rh * 0.45;
    poly(ctx, [[px - over, top], [px + pw + over, top], [px + pw + over, edge], [px - over, edge]], shade(rc, 0.05));
    poly(ctx, [[px - over, top], [px + pw + over, top], [px + pw - inset, ry], [px + inset, ry]], shade(rc, 0.2));
    poly(ctx, [[px - over, top], [px + inset, ry], [px - over, edge]], shade(rc, -0.14));
    poly(ctx, [[px + pw + over, top], [px + pw - inset, ry], [px + pw + over, edge]], shade(rc, -0.28));
    for (let y = ry + 7; y < edge - 2; y += 7) {
      const t = (y - ry) / (edge - ry);
      for (let x = px + inset * (1 - t) - over * t + ((y / 7) % 2 ? 0 : 6); x < px + pw - inset * (1 - t) + over * t - 6; x += 12) {
        rect(ctx, 'rgba(0,0,0,0.2)', x, y, 9, 1.5);
      }
    }
    rect(ctx, shade(rc, 0.4), px + inset, ry - 2, pw - inset * 2, 4);
    // ปล่องไฟ (ควันวาดสดทุกเฟรม)
    const chx = px + pw * (v % 2 ? 0.72 : 0.2);
    rect(ctx, OUT, chx - 1, ry - 30, 18, 30);
    rect(ctx, '#9a3412', chx, ry - 29, 16, 28);
    rect(ctx, '#57534e', chx - 3, ry - 33, 22, 6);
    if (pw >= 256) {
      for (const fx of [0.34, 0.6]) {
        const dx = px + pw * fx;
        const dy = ry + (edge - ry) * 0.3;
        rect(ctx, b.wallColor, dx, dy, 26, 20);
        rect(ctx, lit(2) ? '#fde68a' : '#7dd3fc', dx + 6, dy + 4, 14, 12);
        poly(ctx, [[dx - 6, dy + 2], [dx + 13, dy - 13], [dx + 32, dy + 2]], shade(rc, -0.2));
      }
    }
  } else if (b.roofStyle === 'tin') {
    poly(ctx, body, rc);
    const n = Math.max(2, Math.floor(pw / 128));
    const sw = pw / n;
    for (let k = 0; k < n; k++) {
      const x = px + k * sw;
      poly(ctx, [[x, edge - 4], [x, top + 6], [x + sw * 0.72, top + 22], [x + sw * 0.72, edge - 4]], shade(rc, 0.12));
      poly(ctx, [[x + sw * 0.72, top + 22], [x + sw - 4, top + 8], [x + sw - 4, edge - 4], [x + sw * 0.72, edge - 4]], lit(k) ? '#fcd34d' : '#64a9c9');
      for (let rx = x + 9; rx < x + sw * 0.72; rx += 10) rect(ctx, 'rgba(0,0,0,0.18)', rx, top + 20, 2, rh - 26);
    }
  } else {
    poly(ctx, body, shade(rc, 0.14));
    poly(ctx, [[px + 6, top + 14], [px + 16, top + 8], [px + pw - 16, top + 8], [px + pw - 6, top + 14], [px + pw - 6, edge - 10], [px + 6, edge - 10]], rc);
    for (let x = px + 6; x < px + pw - 12; x += 22) rect(ctx, shade(rc, 0.3), x, edge - 9, 13, 6);
    for (let y = top + 34; y < edge - 16; y += 30) rect(ctx, 'rgba(0,0,0,0.1)', px + 8, y, pw - 16, 2);

    const mx = cx;
    const my = top + rh * 0.45;
    const r = Math.min(pw, rh) * 0.3;
    if (b.roofStyle === 'dome') {
      disc(ctx, 'rgba(0,0,0,0.3)', mx + 7, my + 9, r + 4);
      disc(ctx, OUT, mx, my, r + 6);
      disc(ctx, '#e2e8f0', mx, my, r + 4);
      disc(ctx, '#2dd4bf', mx, my, r - 3);
      disc(ctx, '#5eead4', mx - r * 0.2, my - r * 0.2, r * 0.65);
      disc(ctx, '#ccfbf1', mx - r * 0.34, my - r * 0.34, r * 0.25);
      rect(ctx, '#f59e0b', mx - 2, my - r - 16, 4, 18);
      disc(ctx, '#fde047', mx, my - r - 17, 5);
    } else if (b.roofStyle === 'skylight') {
      for (let k = 0; k < 3; k++) {
        const x = px + pw * (0.12 + k * 0.28);
        const w = pw * 0.2;
        poly(ctx, [[x, top + rh * 0.62], [x, top + rh * 0.3], [x + w / 2, top + rh * 0.18], [x + w, top + rh * 0.3], [x + w, top + rh * 0.62]], lit(k) ? '#fcd34d' : '#38bdf8');
        rect(ctx, 'rgba(255,255,255,0.45)', x + 5, top + rh * 0.3, 5, rh * 0.28);
      }
    } else {
      const theme = b.id % 4;
      if (theme === 0) {
        const gx = px + pw * 0.56;
        const gy = top + rh * 0.3;
        rect(ctx, '#78350f', gx, gy, pw * 0.3, 22);
        for (let k = 0; k < pw * 0.3 - 8; k += 11) disc(ctx, k % 22 ? '#22c55e' : '#16a34a', gx + 7 + k, gy + 8, 9);
        const ux = px + pw * 0.3;
        const uy = top + rh * 0.55;
        disc(ctx, 'rgba(0,0,0,0.25)', ux + 5, uy + 7, 18);
        for (let k = 0; k < 8; k++) {
          poly(ctx, [[ux, uy], [ux + Math.cos(k * 0.785) * 18, uy + Math.sin(k * 0.785) * 18], [ux + Math.cos((k + 1) * 0.785) * 18, uy + Math.sin((k + 1) * 0.785) * 18]], k % 2 ? '#f8fafc' : (b.awningColor ?? '#ef4444'), false);
        }
      } else if (theme === 1) {
        const n = Math.min(4, Math.floor((pw - 60) / 50));
        for (let k = 0; k < n; k++) {
          const x = cx - (n * 50) / 2 + k * 50 + 3;
          const y = top + rh * 0.4;
          rect(ctx, 'rgba(0,0,0,0.3)', x + 4, y + 5, 44, 30);
          rect(ctx, '#cbd5e1', x, y, 44, 30);
          rect(ctx, '#1e3a8a', x + 2, y + 2, 40, 26);
          for (let l = 12; l < 40; l += 10) rect(ctx, '#60a5fa', x + l, y + 2, 1.5, 26);
          rect(ctx, '#60a5fa', x + 2, y + 14, 40, 1.5);
        }
      } else if (theme === 2) {
        rect(ctx, OUT, px + 16, top - 14, 46, 38);
        rect(ctx, b.wallColor, px + 18, top - 12, 42, 34);
        rect(ctx, '#334155', px + 32, top, 14, 22);
        poly(ctx, [[px + 12, top - 12], [px + 39, top - 24], [px + 66, top - 12]], shade(rc, -0.2));
        rect(ctx, '#64748b', px + pw * 0.55, top + rh * 0.4, 34, 30);
        disc(ctx, '#1e293b', px + pw * 0.55 + 17, top + rh * 0.4 + 15, 12);
        disc(ctx, '#94a3b8', px + pw * 0.55 + 17, top + rh * 0.4 + 15, 4);
      } else {
        rect(ctx, '#e2e8f0', cx - 36, top + rh * 0.34, 72, 34);
        rect(ctx, lit(1) ? '#fcd34d' : '#38bdf8', cx - 32, top + rh * 0.34 + 4, 64, 26);
        rect(ctx, '#e2e8f0', cx - 1, top + rh * 0.34 + 4, 2, 26);
      }
    }
    if (b.kind === 'bank' || b.kind === 'city_hall' || b.kind === 'clinic' || v === 3) {
      poly(ctx, [[cx - 70, edge], [cx, edge - 34], [cx + 70, edge]], shade(b.wallColor, 0.15));
      disc(ctx, b.awningColor ?? '#f59e0b', cx, edge - 13, 7);
    }
  }
  rect(ctx, shade(rc, 0.45), px - over, edge - 3, pw + over * 2, 3);

  // กล่องแอร์ฐานนิ่ง (ใบพัดวาดสด)
  if (b.hasAcUnit) {
    const ax = px + pw - 46;
    const ay = edge - 36;
    rect(ctx, OUT, ax - 1, ay - 1, 26, 20);
    rect(ctx, '#94a3b8', ax, ay, 24, 18);
    disc(ctx, '#1e293b', ax + 12, ay + 9, 7);
  }
  if (b.hasWaterTank) {
    const x = px + pw - 52;
    const y = top - 20;
    rect(ctx, '#334155', x + 4, y + 30, 4, 16);
    rect(ctx, '#334155', x + 26, y + 30, 4, 16);
    rect(ctx, OUT, x - 1, y + 5, 36, 28);
    rect(ctx, '#0284c7', x, y + 6, 34, 26);
    rect(ctx, '#7dd3fc', x + 4, y + 8, 6, 22);
    poly(ctx, [[x - 3, y + 7], [x + 17, y - 7], [x + 37, y + 7]], '#075985');
  }

  // ป้ายชื่อ (วัดขนาดข้อความครั้งเดียวตอน bake)
  if (b.signText) {
    ctx.font = 'bold 12px monospace';
    const tw = ctx.measureText(b.signText).width + 22;
    const x = cx - tw / 2;
    const y = wallTop - 8;
    const accent = b.awningColor || '#f59e0b';
    if (nightOn) ctx.drawImage(getGlowSprite('rgba(250, 204, 21, 0.25)', 44), cx - 44, y + 9 - 44);
    poly(ctx, [[x, y], [x + tw, y], [x + tw + 6, y + 9], [x + tw, y + 18], [x, y + 18], [x - 6, y + 9]], '#090d16', false);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.signText, cx, y + 9);
  }

  const stamp: BuildingStamp = { canvas, padX: padLeft, padTop, ox: -padLeft, oy: -padTop };
  stampCache.set(key, stamp);
  while (stampCache.size > PERF_CONFIG.buildingCacheMax) {
    stampCache.delete(stampCache.keys().next().value as string);
  }
  return stamp;
}

export function clearBuildingCache() {
  stampCache.clear();
}

export function drawBuildingExteriorAndRoof(ctx: Ctx, b: BuildingDef, time: number, nightAlpha: number, sunDx = 0.58, sunDy = 0.4) {
  if (b.roofAlpha <= 0.02) return;
  const px = b.tx * TILE_SIZE;
  const py = b.ty * TILE_SIZE;
  const pw = b.tw * TILE_SIZE;
  const ph = b.th * TILE_SIZE;
  const lift = b.th >= 10 ? 54 : b.th >= 8 ? 48 : b.tw >= 7 ? 42 : 34;
  const wallH = lift + 16;
  const edge = py + ph - wallH - 2;
  const top = py - lift;
  const rh = edge - top;
  const v = (b.id * 7) % 5;
  const homey = b.kind === 'house' || b.kind === 'slum_shack';

  const nightOn = nightAlpha > 0.25;
  // Quantize to 3 coarse day phases (morning / noon / evening) to avoid mass-rebake frame freezes
  const qSunDx = sunDx < -0.22 ? -1 : sunDx > 0.22 ? 1 : 0;
  const qSunDy = 1;
  const stamp = getOrBakeBuildingStamp(b, nightOn, qSunDx, qSunDy);

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, b.roofAlpha));
  ctx.drawImage(stamp.canvas, px + stamp.ox, py + stamp.oy);

  // เฉพาะส่วนที่เคลื่อนไหวเท่านั้นที่วาดสดทุกเฟรม (ควันปล่องไฟ + ใบพัดแอร์)
  if (b.roofStyle === 'shingle' || (b.roofStyle === 'tin' && homey)) {
    const ry = top + rh * 0.45;
    const chx = px + pw * (v % 2 ? 0.72 : 0.2);
    for (let k = 0; k < 3; k++) {
      const p = (time * 0.35 + k / 3 + b.id * 0.13) % 1;
      disc(ctx, `rgba(226,232,240,${0.35 * (1 - p)})`, chx + 8 + p * 14, ry - 36 - p * 30, 4 + p * 7);
    }
  }
  if (b.hasAcUnit) {
    const ax = px + pw - 46;
    const ay = edge - 36;
    const a = time * 8 + b.id;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ax + 12 - Math.cos(a) * 6, ay + 9 - Math.sin(a) * 6);
    ctx.lineTo(ax + 12 + Math.cos(a) * 6, ay + 9 + Math.sin(a) * 6);
    ctx.stroke();
  }
  ctx.restore();
}
