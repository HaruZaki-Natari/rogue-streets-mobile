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

export const H_ROADS = [24, 52, 80, 104];
export const V_ROADS = [24, 52, 80, 104];

function districtAt(tx: number, ty: number): DistrictType {
  if (ty >= 114) return 'beach';
  if (tx < 22 && ty < 52) return 'forest';
  if (tx >= 82 && ty < 52) return 'rich_hills';
  if (tx >= 82 && ty >= 52 && ty < 114) return 'industrial';
  if (tx < 22 && ty >= 52 && ty < 114) return 'slums';
  if (tx >= 54 && tx < 80 && ty >= 26 && ty < 50) return 'city_hall';
  if (tx >= 26 && tx < 50 && ty >= 82 && ty < 102) return 'slums';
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

  // Furnish interiors by building type so opening roofs always reveals lived-in rooms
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
      if (spec.kind === 'house' && rng.next() < 0.6) tryPlace(ix1, iy0 + 1, 'safe');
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

  // 1. Base terrain across 128x128 world
  for (let ty = 0; ty < WORLD_H; ty++) {
    const row: Tile[] = [];
    for (let tx = 0; tx < WORLD_W; tx++) {
      const d = districtAt(tx, ty);
      let ground: GroundType = 'grass';
      if (ty >= 121) {
        ground = 'water';
      } else if (ty >= 114) {
        ground = 'sand';
      } else if (d === 'downtown' || d === 'city_hall') {
        ground = 'sidewalk';
      } else if (d === 'industrial') {
        ground = rng.next() < 0.7 ? 'floor_concrete' : 'dirt';
      } else if (d === 'slums') {
        ground = rng.next() < 0.45 ? 'dirt' : 'sidewalk';
      } else if (d === 'rich_hills') {
        ground = rng.next() < 0.16 ? 'grass_flower' : 'grass';
      } else if (d === 'forest') {
        ground = rng.next() < 0.1 ? 'grass_flower' : 'grass';
      }
      row.push(makeTile(ground, d, rng.int(0, 3)));
    }
    tiles.push(row);
  }

  // 2. Road grid with sidewalks & crosswalk intersections
  for (let ty = 0; ty < 114; ty++) {
    for (let tx = 0; tx < WORLD_W; tx++) {
      const onH = H_ROADS.some((r) => ty >= r - 1 && ty <= r + 1);
      const onV = V_ROADS.some((r) => tx >= r - 1 && tx <= r + 1);
      if (onH && onV) {
        tiles[ty][tx].ground = 'road_x';
      } else if (onH) {
        tiles[ty][tx].ground = 'road_h';
      } else if (onV) {
        tiles[ty][tx].ground = 'road_v';
      } else {
        const nearH = H_ROADS.some((r) => Math.abs(ty - r) === 2);
        const nearV = V_ROADS.some((r) => Math.abs(tx - r) === 2);
        if ((nearH || nearV) && tiles[ty][tx].ground !== 'water' && tiles[ty][tx].ground !== 'sand') {
          tiles[ty][tx].ground = 'sidewalk';
        }
      }
    }
  }

  // 3. Border fences/hedges except ocean bottom
  for (let tx = 0; tx < WORLD_W; tx++) {
    setProp(tiles, tx, 0, 'hedge');
    setProp(tiles, tx, 1, 'tree');
  }
  for (let ty = 0; ty < 114; ty++) {
    setProp(tiles, 0, ty, 'wood_fence');
    setProp(tiles, WORLD_W - 1, ty, 'wood_fence');
  }

  // 4. Cutaway 2.5D Buildings (22 rich buildings across all districts!)
  const specs: BuildingSpec[] = [
    // City Hall Plaza (center-north)
    {
      name: 'CITY HALL',
      kind: 'city_hall',
      tx: 58, ty: 29, tw: 17, th: 12,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'skylight', roofColor: '#475569', wallColor: '#cbd5e1',
      awningColor: '#b91c1c', signText: 'CITY HALL', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true,
    },
    // Downtown Core (28..48, 28..48)
    {
      name: 'ARMORY GUN SHOP',
      kind: 'shop',
      tx: 29, ty: 29, tw: 8, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_wood',
      roofStyle: 'brick_flat', roofColor: '#7c2d12', wallColor: '#a8a29e',
      awningColor: '#dc2626', signText: 'GUNS', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true, hasFireEscape: true,
    },
    {
      name: 'SUNSET DINER',
      kind: 'diner',
      tx: 40, ty: 29, tw: 9, th: 7,
      wallProp: 'wood_wall', floorGround: 'floor_tile',
      roofStyle: 'concrete', roofColor: '#475569', wallColor: '#e2e8f0',
      awningColor: '#f59e0b', signText: 'DINER', doorSide: 's',
      hasAcUnit: true, hasClothesline: false,
    },
    {
      name: 'MERCY CLINIC',
      kind: 'clinic',
      tx: 29, ty: 40, tw: 8, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'concrete', roofColor: '#64748b', wallColor: '#f1f5f9',
      awningColor: '#10b981', signText: 'CLINIC', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true,
    },
    {
      name: 'IRON GYM',
      kind: 'gym',
      tx: 40, ty: 40, tw: 9, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_concrete',
      roofStyle: 'brick_flat', roofColor: '#334155', wallColor: '#94a3b8',
      awningColor: '#0284c7', signText: 'GYM', doorSide: 's',
      hasAcUnit: true, hasGraffiti: true,
    },
    // Mid-Downtown (29..49, 57..75)
    {
      name: 'FIRST NATIONAL BANK',
      kind: 'bank',
      tx: 30, ty: 57, tw: 10, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'concrete', roofColor: '#3f3f46', wallColor: '#d6d3d1',
      awningColor: '#ca8a04', signText: 'BANK', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true, hasFireEscape: true,
    },
    {
      name: 'PRECINCT 4 POLICE',
      kind: 'police',
      tx: 57, ty: 57, tw: 11, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'concrete', roofColor: '#1e3a8a', wallColor: '#cbd5e1',
      awningColor: '#2563eb', signText: 'POLICE', doorSide: 's',
      hasAcUnit: true, hasWaterTank: true,
    },
    {
      name: 'BLACK MARKET PAWN',
      kind: 'shop',
      tx: 70, ty: 58, tw: 8, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_wood',
      roofStyle: 'tin', roofColor: '#44403c', wallColor: '#78716c',
      awningColor: '#7e22ce', signText: 'PAWN', doorSide: 's',
      hasGraffiti: true, hasFireEscape: true,
    },
    {
      name: 'DOWNTOWN LOFT',
      kind: 'house',
      tx: 41, ty: 68, tw: 8, th: 7,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'shingle', roofColor: '#6d4c41', wallColor: '#d7ccc8',
      awningColor: '#0f766e', doorSide: 'n',
      hasClothesline: true, hasAcUnit: true,
    },
    {
      name: 'CORNER APARTMENT',
      kind: 'house',
      tx: 57, ty: 69, tw: 9, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_wood',
      roofStyle: 'brick_flat', roofColor: '#5c4033', wallColor: '#c7b299',
      awningColor: '#b45309', doorSide: 's',
      hasClothesline: true, hasWaterTank: true, hasFireEscape: true,
    },
    // East Slums (south-west & west)
    {
      name: 'RUST SHACK A',
      kind: 'slum_shack',
      tx: 7, ty: 58, tw: 7, th: 6,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'tin', roofColor: '#6b4f3a', wallColor: '#8d6e63',
      doorSide: 'e', hasClothesline: true, hasGraffiti: true,
    },
    {
      name: 'RUST SHACK B',
      kind: 'slum_shack',
      tx: 7, ty: 68, tw: 8, th: 6,
      wallProp: 'wood_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#57534e', wallColor: '#78716c',
      doorSide: 'e', hasClothesline: true, hasWaterTank: true, hasGraffiti: true,
    },
    {
      name: 'TIN ALLEY HOUSE',
      kind: 'slum_shack',
      tx: 29, ty: 85, tw: 7, th: 6,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'tin', roofColor: '#713f12', wallColor: '#a8a29e',
      doorSide: 'n', hasClothesline: true, hasGraffiti: true,
    },
    {
      name: 'SLUM BODEGA',
      kind: 'shop',
      tx: 40, ty: 85, tw: 8, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#52525b', wallColor: '#9ca3af',
      awningColor: '#ea580c', signText: 'MART', doorSide: 's',
      hasAcUnit: true, hasGraffiti: true, hasFireEscape: true,
    },
    {
      name: 'BROKEN GARAGE',
      kind: 'warehouse',
      tx: 29, ty: 94, tw: 9, th: 7,
      wallProp: 'steel_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#3f3f46', wallColor: '#64748b',
      signText: 'CHOP', doorSide: 'n',
      hasGraffiti: true, hasWaterTank: true,
    },
    // Silver Hills (Rich NE mansions)
    {
      name: 'SILVER VILLA',
      kind: 'house',
      tx: 86, ty: 29, tw: 11, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_carpet',
      roofStyle: 'shingle', roofColor: '#475569', wallColor: '#f8fafc',
      awningColor: '#0f766e', doorSide: 's',
      hasAcUnit: true,
    },
    {
      name: 'GOLD MANOR',
      kind: 'house',
      tx: 109, ty: 29, tw: 11, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_tile',
      roofStyle: 'shingle', roofColor: '#7c2d12', wallColor: '#fef3c7',
      awningColor: '#ca8a04', doorSide: 's',
      hasAcUnit: true,
    },
    // Industrial Ironworks (SE)
    {
      name: 'FOUNDRY DEPOT',
      kind: 'warehouse',
      tx: 85, ty: 57, tw: 12, th: 9,
      wallProp: 'steel_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#334155', wallColor: '#64748b',
      signText: 'DEPOT', doorSide: 's',
      hasWaterTank: true, hasAcUnit: true, hasFireEscape: true,
    },
    {
      name: 'POWER PLANT',
      kind: 'warehouse',
      tx: 85, ty: 84, tw: 11, th: 8,
      wallProp: 'steel_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#44403c', wallColor: '#71717a',
      signText: 'POWER', doorSide: 'w',
      hasWaterTank: true, hasAcUnit: true,
    },
    {
      name: 'SCRAP YARD OFFICE',
      kind: 'warehouse',
      tx: 109, ty: 58, tw: 10, th: 8,
      wallProp: 'steel_wall', floorGround: 'floor_concrete',
      roofStyle: 'tin', roofColor: '#475569', wallColor: '#52525b',
      signText: 'SCRAP', doorSide: 's',
      hasGraffiti: true,
    },
    // Forest Ranger Cabin
    {
      name: 'RANGER CABIN',
      kind: 'house',
      tx: 7, ty: 31, tw: 8, th: 7,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'shingle', roofColor: '#5d4037', wallColor: '#8d6e63',
      doorSide: 's', hasClothesline: true,
    },
    // Beach Shack
    {
      name: 'BOARDWALK SHACK',
      kind: 'diner',
      tx: 58, ty: 108, tw: 9, th: 5,
      wallProp: 'wood_wall', floorGround: 'floor_wood',
      roofStyle: 'tin', roofColor: '#0284c7', wallColor: '#fde68a',
      awningColor: '#ef4444', signText: 'BEACH', doorSide: 'n',
    },
  ];

  for (const s of specs) {
    buildings.push(carveBuilding(nextBuildingId++, tiles, rng, s));
  }

  // 5. Stations (all 8 station types, placed neatly right outside their buildings)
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

  addStation('gun_shop', 'ARMORY', 'GUN', '#dc2626', 33, 37);
  addStation('diner', 'SUNSET DINER', 'FOOD', '#f59e0b', 44, 37);
  addStation('clinic', 'MERCY CLINIC', 'MED', '#10b981', 33, 48);
  addStation('gym', 'IRON GYM', 'GYM', '#0284c7', 44, 48);
  addStation('work_board', 'JOB BOARD', 'JOBS', '#eab308', 56, 48);
  addStation('black_market', 'BLACK MARKET', 'BMKT', '#7e22ce', 74, 66);
  addStation('chop_shop', 'CHOP SHOP', 'CAR', '#ea580c', 33, 92);
  addStation('scrap_yard', 'SCRAP YARD', 'CRFT', '#475569', 114, 67);

  // 6. Rich street storytelling props along sidewalks (lamps, utility poles, dumpsters, hydrants, cones, phone booths, benches)
  for (const r of H_ROADS) {
    for (let tx = 4; tx < WORLD_W - 4; tx += 9) {
      for (const side of [r - 2, r + 2]) {
        if (side < 2 || side >= 113) continue;
        if (isRoadTile(tx, side)) continue;
        const t = tiles[side][tx];
        if (t.buildingId || t.prop !== 'none') continue;
        const roll = rng.next();
        if (roll < 0.22) setProp(tiles, tx, side, 'street_lamp');
        else if (roll < 0.34) setProp(tiles, tx, side, 'utility_pole');
        else if (roll < 0.44) setProp(tiles, tx, side, 'hydrant');
        else if (roll < 0.54) setProp(tiles, tx, side, 'trashcan');
        else if (roll < 0.62 && t.district !== 'rich_hills') setProp(tiles, tx, side, 'dumpster');
        else if (roll < 0.70) setProp(tiles, tx, side, 'phone_booth');
        else if (roll < 0.78) setProp(tiles, tx, side, 'bench');
        else if (roll < 0.85) setProp(tiles, tx, side, 'mailbox');
        else if (roll < 0.91 && t.district === 'downtown') setProp(tiles, tx, side, 'bus_stop');
        else if (roll < 0.96) setProp(tiles, tx, side, 'traffic_cone');
      }
    }
  }

  // Traffic lights at main road intersections
  for (const hr of H_ROADS) {
    for (const vr of V_ROADS) {
      const lx = vr + 2;
      const ly = hr - 2;
      if (tiles[ly]?.[lx] && !tiles[ly][lx].buildingId && tiles[ly][lx].prop === 'none') {
        setProp(tiles, lx, ly, 'traffic_light');
      }
    }
  }

  // ATM machines, vending machines & coastal palms
  const streetExtras: Array<[number, number, PropType]> = [
    [37, 36, 'atm'], [49, 36, 'vending'], [56, 46, 'atm'], [64, 66, 'vending'],
    [38, 65, 'dumpster'], [48, 65, 'dumpster'], [15, 62, 'dumpster'], [15, 72, 'dumpster'],
    [48, 86, 'dumpster'], [84, 64, 'dumpster'], [98, 64, 'barrel_explosive'],
    [99, 64, 'barrel_explosive'], [98, 65, 'crate'], [100, 62, 'generator'],
    [60, 44, 'statue'], [72, 44, 'statue'], [66, 46, 'atm'],
    [13, 39, 'campfire'], [60, 116, 'campfire'], [46, 116, 'campfire'],
    [83, 62, 'jersey_barrier'], [83, 63, 'jersey_barrier'], [83, 86, 'jersey_barrier'],
    [47, 50, 'bus_stop'],
  ];
  for (const [x, y, p] of streetExtras) {
    if (!tiles[y]?.[x]?.buildingId && tiles[y]?.[x]?.prop === 'none') setProp(tiles, x, y, p);
  }

  // 7. Natural scatter (rich tree variety: oak, pine, birch, autumn, palm on beach!)
  for (let ty = 3; ty < 119; ty++) {
    for (let tx = 3; tx < WORLD_W - 3; tx++) {
      const t = tiles[ty][tx];
      if (t.buildingId || t.prop !== 'none' || isRoadTile(tx, ty)) continue;
      if (t.ground === 'sand' && ty <= 118) {
        if (rng.next() < 0.032) setProp(tiles, tx, ty, 'palm');
        continue;
      }
      if (ty >= 113) continue;
      if (t.ground === 'sidewalk') {
        if (rng.next() < 0.008) setProp(tiles, tx, ty, 'crate');
        continue;
      }
      if (t.district === 'forest') {
        const r = rng.next();
        if (r < 0.145) {
          const pick = rng.next();
          setProp(tiles, tx, ty, pick < 0.42 ? 'pine' : pick < 0.72 ? 'tree' : pick < 0.88 ? 'birch' : 'autumn_tree');
        } else if (r < 0.165) setProp(tiles, tx, ty, 'rock');
      } else if (t.district === 'rich_hills') {
        const r = rng.next();
        if (r < 0.055) setProp(tiles, tx, ty, 'hedge');
        else if (r < 0.09) setProp(tiles, tx, ty, rng.next() < 0.35 ? 'palm' : rng.next() < 0.5 ? 'birch' : 'autumn_tree');
      } else if (t.district === 'industrial') {
        const r = rng.next();
        if (r < 0.024) setProp(tiles, tx, ty, 'crate');
        else if (r < 0.035) setProp(tiles, tx, ty, 'barrel_explosive');
        else if (r < 0.046) setProp(tiles, tx, ty, 'jersey_barrier');
      } else if (t.district === 'slums') {
        const r = rng.next();
        if (r < 0.018) setProp(tiles, tx, ty, 'crate');
        else if (r < 0.024) setProp(tiles, tx, ty, 'dumpster');
      }
    }
  }

  // Clear player spawn hub (central intersection right in front of Armory/Diner/Gym)
  const spawnTx = 49;
  const spawnTy = 47;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const t = tiles[spawnTy + dy]?.[spawnTx + dx];
      if (t && !t.buildingId) clearProp(tiles, spawnTx + dx, spawnTy + dy);
    }
  }
  const playerSpawn = { x: spawnTx * TILE_SIZE + 16, y: spawnTy * TILE_SIZE + 16 };

  // 8. Spawn Smart Lane-Based Vehicles (all 7 types!)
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

  // Starter parked vehicles right near spawn so driving & carjacking are immediately fun
  spawnVehicle('muscle', 48, 50, 'h', 1, false);
  spawnVehicle('bike', 56, 50, 'h', -1, false);
  spawnVehicle('taxi', 44, 53, 'h', 1, false);
  spawnVehicle('cop', 62, 66, 'h', 1, false);
  spawnVehicle('swat_van', 68, 66, 'h', 1, false);
  spawnVehicle('firetruck', 38, 50, 'h', 1, false);
  spawnVehicle('icecream', 56, 108, 'h', -1, false);
  spawnVehicle('garbage', 91, 69, 'h', 1, false);

  // Moving lane-based traffic (all 12 vehicle types!)
  const trafficPool: VehicleType[] = [
    'sedan', 'sedan', 'taxi', 'taxi', 'truck', 'muscle', 'ambulance',
    'garbage', 'bike', 'cop', 'firetruck', 'icecream', 'armored_van',
  ];
  for (const r of H_ROADS) {
    for (let i = 0; i < 3; i++) {
      const tx = 14 + i * 36 + rng.int(-4, 4);
      const dir: 1 | -1 = rng.next() < 0.5 ? 1 : -1;
      spawnVehicle(rng.pick(trafficPool), tx, r + (dir === 1 ? 1 : -1), 'h', dir, true);
    }
  }
  for (const r of V_ROADS) {
    for (let i = 0; i < 2; i++) {
      const ty = 18 + i * 52 + rng.int(-5, 5);
      const dir: 1 | -1 = rng.next() < 0.5 ? 1 : -1;
      spawnVehicle(rng.pick(trafficPool), r + (dir === 1 ? -1 : 1), ty, 'v', dir, true);
    }
  }

  // 9. Spawn Living NPCs (strictly <= 48 so dynamic events have room under MAX_ACTIVE_NPCS = 68)
  const bossSpawn = { x: 66 * TILE_SIZE + 16, y: 34 * TILE_SIZE + 16 };
  actors.push(
    makeNpc(nextActorId++, rng, bossSpawn.x, bossSpawn.y, 'guard', 'mayor', {
      isBoss: true,
      name: 'MAYOR VANCE',
      personality: 'brave',
      buildingId: buildings[0].id,
    })
  );
  // City hall guards
  actors.push(makeNpc(nextActorId++, rng, 62 * TILE_SIZE, 36 * TILE_SIZE, 'guard', 'guard', { buildingId: buildings[0].id }));
  actors.push(makeNpc(nextActorId++, rng, 70 * TILE_SIZE, 36 * TILE_SIZE, 'guard', 'guard', { buildingId: buildings[0].id }));

  // Key NPCs near spawn & stations
  actors.push(makeNpc(nextActorId++, rng, 55 * TILE_SIZE, 48 * TILE_SIZE, 'citizen', 'quest_giver', { hasQuest: true, name: 'FIXER MARCO' }));
  actors.push(makeNpc(nextActorId++, rng, 33 * TILE_SIZE, 33 * TILE_SIZE, 'shopkeeper', 'shopkeeper', { buildingId: 2 }));
  actors.push(makeNpc(nextActorId++, rng, 33 * TILE_SIZE, 44 * TILE_SIZE, 'medic', 'medic', { buildingId: 4 }));

  // Patrol cops
  const copSpots: Array<[number, number]> = [
    [56, 66], [64, 51], [44, 51], [34, 79], [76, 51],
  ];
  for (const [cx, cy] of copSpots) {
    actors.push(makeNpc(nextActorId++, rng, cx * TILE_SIZE, cy * TILE_SIZE, 'cop', 'cop'));
  }

  // Gang members in slums & industrial
  const gangSpots: Array<[number, number]> = [
    [16, 62], [17, 70], [34, 82], [44, 82], [38, 96], [92, 68], [94, 88],
  ];
  for (const [gx, gy] of gangSpots) {
    actors.push(makeNpc(nextActorId++, rng, gx * TILE_SIZE, gy * TILE_SIZE, 'gang', 'gang', { personality: 'brave' }));
  }

  // Ambient living citizens, workers, medics, rich folks across all districts
  let count = actors.length;
  while (count < 46) {
    const tx = rng.int(6, WORLD_W - 7);
    const ty = rng.int(6, 112);
    const t = tiles[ty][tx];
    if (t.solid || t.buildingId || isRoadTile(tx, ty)) continue;
    let role: NpcRole = 'citizen';
    let faction: Faction = 'citizen';
    let isRich = false;
    if (t.district === 'rich_hills') {
      role = 'rich';
      isRich = true;
    } else if (t.district === 'industrial') {
      role = 'worker';
    } else if (rng.next() < 0.08) {
      role = 'medic';
      faction = 'medic';
    }
    actors.push(
      makeNpc(nextActorId++, rng, tx * TILE_SIZE + 16, ty * TILE_SIZE + 16, faction, role, {
        isRich,
      })
    );
    count++;
  }

  // 10. Starter pickups scattered nearby for immediate gratification
  const pickupDrops: Array<[number, number, Pickup['kind'], number]> = [
    [47, 46, 'cash', 35],
    [52, 46, 'scrap', 6],
    [45, 49, 'soda', 1],
    [35, 31, 'ammo', 16],
    [90, 62, 'scrap', 10],
    [11, 61, 'cash', 40],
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
