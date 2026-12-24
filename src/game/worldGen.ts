import {
  NPC_FIRST_NAMES,
  PROP_META,
  TILE_SIZE,
  VEHICLE_SPECS,
  WORLD_H,
  WORLD_W,
} from './constants';
import {
  Actor,
  Animal,
  AnimalSpecies,
  BuildingDef,
  DistrictType,
  Faction,
  GroundType,
  NpcRole,
  Pickup,
  PropType,
  RoofStyle,
  Station,
  Tile,
  Vehicle,
  VehicleType,
} from './types';

export interface GeneratedWorld {
  tiles: Tile[][];
  buildings: BuildingDef[];
  actors: Actor[];
  animals: Animal[];
  vehicles: Vehicle[];
  pickups: Pickup[];
  stations: Station[];
  playerSpawn: { x: number; y: number };
  bossSpawn: { x: number; y: number };
  nextActorId: number;
  nextAnimalId: number;
  nextVehicleId: number;
  nextPickupId: number;
}

class SeededRng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0 || 1337;
  }
  next(): number {
    this.s = (this.s * 1664525 + 1013904223) >>> 0;
    return this.s / 4294967296;
  }
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

// Ring highway & main city avenues scaled cleanly to 224 × 168
export const H_ROADS = [34, 78, 124];
export const V_ROADS = [40, 106, 170];

function districtAt(tx: number, ty: number): DistrictType {
  // Bottom ocean & Bayshore boardwalk/beach strip
  if (tx >= 146 && ty >= 122) return 'port';
  if (ty >= 146) return 'beach';
  // NW Wilderness & Pine Mountains
  if (tx < 40 && ty < 48) return 'forest';
  // Mid-West Luxury Heights & Coastal Estates
  if (tx < 40 && ty >= 48 && ty < 104) return 'rich_hills';
  // SW Industrial Wastes & Refineries
  if (tx < 64 && ty >= 104) return 'industrial';
  // North-Center-Left Central Park
  if (tx >= 40 && tx < 96 && ty < 34) return 'central_park';
  // North-Center-Right Military Red Zone
  if (tx >= 96 && tx < 148 && ty < 34) return 'military';
  // NE Suburban Sprawl
  if (tx >= 148 && ty < 46) return 'suburbs';
  // Far-East International Airport
  if (tx >= 172 && ty >= 46 && ty < 122) return 'airport';
  // South-Center The Slums / Trenches
  if (tx >= 64 && tx < 146 && ty >= 122) return 'slums';
  // City Hall Plaza inside Downtown
  if (tx >= 90 && tx <= 122 && ty >= 40 && ty <= 60) return 'city_hall';
  return 'downtown';
}

function makeTile(ground: GroundType, district: DistrictType, variant: number): Tile {
  return {
    ground,
    prop: 'none',
    hp: 0,
    maxHp: 0,
    variant,
    scorch: 0,
    solid: false,
    district,
  };
}

function setProp(tiles: Tile[][], tx: number, ty: number, prop: PropType) {
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return;
  const t = tiles[ty][tx];
  const m = PROP_META[prop];
  t.prop = prop;
  t.hp = m.hp;
  t.maxHp = m.hp;
  t.solid = m.solid;
  if (prop === 'door') t.isDoorOpen = false;
}

function clearProp(tiles: Tile[][], tx: number, ty: number) {
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return;
  const t = tiles[ty][tx];
  t.prop = 'none';
  t.hp = 0;
  t.maxHp = 0;
  t.solid = false;
}

function fillGround(tiles: Tile[][], x0: number, y0: number, x1: number, y1: number, g: GroundType) {
  for (let y = Math.max(0, y0); y <= Math.min(WORLD_H - 1, y1); y++) {
    for (let x = Math.max(0, x0); x <= Math.min(WORLD_W - 1, x1); x++) {
      tiles[y][x].ground = g;
      if (g === 'water') {
        clearProp(tiles, x, y);
        tiles[y][x].solid = true;
      } else if (tiles[y][x].prop === 'none') {
        tiles[y][x].solid = false;
      }
    }
  }
}

function isRoadTile(tx: number, ty: number): boolean {
  const onH = H_ROADS.some((r) => ty >= r - 1 && ty <= r + 1);
  const onV = V_ROADS.some((r) => tx >= r - 1 && tx <= r + 1);
  return onH || onV;
}

function makeNpc(
  id: number,
  rng: SeededRng,
  x: number,
  y: number,
  faction: Faction,
  role: NpcRole,
  opts: Partial<Actor> = {}
): Actor {
  const skinPalette = ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#8d5524'];
  const citizenShirts = ['#4f7cac', '#6c9a8b', '#c97b63', '#8d6e63', '#9aa5b1', '#c7a252', '#7e57c2', '#0284c7'];
  const hairPalette = ['#2b1e14', '#4a3525', '#1a1a1a', '#7c5330', '#9e9e9e', '#b45309'];
  const personalities: Actor['personality'][] = ['brave', 'coward', 'greedy', 'friendly', 'grumpy'];

  let shirt = rng.pick(citizenShirts);
  let hat = '';
  let maxHp = 65;
  let speed = 94;
  let weapon: Actor['weapon'] = 'fists';
  let hostile = false;
  let armor = 0;

  if (role === 'cop') {
    shirt = '#254a85';
    hat = '#152c52';
    maxHp = 105;
    speed = 112;
    weapon = rng.next() < 0.35 ? 'taser' : 'pistol';
    armor = 22;
  } else if (role === 'swat') {
    shirt = '#1e293b';
    hat = '#0f172a';
    maxHp = 155;
    speed = 118;
    weapon = 'rifle';
    armor = 65;
  } else if (role === 'gang') {
    shirt = '#b91c1c';
    hat = '#7f1d1d';
    maxHp = 88;
    speed = 108;
    weapon = rng.next() < 0.42 ? 'pipe' : rng.next() < 0.72 ? 'pistol' : 'smg';
    hostile = false;
  } else if (role === 'guard') {
    shirt = '#334155';
    hat = '#0f172a';
    maxHp = 125;
    speed = 108;
    weapon = rng.next() < 0.5 ? 'shotgun' : 'pistol';
    armor = 35;
    hostile = false;
  } else if (role === 'mayor') {
    shirt = '#7c2d12';
    hat = '#facc15';
    maxHp = 520;
    speed = 106;
    weapon = 'shotgun';
    armor = 135;
    hostile = false;
  } else if (role === 'medic') {
    shirt = '#e2e8f0';
    hat = '#dc2626';
    maxHp = 75;
    speed = 112;
    weapon = 'fists';
  } else if (role === 'rich') {
    shirt = rng.pick(['#a855f7', '#0f766e', '#ca8a04', '#be123c']);
    maxHp = 58;
    speed = 92;
  } else if (role === 'worker') {
    shirt = '#d97706';
    hat = '#facc15';
    maxHp = 82;
    speed = 96;
    weapon = 'pipe';
  } else if (role === 'shopkeeper') {
    shirt = '#0f766e';
    hat = '#f8fafc';
    maxHp = 90;
    speed = 90;
    weapon = 'shotgun';
  }

  return {
    id,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: opts.isBoss ? 15 : 11,
    angle: rng.range(0, Math.PI * 2),
    hp: maxHp,
    maxHp,
    armor,
    speed,
    faction,
    role,
    isPlayer: false,
    name: rng.pick(NPC_FIRST_NAMES),
    personality: rng.pick(personalities),
    bodyColor: rng.pick(skinPalette),
    shirtColor: shirt,
    hatColor: hat,
    hairColor: rng.pick(hairPalette),
    sunglasses: role === 'guard' || role === 'rich' || (role === 'gang' && rng.next() < 0.4),
    walkPhase: rng.range(0, Math.PI * 2),
    swingTimer: 0,
    hurtTimer: 0,
    fireCooldown: rng.range(0.3, 1.1),
    meleeCooldown: 0,
    dashTimer: 0,
    dashCooldown: 0,
    aiState: 'routine',
    aiTimer: rng.range(1.2, 4.5),
    homeX: x,
    homeY: y,
    workX: x + rng.range(-340, 340),
    workY: y + rng.range(-340, 340),
    hostileToPlayer: hostile,
    weapon,
    vehicleId: null,
    dead: false,
    ...opts,
  };
}

