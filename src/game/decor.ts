/** ชั้นตกแต่งโลก: ใช้ hash ของตำแหน่ง จึงไม่กระทบลำดับสุ่มเดิมและเซฟเดิมยังใช้ได้ */
import { PROP_META, TILE_SIZE } from './constants';
import { DISTRICT_DECOR, GROUND_PATCH_SIZE, CLUSTER_DENSITY, DECAL_DENSITY, INTERIOR_FILL, WALL_ART_EVERY, WIRE_MAX_SPAN, PLAZA_BEDS, RUG_HALF, GroundDecal } from './decorConfig';
import { BuildingDef, GroundType, PropType, Tile } from './types';

export function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const pick = <T,>(a: readonly T[], r: number): T => a[Math.floor(r * a.length) % a.length];

/** เดินผ่านได้ (ประตูนับว่าผ่านได้) */
const open = (tiles: Tile[][], x: number, y: number) => {
  const t = tiles[y]?.[x];
  return !!t && (!t.solid || t.prop === 'door') && t.ground !== 'water';
};
const RING: [number, number][] = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
/** วางของทึบได้ก็ต่อเมื่อช่องว่างรอบๆ ยังเชื่อมกันเป็นผืนเดียว = ไม่มีทางปิดทางเดิน */
export function keepsPath(tiles: Tile[][], x: number, y: number): boolean {
  const v = RING.map(([dx, dy]) => open(tiles, x + dx, y + dy));
  let groups = 0;
  for (let i = 0; i < 8; i += 2) {
    // นับกลุ่มจากเพื่อนบ้านแนวตรง (เชื่อมกันผ่านช่องมุม)
    if (v[i] && !(v[(i + 7) % 8] && v[(i + 6) % 8])) groups++;
  }
  return groups <= 1;
}

const isSoil = (g: GroundType) => g === 'grass' || g === 'grass_flower' || g === 'dirt' || g === 'sand';
const NEEDS_SOIL: PropType[] = ['tree', 'pine', 'palm', 'birch', 'autumn_tree', 'willow', 'dead_tree', 'bamboo', 'bush_flower', 'hedge', 'mushrooms', 'log'];
const PLANT_DECALS: GroundDecal[] = ['tuft', 'flowers', 'shrub'];

const isRoad = (g?: GroundType) => !!g && (g.startsWith('road') || g.startsWith('highway') || g.startsWith('runway') || g.startsWith('rail') || g === 'bridge');

function place(t: Tile, prop: PropType, r: number) {
  const m = PROP_META[prop];
  t.prop = prop;
  t.hp = m.hp;
  t.maxHp = m.hp;
  t.solid = m.solid;
  t.variant = Math.floor(r * 100);
}

