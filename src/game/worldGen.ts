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
  vehicles: Vehicle[];
  pickups: Pickup[];
  stations: Station[];
  playerSpawn: { x: number; y: number };
  bossSpawn: { x: number; y: number };
  nextActorId: number;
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

// Ring highway & main city grid (kept exported for AI traffic & minimap)
export const H_ROADS = [26, 58, 92];
export const V_ROADS = [30, 76, 122];

function districtAt(tx: number, ty: number): DistrictType {
  // Bottom ocean & beach strip
  if (tx >= 104 && ty >= 92) return 'port';
  if (ty >= 114) return 'beach';
  // NW Wilderness & Mountains
  if (tx < 30 && ty < 38) return 'forest';
  // Mid-West Luxury Heights & Coastal Estates
  if (tx < 30 && ty >= 38 && ty < 78) return 'rich_hills';
  // SW Industrial Wastes & Refineries
  if (tx < 48 && ty >= 78) return 'industrial';
  // North-Center-Left Central Park
  if (tx >= 30 && tx < 70 && ty < 26) return 'central_park';
  // North-Center-Right Military Red Zone
  if (tx >= 70 && tx < 108 && ty < 26) return 'military';
  // NE Suburban Sprawl
  if (tx >= 108 && ty < 36) return 'suburbs';
  // Far-East International Airport
  if (tx >= 124 && ty >= 36 && ty < 92) return 'airport';
  // South-Center The Slums / Trenches
  if (tx >= 48 && tx < 104 && ty >= 92) return 'slums';
  // City Hall Plaza inside Downtown
  if (tx >= 64 && tx <= 88 && ty >= 30 && ty <= 46) return 'city_hall';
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
  const citizenShirts = ['#4f7cac', '#6c9a8b', '#c97b63', '#8d6e63', '#9aa5b1', '#c7a252', '#7e57c2'];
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
    weapon = rng.next() < 0.4 ? 'pipe' : rng.next() < 0.72 ? 'pistol' : 'smg';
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
    maxHp = 480;
    speed = 106;
    weapon = 'shotgun';
    armor = 120;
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
    workX: x + rng.range(-260, 260),
    workY: y + rng.range(-260, 260),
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
      if (spec.kind === 'house' && rng.next() < 0.65) tryPlace(ix1, iy0 + 1, 'safe');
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
  const vehicles: Vehicle[] = [];
  const pickups: Pickup[] = [];

  let nextBuildingId = 1;
  let nextStationId = 1;
  let nextActorId = 1;
  let nextVehicleId = 1;
  let nextPickupId = 1;

  // 1. Base terrain tailored to all 12 Metropolis Chaos District regions
  for (let ty = 0; ty < WORLD_H; ty++) {
    const row: Tile[] = [];
    for (let tx = 0; tx < WORLD_W; tx++) {
      const d = districtAt(tx, ty);
      let ground: GroundType = 'grass';
      if (ty >= 120) {
        ground = 'water';
      } else if (ty >= 114 && tx < 104) {
        ground = 'sand';
      } else if (d === 'downtown' || d === 'city_hall') {
        ground = 'sidewalk';
      } else if (d === 'industrial') {
        ground = rng.next() < 0.72 ? 'floor_concrete' : 'dirt';
      } else if (d === 'port') {
        ground = ty >= 111 ? 'water' : 'floor_concrete';
      } else if (d === 'airport') {
        ground = 'grass';
      } else if (d === 'military') {
        ground = 'dirt';
      } else if (d === 'slums') {
        ground = rng.next() < 0.55 ? 'dirt' : 'sidewalk';
      } else if (d === 'rich_hills') {
        ground = tx <= 4 ? 'water' : tx <= 8 ? 'sand' : rng.next() < 0.2 ? 'grass_flower' : 'grass';
      } else if (d === 'central_park') {
        ground = rng.next() < 0.26 ? 'grass_flower' : 'grass';
      } else if (d === 'suburbs') {
        ground = rng.next() < 0.14 ? 'grass_flower' : 'grass';
      } else if (d === 'forest') {
        ground = rng.next() < 0.12 ? 'grass_flower' : 'grass';
      }
      const tile = makeTile(ground, d, rng.int(0, 3));
      if (ground === 'water') tile.solid = true;
      row.push(tile);
    }
    tiles.push(row);
  }

  // 2. Natural landmarks matching the Massive World Map!
  // 2a. Central Park oval pond + scenic cross paths + wooden dock
  for (let ty = 8; ty <= 18; ty++) {
    for (let tx = 42; tx <= 58; tx++) {
      const dx = (tx - 50) / 8;
      const dy = (ty - 13) / 5;
      if (dx * dx + dy * dy <= 1.0) {
        tiles[ty][tx].ground = 'water';
        tiles[ty][tx].solid = true;
      } else if (dx * dx + dy * dy <= 1.4) {
        tiles[ty][tx].ground = 'sand';
      }
    }
  }
  fillGround(tiles, 48, 17, 52, 22, 'wood_dock');
  fillGround(tiles, 34, 21, 66, 22, 'cobble');
  fillGround(tiles, 34, 6, 36, 22, 'cobble');

  // 2b. Wilderness winding dirt trail
  for (let i = 0; i < 28; i++) {
    const wx = 4 + Math.floor(i * 0.85);
    const wy = 8 + Math.floor(Math.sin(i * 0.25) * 4 + i * 0.7);
    fillGround(tiles, wx, wy, wx + 1, wy + 1, 'dirt');
  }

  // 2c. Luxury Heights swimming pools, tennis court, coastal wooden piers & yachts
  fillGround(tiles, 12, 43, 17, 46, 'pool_water');
  fillGround(tiles, 12, 62, 17, 65, 'pool_water');
  fillGround(tiles, 12, 70, 19, 75, 'tennis');
  // Wooden piers jutting into west ocean
  fillGround(tiles, 1, 50, 9, 52, 'wood_dock');
  fillGround(tiles, 1, 67, 9, 69, 'wood_dock');
  setProp(tiles, 2, 48, 'yacht');
  setProp(tiles, 2, 65, 'yacht');

  // 2d. Canal separating Downtown Island (north/south/east/west moat with bridges!)
  for (let tx = 31; tx <= 121; tx++) {
    if (tx < 73 || tx > 79) {
      fillGround(tiles, tx, 29, tx, 29, 'water');
      fillGround(tiles, tx, 89, tx, 89, 'water');
    }
  }

  // 2e. International Airport Runway + Concrete Apron + Control Tower pad
  fillGround(tiles, 128, 38, 155, 86, 'floor_concrete');
  for (let tx = 127; tx <= 156; tx++) {
    tiles[58][tx].ground = 'runway_h';
    tiles[59][tx].ground = 'runway_mark';
    tiles[60][tx].ground = 'runway_h';
    tiles[61][tx].ground = 'runway_h';
    tiles[62][tx].ground = 'runway_mark';
    tiles[63][tx].ground = 'runway_h';
    if (tx % 6 === 0) {
      tiles[59][tx].ground = 'runway_h';
      tiles[62][tx].ground = 'runway_h';
    }
  }
  // Railway line linking Airport → Port → Industrial
  for (let ty = 32; ty <= 102; ty++) {
    tiles[ty][125].ground = 'rail_v';
  }
  for (let tx = 10; tx <= 125; tx++) {
    tiles[102][tx].ground = 'rail_h';
  }

  // 2f. Port of Chaos concrete cargo piers extending into deep ocean water
  fillGround(tiles, 104, 108, 159, 127, 'water');
  fillGround(tiles, 108, 96, 122, 122, 'floor_concrete');
  fillGround(tiles, 128, 96, 142, 122, 'floor_concrete');
  fillGround(tiles, 148, 96, 156, 120, 'floor_concrete');
  fillGround(tiles, 122, 106, 128, 108, 'wood_dock');
  fillGround(tiles, 142, 106, 148, 108, 'wood_dock');
  setProp(tiles, 125, 118, 'yacht');
  setProp(tiles, 145, 117, 'yacht');

  // 3. Looping Ring Highway & City Roads with Bridges & Crosswalks
  for (let ty = 0; ty < 114; ty++) {
    for (let tx = 0; tx < WORLD_W; tx++) {
      const onH = H_ROADS.some((r) => ty >= r - 1 && ty <= r + 1);
      const onV = V_ROADS.some((r) => tx >= r - 1 && tx <= r + 1);
      const isRingH = (ty >= 25 && ty <= 27) || (ty >= 91 && ty <= 93);
      const isRingV = (tx >= 29 && tx <= 31) || (tx >= 121 && tx <= 123);

      // Keep airport runway unobstructed
      if (tx >= 127 && ty >= 57 && ty <= 64) continue;
      // Keep port piers clear south of y=96
      if (tx >= 106 && ty >= 96) continue;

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
          tiles[ty][tx].ground !== 'tennis'
        ) {
          tiles[ty][tx].ground = 'sidewalk';
        }
      }
    }
  }

  // Downtown Central Fountain Plaza (exact spawn area!)
  fillGround(tiles, 66, 48, 86, 68, 'cobble');
  // Re-lay road running through bottom of plaza for clean navigation
  for (let tx = 66; tx <= 86; tx++) {
    tiles[57][tx].ground = 'road_h';
    tiles[58][tx].ground = 'road_h';
    tiles[59][tx].ground = 'road_h';
  }
  for (let ty = 48; ty <= 68; ty++) {
    tiles[ty][75].ground = 'road_v';
    tiles[ty][76].ground = 'road_v';
    tiles[ty][77].ground = 'road_v';
  }
  fillGround(tiles, 74, 56, 78, 60, 'road_x');
  setProp(tiles, 70, 52, 'fountain');
  setProp(tiles, 82, 52, 'fountain');
  setProp(tiles, 70, 64, 'bush_flower');
  setProp(tiles, 82, 64, 'bush_flower');

  // 4. Outer Border Fences/Hedges (north & west land only)
  for (let tx = 0; tx < WORLD_W; tx++) {
    setProp(tiles, tx, 0, 'hedge');
    setProp(tiles, tx, 1, 'pine');
  }
  for (let ty = 0; ty < 114; ty++) {
    if (tiles[ty][0].ground !== 'water') setProp(tiles, 0, ty, 'wood_fence');
    if (tiles[ty][WORLD_W - 1].ground !== 'water') setProp(tiles, WORLD_W - 1, ty, 'wood_fence');
  }

  // Military Red Zone perimeter steel fence + jersey barriers + 4 watchtowers
  for (let tx = 72; tx <= 106; tx++) {
    if (tx < 87 || tx > 91) {
      setProp(tiles, tx, 5, 'steel_wall');
      setProp(tiles, tx, 22, 'steel_wall');
    }
  }
  for (let ty = 5; ty <= 22; ty++) {
    setProp(tiles, 72, ty, 'steel_wall');
    setProp(tiles, 106, ty, 'steel_wall');
  }
  setProp(tiles, 73, 6, 'watchtower');
  setProp(tiles, 105, 6, 'watchtower');
  setProp(tiles, 73, 21, 'watchtower');
  setProp(tiles, 105, 21, 'watchtower');
  setProp(tiles, 86, 23, 'jersey_barrier');
  setProp(tiles, 92, 23, 'jersey_barrier');
  setProp(tiles, 80, 12, 'fuel_tank');
  setProp(tiles, 84, 12, 'fuel_tank');

  // 5. Cutaway 2.5D Buildings across ALL 12 districts (30+ iconic structures!)
  const specs: BuildingSpec[] = [
    // --- DOWNTOWN & CITY HALL (Center Island) ---
    {
      name: 'CITY HALL', kind: 'city_hall',
      tx: 68, ty: 32, tw: 17, th: 12,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'skylight', roofColor: '#475569', wallColor: '#e2e8f0',
      awningColor: '#b91c1c', signText: 'CITY HALL', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true,
    },
    {
      name: 'ARMORY GUN SHOP', kind: 'shop',
      tx: 38, ty: 34, tw: 9, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_wood',
      roofStyle: 'brick_flat', roofColor: '#7c2d12', wallColor: '#b8aea5',
      awningColor: '#dc2626', signText: 'GUNS', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true, hasFireEscape: true,
    },
    {
      name: 'SUNSET DINER', kind: 'diner',
      tx: 52, ty: 34, tw: 9, th: 7,
      wallProp: 'wood_wall', floorGround: 'floor_tile',
      roofStyle: 'concrete', roofColor: '#475569', wallColor: '#fef3c7',
      awningColor: '#f59e0b', signText: 'DINER', doorSide: 's',
      hasAcUnit: true,
    },
    {
      name: 'MERCY CLINIC', kind: 'clinic',
      tx: 38, ty: 46, tw: 9, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'concrete', roofColor: '#64748b', wallColor: '#f1f5f9',
      awningColor: '#10b981', signText: 'CLINIC', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true,
    },
    {
      name: 'IRON GYM', kind: 'gym',
      tx: 52, ty: 46, tw: 9, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_concrete',
      roofStyle: 'brick_flat', roofColor: '#334155', wallColor: '#94a3b8',
      awningColor: '#0284c7', signText: 'GYM', doorSide: 's',
      hasAcUnit: true, hasGraffiti: true,
    },
    {
      name: 'FIRST NATIONAL BANK', kind: 'bank',
      tx: 92, ty: 34, tw: 11, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'skylight', roofColor: '#334155', wallColor: '#e7e5e4',
      awningColor: '#ca8a04', signText: 'BANK', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true, hasFireEscape: true,
    },
    {
      name: 'PRECINCT 4 POLICE', kind: 'police',
      tx: 92, ty: 46, tw: 12, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'concrete', roofColor: '#1e3a8a', wallColor: '#cbd5e1',
      awningColor: '#2563eb', signText: 'POLICE', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true,
    },
    {
      name: 'BLACK MARKET PAWN', kind: 'shop',
      tx: 107, ty: 63, tw: 9, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_wood',
      roofStyle: 'tin', roofColor: '#44403c', wallColor: '#8d847c',
      awningColor: '#7e22ce', signText: 'PAWN', doorSide: 's',
      hasGraffiti: true, hasFireEscape: true,
    },
    {
      name: 'DOWNTOWN LOFT', kind: 'house',
      tx: 40, ty: 64, tw: 10, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_wood',
      roofStyle: 'shingle', roofColor: '#6d4c41', wallColor: '#e5ddd5',
      awningColor: '#0f766e', doorSide: 'n',
      hasClothesline: true, hasAcUnit: true,
    },
    {
      name: 'NEON ARCADE', kind: 'shop',
      tx: 54, ty: 64, tw: 9, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'brick_flat', roofColor: '#312e81', wallColor: '#cbd5e1',
      awningColor: '#ec4899', signText: 'CLUB', doorSide: 'n',
      hasAcUnit: true, hasFireEscape: true,
    },
    {
      name: 'CORNER APARTMENTS', kind: 'house',
      tx: 90, ty: 64, tw: 11, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_wood',
      roofStyle: 'brick_flat', roofColor: '#5c4033', wallColor: '#d6c7b2',
      awningColor: '#b45309', doorSide: 'n',
      hasClothesline: true, hasWaterTank: true, hasFireEscape: true,
    },
    {
      name: 'MIDTOWN CAFE', kind: 'diner',
      tx: 40, ty: 75, tw: 10, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'concrete', roofColor: '#475569', wallColor: '#fde68a',
      awningColor: '#0ea5e9', signText: 'CAFE', doorSide: 'n',
      hasAcUnit: true,
    },

    // --- MILITARY RED ZONE (North-Center-Right) ---
    {
      name: 'RED ZONE HQ', kind: 'police',
      tx: 88, ty: 8, tw: 12, th: 8,
      wallProp: 'steel_wall', floorGround: 'floor_concrete',
      roofStyle: 'concrete', roofColor: '#3f4a3c', wallColor: '#787e6c',
      awningColor: '#b91c1c', signText: 'HQ', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true,
    },

    // --- SUBURBIA (North-East) ---
    {
      name: 'MAPLE HOUSE 1', kind: 'house',
      tx: 115, ty: 8, tw: 9, th: 7,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'shingle', roofColor: '#7c2d12', wallColor: '#fef3c7',
      doorSide: 's', hasClothesline: true,
    },
    {
      name: 'MAPLE HOUSE 2', kind: 'house',
      tx: 130, ty: 8, tw: 9, th: 7,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'shingle', roofColor: '#1e3a8a', wallColor: '#f1f5f9',
      doorSide: 's',
    },
    {
      name: 'MAPLE HOUSE 3', kind: 'house',
      tx: 144, ty: 10, tw: 9, th: 7,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'shingle', roofColor: '#3f6212', wallColor: '#ffedd5',
      doorSide: 's',
    },

    // --- LUXURY HEIGHTS (West Coast Estates) ---
    {
      name: 'OCEAN VILLA', kind: 'house',
      tx: 11, ty: 47, tw: 12, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_carpet',
      roofStyle: 'shingle', roofColor: '#b45309', wallColor: '#f8fafc',
      awningColor: '#0f766e', doorSide: 'e',
      hasAcUnit: true,
    },
    {
      name: 'GOLD MANOR', kind: 'house',
      tx: 11, ty: 56, tw: 12, th: 6,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'shingle', roofColor: '#334155', wallColor: '#fef3c7',
      awningColor: '#ca8a04', doorSide: 'e',
      hasAcUnit: true,
    },

    // --- WILDERNESS (NW) ---
    {
      name: 'RANGER CABIN', kind: 'house',
      tx: 10, ty: 16, tw: 8, th: 6,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'shingle', roofColor: '#5d4037', wallColor: '#a17a5f',
      doorSide: 's', hasClothesline: true,
    },

    // --- INTERNATIONAL AIRPORT (East) ---
    {
      name: 'HANGAR ALPHA', kind: 'warehouse',
      tx: 132, ty: 42, tw: 14, th: 9,
      wallProp: 'steel_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#475569', wallColor: '#94a3b8',
      signText: 'AIR', doorSide: 's', hasAcUnit: true,
    },
    {
      name: 'CONTROL TOWER', kind: 'police',
      tx: 148, ty: 43, tw: 7, th: 8,
      wallProp: 'steel_wall', floorGround: 'floor_tile',
      roofStyle: 'skylight', roofColor: '#0284c7', wallColor: '#e2e8f0',
      signText: 'ATC', doorSide: 'w', hasAcUnit: true,
    },
    {
      name: 'CARGO HANGAR B', kind: 'warehouse',
      tx: 134, ty: 70, tw: 13, th: 9,
      wallProp: 'steel_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#334155', wallColor: '#64748b',
      signText: 'CARGO', doorSide: 'n', hasWaterTank: true,
    },

    // --- INDUSTRIAL IRONWORKS (SW) ---
    {
      name: 'FOUNDRY DEPOT', kind: 'warehouse',
      tx: 10, ty: 84, tw: 12, th: 8,
      wallProp: 'steel_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#3f3f46', wallColor: '#71717a',
      signText: 'FORGE', doorSide: 'e',
      hasWaterTank: true, hasAcUnit: true,
    },
    {
      name: 'POWER PLANT', kind: 'warehouse',
      tx: 26, ty: 104, tw: 12, th: 8,
      wallProp: 'steel_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#44403c', wallColor: '#78716c',
      signText: 'POWER', doorSide: 'n',
      hasWaterTank: true, hasAcUnit: true,
    },
    {
      name: 'SCRAP YARD OFFICE', kind: 'warehouse',
      tx: 10, ty: 104, tw: 11, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#52525b', wallColor: '#8d847c',
      signText: 'SCRAP', doorSide: 'n',
      hasGraffiti: true,
    },

    // --- THE SLUMS / TRENCHES (South-Center) ---
    {
      name: 'TIN ALLEY A', kind: 'slum_shack',
      tx: 52, ty: 96, tw: 8, th: 6,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'tin', roofColor: '#6b4f3a', wallColor: '#9c8370',
      doorSide: 'n', hasClothesline: true, hasGraffiti: true,
    },
    {
      name: 'SLUM BODEGA', kind: 'shop',
      tx: 64, ty: 96, tw: 9, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#52525b', wallColor: '#a8a29e',
      awningColor: '#ea580c', signText: 'MART', doorSide: 's',
      hasAcUnit: true, hasGraffiti: true, hasFireEscape: true,
    },
    {
      name: 'BROKEN GARAGE', kind: 'warehouse',
      tx: 78, ty: 96, tw: 10, th: 7,
      wallProp: 'steel_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#3f3f46', wallColor: '#64748b',
      signText: 'CHOP', doorSide: 'n',
      hasGraffiti: true, hasWaterTank: true,
    },
    {
      name: 'RUST SHACK B', kind: 'slum_shack',
      tx: 91, ty: 96, tw: 8, th: 6,
      wallProp: 'wood_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#57534e', wallColor: '#78716c',
      doorSide: 'n', hasClothesline: true, hasGraffiti: true,
    },

    // --- BAYSHORE BEACH ---
    {
      name: 'BOARDWALK SHACK', kind: 'diner',
      tx: 68, ty: 109, tw: 10, th: 5,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'tin', roofColor: '#0284c7', wallColor: '#fde68a',
      awningColor: '#ef4444', signText: 'BEACH', doorSide: 'n',
    },
  ];

  for (const s of specs) {
    buildings.push(carveBuilding(nextBuildingId++, tiles, rng, s));
  }

  // 6. Stations (all 8 types placed conveniently outside iconic buildings)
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

  addStation('gun_shop', 'ARMORY', 'GUN', '#dc2626', 42, 42);
  addStation('diner', 'SUNSET DINER', 'FOOD', '#f59e0b', 56, 42);
  addStation('clinic', 'MERCY CLINIC', 'MED', '#10b981', 42, 54);
  addStation('gym', 'IRON GYM', 'GYM', '#0284c7', 56, 54);
  addStation('work_board', 'JOB BOARD', 'JOBS', '#eab308', 72, 52);
  addStation('black_market', 'BLACK MARKET', 'BMKT', '#7e22ce', 111, 71);
  addStation('chop_shop', 'CHOP SHOP', 'CAR', '#ea580c', 82, 95);
  addStation('scrap_yard', 'SCRAP YARD', 'CRFT', '#475569', 15, 103);

  // 7. Industrial Smokestacks, Fuel Tanks, Port Shipping Containers & Cranes!
  const portContainers: Array<[number, number, PropType]> = [
    [110, 99, 'container_red'], [114, 99, 'container_blue'], [118, 99, 'container_yellow'],
    [110, 104, 'container_green'], [114, 104, 'container_red'], [118, 104, 'container_blue'],
    [110, 110, 'container_yellow'], [116, 110, 'container_green'],
    [130, 99, 'container_blue'], [134, 99, 'container_yellow'], [138, 99, 'container_red'],
    [130, 105, 'container_red'], [134, 105, 'container_green'], [138, 105, 'container_blue'],
    [150, 99, 'container_yellow'], [150, 104, 'container_red'], [150, 110, 'container_blue'],
  ];
  for (const [cx, cy, cp] of portContainers) setProp(tiles, cx, cy, cp);
  setProp(tiles, 112, 116, 'crane_base');
  setProp(tiles, 134, 116, 'crane_base');
  setProp(tiles, 152, 115, 'crane_base');

  // Industrial landmarks
  setProp(tiles, 6, 86, 'smokestack');
  setProp(tiles, 6, 90, 'smokestack');
  setProp(tiles, 40, 106, 'smokestack');
  setProp(tiles, 40, 110, 'fuel_tank');
  setProp(tiles, 44, 110, 'fuel_tank');
  setProp(tiles, 130, 74, 'fuel_tank');
  setProp(tiles, 130, 79, 'fuel_tank');

  // 8. Rich street props (lamps, traffic lights, hydrants, bus stops, mailboxes, dumpsters)
  for (const r of H_ROADS) {
    for (let tx = 4; tx < WORLD_W - 4; tx += 9) {
      for (const side of [r - 2, r + 2]) {
        if (side < 2 || side >= 113) continue;
        if (isRoadTile(tx, side)) continue;
        const t = tiles[side]?.[tx];
        if (!t || t.buildingId || t.prop !== 'none' || t.ground === 'water' || t.ground === 'runway_h') continue;
        const roll = rng.next();
        if (roll < 0.24) setProp(tiles, tx, side, 'street_lamp');
        else if (roll < 0.35) setProp(tiles, tx, side, 'utility_pole');
        else if (roll < 0.45) setProp(tiles, tx, side, 'hydrant');
        else if (roll < 0.55) setProp(tiles, tx, side, 'trashcan');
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
    [47, 42, 'atm'], [61, 42, 'vending'], [73, 46, 'statue'], [79, 46, 'statue'],
    [90, 42, 'atm'], [104, 54, 'vending'], [73, 52, 'bench'], [79, 52, 'bench'],
    [42, 62, 'dumpster'], [56, 62, 'dumpster'], [60, 102, 'dumpster'], [70, 103, 'dumpster'],
    [18, 92, 'barrel_explosive'], [20, 92, 'barrel_explosive'], [20, 94, 'generator'],
    [12, 23, 'campfire'], [66, 116, 'campfire'], [76, 116, 'campfire'],
    [48, 22, 'bench'], [52, 22, 'bench'], [38, 12, 'bush_flower'], [62, 12, 'bush_flower'],
    [114, 16, 'mailbox'], [129, 16, 'mailbox'], [143, 18, 'mailbox'],
    [6, 12, 'log'], [18, 11, 'log'], [22, 18, 'dead_tree'],
  ];
  for (const [x, y, p] of extras) {
    const t = tiles[y]?.[x];
    if (t && !t.buildingId && t.prop === 'none' && t.ground !== 'water') setProp(tiles, x, y, p);
  }

  // 9. Rich biome vegetation scatter matching the Nature Asset Sheet!
  for (let ty = 3; ty < 119; ty++) {
    for (let tx = 3; tx < WORLD_W - 3; tx++) {
      const t = tiles[ty][tx];
      if (t.buildingId || t.prop !== 'none' || isRoadTile(tx, ty) || t.ground === 'water' || t.ground === 'bridge' || t.ground === 'runway_h' || t.ground === 'runway_mark' || t.ground === 'rail_h' || t.ground === 'rail_v' || t.ground === 'pool_water' || t.ground === 'tennis' || t.ground === 'wood_dock') continue;
      if (t.ground === 'sand') {
        if (rng.next() < 0.045) setProp(tiles, tx, ty, 'palm');
        continue;
      }
      if (t.district === 'forest') {
        const r = rng.next();
        if (r < 0.16) {
          const p = rng.next();
          setProp(tiles, tx, ty, p < 0.35 ? 'pine' : p < 0.6 ? 'tree' : p < 0.78 ? 'birch' : p < 0.9 ? 'autumn_tree' : p < 0.96 ? 'willow' : 'dead_tree');
        } else if (r < 0.185) setProp(tiles, tx, ty, 'rock');
        else if (r < 0.2) setProp(tiles, tx, ty, 'bush_flower');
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
        else if (r < 0.12) setProp(tiles, tx, ty, 'hedge');
      } else if (t.district === 'suburbs') {
        const r = rng.next();
        if (r < 0.06) setProp(tiles, tx, ty, rng.next() < 0.5 ? 'tree' : 'birch');
        else if (r < 0.085) setProp(tiles, tx, ty, 'bush_flower');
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

  // Clear player spawn hub right in the iconic Downtown Fountain Plaza!
  const spawnTx = 74;
  const spawnTy = 53;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const t = tiles[spawnTy + dy]?.[spawnTx + dx];
      if (t && !t.buildingId && t.ground !== 'water') clearProp(tiles, spawnTx + dx, spawnTy + dy);
    }
  }
  const playerSpawn = { x: spawnTx * TILE_SIZE + 16, y: spawnTy * TILE_SIZE + 16 };

  // 10. Smart lane traffic + iconic parked vehicles in every district!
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

  spawnVehicle('muscle', 72, 57, 'h', 1, false);
  spawnVehicle('taxi', 80, 57, 'h', -1, false);
  spawnVehicle('bike', 68, 57, 'h', 1, false);
  spawnVehicle('cop', 94, 56, 'h', 1, false);
  spawnVehicle('firetruck', 60, 57, 'h', 1, false);
  spawnVehicle('swat_van', 88, 19, 'h', 1, false);
  spawnVehicle('armored_van', 95, 19, 'h', -1, false);
  spawnVehicle('icecream', 66, 108, 'h', -1, false);
  spawnVehicle('garbage', 18, 96, 'h', 1, false);
  spawnVehicle('truck', 112, 95, 'h', 1, false);

  const trafficPool: VehicleType[] = [
    'sedan', 'sedan', 'taxi', 'taxi', 'taxi', 'truck', 'muscle',
    'ambulance', 'garbage', 'bike', 'cop', 'firetruck', 'icecream', 'armored_van',
  ];
  for (const r of H_ROADS) {
    for (let i = 0; i < 4; i++) {
      const tx = 14 + i * 32 + rng.int(-4, 4);
      const dir: 1 | -1 = rng.next() < 0.5 ? 1 : -1;
      spawnVehicle(rng.pick(trafficPool), tx, r + (dir === 1 ? 1 : -1), 'h', dir, true);
    }
  }
  for (const r of V_ROADS) {
    for (let i = 0; i < 3; i++) {
      const ty = 14 + i * 30 + rng.int(-4, 4);
      const dir: 1 | -1 = rng.next() < 0.5 ? 1 : -1;
      spawnVehicle(rng.pick(trafficPool), r + (dir === 1 ? -1 : 1), ty, 'v', dir, true);
    }
  }

  // 11. Living NPCs across all 12 districts (City Hall Boss + Military Guards + Citizens + Gang!)
  const bossSpawn = { x: 76 * TILE_SIZE + 16, y: 38 * TILE_SIZE + 16 };
  actors.push(
    makeNpc(nextActorId++, rng, bossSpawn.x, bossSpawn.y, 'guard', 'mayor', {
      isBoss: true,
      name: 'MAYOR VANCE',
      personality: 'brave',
      buildingId: buildings[0].id,
    })
  );
  actors.push(makeNpc(nextActorId++, rng, 72 * TILE_SIZE, 39 * TILE_SIZE, 'guard', 'guard', { buildingId: buildings[0].id }));
  actors.push(makeNpc(nextActorId++, rng, 80 * TILE_SIZE, 39 * TILE_SIZE, 'guard', 'guard', { buildingId: buildings[0].id }));

  // Military Red Zone guards (neutral until trespassing inside base!)
  actors.push(makeNpc(nextActorId++, rng, 84 * TILE_SIZE, 16 * TILE_SIZE, 'guard', 'swat', { name: 'SGT. COLE' }));
  actors.push(makeNpc(nextActorId++, rng, 96 * TILE_SIZE, 16 * TILE_SIZE, 'guard', 'swat', { name: 'CPL. REID' }));

  // Key friendly NPCs near Downtown Plaza
  actors.push(makeNpc(nextActorId++, rng, 73 * TILE_SIZE, 51 * TILE_SIZE, 'citizen', 'quest_giver', { hasQuest: true, name: 'FIXER MARCO' }));
  actors.push(makeNpc(nextActorId++, rng, 42 * TILE_SIZE, 38 * TILE_SIZE, 'shopkeeper', 'shopkeeper', { buildingId: 2 }));
  actors.push(makeNpc(nextActorId++, rng, 42 * TILE_SIZE, 50 * TILE_SIZE, 'medic', 'medic', { buildingId: 4 }));

  // Patrol cops
  const copSpots: Array<[number, number]> = [
    [68, 52], [86, 52], [96, 56], [56, 62], [116, 58],
  ];
  for (const [cx, cy] of copSpots) {
    actors.push(makeNpc(nextActorId++, rng, cx * TILE_SIZE, cy * TILE_SIZE, 'cop', 'cop'));
  }

  // Gang members in Slums & Port
  const gangSpots: Array<[number, number]> = [
    [58, 99], [72, 102], [86, 100], [95, 100], [116, 102], [134, 102],
  ];
  for (const [gx, gy] of gangSpots) {
    actors.push(makeNpc(nextActorId++, rng, gx * TILE_SIZE, gy * TILE_SIZE, 'gang', 'gang', { personality: 'brave' }));
  }

  let count = actors.length;
  while (count < 54) {
    const tx = rng.int(8, WORLD_W - 9);
    const ty = rng.int(6, 112);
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

  // 12. Starter pickups right around Downtown Plaza
  const pickupDrops: Array<[number, number, Pickup['kind'], number]> = [
    [71, 55, 'cash', 40],
    [78, 55, 'scrap', 6],
    [68, 55, 'soda', 1],
    [45, 38, 'ammo', 16],
    [116, 101, 'cash', 65],
    [16, 94, 'scrap', 10],
  ];
  for (const [px, py, kind, amount] of pickupDrops) {
    pickups.push({
      id: nextPickupId++,
      x: px * TILE_SIZE + 16,
      y: py * TILE_SIZE + 16,
      kind,
      amount,
      bobPhase: rng.range(0, 6.28),
    });
  }

  return {
    tiles,
    buildings,
    actors,
    vehicles,
    pickups,
    stations,
    playerSpawn,
    bossSpawn,
    nextActorId,
    nextVehicleId,
    nextPickupId,
  };
}
