import {
  COUNTRIES,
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
  CountryId,
  DistrictType,
  Faction,
  GroundType,
  NpcRole,
  Pickup,
  PropType,
  RoofStyle,
  Station,
  StationType,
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

export const H_ROADS = [34, 78, 124];
export const V_ROADS = [40, 106, 170];
export const RAIL_H_Y = 135;
export const RAIL_V_X = 174;

function districtAt(tx: number, ty: number): DistrictType {
  if (tx >= 146 && ty >= 122) return 'port';
  if (ty >= 146) return 'beach';
  if (tx < 39 && ty < 48) return 'forest';
  if (tx < 39 && ty >= 48 && ty < 104) return 'rich_hills';
  if (tx < 64 && ty >= 104) return 'industrial';
  if (tx >= 41 && tx < 96 && ty < 34) return 'central_park';
  if (tx >= 96 && tx < 148 && ty < 34) return 'military';
  if (tx >= 148 && ty < 46) return 'suburbs';
  if (tx >= 172 && ty >= 46 && ty < 122) return 'airport';
  if (tx >= 64 && tx < 146 && ty >= 122) return 'slums';
  if (tx >= 108 && tx <= 129 && ty >= 40 && ty <= 55) return 'city_hall';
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

export function isRoadTile(tx: number, ty: number): boolean {
  const onH = H_ROADS.some((r) => ty >= r - 1 && ty <= r + 1);
  const onV = V_ROADS.some((r) => tx >= r - 1 && tx <= r + 1);
  return onH || onV;
}

function isProtectedCorridor(tx: number, ty: number): boolean {
  if (isRoadTile(tx, ty)) return true;
  if (ty >= RAIL_H_Y - 1 && ty <= RAIL_H_Y + 1 && tx >= 8 && tx <= RAIL_V_X + 1) return true;
  if (tx >= RAIL_V_X - 1 && tx <= RAIL_V_X + 1 && ty >= 40 && ty <= RAIL_H_Y + 1) return true;
  if (tx >= 175 && ty >= 73 && ty <= 83) return true; // Airport runway corridor
  return false;
}

function makeNpc(
  id: number,
  rng: SeededRng,
  country: CountryId,
  x: number,
  y: number,
  faction: Faction,
  role: NpcRole,
  opts: Partial<Actor> = {}
): Actor {
  const cfg = COUNTRIES[country];
  const skinPalette = cfg.skinTones;
  const citizenShirts = ['#4f7cac', '#6c9a8b', '#c97b63', '#8d6e63', '#9aa5b1', '#c7a252', '#7e57c2', '#0284c7'];
  const hairPalette = ['#1a1614', '#2b1e14', '#3b281c', '#18181b', '#6b7280'];
  const personalities: Actor['personality'][] = ['brave', 'coward', 'greedy', 'friendly', 'grumpy'];

  let shirt = rng.pick(citizenShirts);
  let hat = '';
  let maxHp = 65;
  let speed = 94;
  let weapon: Actor['weapon'] = 'fists';
  const hostile = false;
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
    shirt = country === 'japan' ? '#1e293b' : country === 'china' ? '#991b1b' : '#b91c1c';
    hat = '#450a0a';
    maxHp = 88;
    speed = 108;
    weapon = country === 'japan' && rng.next() < 0.45 ? 'katana' : rng.next() < 0.4 ? 'pipe' : rng.next() < 0.72 ? 'pistol' : 'smg';
  } else if (role === 'guard') {
    shirt = '#334155';
    hat = '#0f172a';
    maxHp = 125;
    speed = 108;
    weapon = rng.next() < 0.5 ? 'shotgun' : 'pistol';
    armor = 35;
  } else if (role === 'mayor') {
    shirt = '#7c2d12';
    hat = '#facc15';
    maxHp = 540;
    speed = 106;
    weapon = 'shotgun';
    armor = 140;
  } else if (role === 'medic') {
    shirt = '#e2e8f0';
    hat = '#dc2626';
    maxHp = 80;
    speed = 108;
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
    maxHp = 95;
    speed = 82;
    weapon = 'shotgun';
  } else if (role === 'travel_agent') {
    shirt = '#1d4ed8';
    hat = '#0f172a';
    maxHp = 100;
    speed = 80;
    weapon = 'pistol';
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
    workX: x + (role === 'shopkeeper' || role === 'travel_agent' ? 0 : rng.range(-300, 300)),
    workY: y + (role === 'shopkeeper' || role === 'travel_agent' ? 0 : rng.range(-300, 300)),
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
  shop?: {
    type: StationType;
    label: string;
    shortIcon: string;
    color: string;
    npcName: string;
    role: NpcRole;
  };
}

function carveBuilding(
  id: number,
  tiles: Tile[][],
  rng: SeededRng,
  spec: BuildingSpec,
  occupied: boolean[][]
): { building: BuildingDef; shopAnchor?: { x: number; y: number } } {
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
      occupied[y][x] = true;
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

  // Guarantee exterior doorway clearance (never block entry!)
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

  // Helper to carve multi-room interior partitions matching cutaway style!
  const addRoomDividerV = (xDiv: number, yStart: number, yEnd: number, doorY: number, bathRight = false) => {
    if (xDiv <= ix0 + 1 || xDiv >= ix1 - 1) return;
    for (let y = yStart; y <= yEnd; y++) {
      if (y === doorY) {
        setProp(tiles, xDiv, y, 'door');
      } else {
        setProp(tiles, xDiv, y, 'interior_wall');
      }
    }
    if (bathRight) {
      for (let y = yStart; y <= yEnd; y++) {
        for (let x = xDiv + 1; x <= ix1; x++) {
          tiles[y][x].ground = 'floor_bath';
        }
      }
    }
  };

  let shopAnchor: { x: number; y: number } | undefined;
  const midX = Math.floor((ix0 + ix1) / 2);

  if (spec.kind === 'house' || spec.kind === 'slum_shack') {
    if (tw >= 10 && th >= 7) {
      const splitX = ix0 + Math.floor((ix1 - ix0) * 0.52);
      addRoomDividerV(splitX, iy0, iy0 + 3, iy0 + 2, spec.kind === 'house');
      for (let y = iy0; y <= iy0 + 3; y++) {
        for (let x = ix0; x < splitX; x++) tiles[y][x].ground = 'floor_carpet';
      }
      tryPlace(ix0, iy0, 'bed');
      tryPlace(ix0 + 1, iy0, 'wardrobe');
      tryPlace(ix1, iy0, 'toilet');
      tryPlace(ix0, iy1, 'sofa');
      tryPlace(ix0 + 1, iy1, 'rug');
      tryPlace(ix0 + 2, iy1, 'tv_stand');
      tryPlace(ix1, iy1, 'potted_plant');
      tryPlace(ix1 - 1, iy1, 'table');
      if (spec.kind === 'house' && rng.next() < 0.72) tryPlace(ix1 - 1, iy0 + 1, 'safe');
    } else {
      tryPlace(ix0, iy0, 'bed');
      tryPlace(ix0 + 1, iy0, 'wardrobe');
      tryPlace(ix1, iy0, spec.kind === 'house' ? 'desk' : 'crate');
      tryPlace(ix0, iy1, 'sofa');
      tryPlace(ix0 + 1, iy1, 'rug');
      tryPlace(ix1, iy1, spec.kind === 'house' ? 'potted_plant' : 'trashcan');
    }
    if (spec.shop) {
      tryPlace(midX, iy0 + 2, 'counter');
      shopAnchor = { x: midX * TILE_SIZE + 16, y: (iy0 + 1) * TILE_SIZE + 16 };
    }
  } else if (spec.kind === 'shop') {
    // Back storage room + main retail floor with counter!
    if (th >= 7 && tw >= 10) {
      const splitX = ix1 - 2;
      addRoomDividerV(splitX, iy0, iy0 + 2, iy0 + 1, false);
      tryPlace(ix1, iy0, 'safe');
      tryPlace(ix1 - 1, iy0, 'shelf');
    }
    for (let x = ix0 + 1; x <= Math.min(ix1 - 2, ix0 + 4); x++) {
      if (x !== doorTx) tryPlace(x, iy0 + 2, 'counter');
    }
    tryPlace(ix0, iy0, 'shelf');
    tryPlace(ix0 + 1, iy0, 'shelf');
    tryPlace(ix0, iy1, 'vending');
    tryPlace(ix1, iy1, 'potted_plant');
    shopAnchor = { x: (ix0 + 2) * TILE_SIZE + 16, y: (iy0 + 1) * TILE_SIZE + 16 };
  } else if (spec.kind === 'diner') {
    for (let x = ix0 + 1; x <= ix1 - 1; x++) tryPlace(x, iy0 + 2, 'counter');
    tryPlace(ix0 + 1, iy1, 'table');
    tryPlace(ix1 - 1, iy1, 'table');
    tryPlace(ix0, iy0, 'shelf');
    tryPlace(ix1, iy0, 'potted_plant');
    tryPlace(ix0, iy1, 'vending');
    shopAnchor = { x: midX * TILE_SIZE + 16, y: (iy0 + 1) * TILE_SIZE + 16 };
  } else if (spec.kind === 'clinic') {
    const splitX = ix0 + Math.floor((ix1 - ix0) * 0.55);
    addRoomDividerV(splitX, iy0, iy1 - 2, iy0 + 2, true);
    tryPlace(ix1, iy0, 'bed');
    tryPlace(ix1, iy0 + 2, 'bed');
    tryPlace(ix0 + 1, iy0 + 2, 'counter');
    tryPlace(ix0, iy0, 'shelf');
    tryPlace(ix0, iy1, 'potted_plant');
    tryPlace(ix1 - 1, iy1, 'safe');
    shopAnchor = { x: (ix0 + 1) * TILE_SIZE + 16, y: (iy0 + 1) * TILE_SIZE + 16 };
  } else if (spec.kind === 'bank') {
    // Vault back room + teller counter row
    for (let x = ix0; x <= ix1; x++) {
      if (Math.abs(x - doorTx) > 1) tryPlace(x, iy0 + 3, 'counter');
    }
    tryPlace(ix0, iy0, 'safe');
    tryPlace(ix0 + 1, iy0, 'safe');
    tryPlace(ix0 + 2, iy0, 'safe');
    tryPlace(ix1, iy0, 'desk');
    tryPlace(ix1, iy1, 'potted_plant');
    tryPlace(ix0, iy1, 'atm');
    tryPlace(ix0 + 1, iy1, 'atm');
    shopAnchor = { x: midX * TILE_SIZE + 16, y: (iy0 + 2) * TILE_SIZE + 16 };
  } else if (spec.kind === 'gym') {
    tryPlace(ix0 + 1, iy0 + 2, 'punching_bag');
    tryPlace(ix1 - 1, iy0 + 2, 'punching_bag');
    tryPlace(ix0 + 2, iy0 + 1, 'counter');
    tryPlace(ix0, iy1, 'bench');
    tryPlace(ix1, iy0, 'wardrobe');
    tryPlace(ix1, iy1, 'vending');
    tryPlace(midX, iy1 - 1, 'rug');
    shopAnchor = { x: (ix0 + 2) * TILE_SIZE + 16, y: iy0 * TILE_SIZE + 16 };
  } else if (spec.kind === 'police') {
    const splitX = ix1 - 3;
    addRoomDividerV(splitX, iy0, iy0 + 3, iy0 + 2, false);
    for (let y = iy0; y <= iy0 + 3; y++) {
      for (let x = splitX + 1; x <= ix1; x++) tiles[y][x].ground = 'floor_concrete';
    }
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
    tryPlace(ix0 + 3, iy0 + 2, 'counter');
    if (spec.shop) {
      shopAnchor = { x: (ix0 + 3) * TILE_SIZE + 16, y: (iy0 + 1) * TILE_SIZE + 16 };
    }
  } else if (spec.kind === 'city_hall') {
    for (let y = iy0 + 1; y <= iy1 - 1; y++) {
      for (let x = ix0 + 3; x <= ix1 - 3; x++) {
        tiles[y][x].ground = 'floor_carpet';
      }
    }
    tryPlace(midX, iy0 + 2, 'desk');
    tryPlace(ix0, iy0, 'safe');
    tryPlace(ix1, iy0, 'safe');
    tryPlace(ix0 + 1, iy0, 'shelf');
    tryPlace(ix1 - 1, iy0, 'shelf');
    tryPlace(ix0 + 1, iy1, 'statue');
    tryPlace(ix1 - 1, iy1, 'statue');
    tryPlace(ix0 + 2, iy1 - 2, 'sofa');
    tryPlace(ix1 - 2, iy1 - 2, 'sofa');
    tryPlace(ix0, iy0 + 3, 'potted_plant');
    tryPlace(ix1, iy0 + 3, 'potted_plant');
  }

  return {
    building: {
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
    },
    shopAnchor,
  };
}

export function generateWorld(seed: number, country: CountryId = 'thailand'): GeneratedWorld {
  const cfg = COUNTRIES[country];
  const rng = new SeededRng((seed + cfg.seedOffset * 7919) >>> 0);
  const tiles: Tile[][] = [];
  const occupied: boolean[][] = Array.from({ length: WORLD_H }, () => Array(WORLD_W).fill(false));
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

  // 1. Base terrain tailored cleanly to country & 12 regions (224 × 168)
  for (let ty = 0; ty < WORLD_H; ty++) {
    const row: Tile[] = [];
    for (let tx = 0; tx < WORLD_W; tx++) {
      const d = districtAt(tx, ty);
      let ground: GroundType = 'grass';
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
        ground = rng.next() < 0.52 ? 'dirt' : 'cobble';
      } else if (d === 'rich_hills') {
        const westCurve = Math.round(Math.sin(ty * 0.12) * 1.8);
        ground = tx <= 5 + westCurve ? 'water' : tx <= 10 + westCurve ? 'sand' : rng.next() < 0.28 ? 'grass_flower' : 'grass';
      } else if (d === 'central_park' || d === 'suburbs' || d === 'forest') {
        ground = rng.next() < 0.22 ? 'grass_flower' : 'grass';
      }
      const tile = makeTile(ground, d, rng.int(0, 3));
      if (ground === 'water') tile.solid = true;
      row.push(tile);
    }
    tiles.push(row);
  }

  // 2. Natural landmarks + canals + airport + railway + port
  // 2a. Central Park Lake + Winding Cobble Trails + Gazebo Deck
  for (let ty = 10; ty <= 23; ty++) {
    for (let tx = 55; tx <= 79; tx++) {
      const dx = (tx - 67) / 12;
      const dy = (ty - 16.5) / 6.5;
      if (dx * dx + dy * dy <= 1.0) {
        tiles[ty][tx].ground = 'water';
        tiles[ty][tx].solid = true;
        occupied[ty][tx] = true;
      } else if (dx * dx + dy * dy <= 1.32) {
        tiles[ty][tx].ground = 'sand';
      }
    }
  }
  fillGround(tiles, 65, 22, 69, 28, 'wood_dock');
  fillGround(tiles, 44, 28, 92, 29, 'cobble');
  fillGround(tiles, 44, 6, 46, 29, 'cobble');
  fillGround(tiles, 88, 6, 90, 29, 'cobble');

  // 2b. Wilderness winding dirt trail + scenic forest pond
  for (let i = 0; i < 36; i++) {
    const wx = 5 + Math.floor(i * 0.85);
    const wy = 9 + Math.floor(Math.sin(i * 0.24) * 5 + i * 0.8);
    fillGround(tiles, wx, wy, wx + 1, wy + 1, 'dirt');
  }
  for (let ty = 14; ty <= 20; ty++) {
    for (let tx = 22; tx <= 30; tx++) {
      const dx = (tx - 26) / 4;
      const dy = (ty - 17) / 3;
      if (dx * dx + dy * dy <= 1.0) {
        tiles[ty][tx].ground = 'water';
        tiles[ty][tx].solid = true;
        occupied[ty][tx] = true;
      } else if (dx * dx + dy * dy <= 1.35) {
        tiles[ty][tx].ground = 'sand';
      }
    }
  }

  // 2c. Luxury Heights pools, tennis court, coastal piers & anchored yachts
  fillGround(tiles, 15, 55, 22, 59, 'pool_water');
  fillGround(tiles, 15, 79, 22, 83, 'pool_water');
  fillGround(tiles, 15, 90, 24, 97, 'tennis');
  fillGround(tiles, 2, 62, 12, 64, 'wood_dock');
  fillGround(tiles, 2, 86, 12, 88, 'wood_dock');
  setProp(tiles, 3, 59, 'yacht');
  setProp(tiles, 3, 83, 'yacht');

  // 2d. Thailand floating canal / scenic canal moat with wide bridges
  for (let tx = 41; tx <= 169; tx++) {
    if (tx < 102 || tx > 110) {
      fillGround(tiles, tx, 38, tx, 38, 'water');
      fillGround(tiles, tx, 120, tx, 120, 'water');
    }
  }

  // 2e. International Airport Runway & Apron
  fillGround(tiles, 178, 50, 218, 114, 'floor_concrete');
  for (let tx = 176; tx <= 219; tx++) {
    tiles[76][tx].ground = 'runway_h';
    tiles[77][tx].ground = tx % 5 === 0 ? 'runway_h' : 'runway_mark';
    tiles[78][tx].ground = 'runway_h';
    tiles[79][tx].ground = 'runway_h';
    tiles[80][tx].ground = tx % 5 === 0 ? 'runway_h' : 'runway_mark';
    tiles[81][tx].ground = 'runway_h';
  }

  // Railway tracks (strictly clear of all buildings!)
  for (let ty = 42; ty <= RAIL_H_Y; ty++) {
    tiles[ty][RAIL_V_X].ground = 'rail_v';
  }
  for (let tx = 12; tx <= RAIL_V_X; tx++) {
    tiles[RAIL_H_Y][tx].ground = 'rail_h';
  }

  // 2f. Port Cargo Piers
  fillGround(tiles, 146, 142, 223, 167, 'water');
  fillGround(tiles, 150, 126, 170, 158, 'floor_concrete');
  fillGround(tiles, 178, 126, 198, 158, 'floor_concrete');
  fillGround(tiles, 206, 126, 219, 157, 'floor_concrete');
  fillGround(tiles, 170, 139, 178, 141, 'wood_dock');
  fillGround(tiles, 198, 139, 206, 141, 'wood_dock');
  setProp(tiles, 174, 152, 'yacht');
  setProp(tiles, 202, 151, 'yacht');

  // Bayshore Boardwalk
  fillGround(tiles, 48, 143, 144, 145, 'wood_dock');

  // 3. Roads + Sidewalks + Bridges (marked protected before building placement!)
  for (let ty = 0; ty < 146; ty++) {
    for (let tx = 0; tx < WORLD_W; tx++) {
      const onH = H_ROADS.some((r) => ty >= r - 1 && ty <= r + 1);
      const onV = V_ROADS.some((r) => tx >= r - 1 && tx <= r + 1);
      const isRingH = (ty >= 33 && ty <= 35) || (ty >= 123 && ty <= 125);
      const isRingV = (tx >= 39 && tx <= 41) || (tx >= 169 && tx <= 171);

      if (tx >= 175 && ty >= 75 && ty <= 82) continue;
      if (tx >= 148 && ty >= 126) continue;

      const wasWater = tiles[ty][tx].ground === 'water';

      if (onH && onV) {
        tiles[ty][tx].ground = isRingH || isRingV ? 'highway_x' : 'road_x';
        tiles[ty][tx].solid = false;
        occupied[ty][tx] = true;
      } else if (onH) {
        tiles[ty][tx].ground = wasWater ? 'bridge' : isRingH ? 'highway_h' : 'road_h';
        tiles[ty][tx].solid = false;
        occupied[ty][tx] = true;
      } else if (onV) {
        tiles[ty][tx].ground = wasWater ? 'bridge' : isRingV ? 'highway_v' : 'road_v';
        tiles[ty][tx].solid = false;
        occupied[ty][tx] = true;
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

  // Downtown Central Fountain Plaza (clear around intersection 106,78!)
  fillGround(tiles, 92, 66, 120, 90, 'cobble');
  for (let tx = 92; tx <= 120; tx++) {
    tiles[77][tx].ground = 'road_h';
    tiles[78][tx].ground = 'road_h';
    tiles[79][tx].ground = 'road_h';
  }
  for (let ty = 66; ty <= 90; ty++) {
    tiles[ty][105].ground = 'road_v';
    tiles[ty][106].ground = 'road_v';
    tiles[ty][107].ground = 'road_v';
  }
  fillGround(tiles, 104, 76, 108, 80, 'road_x');
  setProp(tiles, 97, 70, 'fountain');
  setProp(tiles, 114, 70, 'fountain');
  setProp(tiles, 97, 85, 'bush_flower');
  setProp(tiles, 114, 85, 'bush_flower');

  // 4. Perimeter hedges + Military Red Zone steel fence
  for (let tx = 0; tx < WORLD_W; tx++) {
    setProp(tiles, tx, 0, 'hedge');
    setProp(tiles, tx, 1, 'pine');
  }
  for (let ty = 0; ty < 146; ty++) {
    if (tiles[ty][0].ground !== 'water') setProp(tiles, 0, ty, 'wood_fence');
    if (tiles[ty][WORLD_W - 1].ground !== 'water') setProp(tiles, WORLD_W - 1, ty, 'wood_fence');
  }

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

  // 5. Country-Themed Cutaway 2.5D Buildings (44 Dense, Zero-Overlap Buildings!)
  const landmarkNames: Record<CountryId, { hall: string; hallSign: string; hallRoof: RoofStyle; diner: string; dinerSign: string; club: string; roofAccent: string }> = {
    thailand: { hall: 'GRAND WAT PALACE', hallSign: 'WAT', hallRoof: 'temple', diner: 'BANGKOK STREET FOOD', dinerSign: 'SOMTAM', club: 'SIAM NIGHT CLUB', roofAccent: '#d97706' },
    japan: { hall: 'IMPERIAL KEEP', hallSign: 'CASTLE', hallRoof: 'pagoda', diner: 'ICHIRAN RAMEN', dinerSign: 'RAMEN', club: 'SHIBUYA IZAKAYA', roofAccent: '#db2777' },
    korea: { hall: 'GYEONGBOK HALL', hallSign: 'PALACE', hallRoof: 'pagoda', diner: 'SEOUL K-BBQ', dinerSign: 'K-BBQ', club: 'HONGDAE KARAOKE', roofAccent: '#2563eb' },
    china: { hall: 'DRAGON CITADEL', hallSign: 'PALACE', hallRoof: 'pagoda', diner: 'GOLDEN DUMPLING', dinerSign: 'DIMSUM', club: 'JADE TEA LOUNGE', roofAccent: '#dc2626' },
    india: { hall: 'MARBLE MAHAL', hallSign: 'MAHAL', hallRoof: 'dome', diner: 'MUMBAI SPICE KITCHEN', dinerSign: 'CURRY', club: 'BOLLYWOOD LOUNGE', roofAccent: '#ea580c' },
  };
  const lm = landmarkNames[country];

  const specs: BuildingSpec[] = [
    // --- DOWNTOWN CIVIC & COMMERCIAL NORTH BLOCK (y=41..54) ---
    {
      name: 'ARMORY GUN SHOP', kind: 'shop', tx: 46, ty: 42, tw: 12, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_wood', roofStyle: 'brick_flat', roofColor: '#7c2d12', wallColor: '#b8aea5',
      awningColor: '#dc2626', signText: 'GUNS', doorSide: 's', hasAcUnit: true, hasWaterTank: true, hasFireEscape: true,
      shop: { type: 'gun_shop', label: 'ARMORY GUNS', shortIcon: 'GUN', color: '#dc2626', npcName: 'ARMS DEALER', role: 'shopkeeper' },
    },
    {
      name: lm.diner, kind: 'diner', tx: 61, ty: 42, tw: 12, th: 8,
      wallProp: 'wood_wall', floorGround: 'floor_tile', roofStyle: 'concrete', roofColor: '#475569', wallColor: '#fef3c7',
      awningColor: '#f59e0b', signText: lm.dinerSign, doorSide: 's', hasAcUnit: true,
      shop: { type: 'diner', label: lm.diner, shortIcon: 'FOOD', color: '#f59e0b', npcName: 'CHEF', role: 'shopkeeper' },
    },
    {
      name: '7-MART CORNER', kind: 'shop', tx: 76, ty: 42, tw: 10, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_tile', roofStyle: 'concrete', roofColor: '#334155', wallColor: '#f8fafc',
      awningColor: '#16a34a', signText: 'MART', doorSide: 's', hasAcUnit: true,
      shop: { type: 'diner', label: '24H MART', shortIcon: 'MART', color: '#16a34a', npcName: 'CLERK', role: 'shopkeeper' },
    },
    {
      name: 'FIRST NATIONAL BANK', kind: 'bank', tx: 89, ty: 42, tw: 13, th: 10,
      wallProp: 'brick_wall', floorGround: 'floor_tile', roofStyle: 'skylight', roofColor: '#334155', wallColor: '#e7e5e4',
      awningColor: '#ca8a04', signText: 'BANK', doorSide: 's', hasAcUnit: true, hasWaterTank: true, hasFireEscape: true,
    },
    // City Landmark cleanly East of V_ROADS=106 so ZERO roads overlap!
    {
      name: lm.hall, kind: 'city_hall', tx: 110, ty: 41, tw: 18, th: 12,
      wallProp: 'brick_wall', floorGround: 'floor_tile', roofStyle: lm.hallRoof, roofColor: lm.roofAccent, wallColor: '#f8fafc',
      awningColor: lm.roofAccent, signText: lm.hallSign, doorSide: 's', hasAcUnit: true, hasWaterTank: true,
    },
    {
      name: 'PRECINCT POLICE HQ', kind: 'police', tx: 131, ty: 42, tw: 13, th: 10,
      wallProp: 'brick_wall', floorGround: 'floor_tile', roofStyle: 'concrete', roofColor: '#1e3a8a', wallColor: '#cbd5e1',
      awningColor: '#2563eb', signText: 'POLICE', doorSide: 's', hasAcUnit: true, hasWaterTank: true,
    },
    {
      name: 'METRO EMPORIUM', kind: 'house', tx: 147, ty: 42, tw: 15, th: 9,
      wallProp: 'brick_wall', floorGround: 'floor_wood', roofStyle: 'skylight', roofColor: '#475569', wallColor: '#e2e8f0',
      awningColor: '#8b5cf6', signText: 'MALL', doorSide: 's', hasAcUnit: true, hasFireEscape: true,
    },

    // --- DOWNTOWN SERVICE ROW (y=56..66) ---
    {
      name: 'MERCY CLINIC', kind: 'clinic', tx: 46, ty: 56, tw: 12, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_tile', roofStyle: 'concrete', roofColor: '#64748b', wallColor: '#f1f5f9',
      awningColor: '#10b981', signText: 'CLINIC', doorSide: 's', hasAcUnit: true, hasWaterTank: true,
      shop: { type: 'clinic', label: 'MERCY CLINIC', shortIcon: 'MED', color: '#10b981', npcName: 'DR. LIN', role: 'medic' },
    },
    {
      name: 'IRON GYM', kind: 'gym', tx: 61, ty: 56, tw: 12, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_concrete', roofStyle: 'brick_flat', roofColor: '#334155', wallColor: '#94a3b8',
      awningColor: '#0284c7', signText: 'GYM', doorSide: 's', hasAcUnit: true, hasGraffiti: true,
      shop: { type: 'gym', label: 'IRON GYM', shortIcon: 'GYM', color: '#0284c7', npcName: 'COACH MAX', role: 'shopkeeper' },
    },
    {
      name: 'CITY MOTEL', kind: 'house', tx: 76, ty: 56, tw: 12, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_wood', roofStyle: 'brick_flat', roofColor: '#9a3412', wallColor: '#fde68a',
      awningColor: '#f59e0b', signText: 'MOTEL', doorSide: 's', hasAcUnit: true, hasFireEscape: true,
      shop: { type: 'motel', label: 'CITY MOTEL', shortIcon: 'BED', color: '#f59e0b', npcName: 'FRONT DESK', role: 'shopkeeper' },
    },
    {
      name: 'BAYVIEW SAFEHOUSE', kind: 'house', tx: 131, ty: 56, tw: 13, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_wood', roofStyle: 'shingle', roofColor: '#0f766e', wallColor: '#f1f5f9',
      awningColor: '#10b981', signText: 'HOME', doorSide: 's', hasAcUnit: true,
      shop: { type: 'safehouse', label: 'SAFEHOUSE', shortIcon: 'HOME', color: '#10b981', npcName: 'BROKER', role: 'shopkeeper' },
    },
    {
      name: 'SUNRISE CONDOS', kind: 'house', tx: 147, ty: 56, tw: 14, th: 9,
      wallProp: 'brick_wall', floorGround: 'floor_wood', roofStyle: 'brick_flat', roofColor: '#5c4033', wallColor: '#d6c7b2',
      awningColor: '#b45309', doorSide: 's', hasClothesline: true, hasFireEscape: true,
    },

    // --- DOWNTOWN SOUTH BLOCK (y=83..115) ---
    {
      name: 'DOWNTOWN LOFTS', kind: 'house', tx: 46, ty: 84, tw: 12, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_wood', roofStyle: 'shingle', roofColor: '#6d4c41', wallColor: '#e5ddd5',
      awningColor: '#0f766e', doorSide: 'n', hasClothesline: true, hasAcUnit: true,
    },
    {
      name: lm.club, kind: 'shop', tx: 61, ty: 84, tw: 12, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_tile', roofStyle: 'brick_flat', roofColor: '#312e81', wallColor: '#cbd5e1',
      awningColor: '#ec4899', signText: 'CLUB', doorSide: 'n', hasAcUnit: true, hasFireEscape: true,
    },
    {
      name: 'NIGHT STREET BISTRO', kind: 'diner', tx: 76, ty: 84, tw: 11, th: 8,
      wallProp: 'wood_wall', floorGround: 'floor_tile', roofStyle: 'concrete', roofColor: '#475569', wallColor: '#fef3c7',
      awningColor: '#ea580c', signText: 'FOOD', doorSide: 'n', hasAcUnit: true,
    },
    {
      name: 'GRAND HOTEL TOWER', kind: 'house', tx: 125, ty: 84, tw: 14, th: 9,
      wallProp: 'brick_wall', floorGround: 'floor_carpet', roofStyle: 'skylight', roofColor: '#1e293b', wallColor: '#e5e7eb',
      awningColor: '#e11d48', signText: 'HOTEL', doorSide: 'n', hasAcUnit: true, hasWaterTank: true,
    },
    {
      name: 'BLACK MARKET PAWN', kind: 'shop', tx: 143, ty: 84, tw: 12, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_wood', roofStyle: 'tin', roofColor: '#44403c', wallColor: '#8d847c',
      awningColor: '#7e22ce', signText: 'BLACK', doorSide: 's', hasGraffiti: true, hasFireEscape: true,
      shop: { type: 'black_market', label: 'BLACK MARKET', shortIcon: 'BMKT', color: '#7e22ce', npcName: 'SHADOW', role: 'shopkeeper' },
    },
    {
      name: 'MIDTOWN CAFE', kind: 'diner', tx: 46, ty: 100, tw: 12, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_tile', roofStyle: 'concrete', roofColor: '#475569', wallColor: '#fde68a',
      awningColor: '#0ea5e9', signText: 'CAFE', doorSide: 'n', hasAcUnit: true,
    },
    {
      name: 'CORNER APARTMENTS', kind: 'house', tx: 62, ty: 100, tw: 14, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_wood', roofStyle: 'brick_flat', roofColor: '#7c2d12', wallColor: '#e2e8f0',
      doorSide: 'n', hasClothesline: true, hasWaterTank: true,
    },
    {
      name: 'METRO PHARMACY', kind: 'clinic', tx: 80, ty: 100, tw: 12, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_tile', roofStyle: 'concrete', roofColor: '#334155', wallColor: '#e2e8f0',
      awningColor: '#14b8a6', signText: 'MED', doorSide: 'n', hasAcUnit: true,
      shop: { type: 'clinic', label: 'PHARMACY', shortIcon: 'MED', color: '#14b8a6', npcName: 'PHARMACIST', role: 'medic' },
    },
    {
      name: 'SOUTHSIDE ARMORY', kind: 'shop', tx: 143, ty: 100, tw: 12, th: 8,
      wallProp: 'brick_wall', floorGround: 'floor_wood', roofStyle: 'brick_flat', roofColor: '#7f1d1d', wallColor: '#cbd5e1',
      awningColor: '#dc2626', signText: 'AMMO', doorSide: 'n', hasAcUnit: true,
      shop: { type: 'gun_shop', label: 'AMMO SHOP', shortIcon: 'GUN', color: '#dc2626', npcName: 'GUNSMITH', role: 'shopkeeper' },
    },

    // --- CENTRAL PARK PAVILION ---
    {
      name: 'PARK TEA HOUSE', kind: 'diner', tx: 49, ty: 8, tw: 9, th: 6,
      wallProp: 'wood_wall', floorGround: 'floor_wood', roofStyle: country === 'japan' || country === 'china' ? 'pagoda' : 'shingle',
      roofColor: '#92400e', wallColor: '#fef3c7', awningColor: '#16a34a', signText: 'TEA', doorSide: 's',
    },

    // --- MILITARY RED ZONE ---
    {
      name: 'RED ZONE HQ', kind: 'police', tx: 120, ty: 9, tw: 14, th: 9,
      wallProp: 'steel_wall', floorGround: 'floor_concrete', roofStyle: 'concrete', roofColor: '#3f4a3c', wallColor: '#787e6c',
      awningColor: '#b91c1c', signText: 'HQ', doorSide: 's', hasAcUnit: true, hasWaterTank: true,
    },
    {
      name: 'BARRACKS', kind: 'house', tx: 102, ty: 9, tw: 12, th: 7,
      wallProp: 'steel_wall', floorGround: 'floor_concrete', roofStyle: 'tin', roofColor: '#4d5d46', wallColor: '#94a3b8',
      signText: 'BASE', doorSide: 's',
    },

    // --- SUBURBIA (6 Complete Houses + Corner Shop!) ---
    { name: 'MAPLE VILLA 1', kind: 'house', tx: 152, ty: 8, tw: 11, th: 7, wallProp: 'wood_wall', floorGround: 'floor_wood', roofStyle: 'shingle', roofColor: '#7c2d12', wallColor: '#fef3c7', doorSide: 's', hasClothesline: true },
    { name: 'MAPLE VILLA 2', kind: 'house', tx: 168, ty: 8, tw: 11, th: 7, wallProp: 'wood_wall', floorGround: 'floor_wood', roofStyle: 'shingle', roofColor: '#1e3a8a', wallColor: '#f1f5f9', doorSide: 's' },
    { name: 'MAPLE VILLA 3', kind: 'house', tx: 184, ty: 8, tw: 11, th: 7, wallProp: 'wood_wall', floorGround: 'floor_wood', roofStyle: 'shingle', roofColor: '#3f6212', wallColor: '#ffedd5', doorSide: 's' },
    { name: 'MAPLE VILLA 4', kind: 'house', tx: 200, ty: 8, tw: 11, th: 7, wallProp: 'wood_wall', floorGround: 'floor_wood', roofStyle: 'shingle', roofColor: '#9a3412', wallColor: '#fef9c3', doorSide: 's' },
    { name: 'GARDEN HOUSE 5', kind: 'house', tx: 152, ty: 20, tw: 11, th: 7, wallProp: 'wood_wall', floorGround: 'floor_wood', roofStyle: 'shingle', roofColor: '#92400e', wallColor: '#fef9c3', doorSide: 's', hasClothesline: true },
    { name: 'GARDEN HOUSE 6', kind: 'house', tx: 176, ty: 20, tw: 11, th: 7, wallProp: 'brick_wall', floorGround: 'floor_wood', roofStyle: 'shingle', roofColor: '#0f766e', wallColor: '#f8fafc', doorSide: 's' },
    { name: 'SUBURB MART', kind: 'shop', tx: 196, ty: 20, tw: 11, th: 7, wallProp: 'brick_wall', floorGround: 'floor_tile', roofStyle: 'concrete', roofColor: '#475569', wallColor: '#f8fafc', awningColor: '#0ea5e9', signText: 'SHOP', doorSide: 's' },

    // --- LUXURY HEIGHTS ---
    { name: 'OCEAN VILLA', kind: 'house', tx: 15, ty: 49, tw: 14, th: 8, wallProp: 'brick_wall', floorGround: 'floor_carpet', roofStyle: 'shingle', roofColor: '#b45309', wallColor: '#f8fafc', awningColor: '#0f766e', doorSide: 'e', hasAcUnit: true },
    { name: 'GOLD MANOR', kind: 'house', tx: 15, ty: 68, tw: 14, th: 8, wallProp: 'brick_wall', floorGround: 'floor_tile', roofStyle: 'shingle', roofColor: '#334155', wallColor: '#fef3c7', awningColor: '#ca8a04', doorSide: 'e', hasAcUnit: true },

    // --- WILDERNESS ---
    { name: 'RANGER CABIN', kind: 'house', tx: 11, ty: 22, tw: 9, th: 6, wallProp: 'wood_wall', floorGround: 'floor_wood', roofStyle: 'shingle', roofColor: '#5d4037', wallColor: '#a17a5f', doorSide: 's', hasClothesline: true },
    { name: 'TIMBER LODGE', kind: 'house', tx: 10, ty: 34, tw: 10, th: 7, wallProp: 'wood_wall', floorGround: 'floor_wood', roofStyle: 'shingle', roofColor: '#7c2d12', wallColor: '#d6c7b2', doorSide: 'e' },

    // --- INTERNATIONAL AIRPORT (East, w/ Travel Flight Terminal!) ---
    {
      name: `${cfg.city} INTL TERMINAL`, kind: 'city_hall', tx: 178, ty: 48, tw: 18, th: 10,
      wallProp: 'steel_wall', floorGround: 'floor_tile', roofStyle: 'skylight', roofColor: '#0284c7', wallColor: '#f8fafc',
      awningColor: '#38bdf8', signText: 'AIRPORT', doorSide: 's', hasAcUnit: true,
      shop: { type: 'airport', label: 'WORLD FLIGHTS', shortIcon: 'FLY', color: '#38bdf8', npcName: 'SKYPASS GATE', role: 'travel_agent' },
    },
    {
      name: 'HANGAR ALPHA', kind: 'warehouse', tx: 200, ty: 48, tw: 16, th: 10,
      wallProp: 'steel_wall', floorGround: 'floor_concrete', roofStyle: 'tin', roofColor: '#475569', wallColor: '#94a3b8',
      signText: 'AIR', doorSide: 's', hasAcUnit: true,
    },
    {
      name: 'CONTROL TOWER', kind: 'police', tx: 206, ty: 61, tw: 9, th: 8,
      wallProp: 'steel_wall', floorGround: 'floor_tile', roofStyle: 'skylight', roofColor: '#0ea5e9', wallColor: '#e2e8f0',
      signText: 'ATC', doorSide: 'w', hasAcUnit: true,
    },
    {
      name: 'CARGO HANGAR B', kind: 'warehouse', tx: 184, ty: 94, tw: 16, th: 10,
      wallProp: 'steel_wall', floorGround: 'floor_concrete', roofStyle: 'tin', roofColor: '#334155', wallColor: '#64748b',
      signText: 'CARGO', doorSide: 'n', hasWaterTank: true,
    },

    // --- INDUSTRIAL IRONWORKS (strictly clear of RAIL_H_Y=135!) ---
    {
      name: 'FOUNDRY DEPOT', kind: 'warehouse', tx: 14, ty: 110, tw: 14, th: 8,
      wallProp: 'steel_wall', floorGround: 'floor_concrete', roofStyle: 'tin', roofColor: '#3f3f46', wallColor: '#71717a',
      signText: 'FORGE', doorSide: 'e', hasWaterTank: true, hasAcUnit: true,
    },
    {
      name: 'SCRAP WORKSHOP', kind: 'warehouse', tx: 12, ty: 138, tw: 13, th: 7,
      wallProp: 'brick_wall', floorGround: 'floor_concrete', roofStyle: 'tin', roofColor: '#52525b', wallColor: '#8d847c',
      signText: 'SCRAP', doorSide: 'n', hasGraffiti: true,
      shop: { type: 'scrap_yard', label: 'SCRAP SMITH', shortIcon: 'CRFT', color: '#475569', npcName: 'SMITH', role: 'shopkeeper' },
    },
    {
      name: 'POWER PLANT', kind: 'warehouse', tx: 34, ty: 138, tw: 13, th: 7,
      wallProp: 'steel_wall', floorGround: 'floor_concrete', roofStyle: 'tin', roofColor: '#44403c', wallColor: '#78716c',
      signText: 'POWER', doorSide: 'n', hasWaterTank: true, hasAcUnit: true,
    },

    // --- THE SLUMS & CHOP SHOP (clear of RAIL_H_Y=135!) ---
    { name: 'TIN ALLEY A', kind: 'slum_shack', tx: 68, ty: 127, tw: 10, th: 6, wallProp: 'wood_wall', floorGround: 'floor_wood', roofStyle: 'tin', roofColor: '#6b4f3a', wallColor: '#9c8370', doorSide: 'n', hasClothesline: true, hasGraffiti: true },
    {
      name: 'SLUM BODEGA', kind: 'shop', tx: 82, ty: 127, tw: 11, th: 6,
      wallProp: 'brick_wall', floorGround: 'floor_concrete', roofStyle: 'tin', roofColor: '#52525b', wallColor: '#a8a29e',
      awningColor: '#ea580c', signText: 'MART', doorSide: 'n', hasAcUnit: true, hasGraffiti: true,
      shop: { type: 'diner', label: 'ALLEY BODEGA', shortIcon: 'FOOD', color: '#ea580c', npcName: 'VENDOR', role: 'shopkeeper' },
    },
    {
      name: 'CHOP SHOP GARAGE', kind: 'warehouse', tx: 108, ty: 127, tw: 12, th: 6,
      wallProp: 'steel_wall', floorGround: 'floor_concrete', roofStyle: 'tin', roofColor: '#3f3f46', wallColor: '#64748b',
      signText: 'CHOP', doorSide: 'n', hasGraffiti: true, hasWaterTank: true,
      shop: { type: 'chop_shop', label: 'CHOP SHOP', shortIcon: 'CAR', color: '#ea580c', npcName: 'MECHANIC', role: 'shopkeeper' },
    },
    { name: 'RUST SHACK B', kind: 'slum_shack', tx: 125, ty: 127, tw: 10, th: 6, wallProp: 'wood_wall', floorGround: 'floor_concrete', roofStyle: 'tin', roofColor: '#57534e', wallColor: '#78716c', doorSide: 'n', hasClothesline: true, hasGraffiti: true },

    // --- BAYSHORE BEACHFRONT & PORT TRAVEL ---
    {
      name: 'BEACH MOTEL', kind: 'house', tx: 88, ty: 137, tw: 11, th: 5,
      wallProp: 'wood_wall', floorGround: 'floor_wood', roofStyle: 'tin', roofColor: '#0284c7', wallColor: '#fde68a',
      awningColor: '#ec4899', signText: 'MOTEL', doorSide: 'n',
      shop: { type: 'motel', label: 'BEACH MOTEL', shortIcon: 'BED', color: '#ec4899', npcName: 'CLERK', role: 'shopkeeper' },
    },
    {
      name: 'BOARDWALK SHACK', kind: 'diner', tx: 110, ty: 137, tw: 11, th: 5,
      wallProp: 'wood_wall', floorGround: 'floor_wood', roofStyle: 'tin', roofColor: '#0369a1', wallColor: '#fef3c7',
      awningColor: '#ef4444', signText: 'BEACH', doorSide: 'n',
    },
    {
      name: 'HARBOR CUSTOMS', kind: 'shop', tx: 152, ty: 126, tw: 11, th: 6,
      wallProp: 'steel_wall', floorGround: 'floor_concrete', roofStyle: 'tin', roofColor: '#0369a1', wallColor: '#cbd5e1',
      awningColor: '#38bdf8', signText: 'PORT', doorSide: 's',
      shop: { type: 'airport', label: 'SEA CHARTER', shortIcon: 'SHIP', color: '#0284c7', npcName: 'HARBOR CAPTAIN', role: 'travel_agent' },
    },
  ];

  const canPlace = (s: BuildingSpec): boolean => {
    for (let y = s.ty; y < s.ty + s.th; y++) {
      for (let x = s.tx; x < s.tx + s.tw; x++) {
        if (x < 2 || y < 2 || x >= WORLD_W - 2 || y >= WORLD_H - 2) return false;
        if (occupied[y][x] || isProtectedCorridor(x, y)) return false;
      }
    }
    return true;
  };

  for (const s of specs) {
    if (!canPlace(s)) continue;
    const { building, shopAnchor } = carveBuilding(nextBuildingId++, tiles, rng, s, occupied);
    buildings.push(building);

    // Populate metadata station ONLY for radar/GPS pinning (not drawn as floor boxes!) + real NPC shopkeeper inside!
    if (s.shop && shopAnchor) {
      stations.push({
        id: nextStationId++,
        type: s.shop.type,
        label: s.shop.label,
        shortIcon: s.shop.shortIcon,
        color: s.shop.color,
        x: shopAnchor.x,
        y: shopAnchor.y,
        width: 44,
        height: 32,
      });
      const npcFaction: Faction = s.shop.role === 'medic' ? 'medic' : 'shopkeeper';
      actors.push(
        makeNpc(nextActorId++, rng, country, shopAnchor.x, shopAnchor.y, npcFaction, s.shop.role, {
          name: s.shop.npcName,
          buildingId: building.id,
          shopType: s.shop.type,
          shopLabel: s.shop.label,
          isTravelAgent: s.shop.type === 'airport',
        })
      );
    }
  }

  // Register Work Board metadata for GPS pin (using physical board prop in Plaza!)
  stations.push({
    id: nextStationId++,
    type: 'work_board',
    label: 'JOB BOARD',
    shortIcon: 'JOBS',
    color: '#eab308',
    x: 99 * TILE_SIZE + 16,
    y: 72 * TILE_SIZE + 16,
    width: 40,
    height: 32,
  });

  // 6. Port Shipping Containers & Cranes
  const portContainers: Array<[number, number, PropType]> = [
    [154, 134, 'container_red'], [158, 134, 'container_blue'], [162, 134, 'container_yellow'],
    [154, 138, 'container_green'], [158, 138, 'container_red'], [162, 138, 'container_blue'],
    [154, 143, 'container_yellow'], [160, 143, 'container_green'],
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
  setProp(tiles, 182, 106, 'fuel_tank');
  setProp(tiles, 186, 106, 'fuel_tank');

  // 7. Street furniture & Country Signature Props (tight urban density, clear doorways & roads!)
  const isNearBuildingDoor = (tx: number, ty: number) =>
    buildings.some((b) => Math.abs(b.doorTx - tx) <= 1 && Math.abs(b.doorTy - ty) <= 2);

  for (const r of H_ROADS) {
    for (let tx = 6; tx < WORLD_W - 6; tx += 7) {
      for (const side of [r - 2, r + 2]) {
        if (side < 2 || side >= 145 || isProtectedCorridor(tx, side) || isNearBuildingDoor(tx, side)) continue;
        const t = tiles[side]?.[tx];
        if (!t || t.buildingId || t.prop !== 'none' || t.ground === 'water' || t.ground === 'runway_h') continue;
        const roll = rng.next();
        if (roll < 0.22) setProp(tiles, tx, side, 'street_lamp');
        else if (roll < 0.34) setProp(tiles, tx, side, country === 'thailand' ? 'utility_pole' : 'vending');
        else if (roll < 0.44) setProp(tiles, tx, side, 'hydrant');
        else if (roll < 0.54) setProp(tiles, tx, side, 'trashcan');
        else if (roll < 0.63 && t.district !== 'rich_hills') setProp(tiles, tx, side, 'dumpster');
        else if (roll < 0.72) setProp(tiles, tx, side, 'bench');
        else if (roll < 0.79) setProp(tiles, tx, side, 'planter_box');
        else if (roll < 0.87 && t.district === 'downtown') setProp(tiles, tx, side, 'bus_stop');
        else if (roll < 0.93) {
          setProp(
            tiles,
            tx,
            side,
            country === 'china' ? 'red_lantern' : country === 'thailand' ? 'spirit_house' : country === 'korea' ? 'neon_sign' : country === 'india' ? 'market_stall' : 'vending'
          );
        }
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

  // Country landmarks in Plaza, Markets & Parks
  const countryLandmarks: Array<[number, number, PropType]> =
    country === 'japan'
      ? [[67, 29, 'torii_gate'], [102, 68, 'torii_gate'], [64, 52, 'vending'], [75, 52, 'vending'], [95, 68, 'sakura'], [117, 68, 'sakura']]
      : country === 'thailand'
        ? [[102, 68, 'spirit_house'], [110, 68, 'spirit_house'], [66, 82, 'market_stall'], [74, 82, 'market_stall'], [84, 134, 'market_stall'], [120, 134, 'market_stall']]
        : country === 'china'
          ? [[102, 68, 'red_lantern'], [110, 68, 'red_lantern'], [114, 54, 'red_lantern'], [124, 54, 'red_lantern'], [66, 82, 'red_lantern'], [95, 84, 'bamboo']]
          : country === 'korea'
            ? [[102, 68, 'neon_sign'], [110, 68, 'neon_sign'], [60, 82, 'neon_sign'], [72, 82, 'vending'], [95, 68, 'ginkgo'], [117, 68, 'ginkgo']]
            : [[102, 68, 'market_stall'], [110, 68, 'market_stall'], [74, 134, 'market_stall'], [94, 134, 'market_stall'], [95, 68, 'banyan'], [117, 68, 'palm']];

  const extras: Array<[number, number, PropType]> = [
    ...countryLandmarks,
    [88, 53, 'atm'], [103, 53, 'atm'], [74, 51, 'vending'], [129, 53, 'statue'], [109, 54, 'statue'],
    [144, 66, 'vending'], [99, 70, 'bench'], [112, 70, 'bench'],
    [54, 82, 'dumpster'], [70, 82, 'dumpster'], [80, 133, 'dumpster'], [96, 133, 'dumpster'],
    [26, 122, 'barrel_explosive'], [28, 122, 'barrel_explosive'], [28, 124, 'generator'],
    [16, 30, 'campfire'], [84, 148, 'campfire'], [104, 148, 'campfire'],
    [64, 28, 'bench'], [70, 28, 'bench'], [50, 16, 'bush_flower'], [84, 16, 'bush_flower'],
    [152, 17, 'mailbox'], [168, 17, 'mailbox'], [184, 17, 'mailbox'], [200, 17, 'mailbox'],
    [8, 14, 'log'], [24, 12, 'log'], [32, 24, 'dead_tree'],
  ];
  for (const [x, y, p] of extras) {
    const t = tiles[y]?.[x];
    if (t && !t.buildingId && t.prop === 'none' && t.ground !== 'water' && !isProtectedCorridor(x, y) && !isNearBuildingDoor(x, y)) {
      setProp(tiles, x, y, p);
    }
  }

  // 8. Rich Country-Specific Biome Scatter & Market Fill (zero barren emptiness!)
  for (let ty = 3; ty < 152; ty++) {
    for (let tx = 3; tx < WORLD_W - 3; tx++) {
      const t = tiles[ty][tx];
      if (
        t.buildingId ||
        t.prop !== 'none' ||
        isProtectedCorridor(tx, ty) ||
        isNearBuildingDoor(tx, ty) ||
        t.ground === 'water' ||
        t.ground === 'bridge' ||
        t.ground === 'pool_water' ||
        t.ground === 'tennis' ||
        t.ground === 'wood_dock'
      ) {
        continue;
      }
      if (t.ground === 'sand') {
        if (rng.next() < 0.055) setProp(tiles, tx, ty, 'palm');
        else if (rng.next() < 0.015) setProp(tiles, tx, ty, 'rock');
        continue;
      }
      if (t.district === 'forest') {
        const r = rng.next();
        if (r < 0.2) {
          const p = rng.next();
          setProp(tiles, tx, ty, p < 0.35 ? cfg.treePrimary : p < 0.62 ? 'pine' : p < 0.82 ? 'tree' : 'birch');
        } else if (r < 0.23) setProp(tiles, tx, ty, 'rock');
        else if (r < 0.25) setProp(tiles, tx, ty, 'bush_flower');
      } else if (t.district === 'central_park') {
        const r = rng.next();
        if (r < 0.11) {
          setProp(tiles, tx, ty, rng.next() < 0.6 ? cfg.treePark : cfg.treePrimary);
        } else if (r < 0.16) setProp(tiles, tx, ty, 'bush_flower');
      } else if (t.district === 'rich_hills') {
        const r = rng.next();
        if (r < 0.06) setProp(tiles, tx, ty, cfg.treePrimary);
        else if (r < 0.10) setProp(tiles, tx, ty, 'bush_flower');
        else if (r < 0.13) setProp(tiles, tx, ty, 'hedge');
      } else if (t.district === 'suburbs') {
        const r = rng.next();
        if (r < 0.075) setProp(tiles, tx, ty, rng.next() < 0.55 ? cfg.treePrimary : 'birch');
        else if (r < 0.11) setProp(tiles, tx, ty, 'bush_flower');
      } else if (t.district === 'industrial') {
        const r = rng.next();
        if (r < 0.03) setProp(tiles, tx, ty, 'crate');
        else if (r < 0.045) setProp(tiles, tx, ty, 'barrel_explosive');
        else if (r < 0.055) setProp(tiles, tx, ty, 'jersey_barrier');
      } else if (t.district === 'slums') {
        const r = rng.next();
        if (r < 0.024) setProp(tiles, tx, ty, 'market_stall');
        else if (r < 0.042) setProp(tiles, tx, ty, 'crate');
        else if (r < 0.052) setProp(tiles, tx, ty, 'dumpster');
      } else if (t.district === 'downtown') {
        const r = rng.next();
        if (r < 0.014) setProp(tiles, tx, ty, 'planter_box');
        else if (r < 0.022) setProp(tiles, tx, ty, 'trashcan');
      }
    }
  }

  // Clear player spawn hub cleanly in Plaza
  const spawnTx = 102;
  const spawnTy = 72;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const t = tiles[spawnTy + dy]?.[spawnTx + dx];
      if (t && !t.buildingId && t.ground !== 'water') clearProp(tiles, spawnTx + dx, spawnTy + dy);
    }
  }
  const playerSpawn = { x: spawnTx * TILE_SIZE + 16, y: spawnTy * TILE_SIZE + 16 };
  setProp(tiles, 99, 72, 'work_board'); // Physical Contract Notice Board right beside Plaza spawn!

  // 9. Country-Flavored Vehicle Fleet (including Tuk-Tuk & City Buses!)
  const spawnVehicle = (
    type: VehicleType,
    tx: number,
    ty: number,
    axis: 'h' | 'v',
    dir: 1 | -1,
    aiDriver: boolean
  ) => {
    const spec = VEHICLE_SPECS[type];
    let col = rng.pick(spec.colors);
    if (type === 'taxi') col = cfg.taxiColor;
    else if (type === 'bus') col = cfg.busColor;
    vehicles.push({
      id: nextVehicleId++,
      type,
      x: tx * TILE_SIZE + 16,
      y: ty * TILE_SIZE + 16,
      angle: axis === 'h' ? (dir === 1 ? 0 : Math.PI) : dir === 1 ? Math.PI / 2 : -Math.PI / 2,
      steerAngle: 0,
      speed: aiDriver ? spec.maxSpeed * 0.3 : 0,
      maxSpeed: spec.maxSpeed,
      accel: spec.accel,
      turnRate: spec.turnRate,
      width: spec.width,
      length: spec.length,
      hp: spec.hp,
      maxHp: spec.hp,
      color: col,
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

  spawnVehicle(country === 'thailand' || country === 'india' ? 'tuktuk' : 'muscle', 100, 77, 'h', 1, false);
  spawnVehicle('taxi', 112, 77, 'h', -1, false);
  spawnVehicle('bike', 95, 77, 'h', 1, false);
  spawnVehicle('bus', 142, 77, 'h', -1, false);
  spawnVehicle('cop', 128, 76, 'h', 1, false);
  spawnVehicle('firetruck', 86, 77, 'h', 1, false);
  spawnVehicle('ambulance', 58, 77, 'h', 1, false);
  spawnVehicle('swat_van', 120, 24, 'h', 1, false);
  spawnVehicle('armored_van', 128, 24, 'h', -1, false);
  spawnVehicle('tuktuk', 92, 123, 'h', -1, false);
  spawnVehicle('garbage', 28, 124, 'h', 1, false);
  spawnVehicle('truck', 158, 124, 'h', 1, false);
  spawnVehicle('muscle', 148, 77, 'h', -1, false);

  const trafficPool: VehicleType[] =
    country === 'thailand' || country === 'india'
      ? ['tuktuk', 'tuktuk', 'bike', 'bike', 'taxi', 'bus', 'sedan', 'truck', 'ambulance', 'cop']
      : country === 'japan'
        ? ['taxi', 'taxi', 'muscle', 'sedan', 'bus', 'bike', 'truck', 'cop', 'ambulance', 'garbage']
        : ['sedan', 'taxi', 'taxi', 'muscle', 'bus', 'truck', 'bike', 'cop', 'ambulance', 'firetruck', 'icecream'];

  for (const r of H_ROADS) {
    for (let i = 0; i < 6; i++) {
      const tx = 16 + i * 32 + rng.int(-4, 4);
      const dir: 1 | -1 = rng.next() < 0.5 ? 1 : -1;
      spawnVehicle(rng.pick(trafficPool), tx, r + (dir === 1 ? 1 : -1), 'h', dir, true);
    }
  }
  for (const r of V_ROADS) {
    for (let i = 0; i < 4; i++) {
      const ty = 16 + i * 34 + rng.int(-4, 4);
      const dir: 1 | -1 = rng.next() < 0.5 ? 1 : -1;
      spawnVehicle(rng.pick(trafficPool), r + (dir === 1 ? -1 : 1), ty, 'v', dir, true);
    }
  }

  // 10. Boss + Guards + Fixer + Cops + Citizens
  const bossBld = buildings.find((b) => b.kind === 'city_hall') || buildings[0];
  const bossSpawn = {
    x: (bossBld.tx + Math.floor(bossBld.tw / 2)) * TILE_SIZE + 16,
    y: (bossBld.ty + 4) * TILE_SIZE + 16,
  };
  actors.push(
    makeNpc(nextActorId++, rng, country, bossSpawn.x, bossSpawn.y, 'guard', 'mayor', {
      isBoss: true,
      name: cfg.bossName,
      personality: 'brave',
      buildingId: bossBld.id,
    })
  );
  actors.push(makeNpc(nextActorId++, rng, country, bossSpawn.x - 44, bossSpawn.y + 18, 'guard', 'guard', { buildingId: bossBld.id }));
  actors.push(makeNpc(nextActorId++, rng, country, bossSpawn.x + 44, bossSpawn.y + 18, 'guard', 'guard', { buildingId: bossBld.id }));

  // Military Red Zone guards
  actors.push(makeNpc(nextActorId++, rng, country, 116 * TILE_SIZE, 20 * TILE_SIZE, 'guard', 'swat', { name: 'SGT. COLE' }));
  actors.push(makeNpc(nextActorId++, rng, country, 132 * TILE_SIZE, 20 * TILE_SIZE, 'guard', 'swat', { name: 'CPL. REID' }));

  // Plaza Fixer Quest Giver standing right next to Job Board
  actors.push(makeNpc(nextActorId++, rng, country, 100 * TILE_SIZE + 36, 72 * TILE_SIZE + 16, 'citizen', 'quest_giver', { hasQuest: true, name: 'FIXER MARCO' }));

  // Patrol cops
  const copSpots: Array<[number, number]> = [
    [94, 70], [118, 70], [130, 74], [78, 82], [156, 76], [88, 122],
  ];
  for (const [cx, cy] of copSpots) {
    actors.push(makeNpc(nextActorId++, rng, country, cx * TILE_SIZE, cy * TILE_SIZE, 'cop', 'cop'));
  }

  // Gang members in Slums & Port
  const gangSpots: Array<[number, number]> = [
    [76, 130], [95, 130], [118, 130], [135, 130], [160, 134], [186, 134], [208, 134],
  ];
  for (const [gx, gy] of gangSpots) {
    actors.push(makeNpc(nextActorId++, rng, country, gx * TILE_SIZE, gy * TILE_SIZE, 'gang', 'gang', { personality: 'brave' }));
  }

  let count = actors.length;
  while (count < 82) {
    const tx = rng.int(10, WORLD_W - 11);
    const ty = rng.int(6, 144);
    const t = tiles[ty][tx];
    if (t.solid || t.buildingId || isProtectedCorridor(tx, ty) || t.ground === 'water' || t.district === 'military') continue;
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
      makeNpc(nextActorId++, rng, country, tx * TILE_SIZE + 16, ty * TILE_SIZE + 16, faction, role, { isRich })
    );
    count++;
  }

  // 11. Animated Wildlife (dogs, cats, deer, pigeons, monkeys!)
  const spawnAnimal = (species: AnimalSpecies, tx: number, ty: number) => {
    const maxHp = species === 'deer' ? 42 : species === 'dog' ? 32 : species === 'monkey' ? 28 : species === 'cat' ? 20 : 10;
    const speed = species === 'deer' ? 148 : species === 'monkey' ? 132 : species === 'dog' ? 120 : species === 'cat' ? 112 : 98;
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

  spawnAnimal('pigeon', 100, 74);
  spawnAnimal('pigeon', 104, 73);
  spawnAnimal('dog', 98, 72);
  spawnAnimal('cat', 112, 72);
  if (country === 'thailand' || country === 'india' || country === 'japan') {
    spawnAnimal('monkey', 116, 56);
    spawnAnimal('monkey', 68, 28);
  }

  let aCount = animals.length;
  while (aCount < 46) {
    const tx = rng.int(10, WORLD_W - 11);
    const ty = rng.int(6, 145);
    const t = tiles[ty][tx];
    if (t.solid || t.buildingId || isProtectedCorridor(tx, ty) || t.ground === 'water' || t.district === 'military') continue;
    let species: AnimalSpecies = 'pigeon';
    if (t.district === 'forest') species = country === 'thailand' || country === 'india' ? (rng.next() < 0.5 ? 'monkey' : 'deer') : (rng.next() < 0.7 ? 'deer' : 'dog');
    else if (t.district === 'central_park') species = rng.next() < 0.45 ? 'pigeon' : rng.next() < 0.75 ? 'dog' : country === 'thailand' || country === 'india' ? 'monkey' : 'deer';
    else if (t.district === 'suburbs' || t.district === 'rich_hills') species = rng.next() < 0.55 ? 'dog' : 'cat';
    else if (t.district === 'slums') species = rng.next() < 0.6 ? 'cat' : 'dog';
    else species = rng.next() < 0.55 ? 'pigeon' : rng.next() < 0.85 ? 'dog' : 'cat';
    spawnAnimal(species, tx, ty);
    aCount++;
  }

  // 12. Starter scavengable pickups
  const pickupDrops: Array<[number, number, Pickup['kind'], number, Pickup['weaponId']?]> = [
    [98, 75, 'cash', 40],
    [108, 74, 'scrap', 6],
    [95, 74, 'soda', 1],
    [105, 68, 'weapon', 1, 'pipe'],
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