export function decorateWorld(tiles: Tile[][], buildings: BuildingDef[], reserved: Set<string>, seed: number) {
  const H = tiles.length;
  const W = tiles[0].length;
  const doorNear = (x: number, y: number) => {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) if (tiles[y + dy]?.[x + dx]?.prop === 'door') return true;
    return false;
  };
  const free = (x: number, y: number) => {
    const t = tiles[y]?.[x];
    return !!t && t.prop === 'none' && !t.buildingId && !t.solid && t.ground !== 'water' && t.ground !== 'pool_water' &&
      !isRoad(t.ground) && !reserved.has(`${x},${y}`) && !doorNear(x, y);
  };
  const tryPlace = (x: number, y: number, prop: PropType) => {
    if (!free(x, y)) return;
    if (NEEDS_SOIL.includes(prop) && !isSoil(tiles[y][x].ground)) return;
    if (PROP_META[prop].solid && !keepsPath(tiles, x, y)) return;
    place(tiles[y][x], prop, hash(x, y, seed + 9));
  };

  // 1) รวมพื้นสุ่มรายช่องให้เป็นหย่อมๆ
  const patch: Partial<Record<string, GroundType[]>> = {
    slums: ['cobble', 'cobble', 'dirt', 'cobble', 'rubble'],
    industrial: ['floor_concrete', 'floor_concrete', 'floor_diamond'],
    military: ['floor_concrete', 'dirt'],
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const t = tiles[y][x];
      const set = patch[t.district];
      if (!set || t.buildingId || !set.includes(t.ground)) continue;
      const wx = Math.floor((x + hash(y >> 1, x >> 2, 3) * 3) / GROUND_PATCH_SIZE);
      const wy = Math.floor((y + hash(x >> 1, y >> 2, 4) * 3) / GROUND_PATCH_SIZE);
      t.ground = pick(set, hash(wx, wy, seed));
    }
  }

  // 2) ของข้างทาง (ห่างจากถนน 1 ช่อง) + ลายพื้น + กลุ่มพืช
  for (let y = 3; y < H - 3; y++) {
    for (let x = 3; x < W - 3; x++) {
      const t = tiles[y][x];
      const cfg = DISTRICT_DECOR[t.district];
      // ลานอิฐจัดวางแยกด้านล่าง ไม่สุ่มของลง
      if (t.buildingId || t.ground === 'water' || t.ground === 'pool_water' || t.ground === 'brick_plaza' || isRoad(t.ground)) continue;

      const adjRoad =
        isRoad(tiles[y - 1][x].ground) ||
        isRoad(tiles[y + 1][x].ground) ||
        isRoad(tiles[y][x - 1].ground) ||
        isRoad(tiles[y][x + 1].ground);
      const alongH = isRoad(tiles[y - 2]?.[x]?.ground) || isRoad(tiles[y + 2]?.[x]?.ground);
      const alongV = isRoad(tiles[y]?.[x - 2]?.ground) || isRoad(tiles[y]?.[x + 2]?.ground);
      const step = alongH ? x : y;
      // Place street props 2 tiles back from asphalt so curb stays 100% clear of vehicle hitboxes!
      if (!adjRoad && (alongH || alongV) && step % cfg.streetSpacing === 0) {
        tryPlace(x, y, pick(cfg.street, hash(Math.floor(step / cfg.streetSpacing), alongH ? y : x, seed + 1)));
      }

      if (hash(x, y, seed + 2) < cfg.decalRate * DECAL_DENSITY) {
        const d = pick(cfg.decals, hash(x, y, seed + 3));
        if (isSoil(t.ground) || !PLANT_DECALS.includes(d)) t.decal = d;
      } else if (adjRoad) {
        // Flush flat grates/manholes allowed on the curb edge (zero hitbox impact!)
        const r = hash(x, y, seed + 4);
        if (r < 0.05) t.decal = 'drain';
        else if (r < 0.08) t.decal = 'manhole';
      }

      if (hash(x, y, seed + 5) < cfg.clusterRate * CLUSTER_DENSITY) {
        const [lo, hi] = cfg.clusterSize;
        const n = lo + Math.floor(hash(x, y, seed + 6) * (hi - lo + 1));
        const kind = pick(cfg.plants, hash(x, y, seed + 7));
        for (let i = 0; i < n; i++) {
          const cx = x + Math.round((hash(x, i, seed + 8) - 0.5) * 5);
          const cy = y + Math.round((hash(y, i, seed + 10) - 0.5) * 4);
          const other = tiles[cy]?.[cx];
          if (other && other.district === t.district && other.ground !== 'brick_plaza') tryPlace(cx, cy, i % 3 === 2 ? pick(cfg.plants, hash(cx, cy, seed)) : kind);
        }
      }
    }
  }

  // ลานอิฐกลางเมือง: แปลงปลูกขอบหินจัดสมมาตร ต้นไม้อยู่ในแปลงดินเท่านั้น
  for (const [bx, by] of PLAZA_BEDS) {
    const cells = [0, 1, 2].flatMap((dy) => [0, 1, 2].map((dx) => [bx + dx, by + dy]));
    if (!cells.every(([x, y]) => tiles[y]?.[x]?.ground === 'brick_plaza' && free(x, y))) continue;
    for (const [x, y] of cells) { tiles[y][x].ground = 'grass'; tiles[y][x].decal = 'flowers'; }
    tryPlace(bx + 1, by + 1, 'tree');
    for (const x of [bx, bx + 2]) tryPlace(x, by + 4, 'bench');
    tryPlace(bx - 2, by + 1, 'street_lamp');
    tryPlace(bx + 4, by + 1, 'street_lamp');
  }

  // 3) รอบบ้าน/ร้านทุกหลัง: แนวกระถาง พุ่มไม้ ของใช้
  for (const b of buildings) {
    const yard: PropType[] = b.kind === 'house' ? ['bush_flower', 'potted_plant', 'bush_flower', 'bench']
      : b.kind === 'slum_shack' ? ['crate', 'trashcan', 'wheelie_bin']
      : b.kind === 'warehouse' ? ['pallet_stack', 'crate']
      : ['planter_box', 'potted_plant', 'bench', 'trashcan'];
    for (let x = b.tx - 1; x <= b.tx + b.tw; x++) {
      for (const y of [b.ty + b.th, b.ty - 1]) {
        if (hash(x, y, seed + 11) < 0.45 && Math.abs(x - b.doorTx) > 1) tryPlace(x, y, pick(yard, hash(x, y, seed + 12)));
      }
    }
    decorateInterior(tiles, b, reserved, seed);
    ensureAccess(tiles, b);
  }
}