interface BuildingSpec {
  name: string;
  kind: BuildingDef['kind'];
  tx: number;
  ty: number;
  tw: number;
  th: number;
  wallProp: PropType;
  floorGround: GroundType;
  roofStyle: RoofStyle;
  roofColor: string;
  wallColor: string;
  awningColor?: string;
  signText?: string;
  doorSide: 's' | 'n' | 'e' | 'w';
  hasClothesline?: boolean;
  hasWaterTank?: boolean;
  hasAcUnit?: boolean;
  hasFireEscape?: boolean;
  hasGraffiti?: boolean;
  windows?: boolean;
}

function carveBuilding(
  id: number,
  tiles: Tile[][],
  rng: SeededRng,
  spec: BuildingSpec
): BuildingDef {
  const { tx, ty, tw, th, wallProp, floorGround, doorSide } = spec;
  let doorTx = tx + Math.floor(tw / 2);
  let doorTy = ty + th - 1;
  if (doorSide === 'n') {
    doorTx = tx + Math.floor(tw / 2);
    doorTy = ty;
  } else if (doorSide === 'w') {
    doorTx = tx;
    doorTy = ty + Math.floor(th / 2);
  } else if (doorSide === 'e') {
    doorTx = tx + tw - 1;
    doorTy = ty + Math.floor(th / 2);
  }

  for (let y = ty; y < ty + th; y++) {
    for (let x = tx; x < tx + tw; x++) {
      if (x < 1 || y < 1 || x >= WORLD_W - 1 || y >= WORLD_H - 1) continue;
      const t = tiles[y][x];
      t.ground = floorGround;
      t.buildingId = id;
      clearProp(tiles, x, y);

      const isEdge = x === tx || y === ty || x === tx + tw - 1 || y === ty + th - 1;
      if (isEdge) {
        if (x === doorTx && y === doorTy) {
          setProp(tiles, x, y, 'door');
        } else if (
          spec.windows !== false &&
          ((y === ty + th - 1 && Math.abs(x - doorTx) === 2) ||
            (y === ty && (x - tx) % 3 === 1 && x > tx && x < tx + tw - 1))
        ) {
          setProp(tiles, x, y, 'glass_window');
        } else {
          setProp(tiles, x, y, wallProp);
        }
      }
    }
  }

  // Guarantee exterior doorway clearance (never trap player or NPCs!)
  const outDx = doorSide === 'e' ? 1 : doorSide === 'w' ? -1 : 0;
  const outDy = doorSide === 's' ? 1 : doorSide === 'n' ? -1 : 0;
  for (let step = 1; step <= 2; step++) {
    const cx = doorTx + outDx * step;
    const cy = doorTy + outDy * step;
    if (cx > 1 && cy > 1 && cx < WORLD_W - 2 && cy < WORLD_H - 2) {
      clearProp(tiles, cx, cy);
      if (tiles[cy][cx].ground === 'water') tiles[cy][cx].ground = 'sidewalk';
    }
  }

  const ix0 = tx + 1;
  const iy0 = ty + 1;
  const ix1 = tx + tw - 2;
  const iy1 = ty + th - 2;

  const tryPlace = (px: number, py: number, p: PropType) => {
    if (px < ix0 || py < iy0 || px > ix1 || py > iy1) return;
    if (Math.abs(px - doorTx) <= 1 && Math.abs(py - doorTy) <= 1) return;
    if (tiles[py][px].prop === 'none') setProp(tiles, px, py, p);
  };

  if (spec.kind === 'house' || spec.kind === 'slum_shack') {
    tryPlace(ix0, iy0, 'bed');
    tryPlace(ix0 + 1, iy0, 'wardrobe');
    tryPlace(ix1, iy0, spec.kind === 'house' ? 'desk' : 'crate');
    tryPlace(ix0, iy1, 'sofa');
    tryPlace(ix0 + 1, iy1, 'rug');
    tryPlace(ix1, iy1, spec.kind === 'house' ? 'potted_plant' : 'trashcan');
    if (tw >= 8 && th >= 7) {
      tryPlace(ix0 + 3, iy0 + 2, 'table');
      tryPlace(ix1 - 1, iy0 + 1, 'shelf');
      if (spec.kind === 'house' && rng.next() < 0.72) tryPlace(ix1, iy0 + 1, 'safe');
    }
  } else if (spec.kind === 'shop') {
    for (let x = ix0 + 1; x <= ix1 - 1; x += 2) tryPlace(x, iy0 + 1, 'counter');
    tryPlace(ix0, iy0, 'shelf');
    tryPlace(ix1, iy0, 'shelf');
    tryPlace(ix1, iy0 + 1, 'safe');
    tryPlace(ix0, iy1, 'crate');
    tryPlace(ix1, iy1, 'potted_plant');
  } else if (spec.kind === 'diner') {
    for (let x = ix0 + 1; x <= ix1 - 1; x++) tryPlace(x, iy0 + 1, 'counter');
    tryPlace(ix0 + 1, iy1, 'table');
    tryPlace(ix1 - 1, iy1, 'table');
    tryPlace(ix0, iy0, 'shelf');
    tryPlace(ix1, iy0, 'potted_plant');
  } else if (spec.kind === 'clinic') {
    tryPlace(ix0, iy0, 'bed');
    tryPlace(ix1, iy0, 'bed');
    tryPlace(Math.floor((ix0 + ix1) / 2), iy0, 'desk');
    tryPlace(ix0, iy1, 'potted_plant');
    tryPlace(ix1, iy1, 'shelf');
    tryPlace(ix1 - 1, iy0 + 1, 'safe');
  } else if (spec.kind === 'bank') {
    for (let x = ix0; x <= ix1; x++) {
      if (x !== doorTx) tryPlace(x, iy0 + 2, 'counter');
    }
    tryPlace(ix0, iy0, 'safe');
    tryPlace(ix0 + 1, iy0, 'safe');
    tryPlace(ix1, iy0, 'desk');
    tryPlace(ix1, iy1, 'potted_plant');
    tryPlace(ix0, iy1, 'atm');
  } else if (spec.kind === 'gym') {
    tryPlace(ix0 + 1, iy0 + 1, 'punching_bag');
    tryPlace(ix1 - 1, iy0 + 1, 'punching_bag');
    tryPlace(ix0, iy1, 'bench');
    tryPlace(ix1, iy0, 'wardrobe');
    tryPlace(ix1, iy1, 'vending');
    tryPlace(Math.floor((ix0 + ix1) / 2), iy0 + 2, 'rug');
  } else if (spec.kind === 'police') {
    tryPlace(ix0, iy0, 'desk');
    tryPlace(ix0 + 2, iy0, 'desk');
    tryPlace(ix1, iy0, 'safe');
    tryPlace(ix1 - 1, iy0, 'shelf');
    tryPlace(ix0, iy1, 'bench');
    tryPlace(ix1, iy1, 'potted_plant');
  } else if (spec.kind === 'warehouse') {
    tryPlace(ix0, iy0, 'generator');
    tryPlace(ix0 + 2, iy0, 'crate');
    tryPlace(ix1, iy0, 'barrel_explosive');
    tryPlace(ix1 - 1, iy0 + 1, 'crate');
    tryPlace(ix0, iy1, 'crate');
    tryPlace(ix1, iy1, 'safe');
    tryPlace(ix0 + 2, iy0 + 2, 'table');
  } else if (spec.kind === 'city_hall') {
    for (let x = ix0 + 2; x <= ix1 - 2; x++) {
      tiles[iy0 + 1][x].ground = 'floor_carpet';
      tiles[iy0 + 2][x].ground = 'floor_carpet';
    }
    tryPlace(Math.floor((ix0 + ix1) / 2), iy0 + 1, 'desk');
    tryPlace(ix0, iy0, 'safe');
    tryPlace(ix1, iy0, 'safe');
    tryPlace(ix0 + 1, iy0, 'shelf');
    tryPlace(ix1 - 1, iy0, 'shelf');
    tryPlace(ix0, iy1, 'statue');
    tryPlace(ix1, iy1, 'statue');
    tryPlace(ix0 + 2, iy1 - 1, 'sofa');
    tryPlace(ix1 - 2, iy1 - 1, 'sofa');
  }

  return {
    id,
    name: spec.name,
    kind: spec.kind,
    tx,
    ty,
    tw,
    th,
    roofStyle: spec.roofStyle,
    roofColor: spec.roofColor,
    awningColor: spec.awningColor,
    wallColor: spec.wallColor,
    roofAlpha: 1,
    hasClothesline: spec.hasClothesline,
    hasWaterTank: spec.hasWaterTank,
    hasAcUnit: spec.hasAcUnit,
    hasFireEscape: spec.hasFireEscape,
    hasGraffiti: spec.hasGraffiti,
    signText: spec.signText,
    doorTx,
    doorTy,
  };
}