/** รับประกันว่าเข้าประตูหน้าได้ และเดินถึงทุกช่องว่างในอาคาร */
function ensureAccess(tiles: Tile[][], b: BuildingDef) {
  const clear = (x: number, y: number) => {
    const t = tiles[y]?.[x];
    if (!t || t.prop === 'door' || t.prop === 'none') return;
    t.prop = 'none';
    t.hp = t.maxHp = 0;
    t.solid = false;
    delete t.wallArt;
  };
  const inside = (x: number, y: number) => x > b.tx && y > b.ty && x < b.tx + b.tw - 1 && y < b.ty + b.th - 1;
  const out = b.doorTy === b.ty ? -1 : 1;
  // ทางเดินหน้าประตู: ด้านในลึก 2 ช่อง ด้านนอก 1 ช่อง
  for (const dx of b.tw >= 10 ? [0, 1] : [0]) for (const k of [1, -1, -2]) clear(b.doorTx + dx, b.doorTy + out * k);
  // หน้า-หลังประตูภายในต้องโล่ง
  for (let y = b.ty + 1; y < b.ty + b.th - 1; y++) {
    for (let x = b.tx + 1; x < b.tx + b.tw - 1; x++) {
      if (tiles[y][x].prop !== 'door') continue;
      const wallsH = tiles[y][x - 1].solid && tiles[y][x + 1].solid;
      for (const d of [-1, 1]) if (wallsH) clear(x, y + d); else clear(x + d, y);
    }
  }
  // ยังมีช่องที่เดินไม่ถึง: เปิดของที่กั้นอยู่ทีละชิ้น (เฟอร์นิเจอร์ก่อนผนัง)
  for (let guard = 0; guard < 80; guard++) {
    const seen = new Set<string>();
    const q: [number, number][] = [[b.doorTx, b.doorTy]];
    const edge: { x: number; y: number; cost: number }[] = [];
    while (q.length) {
      const [x, y] = q.pop()!;
      if (seen.has(`${x},${y}`)) continue;
      seen.add(`${x},${y}`);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        const t = tiles[ny]?.[nx];
        if (!t || !(inside(nx, ny) || t.prop === 'door')) continue;
        if (!t.solid || t.prop === 'door') { if (nx >= b.tx && ny >= b.ty && nx < b.tx + b.tw && ny < b.ty + b.th) q.push([nx, ny]); continue; }
        const bx = nx + dx, by = ny + dy;
        const beyond = tiles[by]?.[bx];
        if (beyond && inside(bx, by) && !seen.has(`${bx},${by}`)) edge.push({ x: nx, y: ny, cost: t.prop.endsWith('_wall') ? 1 : 0 });
      }
    }
    const lost = (x: number, y: number) => inside(x, y) && !tiles[y][x].solid && !seen.has(`${x},${y}`);
    let anyLost = false;
    for (let y = b.ty + 1; y < b.ty + b.th - 1; y++) for (let x = b.tx + 1; x < b.tx + b.tw - 1; x++) if (lost(x, y)) anyLost = true;
    const usable = edge.filter((e) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inside(e.x + dx, e.y + dy) && !seen.has(`${e.x + dx},${e.y + dy}`)));
    if (!anyLost || !usable.length) return;
    usable.sort((p, q2) => p.cost - q2.cost);
    clear(usable[0].x, usable[0].y);
  }
}

/** ของแต่งข้างในทุกหลัง: พรมกลางห้อง เฟอร์นิเจอร์ชิดผนัง และของติดผนัง */
function decorateInterior(tiles: Tile[][], b: BuildingDef, reserved: Set<string>, seed: number) {
  const sets: Record<BuildingDef['kind'], PropType[]> = {
    house: ['bookshelf', 'potted_plant', 'table', 'sofa', 'wardrobe', 'desk'],
    shop: ['shelf', 'shelf', 'freezer_case', 'potted_plant', 'crate'],
    diner: ['dining_set', 'table', 'potted_plant', 'dining_set', 'vending'],
    bank: ['desk', 'potted_plant', 'bench', 'bookshelf'],
    slum_shack: ['crate', 'table', 'trashcan', 'sofa'],
    warehouse: ['crate', 'pallet_stack', 'shelf', 'crate'],
    gym: ['punching_bag', 'bench', 'potted_plant', 'vending'],
    city_hall: ['potted_plant', 'bookshelf', 'bench', 'desk'],
    police: ['desk', 'bookshelf', 'potted_plant', 'wardrobe'],
    clinic: ['bed', 'shelf', 'potted_plant', 'bench'],
  };
  const isWall = (p?: PropType) => !!p && (p.endsWith('_wall') || p === 'glass_window');
  let artCount = 0;
  if (b.tw >= 11 && b.th >= 9) {
    for (let x = b.tx + 3; x < b.tx + b.tw - 3; x += 3) {
      for (const y of [b.ty + 3, b.ty + b.th - 4]) {
        const t = tiles[y][x];
        if (t.prop !== 'none' || reserved.has(`${x},${y}`) || Math.abs(x - b.doorTx) <= 1 || !keepsPath(tiles, x, y)) continue;
        if (RING.some(([dx, dy]) => tiles[y + dy]?.[x + dx]?.prop !== 'none')) continue;
        place(t, sets[b.kind][0], hash(x, y, seed + 24));
      }
    }
  }
  for (let y = b.ty; y < b.ty + b.th - 1; y++) {
    for (let x = b.tx + 1; x < b.tx + b.tw - 1; x++) {
      const t = tiles[y][x];
      // ของติดผนัง: ผนังที่มีพื้นห้องอยู่ด้านล่าง
      const below = tiles[y + 1][x];
      if (isWall(t.prop) && t.prop !== 'glass_window' && !isWall(below.prop) && below.prop !== 'door') {
        if (artCount++ % WALL_ART_EVERY === 0) t.wallArt = Math.floor(hash(x, y, seed + 20) * 6);
        continue;
      }
      if (y === b.ty || t.prop !== 'none' || reserved.has(`${x},${y}`)) continue;
      const nearDoor = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0, 2], [0, -2]].some(([dx, dy]) => tiles[y + dy]?.[x + dx]?.prop === 'door');
      const wallSide = isWall(tiles[y - 1][x].prop) || isWall(tiles[y][x - 1].prop) || isWall(tiles[y][x + 1].prop);
      if (wallSide && !nearDoor && hash(x, y, seed + 21) < INTERIOR_FILL && keepsPath(tiles, x, y)) {
        const solidBefore = t.solid;
        const prop = pick(sets[b.kind], hash(x, y, seed + 22));
        // ไม่วางของชนิดเดียวกันซ้ำในระยะ 2 ช่อง
        const repeated = [[-1, 0], [-2, 0], [0, -1], [0, -2], [-1, -1], [1, -1]].some(([dx, dy]) => tiles[y + dy]?.[x + dx]?.prop === prop);
        if (repeated) continue;
        place(t, prop, hash(x, y, seed + 23));
        t.buildingId = b.id;
        if (solidBefore) t.solid = true;
      } else if (!wallSide && !nearDoor && Math.abs(x - (b.tx + (b.tw >> 1))) <= RUG_HALF[0] && Math.abs(y - (b.ty + (b.th >> 1))) <= RUG_HALF[1]) {
        t.decal = 'rug';
        t.decalTone = b.id % 4;
      }
    }
  }

  // Final global road-clearance sweep: guarantee ZERO non-building solid props sit on roads or the 1-tile curb apron
  const H = tiles.length;
  const W = tiles[0]?.length ?? 0;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const t = tiles[y][x];
      if (!t.solid || t.buildingId || t.prop === 'none' || t.ground === 'water' || t.ground === 'pool_water') continue;
      if (isRoad(t.ground)) {
        t.prop = 'none';
        t.hp = 0;
        t.maxHp = 0;
        t.solid = false;
        continue;
      }
      const touchesRoad =
        isRoad(tiles[y - 1][x].ground) ||
        isRoad(tiles[y + 1][x].ground) ||
        isRoad(tiles[y][x - 1].ground) ||
        isRoad(tiles[y][x + 1].ground);
      if (touchesRoad) {
        t.prop = 'none';
        t.hp = 0;
        t.maxHp = 0;
        t.solid = false;
      }
    }
  }
}