export function generateWorld(seed: number): GeneratedWorld {
  const rng = new SeededRng(seed);
  const tiles: Tile[][] = [];
  const buildings: BuildingDef[] = [];
  const stations: Station[] = [];
  const actors: Actor[] = [];
  const animals: Animal[] = [];
  const vehicles: Vehicle[] = [];
  const pickups: Pickup[] = [];

  let nextBuildingId = 1;
  let nextStationId = 1;
  let nextActorId = 1;
  let nextAnimalId = 1;
  let nextVehicleId = 1;
  let nextPickupId = 1;

  // 1. Base terrain tailored to all 12 Vice-Bayshore County regions (224 × 168)
  for (let ty = 0; ty < WORLD_H; ty++) {
    const row: Tile[] = [];
    for (let tx = 0; tx < WORLD_W; tx++) {
      const d = districtAt(tx, ty);
      let ground: GroundType = 'grass';
      // Gently curved natural southern shoreline!
      const shoreCurve = Math.round(Math.sin(tx * 0.085) * 3 + Math.cos(tx * 0.035) * 2);
      const coastWaterY = 156 + shoreCurve;
      const coastSandY = 146 + shoreCurve;

      if (tx < 146 && ty >= coastWaterY) {
        ground = 'water';
      } else if (tx < 146 && ty >= coastSandY) {
        ground = 'sand';
      } else if (d === 'downtown' || d === 'city_hall') {
        ground = 'sidewalk';
      } else if (d === 'industrial') {
        ground = rng.next() < 0.72 ? 'floor_concrete' : 'dirt';
      } else if (d === 'port') {
        ground = ty >= 148 ? 'water' : 'floor_concrete';
      } else if (d === 'airport') {
        ground = 'grass';
      } else if (d === 'military') {
        ground = 'dirt';
      } else if (d === 'slums') {
        ground = rng.next() < 0.56 ? 'dirt' : 'sidewalk';
      } else if (d === 'rich_hills') {
        const westCurve = Math.round(Math.sin(ty * 0.12) * 1.8);
        ground = tx <= 5 + westCurve ? 'water' : tx <= 10 + westCurve ? 'sand' : rng.next() < 0.24 ? 'grass_flower' : 'grass';
      } else if (d === 'central_park') {
        ground = rng.next() < 0.28 ? 'grass_flower' : 'grass';
      } else if (d === 'suburbs') {
        ground = rng.next() < 0.16 ? 'grass_flower' : 'grass';
      } else if (d === 'forest') {
        ground = rng.next() < 0.14 ? 'grass_flower' : 'grass';
      }
      const tile = makeTile(ground, d, rng.int(0, 3));
      if (ground === 'water') tile.solid = true;
      row.push(tile);
    }
    tiles.push(row);
  }

  // 2. Natural landmarks across the 224 × 168 Vice-Bayshore map
  // 2a. Central Park oval lake + scenic cobble trails + fishing dock
  for (let ty = 9; ty <= 24; ty++) {
    for (let tx = 54; tx <= 80; tx++) {
      const dx = (tx - 67) / 13;
      const dy = (ty - 16.5) / 7;
      if (dx * dx + dy * dy <= 1.0) {
        tiles[ty][tx].ground = 'water';
        tiles[ty][tx].solid = true;
      } else if (dx * dx + dy * dy <= 1.32) {
        tiles[ty][tx].ground = 'sand';
      }
    }
  }
  fillGround(tiles, 64, 22, 70, 29, 'wood_dock');
  fillGround(tiles, 44, 28, 92, 29, 'cobble');
  fillGround(tiles, 44, 6, 46, 29, 'cobble');
  fillGround(tiles, 88, 6, 90, 29, 'cobble');

  // 2b. Wilderness winding dirt trail + scenic forest pond
  for (let i = 0; i < 38; i++) {
    const wx = 5 + Math.floor(i * 0.85);
    const wy = 9 + Math.floor(Math.sin(i * 0.24) * 5 + i * 0.82);
    fillGround(tiles, wx, wy, wx + 1, wy + 1, 'dirt');
  }
  for (let ty = 14; ty <= 21; ty++) {
    for (let tx = 22; tx <= 31; tx++) {
      const dx = (tx - 26.5) / 4.5;
      const dy = (ty - 17.5) / 3.2;
      if (dx * dx + dy * dy <= 1.0) {
        tiles[ty][tx].ground = 'water';
        tiles[ty][tx].solid = true;
      } else if (dx * dx + dy * dy <= 1.35) {
        tiles[ty][tx].ground = 'sand';
      }
    }
  }

  // 2c. Luxury Heights swimming pools, tennis court, coastal piers & yachts
  fillGround(tiles, 15, 55, 22, 59, 'pool_water');
  fillGround(tiles, 15, 79, 22, 83, 'pool_water');
  fillGround(tiles, 15, 90, 24, 97, 'tennis');
  fillGround(tiles, 2, 62, 12, 64, 'wood_dock');
  fillGround(tiles, 2, 86, 12, 88, 'wood_dock');
  setProp(tiles, 3, 59, 'yacht');
  setProp(tiles, 3, 83, 'yacht');

  // 2d. Grand Downtown Canal moat separating Downtown Island (with wide bridges!)
  for (let tx = 41; tx <= 169; tx++) {
    if (tx < 102 || tx > 110) {
      fillGround(tiles, tx, 38, tx, 38, 'water');
      fillGround(tiles, tx, 120, tx, 120, 'water');
    }
  }

  // 2e. International Airport Runway + Concrete Apron + Control Tower pad
  fillGround(tiles, 178, 50, 217, 114, 'floor_concrete');
  for (let tx = 176; tx <= 219; tx++) {
    tiles[76][tx].ground = 'runway_h';
    tiles[77][tx].ground = 'runway_mark';
    tiles[78][tx].ground = 'runway_h';
    tiles[79][tx].ground = 'runway_h';
    tiles[80][tx].ground = 'runway_mark';
    tiles[81][tx].ground = 'runway_h';
    if (tx % 6 === 0) {
      tiles[77][tx].ground = 'runway_h';
      tiles[80][tx].ground = 'runway_h';
    }
  }
  // Railway network connecting Airport → Port → Industrial
  for (let ty = 42; ty <= 136; ty++) {
    tiles[ty][174].ground = 'rail_v';
  }
  for (let tx = 12; tx <= 174; tx++) {
    tiles[136][tx].ground = 'rail_h';
  }

  // 2f. Port of Chaos concrete cargo piers extending into deep ocean water
  fillGround(tiles, 146, 142, 223, 167, 'water');
  fillGround(tiles, 150, 126, 170, 159, 'floor_concrete');
  fillGround(tiles, 178, 126, 198, 159, 'floor_concrete');
  fillGround(tiles, 206, 126, 219, 157, 'floor_concrete');
  fillGround(tiles, 170, 139, 178, 141, 'wood_dock');
  fillGround(tiles, 198, 139, 206, 141, 'wood_dock');
  setProp(tiles, 174, 153, 'yacht');
  setProp(tiles, 202, 152, 'yacht');

  // Bayshore Boardwalk along southern beachfront
  fillGround(tiles, 48, 143, 144, 145, 'wood_dock');

  // 3. Looping Ring Highway & Inner Avenues with Bridges & Sidewalks
  for (let ty = 0; ty < 146; ty++) {
    for (let tx = 0; tx < WORLD_W; tx++) {
      const onH = H_ROADS.some((r) => ty >= r - 1 && ty <= r + 1);
      const onV = V_ROADS.some((r) => tx >= r - 1 && tx <= r + 1);
      const isRingH = (ty >= 33 && ty <= 35) || (ty >= 123 && ty <= 125);
      const isRingV = (tx >= 39 && tx <= 41) || (tx >= 169 && tx <= 171);

      if (tx >= 175 && ty >= 75 && ty <= 82) continue; // keep airport runway clear
      if (tx >= 148 && ty >= 126) continue; // keep port piers clean

      const wasWater = tiles[ty][tx].ground === 'water';

      if (onH && onV) {
        tiles[ty][tx].ground = isRingH || isRingV ? 'highway_x' : 'road_x';
        tiles[ty][tx].solid = false;
      } else if (onH) {
        tiles[ty][tx].ground = wasWater ? 'bridge' : isRingH ? 'highway_h' : 'road_h';
        tiles[ty][tx].solid = false;
      } else if (onV) {
        tiles[ty][tx].ground = wasWater ? 'bridge' : isRingV ? 'highway_v' : 'road_v';
        tiles[ty][tx].solid = false;
      } else {
        const nearH = H_ROADS.some((r) => Math.abs(ty - r) === 2);
        const nearV = V_ROADS.some((r) => Math.abs(tx - r) === 2);
        if (
          (nearH || nearV) &&
          !wasWater &&
          tiles[ty][tx].ground !== 'sand' &&
          tiles[ty][tx].ground !== 'pool_water' &&
          tiles[ty][tx].ground !== 'tennis' &&
          tiles[ty][tx].ground !== 'wood_dock'
        ) {
          tiles[ty][tx].ground = 'sidewalk';
        }
      }
    }
  }

  // Downtown Central Fountain Plaza (exact player spawn hub!)
  fillGround(tiles, 92, 64, 120, 92, 'cobble');
  for (let tx = 92; tx <= 120; tx++) {
    tiles[77][tx].ground = 'road_h';
    tiles[78][tx].ground = 'road_h';
    tiles[79][tx].ground = 'road_h';
  }
  for (let ty = 64; ty <= 92; ty++) {
    tiles[ty][105].ground = 'road_v';
    tiles[ty][106].ground = 'road_v';
    tiles[ty][107].ground = 'road_v';
  }
  fillGround(tiles, 104, 76, 108, 80, 'road_x');
  setProp(tiles, 98, 70, 'fountain');
  setProp(tiles, 114, 70, 'fountain');
  setProp(tiles, 98, 86, 'bush_flower');
  setProp(tiles, 114, 86, 'bush_flower');

  // 4. Outer Border Fences/Hedges (north & land edges)
  for (let tx = 0; tx < WORLD_W; tx++) {
    setProp(tiles, tx, 0, 'hedge');
    setProp(tiles, tx, 1, 'pine');
  }
  for (let ty = 0; ty < 146; ty++) {
    if (tiles[ty][0].ground !== 'water') setProp(tiles, 0, ty, 'wood_fence');
    if (tiles[ty][WORLD_W - 1].ground !== 'water') setProp(tiles, WORLD_W - 1, ty, 'wood_fence');
  }

  // Military Red Zone perimeter steel fence + jersey barriers + 4 watchtowers
  for (let tx = 98; tx <= 144; tx++) {
    if (tx < 118 || tx > 124) {
      setProp(tiles, tx, 6, 'steel_wall');
      setProp(tiles, tx, 28, 'steel_wall');
    }
  }
  for (let ty = 6; ty <= 28; ty++) {
    setProp(tiles, 98, ty, 'steel_wall');
    setProp(tiles, 144, ty, 'steel_wall');
  }
  setProp(tiles, 99, 7, 'watchtower');
  setProp(tiles, 143, 7, 'watchtower');
  setProp(tiles, 99, 27, 'watchtower');
  setProp(tiles, 143, 27, 'watchtower');
  setProp(tiles, 117, 29, 'jersey_barrier');
  setProp(tiles, 125, 29, 'jersey_barrier');
  setProp(tiles, 108, 14, 'fuel_tank');
  setProp(tiles, 113, 14, 'fuel_tank');

  // 5. Cutaway 2.5D Buildings across ALL 12 districts (36+ detailed buildings including Motels & Safehouse!)
  const specs: BuildingSpec[] = [
    // --- DOWNTOWN & CITY HALL ---
    {
      name: 'CITY HALL', kind: 'city_hall',
      tx: 98, ty: 42, tw: 17, th: 12,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'skylight', roofColor: '#475569', wallColor: '#e2e8f0',
      awningColor: '#b91c1c', signText: 'CITY HALL', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true,
    },
    {
      name: 'ARMORY GUN SHOP', kind: 'shop',
      tx: 48, ty: 44, tw: 10, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_wood',
      roofStyle: 'brick_flat', roofColor: '#7c2d12', wallColor: '#b8aea5',
      awningColor: '#dc2626', signText: 'GUNS', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true, hasFireEscape: true,
    },
    {
      name: 'SUNSET DINER', kind: 'diner',
      tx: 64, ty: 44, tw: 10, th: 7,
      wallProp: 'wood_wall', floorGround: 'floor_tile',
      roofStyle: 'concrete', roofColor: '#475569', wallColor: '#fef3c7',
      awningColor: '#f59e0b', signText: 'DINER', doorSide: 's',
      hasAcUnit: true,
    },
    {
      name: 'MERCY CLINIC', kind: 'clinic',
      tx: 48, ty: 58, tw: 10, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'concrete', roofColor: '#64748b', wallColor: '#f1f5f9',
      awningColor: '#10b981', signText: 'CLINIC', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true,
    },
    {
      name: 'IRON GYM', kind: 'gym',
      tx: 64, ty: 58, tw: 10, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_concrete',
      roofStyle: 'brick_flat', roofColor: '#334155', wallColor: '#94a3b8',
      awningColor: '#0284c7', signText: 'GYM', doorSide: 's',
      hasAcUnit: true, hasGraffiti: true,
    },
    {
      name: 'DOWNTOWN MOTEL', kind: 'house',
      tx: 78, ty: 58, tw: 10, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_wood',
      roofStyle: 'brick_flat', roofColor: '#9a3412', wallColor: '#fde68a',
      awningColor: '#f59e0b', signText: 'MOTEL', doorSide: 's',
      hasAcUnit: true, hasFireEscape: true,
    },
    {
      name: 'FIRST NATIONAL BANK', kind: 'bank',
      tx: 124, ty: 44, tw: 12, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'skylight', roofColor: '#334155', wallColor: '#e7e5e4',
      awningColor: '#ca8a04', signText: 'BANK', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true, hasFireEscape: true,
    },
    {
      name: 'PRECINCT 4 POLICE', kind: 'police',
      tx: 124, ty: 58, tw: 12, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'concrete', roofColor: '#1e3a8a', wallColor: '#cbd5e1',
      awningColor: '#2563eb', signText: 'POLICE', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true,
    },
    {
      name: 'BLACK MARKET PAWN', kind: 'shop',
      tx: 146, ty: 84, tw: 10, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_wood',
      roofStyle: 'tin', roofColor: '#44403c', wallColor: '#8d847c',
      awningColor: '#7e22ce', signText: 'PAWN', doorSide: 's',
      hasGraffiti: true, hasFireEscape: true,
    },
    {
      name: 'DOWNTOWN LOFT', kind: 'house',
      tx: 50, ty: 85, tw: 10, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_wood',
      roofStyle: 'shingle', roofColor: '#6d4c41', wallColor: '#e5ddd5',
      awningColor: '#0f766e', doorSide: 'n',
      hasClothesline: true, hasAcUnit: true,
    },
    {
      name: 'NEON ARCADE', kind: 'shop',
      tx: 66, ty: 85, tw: 10, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'brick_flat', roofColor: '#312e81', wallColor: '#cbd5e1',
      awningColor: '#ec4899', signText: 'CLUB', doorSide: 'n',
      hasAcUnit: true, hasFireEscape: true,
    },
    {
      name: 'CORNER APARTMENTS', kind: 'house',
      tx: 124, ty: 85, tw: 11, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_wood',
      roofStyle: 'brick_flat', roofColor: '#5c4033', wallColor: '#d6c7b2',
      awningColor: '#b45309', doorSide: 'n',
      hasClothesline: true, hasWaterTank: true, hasFireEscape: true,
    },
    {
      name: 'BAYVIEW SAFEHOUSE', kind: 'house',
      tx: 146, ty: 58, tw: 10, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_wood',
      roofStyle: 'shingle', roofColor: '#0f766e', wallColor: '#f1f5f9',
      awningColor: '#10b981', signText: 'HOME', doorSide: 's',
      hasAcUnit: true,
    },
    {
      name: 'MIDTOWN CAFE', kind: 'diner',
      tx: 50, ty: 100, tw: 10, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'concrete', roofColor: '#475569', wallColor: '#fde68a',
      awningColor: '#0ea5e9', signText: 'CAFE', doorSide: 'n',
      hasAcUnit: true,
    },
    {
      name: 'METRO PHARMACY', kind: 'clinic',
      tx: 146, ty: 100, tw: 10, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'concrete', roofColor: '#334155', wallColor: '#e2e8f0',
      awningColor: '#14b8a6', signText: 'MED', doorSide: 'n',
      hasAcUnit: true,
    },
    {
      name: 'VICE HOTEL TOWER', kind: 'house',
      tx: 78, ty: 100, tw: 12, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_carpet',
      roofStyle: 'skylight', roofColor: '#1e293b', wallColor: '#e5e7eb',
      awningColor: '#e11d48', signText: 'HOTEL', doorSide: 'n',
      hasAcUnit: true, hasWaterTank: true,
    },

    // --- MILITARY RED ZONE ---
    {
      name: 'RED ZONE HQ', kind: 'police',
      tx: 120, ty: 10, tw: 13, th: 9,
      wallProp: 'steel_wall', floorGround: 'floor_concrete',
      roofStyle: 'concrete', roofColor: '#3f4a3c', wallColor: '#787e6c',
      awningColor: '#b91c1c', signText: 'HQ', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true,
    },

    // --- SUBURBIA (NE) ---
    {
      name: 'MAPLE HOUSE 1', kind: 'house',
      tx: 156, ty: 10, tw: 10, th: 7,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'shingle', roofColor: '#7c2d12', wallColor: '#fef3c7',
      doorSide: 's', hasClothesline: true,
    },
    {
      name: 'MAPLE HOUSE 2', kind: 'house',
      tx: 174, ty: 10, tw: 10, th: 7,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'shingle', roofColor: '#1e3a8a', wallColor: '#f1f5f9',
      doorSide: 's',
    },
    {
      name: 'MAPLE HOUSE 3', kind: 'house',
      tx: 192, ty: 12, tw: 10, th: 7,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'shingle', roofColor: '#3f6212', wallColor: '#ffedd5',
      doorSide: 's',
    },
    {
      name: 'MAPLE HOUSE 4', kind: 'house',
      tx: 156, ty: 22, tw: 10, th: 7,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'shingle', roofColor: '#92400e', wallColor: '#fef9c3',
      doorSide: 's',
    },

    // --- LUXURY HEIGHTS (West Coast Estates) ---
    {
      name: 'OCEAN VILLA', kind: 'house',
      tx: 16, ty: 60, tw: 13, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_carpet',
      roofStyle: 'shingle', roofColor: '#b45309', wallColor: '#f8fafc',
      awningColor: '#0f766e', doorSide: 'e',
      hasAcUnit: true,
    },
    {
      name: 'GOLD MANOR', kind: 'house',
      tx: 16, ty: 70, tw: 13, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'shingle', roofColor: '#334155', wallColor: '#fef3c7',
      awningColor: '#ca8a04', doorSide: 'e',
      hasAcUnit: true,
    },

    // --- WILDERNESS (NW) ---
    {
      name: 'RANGER CABIN', kind: 'house',
      tx: 12, ty: 22, tw: 8, th: 6,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'shingle', roofColor: '#5d4037', wallColor: '#a17a5f',
      doorSide: 's', hasClothesline: true,
    },

    // --- INTERNATIONAL AIRPORT (East) ---
    {
      name: 'HANGAR ALPHA', kind: 'warehouse',
      tx: 184, ty: 54, tw: 16, th: 10,
      wallProp: 'steel_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#475569', wallColor: '#94a3b8',
      signText: 'AIR', doorSide: 's', hasAcUnit: true,
    },
    {
      name: 'CONTROL TOWER', kind: 'police',
      tx: 204, ty: 56, tw: 8, th: 9,
      wallProp: 'steel_wall', floorGround: 'floor_tile',
      roofStyle: 'skylight', roofColor: '#0284c7', wallColor: '#e2e8f0',
      signText: 'ATC', doorSide: 'w', hasAcUnit: true,
    },
    {
      name: 'CARGO HANGAR B', kind: 'warehouse',
      tx: 186, ty: 94, tw: 15, th: 10,
      wallProp: 'steel_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#334155', wallColor: '#64748b',
      signText: 'CARGO', doorSide: 'n', hasWaterTank: true,
    },

    // --- INDUSTRIAL IRONWORKS (SW) ---
    {
      name: 'FOUNDRY DEPOT', kind: 'warehouse',
      tx: 14, ty: 112, tw: 13, th: 8,
      wallProp: 'steel_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#3f3f46', wallColor: '#71717a',
      signText: 'FORGE', doorSide: 'e',
      hasWaterTank: true, hasAcUnit: true,
    },
    {
      name: 'POWER PLANT', kind: 'warehouse',
      tx: 36, ty: 138, tw: 12, th: 8,
      wallProp: 'steel_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#44403c', wallColor: '#78716c',
      signText: 'POWER', doorSide: 'n',
      hasWaterTank: true, hasAcUnit: true,
    },
    {
      name: 'SCRAP YARD OFFICE', kind: 'warehouse',
      tx: 14, ty: 138, tw: 12, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#52525b', wallColor: '#8d847c',
      signText: 'SCRAP', doorSide: 'n',
      hasGraffiti: true,
    },

    // --- THE SLUMS / TRENCHES ---
    {
      name: 'TIN ALLEY A', kind: 'slum_shack',
      tx: 70, ty: 129, tw: 9, th: 6,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'tin', roofColor: '#6b4f3a', wallColor: '#9c8370',
      doorSide: 'n', hasClothesline: true, hasGraffiti: true,
    },
    {
      name: 'SLUM BODEGA', kind: 'shop',
      tx: 84, ty: 129, tw: 10, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#52525b', wallColor: '#a8a29e',
      awningColor: '#ea580c', signText: 'MART', doorSide: 's',
      hasAcUnit: true, hasGraffiti: true, hasFireEscape: true,
    },
    {
      name: 'BROKEN GARAGE', kind: 'warehouse',
      tx: 112, ty: 129, tw: 11, th: 7,
      wallProp: 'steel_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#3f3f46', wallColor: '#64748b',
      signText: 'CHOP', doorSide: 'n',
      hasGraffiti: true, hasWaterTank: true,
    },
    {
      name: 'RUST SHACK B', kind: 'slum_shack',
      tx: 128, ty: 129, tw: 9, th: 6,
      wallProp: 'wood_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#57534e', wallColor: '#78716c',
      doorSide: 'n', hasClothesline: true, hasGraffiti: true,
    },

    // --- BAYSHORE BEACHFRONT ---
    {
      name: 'BEACH MOTEL', kind: 'house',
      tx: 92, ty: 138, tw: 10, th: 5,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'tin', roofColor: '#0284c7', wallColor: '#fde68a',
      awningColor: '#ec4899', signText: 'MOTEL', doorSide: 'n',
    },
    {
      name: 'BOARDWALK SHACK', kind: 'diner',
      tx: 114, ty: 138, tw: 10, th: 5,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'tin', roofColor: '#0369a1', wallColor: '#fef3c7',
      awningColor: '#ef4444', signText: 'BEACH', doorSide: 'n',
    },
  ];

  for (const s of specs) {
    buildings.push(carveBuilding(nextBuildingId++, tiles, rng, s));
  }

  // 6. Stations (all 10 types including Motels & Buyable Safehouse!)
  const addStation = (
    type: Station['type'],
    label: string,
    shortIcon: string,
    color: string,
    tx: number,
    ty: number
  ) => {
    stations.push({
      id: nextStationId++,
      type,
      label,
      shortIcon,
      color,
      x: tx * TILE_SIZE + TILE_SIZE / 2,
      y: ty * TILE_SIZE + TILE_SIZE / 2,
      width: 48,
      height: 36,
    });
    clearProp(tiles, tx, ty);
  };

  addStation('gun_shop', 'ARMORY', 'GUN', '#dc2626', 53, 52);
  addStation('diner', 'SUNSET DINER', 'FOOD', '#f59e0b', 69, 52);
  addStation('clinic', 'MERCY CLINIC', 'MED', '#10b981', 53, 66);
  addStation('gym', 'IRON GYM', 'GYM', '#0284c7', 69, 66);
  addStation('motel', 'CITY MOTEL', 'BED', '#f59e0b', 83, 66);
  addStation('motel', 'BEACH MOTEL', 'BED', '#ec4899', 97, 137);
  addStation('safehouse', 'SAFEHOUSE', 'HOME', '#10b981', 151, 66);
  addStation('work_board', 'JOB BOARD', 'JOBS', '#eab308', 100, 70);
  addStation('black_market', 'BLACK MARKET', 'BMKT', '#7e22ce', 151, 92);
  addStation('chop_shop', 'CHOP SHOP', 'CAR', '#ea580c', 117, 128);
  addStation('scrap_yard', 'SCRAP YARD', 'CRFT', '#475569', 20, 137);

  // 7. Industrial Smokestacks, Fuel Tanks, Port Shipping Containers & Cranes
  const portContainers: Array<[number, number, PropType]> = [
    [154, 130, 'container_red'], [158, 130, 'container_blue'], [162, 130, 'container_yellow'],
    [154, 135, 'container_green'], [158, 135, 'container_red'], [162, 135, 'container_blue'],
    [154, 142, 'container_yellow'], [160, 142, 'container_green'],
    [182, 130, 'container_blue'], [186, 130, 'container_yellow'], [190, 130, 'container_red'],
    [182, 136, 'container_red'], [186, 136, 'container_green'], [190, 136, 'container_blue'],
    [210, 130, 'container_yellow'], [210, 136, 'container_red'], [210, 142, 'container_blue'],
  ];
  for (const [cx, cy, cp] of portContainers) setProp(tiles, cx, cy, cp);
  setProp(tiles, 156, 149, 'crane_base');
  setProp(tiles, 188, 149, 'crane_base');
  setProp(tiles, 212, 149, 'crane_base');

  setProp(tiles, 8, 114, 'smokestack');
  setProp(tiles, 8, 120, 'smokestack');
  setProp(tiles, 52, 140, 'smokestack');
  setProp(tiles, 52, 145, 'fuel_tank');
  setProp(tiles, 56, 145, 'fuel_tank');
  setProp(tiles, 182, 100, 'fuel_tank');
  setProp(tiles, 182, 106, 'fuel_tank');

  // 8. Street furniture & urban props (respecting doorways & roads!)
  const isNearBuildingDoor = (tx: number, ty: number) =>
    buildings.some((b) => Math.abs(b.doorTx - tx) <= 1 && Math.abs(b.doorTy - ty) <= 2);

  for (const r of H_ROADS) {
    for (let tx = 6; tx < WORLD_W - 6; tx += 10) {
      for (const side of [r - 2, r + 2]) {
        if (side < 2 || side >= 145 || isRoadTile(tx, side) || isNearBuildingDoor(tx, side)) continue;
        const t = tiles[side]?.[tx];
        if (!t || t.buildingId || t.prop !== 'none' || t.ground === 'water' || t.ground === 'runway_h') continue;
        const roll = rng.next();
        if (roll < 0.24) setProp(tiles, tx, side, 'street_lamp');
        else if (roll < 0.34) setProp(tiles, tx, side, 'utility_pole');
        else if (roll < 0.44) setProp(tiles, tx, side, 'hydrant');
        else if (roll < 0.54) setProp(tiles, tx, side, 'trashcan');
        else if (roll < 0.63 && t.district !== 'rich_hills') setProp(tiles, tx, side, 'dumpster');
        else if (roll < 0.72) setProp(tiles, tx, side, 'bench');
        else if (roll < 0.80) setProp(tiles, tx, side, 'mailbox');
        else if (roll < 0.88 && t.district === 'downtown') setProp(tiles, tx, side, 'bus_stop');
        else if (roll < 0.94) setProp(tiles, tx, side, 'traffic_cone');
      }
    }
  }

  for (const hr of H_ROADS) {
    for (const vr of V_ROADS) {
      const lx = vr + 2;
      const ly = hr - 2;
      const t = tiles[ly]?.[lx];
      if (t && !t.buildingId && t.prop === 'none' && t.ground !== 'water') {
        setProp(tiles, lx, ly, 'traffic_light');
      }
    }
  }

  const extras: Array<[number, number, PropType]> = [
    [60, 52, 'atm'], [76, 52, 'vending'], [102, 58, 'statue'], [110, 58, 'statue'],
    [122, 54, 'atm'], [142, 68, 'vending'], [102, 70, 'bench'], [110, 70, 'bench'],
    [54, 82, 'dumpster'], [70, 82, 'dumpster'], [80, 136, 'dumpster'], [96, 136, 'dumpster'],
    [26, 122, 'barrel_explosive'], [28, 122, 'barrel_explosive'], [28, 124, 'generator'],
    [16, 30, 'campfire'], [84, 148, 'campfire'], [104, 148, 'campfire'],
    [64, 28, 'bench'], [70, 28, 'bench'], [50, 16, 'bush_flower'], [84, 16, 'bush_flower'],
    [155, 19, 'mailbox'], [173, 19, 'mailbox'], [191, 21, 'mailbox'],
    [8, 14, 'log'], [24, 12, 'log'], [32, 24, 'dead_tree'],
  ];
  for (const [x, y, p] of extras) {
    const t = tiles[y]?.[x];
    if (t && !t.buildingId && t.prop === 'none' && t.ground !== 'water' && !isNearBuildingDoor(x, y)) {
      setProp(tiles, x, y, p);
    }
  }

  // 9. Rich biome vegetation scatter (zero trees on roads or doorways!)
  for (let ty = 3; ty < 152; ty++) {
    for (let tx = 3; tx < WORLD_W - 3; tx++) {
      const t = tiles[ty][tx];
      if (
        t.buildingId ||
        t.prop !== 'none' ||
        isRoadTile(tx, ty) ||
        isNearBuildingDoor(tx, ty) ||
        t.ground === 'water' ||
        t.ground === 'bridge' ||
        t.ground === 'runway_h' ||
        t.ground === 'runway_mark' ||
        t.ground === 'rail_h' ||
        t.ground === 'rail_v' ||
        t.ground === 'pool_water' ||
        t.ground === 'tennis' ||
        t.ground === 'wood_dock'
      ) {
        continue;
      }
      if (t.ground === 'sand') {
        if (rng.next() < 0.048) setProp(tiles, tx, ty, 'palm');
        continue;
      }
      if (t.district === 'forest') {
        const r = rng.next();
        if (r < 0.17) {
          const p = rng.next();
          setProp(tiles, tx, ty, p < 0.34 ? 'pine' : p < 0.6 ? 'tree' : p < 0.78 ? 'birch' : p < 0.9 ? 'autumn_tree' : p < 0.96 ? 'willow' : 'dead_tree');
        } else if (r < 0.195) setProp(tiles, tx, ty, 'rock');
        else if (r < 0.21) setProp(tiles, tx, ty, 'bush_flower');
      } else if (t.district === 'central_park') {
        const r = rng.next();
        if (r < 0.095) {
          const p = rng.next();
          setProp(tiles, tx, ty, p < 0.3 ? 'tree' : p < 0.55 ? 'birch' : p < 0.78 ? 'autumn_tree' : 'willow');
        } else if (r < 0.13) setProp(tiles, tx, ty, 'bush_flower');
      } else if (t.district === 'rich_hills') {
        const r = rng.next();
        if (r < 0.05) setProp(tiles, tx, ty, 'palm');
        else if (r < 0.085) setProp(tiles, tx, ty, 'bush_flower');
        else if (r < 0.115) setProp(tiles, tx, ty, 'hedge');
      } else if (t.district === 'suburbs') {
        const r = rng.next();
        if (r < 0.055) setProp(tiles, tx, ty, rng.next() < 0.5 ? 'tree' : 'birch');
        else if (r < 0.08) setProp(tiles, tx, ty, 'bush_flower');
      } else if (t.district === 'industrial') {
        const r = rng.next();
        if (r < 0.022) setProp(tiles, tx, ty, 'crate');
        else if (r < 0.032) setProp(tiles, tx, ty, 'barrel_explosive');
        else if (r < 0.042) setProp(tiles, tx, ty, 'jersey_barrier');
      } else if (t.district === 'slums') {
        const r = rng.next();
        if (r < 0.018) setProp(tiles, tx, ty, 'crate');
        else if (r < 0.026) setProp(tiles, tx, ty, 'dumpster');
      }
    }
  }

  // Clear player spawn hub right in Downtown Fountain Plaza
  const spawnTx = 102;
  const spawnTy = 72;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const t = tiles[spawnTy + dy]?.[spawnTx + dx];
      if (t && !t.buildingId && t.ground !== 'water') clearProp(tiles, spawnTx + dx, spawnTy + dy);
    }
  }
  const playerSpawn = { x: spawnTx * TILE_SIZE + 16, y: spawnTy * TILE_SIZE + 16 };

  // 10. Diverse fleet covering all 8 pre-rendered pixel-art vehicles + classics!
  const spawnVehicle = (
    type: VehicleType,
    tx: number,
    ty: number,
    axis: 'h' | 'v',
    dir: 1 | -1,
    aiDriver: boolean
  ) => {
    const spec = VEHICLE_SPECS[type];
    vehicles.push({
      id: nextVehicleId++,
      type,
      x: tx * TILE_SIZE + 16,
      y: ty * TILE_SIZE + 16,
      angle: axis === 'h' ? (dir === 1 ? 0 : Math.PI) : dir === 1 ? Math.PI / 2 : -Math.PI / 2,
      speed: aiDriver ? spec.maxSpeed * 0.3 : 0,
      maxSpeed: spec.maxSpeed,
      accel: spec.accel,
      turnRate: spec.turnRate,
      width: spec.width,
      length: spec.length,
      hp: spec.hp,
      maxHp: spec.hp,
      color: rng.pick(spec.colors),
      ramPower: spec.ramPower,
      driverId: null,
      aiDriver,
      aiLaneAxis: axis,
      aiDir: dir,
      aiWaitTimer: 0,
      honkCooldown: 0,
      sirenPhase: rng.range(0, 6),
      smokeTimer: 0,
      destroyed: false,
    });
  };

  spawnVehicle('muscle', 100, 77, 'h', 1, false);
  spawnVehicle('taxi', 112, 77, 'h', -1, false);
  spawnVehicle('bike', 95, 77, 'h', 1, false);
  spawnVehicle('cop', 128, 76, 'h', 1, false);
  spawnVehicle('firetruck', 86, 77, 'h', 1, false);
  spawnVehicle('ambulance', 58, 77, 'h', 1, false);
  spawnVehicle('swat_van', 120, 24, 'h', 1, false);
  spawnVehicle('armored_van', 128, 24, 'h', -1, false);
  spawnVehicle('icecream', 92, 142, 'h', -1, false);
  spawnVehicle('garbage', 28, 128, 'h', 1, false);
  spawnVehicle('truck', 158, 124, 'h', 1, false);
  spawnVehicle('sedan', 148, 77, 'h', -1, false);

  const trafficPool: VehicleType[] = [
    'sedan', 'sedan', 'taxi', 'taxi', 'taxi', 'truck', 'muscle',
    'ambulance', 'garbage', 'bike', 'cop', 'firetruck', 'icecream', 'armored_van',
  ];
  for (const r of H_ROADS) {
    for (let i = 0; i < 6; i++) {
      const tx = 16 + i * 32 + rng.int(-5, 5);
      const dir: 1 | -1 = rng.next() < 0.5 ? 1 : -1;
      spawnVehicle(rng.pick(trafficPool), tx, r + (dir === 1 ? 1 : -1), 'h', dir, true);
    }
  }
  for (const r of V_ROADS) {
    for (let i = 0; i < 4; i++) {
      const ty = 16 + i * 34 + rng.int(-5, 5);
      const dir: 1 | -1 = rng.next() < 0.5 ? 1 : -1;
      spawnVehicle(rng.pick(trafficPool), r + (dir === 1 ? -1 : 1), ty, 'v', dir, true);
    }
  }

  // 11. Living NPCs across all 12 districts
  const bossSpawn = { x: 106 * TILE_SIZE + 16, y: 48 * TILE_SIZE + 16 };
  actors.push(
    makeNpc(nextActorId++, rng, bossSpawn.x, bossSpawn.y, 'guard', 'mayor', {
      isBoss: true,
      name: 'MAYOR VANCE',
      personality: 'brave',
      buildingId: buildings[0].id,
    })
  );
  actors.push(makeNpc(nextActorId++, rng, 102 * TILE_SIZE, 49 * TILE_SIZE, 'guard', 'guard', { buildingId: buildings[0].id }));
  actors.push(makeNpc(nextActorId++, rng, 110 * TILE_SIZE, 49 * TILE_SIZE, 'guard', 'guard', { buildingId: buildings[0].id }));

  // Military Red Zone guards (neutral until player trespasses!)
  actors.push(makeNpc(nextActorId++, rng, 116 * TILE_SIZE, 20 * TILE_SIZE, 'guard', 'swat', { name: 'SGT. COLE' }));
  actors.push(makeNpc(nextActorId++, rng, 132 * TILE_SIZE, 20 * TILE_SIZE, 'guard', 'swat', { name: 'CPL. REID' }));

  // Key friendly NPCs near Downtown Plaza
  actors.push(makeNpc(nextActorId++, rng, 101 * TILE_SIZE, 69 * TILE_SIZE, 'citizen', 'quest_giver', { hasQuest: true, name: 'FIXER MARCO' }));
  actors.push(makeNpc(nextActorId++, rng, 53 * TILE_SIZE, 48 * TILE_SIZE, 'shopkeeper', 'shopkeeper', { buildingId: 2 }));
  actors.push(makeNpc(nextActorId++, rng, 53 * TILE_SIZE, 62 * TILE_SIZE, 'medic', 'medic', { buildingId: 4 }));

  // Patrol cops
  const copSpots: Array<[number, number]> = [
    [94, 70], [118, 70], [130, 74], [78, 82], [156, 76], [88, 122],
  ];
  for (const [cx, cy] of copSpots) {
    actors.push(makeNpc(nextActorId++, rng, cx * TILE_SIZE, cy * TILE_SIZE, 'cop', 'cop'));
  }

  // Gang members in Slums & Port
  const gangSpots: Array<[number, number]> = [
    [78, 132], [94, 134], [116, 132], [132, 132], [160, 134], [186, 134], [208, 134],
  ];
  for (const [gx, gy] of gangSpots) {
    actors.push(makeNpc(nextActorId++, rng, gx * TILE_SIZE, gy * TILE_SIZE, 'gang', 'gang', { personality: 'brave' }));
  }

  let count = actors.length;
  while (count < 76) {
    const tx = rng.int(10, WORLD_W - 11);
    const ty = rng.int(6, 144);
    const t = tiles[ty][tx];
    if (t.solid || t.buildingId || isRoadTile(tx, ty) || t.ground === 'water' || t.district === 'military') continue;
    let role: NpcRole = 'citizen';
    let faction: Faction = 'citizen';
    let isRich = false;
    if (t.district === 'rich_hills') {
      role = 'rich';
      isRich = true;
    } else if (t.district === 'industrial' || t.district === 'port' || t.district === 'airport') {
      role = 'worker';
    } else if (rng.next() < 0.08) {
      role = 'medic';
      faction = 'medic';
    }
    actors.push(
      makeNpc(nextActorId++, rng, tx * TILE_SIZE + 16, ty * TILE_SIZE + 16, faction, role, { isRich })
    );
    count++;
  }

  // 12. Living Wildlife (40 animals: dogs, cats, deer, pigeons across natural habitats!)
  const spawnAnimal = (species: AnimalSpecies, tx: number, ty: number) => {
    const maxHp = species === 'deer' ? 42 : species === 'dog' ? 32 : species === 'cat' ? 20 : 10;
    const speed = species === 'deer' ? 148 : species === 'dog' ? 120 : species === 'cat' ? 112 : 98;
    animals.push({
      id: nextAnimalId++,
      species,
      x: tx * TILE_SIZE + 16,
      y: ty * TILE_SIZE + 16,
      vx: 0,
      vy: 0,
      angle: rng.range(0, Math.PI * 2),
      hp: maxHp,
      maxHp,
      speed,
      state: 'wander',
      timer: rng.range(1.2, 4.0),
      hurtTimer: 0,
      hopPhase: rng.range(0, 6.28),
      dead: false,
    });
  };

  // Starter friendly plaza pigeons + dog near spawn
  spawnAnimal('pigeon', 100, 74);
  spawnAnimal('pigeon', 104, 73);
  spawnAnimal('dog', 98, 72);
  spawnAnimal('cat', 112, 72);

  let aCount = animals.length;
  while (aCount < 42) {
    const tx = rng.int(10, WORLD_W - 11);
    const ty = rng.int(6, 145);
    const t = tiles[ty][tx];
    if (t.solid || t.buildingId || isRoadTile(tx, ty) || t.ground === 'water' || t.district === 'military') continue;
    let species: AnimalSpecies = 'pigeon';
    if (t.district === 'forest') species = rng.next() < 0.72 ? 'deer' : 'dog';
    else if (t.district === 'central_park') species = rng.next() < 0.45 ? 'pigeon' : rng.next() < 0.75 ? 'dog' : 'deer';
    else if (t.district === 'suburbs' || t.district === 'rich_hills') species = rng.next() < 0.55 ? 'dog' : 'cat';
    else if (t.district === 'slums') species = rng.next() < 0.65 ? 'cat' : 'dog';
    else if (t.district === 'beach') species = 'pigeon';
    else species = rng.next() < 0.6 ? 'pigeon' : rng.next() < 0.85 ? 'dog' : 'cat';
    spawnAnimal(species, tx, ty);
    aCount++;
  }

  // 13. Starter scavengable pickups (player starts with ONLY fists + phone!)
  const pickupDrops: Array<[number, number, Pickup['kind'], number, Pickup['weaponId']?]> = [
    [98, 75, 'cash', 40],
    [108, 74, 'scrap', 6],
    [95, 74, 'soda', 1],
    [105, 68, 'weapon', 1, 'pipe'], // scavenge a starter pipe near the plaza alley!
    [56, 48, 'ammo', 16],
    [156, 134, 'cash', 85],
    [24, 126, 'scrap', 12],
    [134, 135, 'weapon', 1, 'bat'],
  ];
  for (const [px, py, kind, amount, weaponId] of pickupDrops) {
    pickups.push({
      id: nextPickupId++,
      x: px * TILE_SIZE + 16,
      y: py * TILE_SIZE + 16,
      kind,
      amount,
      weaponId,
      bobPhase: rng.range(0, 6.28),
    });
  }

  return {
    tiles,
    buildings,
    actors,
    animals,
    vehicles,
    pickups,
    stations,
    playerSpawn,
    bossSpawn,
    nextActorId,
    nextAnimalId,
    nextVehicleId,
    nextPickupId,
  };
}