const RUGS = [['#7f1d1d', '#fbbf24'], ['#1e3a8a', '#93c5fd'], ['#14532d', '#bbf7d0'], ['#581c87', '#f0abfc']];

/** วาดลายพื้น (อบลง chunk cache ครั้งเดียว ไม่กินเฟรมเรต) */
export function drawGroundDecal(ctx: CanvasRenderingContext2D, tiles: Tile[][], tx: number, ty: number) {
  const t = tiles[ty][tx];
  const d = t.decal as GroundDecal | 'rug' | undefined;
  if (!d) return;
  const px = tx * TILE_SIZE;
  const py = ty * TILE_SIZE;
  const r = (n: number) => hash(tx, ty, 100 + n);
  const box = (c: string, x: number, y: number, w: number, h: number) => { ctx.fillStyle = c; ctx.fillRect(Math.round(px + x), Math.round(py + y), w, h); };
  const oval = (c: string, x: number, y: number, rx: number, ry: number) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(px + x, py + y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); };
  // ขอบหินรอบแปลงปลูกในลานอิฐ
  const paved = (x: number, y: number) => tiles[y]?.[x]?.ground === 'brick_plaza';
  if (t.ground === 'grass') {
    if (paved(tx, ty - 1)) box('#cbd5e1', 0, 0, 32, 4);
    if (paved(tx, ty + 1)) { box('#cbd5e1', 0, 26, 32, 3); box('#64748b', 0, 29, 32, 3); }
    if (paved(tx - 1, ty)) box('#cbd5e1', 0, 0, 4, 32);
    if (paved(tx + 1, ty)) box('#94a3b8', 28, 0, 4, 32);
  }
  const ox = 4 + r(1) * 18;
  const oy = 4 + r(2) * 18;

  if (d === 'rug') {
    const [base, line] = RUGS[t.decalTone ?? 0];
    const rug = (x: number, y: number) => tiles[y]?.[x]?.decal === 'rug' && tiles[y][x].buildingId === t.buildingId;
    ctx.globalAlpha = 0.82;
    box(base, 0, 0, 32, 32);
    ctx.globalAlpha = 1;
    if (!rug(tx, ty - 1)) box(line, 0, 2, 32, 2);
    if (!rug(tx, ty + 1)) box(line, 0, 28, 32, 2);
    if (!rug(tx - 1, ty)) box(line, 2, 0, 2, 32);
    if (!rug(tx + 1, ty)) box(line, 28, 0, 2, 32);
    box(line, 15, 13, 2, 6); box(line, 13, 15, 6, 2);
  } else if (d === 'crack') {
    ctx.strokeStyle = 'rgba(15,23,42,0.45)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px + ox, py + 2);
    for (let i = 1; i <= 4; i++) ctx.lineTo(px + ox + (r(i + 2) - 0.5) * 14, py + 2 + i * 7);
    ctx.stroke();
  } else if (d === 'manhole') {
    oval('#1f2937', 16, 16, 10, 8); oval('#4b5563', 16, 15, 8, 6);
    box('#1f2937', 11, 14, 10, 1); box('#1f2937', 12, 17, 8, 1);
  } else if (d === 'drain') {
    box('#111827', 7, 20, 18, 8);
    for (let i = 0; i < 4; i++) box('#6b7280', 9 + i * 4, 21, 2, 6);
  } else if (d === 'puddle') {
    oval('rgba(56,100,140,0.45)', ox + 5, oy + 4, 11, 6); oval('rgba(200,230,255,0.45)', ox + 2, oy + 2, 4, 1.5);
  } else if (d === 'oil') {
    oval('rgba(10,10,18,0.42)', ox + 3, oy + 3, 8, 6); oval('rgba(10,10,18,0.3)', ox + 12, oy + 9, 3, 2);
  } else if (d === 'litter' || d === 'paper') {
    const cs = d === 'paper' ? ['#e5e7eb', '#cbd5e1'] : ['#e5e7eb', '#ef4444', '#facc15', '#38bdf8', '#92400e'];
    for (let i = 0; i < 4; i++) box(pick(cs, r(i + 10)), 3 + r(i) * 25, 3 + r(i + 5) * 25, 3, 2);
  } else if (d === 'leaves') {
    for (let i = 0; i < 7; i++) oval(pick(['#d97706', '#a16207', '#65a30d', '#b45309'], r(i + 10)), 3 + r(i) * 26, 3 + r(i + 7) * 26, 2.5, 1.5);
  } else if (d === 'tuft' || d === 'flowers') {
    for (let i = 0; i < 3; i++) {
      const x = 5 + r(i) * 20, y = 10 + r(i + 4) * 18;
      box('#2f6b2a', x, y - 5, 2, 7); box('#6fbf4a', x - 3, y - 2, 2, 4); box('#4f9a3a', x + 3, y - 3, 2, 5);
      if (d === 'flowers') box(pick(['#f472b6', '#fde047', '#f8fafc', '#c084fc', '#fb7185'], r(i + 9)), x - 1, y - 8, 4, 4);
    }
  } else if (d === 'shrub') {
    oval('rgba(0,0,0,0.22)', 17, 24, 12, 5); oval('#2f6b2a', 12, 19, 8, 7); oval('#3f8a34', 21, 19, 8, 7); oval('#5cae45', 16, 15, 7, 6);
  } else if (d === 'pebbles') {
    for (let i = 0; i < 4; i++) oval(pick(['#94a3b8', '#d6d3d1', '#78716c'], r(i + 10)), 3 + r(i) * 26, 3 + r(i + 5) * 26, 2.5, 2);
  } else if (d === 'moss') {
    for (let i = 0; i < 5; i++) box('rgba(74,124,60,0.55)', r(i) * 26, 22 + r(i + 5) * 8, 5, 3);
  } else if (d === 'tyre') {
    ctx.globalAlpha = 0.3; box('#0b0f19', 0, 8 + oy / 3, 32, 3); box('#0b0f19', 0, 18 + oy / 3, 32, 3); ctx.globalAlpha = 1;
  } else if (d === 'glass') {
    for (let i = 0; i < 6; i++) box('rgba(186,230,253,0.8)', ox + r(i) * 9, oy + r(i + 6) * 7, 2, 1);
  }
}

/** ของติดผนังด้านใน: รูปภาพ นาฬิกา ชั้นวาง โคมไฟ ป้าย หน้าต่างผ้าม่าน */
export function drawWallArt(ctx: CanvasRenderingContext2D, kind: number, tx: number, ty: number) {
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  const box = (c: string, dx: number, dy: number, w: number, h: number) => { ctx.fillStyle = c; ctx.fillRect(x + dx, y + dy, w, h); };
  if (kind === 0) { box('#78350f', 7, 9, 18, 15); box('#7dd3fc', 9, 11, 14, 6); box('#4d7c0f', 9, 17, 14, 5); box('#fde047', 18, 12, 3, 3); }
  else if (kind === 1) { box('#1f2937', 9, 8, 14, 14); box('#f8fafc', 11, 10, 10, 10); box('#111827', 15, 12, 1, 4); box('#111827', 15, 15, 4, 1); }
  else if (kind === 2) { box('#92400e', 4, 20, 24, 3); box('#ef4444', 6, 13, 4, 7); box('#3b82f6', 11, 11, 4, 9); box('#22c55e', 17, 14, 5, 6); box('#facc15', 23, 12, 3, 8); }
  else if (kind === 3) { box('rgba(253,224,71,0.3)', 7, 8, 18, 18); box('#fde047', 12, 10, 8, 8); box('#57534e', 14, 18, 4, 5); }
  else if (kind === 4) { box('#be123c', 8, 7, 16, 19); box('#fecdd3', 11, 10, 10, 2); box('#fecdd3', 11, 15, 10, 6); }
  else { box('#e2e8f0', 6, 8, 20, 16); box('#38bdf8', 8, 10, 16, 12); box('#f97316', 6, 8, 5, 16); box('#f97316', 21, 8, 5, 16); }
}

const powerLineCache = new WeakMap<Tile[][], Array<[number, number, number, number]>>();

function getPowerLineSegments(tiles: Tile[][]): Array<[number, number, number, number]> {
  const cached = powerLineCache.get(tiles);
  if (cached) return cached;
  const segs: Array<[number, number, number, number]> = [];
  const h = tiles.length;
  for (let ty = 0; ty < h; ty++) {
    const row = tiles[ty];
    if (!row) continue;
    for (let tx = 0; tx < row.length; tx++) {
      if (row[tx]?.prop !== 'utility_pole') continue;
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        for (let n = 2; n <= WIRE_MAX_SPAN; n++) {
          if (tiles[ty + dy * n]?.[tx + dx * n]?.prop !== 'utility_pole') continue;
          const ax = tx * TILE_SIZE + 16;
          const ay = ty * TILE_SIZE - 14;
          const bx = (tx + dx * n) * TILE_SIZE + 16;
          const by = (ty + dy * n) * TILE_SIZE - 14;
          segs.push([ax, ay, bx, by]);
          break;
        }
      }
    }
  }
  powerLineCache.set(tiles, segs);
  return segs;
}

/** สายไฟหย่อนระหว่างเสาไฟฟ้าที่อยู่แนวเดียวกัน (cached) */
export function drawPowerLines(ctx: CanvasRenderingContext2D, tiles: Tile[][], x0: number, y0: number, x1: number, y1: number) {
  const segs = getPowerLineSegments(tiles);
  if (segs.length === 0) return;
  const minX = (x0 - 2) * TILE_SIZE;
  const maxX = (x1 + 2) * TILE_SIZE;
  const minY = (y0 - 2) * TILE_SIZE;
  const maxY = (y1 + 2) * TILE_SIZE;

  ctx.strokeStyle = 'rgba(15,23,42,0.65)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < segs.length; i++) {
    const [ax, ay, bx, by] = segs[i];
    if (bx < minX || ax > maxX || by < minY || ay > maxY) continue;
    const mx = (ax + bx) * 0.5;
    const my = (ay + by) * 0.5 + 14;
    ctx.moveTo(ax - 5, ay);
    ctx.quadraticCurveTo(mx - 5, my, bx - 5, by);
    ctx.moveTo(ax + 5, ay);
    ctx.quadraticCurveTo(mx + 5, my, bx + 5, by);
  }
  ctx.stroke();
}

