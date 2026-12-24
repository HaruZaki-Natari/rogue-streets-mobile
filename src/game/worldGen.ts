import {
  DISTRICT_NAMES,
  MAX_ACTIVE_NPCS,
  METRO_STOPS,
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
  CharacterAppearance,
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
  WeaponId,
} from './types';

// Main arterial avenues across the unified 320x220 mega world
export const H_ROADS = [54, 88, 138, 174];
export const V_ROADS = [74, 140, 208, 256];

// Secondary inner-city avenues
const H_MINOR_ROADS = [114];
const V_MINOR_ROADS = [174];

class PRNG {
  private s: number;
  constructor(seed: number) {
    this.s = seed % 2147483647;
    if (this.s <= 0) this.s += 2147483646;
  }
  next(): number {
    this.s = (this.s * 16807) % 2147483647;
    return (this.s - 1) / 2147483646;
  }
  range(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
}

export interface WorldResult {
  tiles: Tile[][];
  buildings: BuildingDef[];
  actors: Actor[];
  animals: Animal[];
  vehicles: Vehicle[];
  pickups: Pickup[];
  stations: Station[];
  playerSpawn: { x: number; y: number };
  nextActorId: number;
  nextAnimalId: number;
  nextVehicleId: number;
  nextPickupId: number;
}

const SKIN_TONES = ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#8d5524'];
const SHIRT_COLORS = ['#e8483c', '#3b82c4', '#2ea043', '#f5a623', '#8b5cf6', '#f472b6', '#475569', '#f8fafc', '#0f766e'];
const PANTS_COLORS = ['#1e293b', '#334155', '#3f3f46', '#1e3a8a', '#422006'];

function coastY(tx: number): number {
  if (tx >= 190) {
    // Harbor basin starts cleanly around ty = 178
    return 178 + Math.round(Math.sin(tx * 0.14) * 1.5);
  }
  // Organic undulating beach bay along south coast
  const wave = Math.sin(tx * 0.045) * 4.5 + Math.cos(tx * 0.11) * 2.2;
  return Math.round(189 + wave);
}

function westCoastX(ty: number): number {
  if (ty < 64) return 0;
  return Math.max(0, Math.round(9 + Math.sin(ty * 0.08) * 3.5 + Math.cos(ty * 0.17) * 1.8));
}

function riverCenterX(ty: number): number {
  // Scenic winding river flowing south from Timberwood Lake (34, 30) to Sunset Bayshore (~66, 188)
  return Math.round(52 + Math.sin(ty * 0.065) * 9 + Math.cos(ty * 0.13) * 4);
}

function districtFor(tx: number, ty: number): DistrictType {
  if (ty >= 180) {
    return tx >= 186 ? 'port' : 'beach';
  }
  if (ty >= 138) {
    return tx >= 186 ? (ty >= 158 ? 'port' : 'industrial') : 'slums';
  }
  if (ty <= 53) {
    if (tx <= 73) return 'forest';
    if (tx <= 139) return 'central_park';
    if (tx <= 198) return 'military';
    return 'suburbs';
  }
  // Middle band: ty 54..137
  if (tx <= 73) return 'rich_hills';
  if (tx >= 209) return 'airport';
  if (tx >= 142 && tx <= 172 && ty >= 60 && ty <= 86) return 'city_hall';
  return 'downtown';
}

function isMainRoadH(ty: number): boolean {
  for (const r of H_ROADS) {
    if (ty === r || ty === r + 1) return true;
  }
  return false;
}

function isMainRoadV(tx: number): boolean {
  for (const r of V_ROADS) {
    if (tx === r || tx === r + 1) return true;
  }
  return false;
}

function isMinorRoadH(ty: number, tx: number): boolean {
  for (const r of H_MINOR_ROADS) {
    if ((ty === r || ty === r + 1) && tx >= 76 && tx <= 207) return true;
  }
  return false;
}

function isMinorRoadV(tx: number, ty: number): boolean {
  for (const r of V_MINOR_ROADS) {
    if ((tx === r || tx === r + 1) && ty >= 56 && ty <= 137) return true;
  }
  return false;
}

function isAnyRoad(tx: number, ty: number): boolean {
  return isMainRoadH(ty) || isMainRoadV(tx) || isMinorRoadH(ty, tx) || isMinorRoadV(tx, ty);
}

export function generateWorld(seed: number): WorldResult {
  const rng = new PRNG(seed);
  const tiles: Tile[][] = [];
  const buildings: BuildingDef[] = [];
  const actors: Actor[] = [];
  const animals: Animal[] = [];
  const vehicles: Vehicle[] = [];
  const pickups: Pickup[] = [];
  const stations: Station[] = [];

  let nextActorId = 1;
  let nextAnimalId = 1;
  let nextVehicleId = 1;
  let nextPickupId = 1;
  let nextBuildingId = 1;
  let nextStationId = 1;

  // Occupied rectangular footprints to guarantee ZERO overlapping structures
  const occupiedRects: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];

  const isAreaFree = (tx: number, ty: number, tw: number, th: number, pad = 2): boolean => {
    if (tx < 3 || ty < 3 || tx + tw >= WORLD_W - 3 || ty + th >= WORLD_H - 3) return false;
    for (let y = ty - 1; y <= ty + th; y++) {
      for (let x = tx - 1; x <= tx + tw; x++) {
        if (y < 0 || y >= WORLD_H || x < 0 || x >= WORLD_W) return false;
        const g = tiles[y][x].ground;
        if (
          g === 'water' ||
          g === 'pool_water' ||
          g === 'road_h' ||
          g === 'road_v' ||
          g === 'road_x' ||
          g === 'highway_h' ||
          g === 'highway_v' ||
          g === 'highway_x' ||
          g === 'bridge' ||
          g === 'runway_h' ||
          g === 'runway_mark' ||
          g === 'rail_h' ||
          g === 'rail_v'
        ) {
          return false;
        }
      }
    }
    for (const r of occupiedRects) {
      if (tx < r.x2 + pad && tx + tw > r.x1 - pad && ty < r.y2 + pad && ty + th > r.y1 - pad) {
        return false;
      }
    }
    return true;
  };

  // Reserve Metro Stops (+2 tile padding around stop point so players never spawn inside walls)
  for (const m of METRO_STOPS) {
    occupiedRects.push({ x1: m.tx - 2, y1: m.ty - 2, x2: m.tx + 2, y2: m.ty + 2 });
  }

  const setTile = (tx: number, ty: number, ground: GroundType, prop: PropType = 'none', buildingId?: number) => {
    if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return;
    const t = tiles[ty][tx];
    t.ground = ground;
    t.prop = prop;
    const meta = PROP_META[prop];
    t.hp = meta.hp;
    t.maxHp = meta.hp;
    t.solid = ground === 'water' || ground === 'pool_water' || meta.solid;
    t.buildingId = buildingId;
    t.variant = rng.range(0, 99);
    t.isDoorOpen = false;
  };

  const setProp = (tx: number, ty: number, prop: PropType) => {
    if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return;
    const t = tiles[ty][tx];
    if (t.ground === 'water' && prop !== 'cargo_ship' && prop !== 'yacht' && prop !== 'reeds') return;
    if (t.ground === 'pool_water') return;
    if (isAnyRoad(tx, ty) && prop !== 'none') return;
    t.prop = prop;
    const meta = PROP_META[prop];
    t.hp = meta.hp;
    t.maxHp = meta.hp;
    t.solid = meta.solid;
    t.variant = rng.range(0, 99);
    t.isDoorOpen = false;
  };

  // 1. BASE TERRAIN & BIOMES (320 x 220)
  for (let ty = 0; ty < WORLD_H; ty++) {
    const row: Tile[] = [];
    for (let tx = 0; tx < WORLD_W; tx++) {
      const dist = districtFor(tx, ty);
      let ground: GroundType = 'grass';

      // Biome ground palette
      if (dist === 'forest') {
        ground = rng.chance(0.24) ? 'dirt' : rng.chance(0.18) ? 'grass_flower' : 'grass';
      } else if (dist === 'central_park') {
        ground = rng.chance(0.32) ? 'grass_flower' : 'grass';
      } else if (dist === 'suburbs' || dist === 'rich_hills') {
        ground = rng.chance(0.14) ? 'grass_flower' : 'grass';
      } else if (dist === 'downtown' || dist === 'city_hall') {
        ground = 'sidewalk';
      } else if (dist === 'slums') {
        ground = rng.chance(0.45) ? 'dirt' : rng.chance(0.25) ? 'rubble' : 'cobble';
      } else if (dist === 'military') {
        ground = rng.chance(0.55) ? 'floor_concrete' : 'dirt';
      } else if (dist === 'airport') {
        ground = rng.chance(0.45) ? 'floor_concrete' : 'grass';
      } else if (dist === 'industrial') {
        ground = rng.chance(0.55) ? 'floor_concrete' : 'floor_diamond';
      } else if (dist === 'port') {
        ground = 'floor_concrete';
      } else if (dist === 'beach') {
        ground = ty >= 178 ? 'sand' : 'grass';
      }

      // Ocean coastlines
      const cy = coastY(tx);
      const wx = westCoastX(ty);
      if (ty >= cy || tx < wx) {
        ground = 'water';
      } else if (ty >= cy - 5 && tx < 188) {
        ground = 'sand';
      } else if (tx >= wx && tx <= wx + 3 && ty >= 64) {
        ground = 'sand';
      }

      // Organic scenic river from north forest lake down into bay
      if (ty >= 24 && ty < cy - 1 && tx >= 20 && tx <= 82) {
        const rcx = riverCenterX(ty);
        if (Math.abs(tx - rcx) <= 2) {
          ground = 'water';
        } else if (Math.abs(tx - rcx) === 3 && dist !== 'downtown') {
          ground = 'sand';
        }
      }

      // Timberwood Forest Lake (tx: 24..38, ty: 20..30)
      if (Math.hypot((tx - 31) / 8, (ty - 25) / 5.5) <= 1.0) {
        ground = 'water';
      }

      // Botanical Central Park Duck Pond (tx: 94..116, ty: 20..32)
      if (Math.hypot((tx - 105) / 11, (ty - 26) / 6.2) <= 1.0) {
        ground = 'water';
      }

      row.push({
        ground,
        prop: 'none',
        hp: 0,
        maxHp: 0,
        variant: rng.range(0, 99),
        scorch: 0,
        solid: ground === 'water',
        district: dist,
      });
    }
    tiles.push(row);
  }

  // 2. ARTERIAL HIGHWAYS, STREETS, BRIDGES, RUNWAY & FREIGHT RAIL
  for (let ty = 0; ty < WORLD_H; ty++) {
    for (let tx = 0; tx < WORLD_W; tx++) {
      const cy = coastY(tx);
      const wx = westCoastX(ty);
      if (ty >= cy || tx < wx) continue;

      const rh = isMainRoadH(ty) || isMinorRoadH(ty, tx);
      const rv = isMainRoadV(tx) || isMinorRoadV(tx, ty);
      if (rh || rv) {
        const wasWater = tiles[ty][tx].ground === 'water';
        if (wasWater) {
          tiles[ty][tx].ground = 'bridge';
          tiles[ty][tx].solid = false;
        } else if (rh && rv) {
          const isHwy = ty === 54 || ty === 55 || ty === 138 || ty === 139 || tx === 74 || tx === 75 || tx === 208 || tx === 209;
          tiles[ty][tx].ground = isHwy ? 'highway_x' : 'road_x';
        } else if (rh) {
          const isHwy = ty === 54 || ty === 55 || ty === 138 || ty === 139;
          tiles[ty][tx].ground = isHwy ? 'highway_h' : 'road_h';
        } else {
          const isHwy = tx === 74 || tx === 75 || tx === 208 || tx === 209;
          tiles[ty][tx].ground = isHwy ? 'highway_v' : 'road_v';
        }
        tiles[ty][tx].solid = false;

        // Clean sidewalk curbs along non-bridge roads
        for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const nx = tx + ox;
          const ny = ty + oy;
          if (nx >= 0 && ny >= 0 && nx < WORLD_W && ny < WORLD_H) {
            const nt = tiles[ny][nx];
            if (
              !isAnyRoad(nx, ny) &&
              nt.ground !== 'water' &&
              nt.ground !== 'bridge' &&
              nt.district !== 'forest' &&
              nt.district !== 'beach'
            ) {
              nt.ground = 'sidewalk';
            }
          }
        }
      }
    }
  }

  // Winding park cobble path & forest dirt hiking trail
  for (let tx = 78; tx <= 136; tx++) {
    const py = Math.round(37 + Math.sin(tx * 0.14) * 3.5);
    for (let dy = 0; dy <= 1; dy++) {
      if (tiles[py + dy]?.[tx] && tiles[py + dy][tx].ground !== 'water') {
        tiles[py + dy][tx].ground = 'cobble';
      }
    }
  }
  for (let tx = 14; tx <= 70; tx++) {
    const py = Math.round(38 + Math.cos(tx * 0.11) * 4.2);
    if (tiles[py]?.[tx] && tiles[py][tx].ground !== 'water') {
      tiles[py][tx].ground = 'dirt';
    }
  }

  // Skyway Airfield Runway (tx: 218..310, ty: 78..85)
  for (let ty = 78; ty <= 85; ty++) {
    for (let tx = 218; tx <= 310; tx++) {
      if (tiles[ty]?.[tx]) {
        const isCenter = ty === 81 || ty === 82;
        tiles[ty][tx].ground = isCenter && tx % 4 < 2 ? 'runway_mark' : 'runway_h';
        tiles[ty][tx].solid = false;
      }
    }
  }
  occupiedRects.push({ x1: 216, y1: 75, x2: 312, y2: 87 });

  // Industrial & Port Freight Rail Line (ty: 152..153, tx: 186..314)
  for (let tx = 186; tx <= 314; tx++) {
    for (let ty = 152; ty <= 153; ty++) {
      if (tiles[ty]?.[tx] && !isMainRoadV(tx)) {
        tiles[ty][tx].ground = 'rail_h';
        tiles[ty][tx].solid = false;
      }
    }
  }
  occupiedRects.push({ x1: 186, y1: 150, x2: 315, y2: 155 });

  // Downtown Central Grand Brick Plaza (tx: 144..164, ty: 94..111)
  for (let ty = 94; ty <= 111; ty++) {
    for (let tx = 144; tx <= 164; tx++) {
      if (tiles[ty]?.[tx] && !isAnyRoad(tx, ty)) {
        tiles[ty][tx].ground = 'brick_plaza';
        tiles[ty][tx].solid = false;
      }
    }
  }
  // Reserve plaza core around spawn (148, 106) and downtown metro (148, 100)
  occupiedRects.push({ x1: 144, y1: 94, x2: 164, y2: 111 });

  // Sunset Bayshore Boardwalk Pier & West Coast Yacht Piers
  for (let tx = 96; tx <= 160; tx++) {
    if (tiles[185]?.[tx] && tiles[185][tx].ground !== 'water') {
      tiles[185][tx].ground = 'wood_dock';
      tiles[186][tx].ground = 'wood_dock';
    }
  }
  for (const px of [108, 146]) {
    for (let py = 187; py <= 203; py++) {
      for (let dx = 0; dx <= 2; dx++) {
        if (tiles[py]?.[px + dx]) {
          tiles[py][px + dx].ground = 'wood_dock';
          tiles[py][px + dx].solid = false;
        }
      }
    }
  }
  // Cliffside Heights western ocean piers
  for (const py of [82, 118]) {
    const startX = Math.max(4, westCoastX(py) - 1);
    for (let px = Math.max(2, startX - 9); px <= startX + 3; px++) {
      for (let dy = 0; dy <= 1; dy++) {
        if (tiles[py + dy]?.[px]) {
          tiles[py + dy][px].ground = 'wood_dock';
          tiles[py + dy][px].solid = false;
        }
      }
    }
  }

  // Harbor shipping piers protruding into Mega Cargo Port bay (ty: 178..208)
  for (const quayX of [200, 240, 282]) {
    for (let py = 176; py <= 206; py++) {
      for (let qx = quayX; qx < quayX + 12; qx++) {
        if (tiles[py]?.[qx]) {
          tiles[py][qx].ground = py > 202 ? 'wood_dock' : 'floor_concrete';
          tiles[py][qx].solid = false;
        }
      }
    }
    occupiedRects.push({ x1: quayX - 1, y1: 175, x2: quayX + 13, y2: 207 });
  }

  // Helper: Spawn an Actor cleanly
  const spawnActor = (
    tx: number,
    ty: number,
    role: NpcRole,
    faction: Faction,
    weapon: WeaponId,
    opts?: {
      hp?: number;
      speed?: number;
      name?: string;
      isBoss?: boolean;
      isRich?: boolean;
      isBounty?: boolean;
      hasQuest?: boolean;
      buildingId?: number;
      shopType?: StationType;
      shopLabel?: string;
      isTravelAgent?: boolean;
      personality?: Actor['personality'];
      appearance?: Partial<CharacterAppearance>;
    }
  ): Actor | null => {
    if (tx < 1 || ty < 1 || tx >= WORLD_W - 1 || ty >= WORLD_H - 1) return null;
    if (tiles[ty][tx].solid) return null;
    const x = tx * TILE_SIZE + 16;
    const y = ty * TILE_SIZE + 16;
    const skin = SKIN_TONES[rng.range(0, SKIN_TONES.length - 1)];
    const shirt = opts?.appearance?.topColor ?? SHIRT_COLORS[rng.range(0, SHIRT_COLORS.length - 1)];
    const hatColor = opts?.appearance?.hatColor ?? SHIRT_COLORS[rng.range(0, SHIRT_COLORS.length - 1)];
    const baseHp = opts?.hp ?? (role === 'boss' as never || opts?.isBoss ? 520 : role === 'swat' ? 140 : role === 'cop' || role === 'guard' ? 95 : role === 'gang' ? 78 : 55);

    const a: Actor = {
      id: nextActorId++,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: opts?.isBoss ? 14 : 11,
      angle: rng.next() * Math.PI * 2,
      hp: baseHp,
      maxHp: baseHp,
      armor: role === 'swat' ? 50 : role === 'cop' || role === 'guard' ? 20 : opts?.isBoss ? 75 : 0,
      speed: opts?.speed ?? (role === 'cop' || role === 'swat' ? 132 : role === 'gang' ? 122 : 96),
      faction,
      role,
      isPlayer: false,
      isBoss: opts?.isBoss,
      isRich: opts?.isRich,
      isBounty: opts?.isBounty,
      hasQuest: opts?.hasQuest,
      name: opts?.name ?? rng.pick(NPC_FIRST_NAMES),
      personality: opts?.personality ?? rng.pick(['brave', 'coward', 'greedy', 'friendly', 'grumpy']),
      bodyColor: skin,
      shirtColor: shirt,
      hatColor,
      hairColor: '#1f1612',
      appearance: {
        name: opts?.name ?? rng.pick(NPC_FIRST_NAMES),
        skinColor: skin,
        hairStyle: rng.pick(['short', 'mullet', 'wolf', 'braids', 'rock', 'bald']),
        hairColor: rng.pick(['#1f1612', '#4a3222', '#d97706', '#64748b']),
        beard: rng.chance(0.28) ? rng.pick(['stubble', 'beard']) : 'none',
        expression: role === 'gang' || opts?.isBoss ? 'angry' : 'calm',
        hat: role === 'cop' || role === 'swat' ? 'cop_hat' : opts?.isBoss ? 'crown' : rng.chance(0.32) ? rng.pick(['cap', 'beanie']) : 'none',
        hatColor: role === 'cop' ? '#1e3a8a' : hatColor,
        mask: role === 'gang' && rng.chance(0.45) ? 'bandana' : role === 'medic' ? 'surgical' : 'none',
        glasses: opts?.isRich || role === 'guard' || opts?.isBoss ? 'shades' : 'none',
        top: opts?.isBoss || role === 'mayor' || opts?.isRich ? 'suit' : role === 'worker' ? 'tank' : rng.pick(['tee', 'jacket', 'hoodie', 'shirt']),
        topColor: role === 'cop' ? '#1d4ed8' : role === 'swat' ? '#0f172a' : role === 'medic' ? '#f8fafc' : role === 'gang' ? '#b91c1c' : shirt,
        armor: role === 'swat' ? 'heavy' : role === 'cop' || role === 'guard' ? 'vest' : 'none',
        pantsColor: rng.pick(PANTS_COLORS),
        shoesColor: '#0f172a',
        hasBackpack: rng.chance(0.22),
        scar: opts?.isBoss || (role === 'gang' && rng.chance(0.3)),
        ...opts?.appearance,
      },
      walkPhase: rng.next() * 6,
      swingTimer: 0,
      hurtTimer: 0,
      fireCooldown: rng.next() * 0.6,
      meleeCooldown: 0,
      dashTimer: 0,
      dashCooldown: 0,
      aiState: role === 'shopkeeper' || role === 'quest_giver' || role === 'mayor' || role === 'travel_agent' ? 'idle' : 'wander',
      aiTimer: rng.range(1, 5),
      homeX: x,
      homeY: y,
      workX: x,
      workY: y,
      hostileToPlayer: role === 'gang' || role === 'maniac',
      weapon,
      vehicleId: null,
      dead: false,
      buildingId: opts?.buildingId,
      shopType: opts?.shopType,
      shopLabel: opts?.shopLabel,
      isTravelAgent: opts?.isTravelAgent,
    };
    actors.push(a);
    return a;
  };

  // 3. MULTI-ROOM CUTAWAY BUILDING CONSTRUCTOR
  interface BuildingOptions {
    name: string;
    kind: BuildingDef['kind'];
    tx: number;
    ty: number;
    tw: number;
    th: number;
    roofStyle: RoofStyle;
    roofColor: string;
    wallColor: string;
    awningColor?: string;
    signText?: string;
    wallProp?: PropType;
    floorGround?: GroundType;
    interiorPreset:
      | 'shop'
      | 'diner'
      | 'house'
      | 'mansion'
      | 'slum'
      | 'bank'
      | 'police'
      | 'clinic'
      | 'armory'
      | 'gym'
      | 'warehouse'
      | 'city_hall'
      | 'black_market'
      | 'chop_shop'
      | 'terminal';
    shopType?: StationType;
    shopLabel?: string;
    doorSide?: 'south' | 'north';
  }

  const placeBuilding = (opts: BuildingOptions): BuildingDef | null => {
    const { tx, ty, tw, th } = opts;
    if (!isAreaFree(tx, ty, tw, th, 2)) return null;
    const bid = nextBuildingId++;
    const doorTx = tx + Math.floor(tw / 2);
    const doorTy = opts.doorSide === 'north' ? ty : ty + th - 1;
    const wallProp: PropType = opts.wallProp ?? (opts.kind === 'slum_shack' ? 'wood_wall' : opts.kind === 'warehouse' || opts.kind === 'police' ? 'steel_wall' : 'brick_wall');
    const baseFloor: GroundType = opts.floorGround ?? (opts.interiorPreset === 'diner' ? 'floor_diner' : opts.interiorPreset === 'house' || opts.interiorPreset === 'mansion' ? 'floor_wood' : opts.interiorPreset === 'warehouse' || opts.interiorPreset === 'chop_shop' ? 'floor_concrete' : opts.interiorPreset === 'city_hall' || opts.interiorPreset === 'bank' ? 'floor_carpet' : 'floor_tile');

    // Fill exterior perimeter & interior floors
    for (let y = ty; y < ty + th; y++) {
      for (let x = tx; x < tx + tw; x++) {
        const isEdge = y === ty || y === ty + th - 1 || x === tx || x === tx + tw - 1;
        if (isEdge) {
          const isDoor = (x === doorTx && y === doorTy) || (tw >= 10 && x === doorTx + 1 && y === doorTy);
          const isWindow =
            !isDoor &&
            ((y === ty + th - 1 && (x - tx) % 3 === 1 && opts.kind !== 'warehouse') ||
              (x === tx && (y - ty) % 3 === 1 && tw >= 7 && opts.kind !== 'warehouse'));
          setTile(x, y, baseFloor, isDoor ? 'door' : isWindow ? 'glass_window' : wallProp, bid);
        } else {
          setTile(x, y, baseFloor, 'none', bid);
        }
      }
    }

    // Ensure tile right outside door is clear sidewalk/dirt
    const outsideTy = opts.doorSide === 'north' ? doorTy - 1 : doorTy + 1;
    if (tiles[outsideTy]?.[doorTx]) {
      tiles[outsideTy][doorTx].prop = 'none';
      tiles[outsideTy][doorTx].solid = false;
      if (tw >= 10 && tiles[outsideTy]?.[doorTx + 1]) {
        tiles[outsideTy][doorTx + 1].prop = 'none';
        tiles[outsideTy][doorTx + 1].solid = false;
      }
    }

    // Multi-room partitions + rich interior furnishing (Streets of Rogue 2 style!)
    const splitX = tx + Math.floor(tw * 0.52);
    const splitY = ty + Math.floor(th * 0.5);

    if (opts.interiorPreset === 'house' || opts.interiorPreset === 'mansion') {
      // Multi-room interior: living room + kitchen + bathroom + bedroom
      if (tw >= 9 && th >= 8) {
        for (let y = ty + 1; y < ty + th - 1; y++) {
          if (y !== ty + 2 && y !== ty + th - 3) {
            setTile(splitX, y, baseFloor, 'interior_wall', bid);
          } else {
            setTile(splitX, y, baseFloor, 'door', bid);
          }
        }
        // Bathroom corner (top-right)
        for (let by = ty + 1; by < splitY; by++) {
          for (let bx = splitX + 1; bx < tx + tw - 1; bx++) {
            setTile(bx, by, 'floor_bath', 'none', bid);
          }
        }
        for (let bx = splitX + 1; bx < tx + tw - 1; bx++) {
          setTile(bx, splitY, baseFloor, bx === splitX + 2 ? 'door' : 'interior_wall', bid);
        }
        setProp(tx + tw - 2, ty + 1, 'bathtub');
        setProp(splitX + 1, ty + 1, 'toilet');

        // Bedroom (bottom-right)
        setProp(tx + tw - 2, ty + th - 2, 'bed');
        setProp(splitX + 1, ty + th - 2, 'wardrobe');
        setProp(tx + tw - 3, ty + th - 2, 'rug');

        // Kitchen + Living Room (left side)
        setProp(tx + 1, ty + 1, 'fridge');
        setProp(tx + 2, ty + 1, 'stove');
        setProp(tx + 3, ty + 1, 'dining_set');
        setProp(tx + 1, ty + th - 3, 'sofa');
        setProp(tx + 2, ty + th - 3, 'tv_stand');
        if (splitX - tx >= 5) setProp(tx + 1, ty + th - 2, 'bookshelf');
      } else {
        setProp(tx + 1, ty + 1, 'bed');
        setProp(tx + tw - 2, ty + 1, 'fridge');
        setProp(tx + 1, ty + th - 2, 'sofa');
        setProp(tx + tw - 2, ty + th - 2, 'tv_stand');
      }
      // Exterior house accents
      if (!tiles[outsideTy]?.[tx + 1]?.solid) setProp(tx + 1, outsideTy, 'mailbox');
      if (!tiles[outsideTy]?.[tx + tw - 2]?.solid) setProp(tx + tw - 2, outsideTy, 'wheelie_bin');
      if (opts.interiorPreset === 'mansion' && !tiles[outsideTy]?.[tx]?.solid) {
        setProp(tx, outsideTy, 'hedge');
      }
    } else if (opts.interiorPreset === 'shop') {
      // Convenience store: counter, cash register aisle, freezer_cases & shelves + shopkeeper NPC!
      setProp(tx + 1, ty + 1, 'freezer_case');
      setProp(tx + 2, ty + 1, 'freezer_case');
      setProp(tx + tw - 2, ty + 1, 'shelf');
      setProp(tx + tw - 3, ty + 1, 'shelf');
      setProp(tx + 1, ty + 3, 'counter');
      setProp(tx + 2, ty + 3, 'counter');
      setProp(tx + tw - 2, ty + th - 2, 'vending');
      if (!tiles[outsideTy]?.[tx + 1]?.solid) setProp(tx + 1, outsideTy, 'hydrant');
      spawnActor(tx + 2, ty + 2, 'shopkeeper', 'shopkeeper', 'bat', {
        buildingId: bid,
        shopType: opts.shopType ?? 'diner',
        shopLabel: opts.shopLabel ?? opts.name,
        name: `${opts.name.split(' ')[0]} Clerk`,
      });
    } else if (opts.interiorPreset === 'diner') {
      setProp(tx + 1, ty + 1, 'stove');
      setProp(tx + 2, ty + 1, 'fridge');
      setProp(tx + 3, ty + 1, 'counter');
      setProp(tx + tw - 2, ty + 2, 'dining_set');
      setProp(tx + 1, ty + th - 2, 'dining_set');
      if (tw >= 9) setProp(tx + tw - 3, ty + th - 2, 'dining_set');
      spawnActor(tx + 3, ty + 2, 'shopkeeper', 'shopkeeper', 'pipe', {
        buildingId: bid,
        shopType: 'diner',
        shopLabel: opts.name,
        name: 'Chef Milo',
      });
    } else if (opts.interiorPreset === 'armory' || opts.interiorPreset === 'black_market') {
      setProp(tx + 1, ty + 1, 'safe');
      setProp(tx + 2, ty + 1, 'crate');
      setProp(tx + tw - 2, ty + 1, 'shelf');
      setProp(tx + 1, ty + 3, 'counter');
      setProp(tx + 2, ty + 3, 'counter');
      setProp(tx + tw - 2, ty + th - 2, 'barrel_explosive');
      spawnActor(tx + 2, ty + 2, 'shopkeeper', 'shopkeeper', 'shotgun', {
        buildingId: bid,
        shopType: opts.shopType ?? 'gun_shop',
        shopLabel: opts.shopLabel ?? opts.name,
        name: opts.interiorPreset === 'black_market' ? 'Shadow Broker' : 'Gunsmith Vance',
      });
    } else if (opts.interiorPreset === 'clinic') {
      setProp(tx + 1, ty + 1, 'bed');
      setProp(tx + tw - 2, ty + 1, 'bed');
      setProp(tx + 2, ty + 2, 'counter');
      setProp(tx + tw - 2, ty + th - 2, 'potted_plant');
      spawnActor(tx + 3, ty + 2, 'shopkeeper', 'medic', 'taser', {
        buildingId: bid,
        shopType: 'clinic',
        shopLabel: opts.name,
        name: 'Dr. Sera',
      });
    } else if (opts.interiorPreset === 'gym') {
      setProp(tx + 2, ty + 2, 'punching_bag');
      setProp(tx + tw - 3, ty + 2, 'punching_bag');
      setProp(tx + 1, ty + 1, 'vending');
      setProp(tx + tw - 2, ty + th - 2, 'bench');
      spawnActor(tx + 3, ty + 3, 'shopkeeper', 'citizen', 'fists', {
        buildingId: bid,
        shopType: 'gym',
        shopLabel: opts.name,
        name: 'Coach Brick',
      });
    } else if (opts.interiorPreset === 'bank') {
      // Vault room in back with steel wall & safe
      for (let x = tx + 1; x < tx + tw - 1; x++) {
        setTile(x, ty + 3, 'floor_concrete', x === doorTx ? 'door' : 'steel_wall', bid);
      }
      setProp(tx + 2, ty + 1, 'safe');
      setProp(tx + tw - 3, ty + 1, 'safe');
      setProp(tx + 1, ty + 2, 'desk');
      setProp(tx + 2, ty + th - 2, 'atm');
      spawnActor(tx + tw - 3, ty + 2, 'guard', 'guard', 'rifle', { buildingId: bid });
      spawnActor(doorTx, ty + 4, 'guard', 'guard', 'pistol', { buildingId: bid });
    } else if (opts.interiorPreset === 'police') {
      // Holding cell + desk + armory
      for (let x = tx + 1; x < splitX; x++) {
        setTile(x, ty + 3, 'floor_concrete', x === tx + 2 ? 'door' : 'steel_wall', bid);
      }
      setProp(tx + 1, ty + 1, 'toilet');
      setProp(tx + 2, ty + 1, 'bed');
      setProp(tx + tw - 2, ty + 1, 'safe');
      setProp(tx + tw - 2, ty + 3, 'desk');
      setProp(tx + 1, ty + th - 2, 'desk');
      spawnActor(tx + tw - 3, ty + 2, 'cop', 'cop', 'pistol', { buildingId: bid });
      spawnActor(tx + tw - 3, ty + th - 3, 'swat', 'cop', 'rifle', { buildingId: bid });
    } else if (opts.interiorPreset === 'city_hall') {
      // Boss Chamber!
      for (let x = tx + 2; x < tx + tw - 2; x++) {
        setTile(x, ty + 4, 'floor_carpet', x === doorTx ? 'door' : 'brick_wall', bid);
      }
      setProp(tx + 2, ty + 1, 'safe');
      setProp(tx + tw - 3, ty + 1, 'safe');
      setProp(doorTx, ty + 2, 'desk');
      setProp(tx + 2, ty + th - 3, 'statue');
      setProp(tx + tw - 3, ty + th - 3, 'statue');
      spawnActor(doorTx, ty + 3, 'mayor', 'guard', 'rifle', {
        buildingId: bid,
        isBoss: true,
        hp: 650,
        name: 'KINGPIN MERCER',
        personality: 'grumpy',
      });
      spawnActor(tx + 3, ty + 5, 'guard', 'guard', 'smg', { buildingId: bid });
      spawnActor(tx + tw - 4, ty + 5, 'guard', 'guard', 'shotgun', { buildingId: bid });
    } else if (opts.interiorPreset === 'slum') {
      setProp(tx + 1, ty + 1, 'bed');
      setProp(tx + tw - 2, ty + 1, 'crate');
      setProp(tx + 1, ty + th - 2, 'tv_stand');
      if (!tiles[outsideTy]?.[tx + 1]?.solid) setProp(tx + 1, outsideTy, 'fire_barrel');
    } else if (opts.interiorPreset === 'warehouse' || opts.interiorPreset === 'chop_shop') {
      setProp(tx + 1, ty + 1, 'crate');
      setProp(tx + 2, ty + 1, 'pallet_stack');
      setProp(tx + tw - 2, ty + 1, 'generator');
      setProp(tx + tw - 2, ty + th - 2, 'forklift');
      if (opts.interiorPreset === 'warehouse' && tw >= 10) {
        setProp(tx + 3, ty + 2, 'factory_bench');
        setProp(tx + 5, ty + 2, 'factory_bench');
      }
      if (opts.interiorPreset === 'chop_shop') {
        spawnActor(tx + 3, ty + 2, 'shopkeeper', 'shopkeeper', 'pipe', {
          buildingId: bid,
          shopType: 'chop_shop',
          shopLabel: opts.name,
          name: 'Grease Rat',
        });
      }
    } else if (opts.interiorPreset === 'terminal') {
      setProp(tx + 1, ty + 1, 'metro_kiosk');
      setProp(tx + tw - 2, ty + 1, 'vending');
      setProp(tx + 2, ty + th - 2, 'bench');
      setProp(tx + tw - 3, ty + th - 2, 'bench');
      spawnActor(tx + 2, ty + 2, 'travel_agent', 'citizen', 'fists', {
        buildingId: bid,
        isTravelAgent: true,
        name: 'Metro Agent',
      });
    }

    const def: BuildingDef = {
      id: bid,
      name: opts.name,
      kind: opts.kind,
      tx,
      ty,
      tw,
      th,
      roofStyle: opts.roofStyle,
      roofColor: opts.roofColor,
      wallColor: opts.wallColor,
      awningColor: opts.awningColor,
      roofAlpha: 1,
      hasAcUnit: opts.kind === 'shop' || opts.kind === 'diner' || opts.kind === 'bank' || opts.kind === 'clinic',
      hasWaterTank: opts.kind === 'warehouse' || opts.kind === 'police',
      hasGraffiti: opts.kind === 'slum_shack',
      signText: opts.signText ?? opts.name,
      doorTx,
      doorTy,
    };
    buildings.push(def);
    occupiedRects.push({ x1: tx, y1: ty, x2: tx + tw - 1, y2: ty + th - 1 });

    // Optional Station record right inside doorway for map & HUD markers
    if (opts.shopType) {
      stations.push({
        id: nextStationId++,
        type: opts.shopType,
        label: opts.shopLabel ?? opts.name,
        shortIcon: opts.shopType === 'gun_shop' ? '🔫' : opts.shopType === 'clinic' ? '🏥' : opts.shopType === 'chop_shop' ? '🔧' : opts.shopType === 'black_market' ? '🕶' : opts.shopType === 'gym' ? '🥊' : '🍔',
        color: opts.awningColor ?? '#38bdf8',
        x: (tx + 2) * TILE_SIZE + 16,
        y: (ty + 2) * TILE_SIZE + 16,
        width: 44,
        height: 44,
      });
    }
    return def;
  };

  // =========================================================================
  // 4. HAND-CRAFTED HERO DISTRICTS & BUILDINGS (Zero overlaps!)
  // =========================================================================

  // --- CAPITOL CITADEL & DOWNTOWN CORE (tx: 78..204, ty: 58..136) ---
  placeBuilding({
    name: 'CAPITOL CITADEL', kind: 'city_hall', tx: 146, ty: 64, tw: 16, th: 12,
    roofStyle: 'dome', roofColor: '#475569', wallColor: '#e2e8f0', awningColor: '#f59e0b',
    interiorPreset: 'city_hall',
  });
  placeBuilding({
    name: '24/7 CONVENIENCE MART', kind: 'shop', tx: 112, ty: 62, tw: 11, th: 9,
    roofStyle: 'concrete', roofColor: '#334155', wallColor: '#b5533c', awningColor: '#e11d48',
    interiorPreset: 'shop', shopType: 'diner', shopLabel: '24/7 MART',
  });
  placeBuilding({
    name: 'STARLIGHT 24/7 DINER', kind: 'diner', tx: 125, ty: 62, tw: 11, th: 9,
    roofStyle: 'concrete', roofColor: '#475569', wallColor: '#cbd5e1', awningColor: '#f97316',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'STARLIGHT DINER',
  });
  placeBuilding({
    name: 'CENTRAL PRECINCT', kind: 'police', tx: 86, ty: 62, tw: 13, th: 10,
    roofStyle: 'concrete', roofColor: '#1e293b', wallColor: '#64748b', awningColor: '#2563eb',
    interiorPreset: 'police',
  });
  placeBuilding({
    name: 'NATIONAL RESERVE BANK', kind: 'bank', tx: 180, ty: 62, tw: 13, th: 10,
    roofStyle: 'brick_flat', roofColor: '#3f3f46', wallColor: '#d4d4d8', awningColor: '#eab308',
    interiorPreset: 'bank',
  });
  placeBuilding({
    name: 'MERCY URGENT CLINIC', kind: 'clinic', tx: 86, ty: 94, tw: 11, th: 9,
    roofStyle: 'concrete', roofColor: '#cbd5e1', wallColor: '#f8fafc', awningColor: '#10b981',
    interiorPreset: 'clinic', shopType: 'clinic', shopLabel: 'MERCY CLINIC',
  });
  placeBuilding({
    name: 'TACTICAL ARMORY', kind: 'shop', tx: 101, ty: 94, tw: 11, th: 9,
    roofStyle: 'brick_flat', roofColor: '#27272a', wallColor: '#991b1b', awningColor: '#dc2626',
    interiorPreset: 'armory', shopType: 'gun_shop', shopLabel: 'TACTICAL ARMORY',
  });
  placeBuilding({
    name: 'IRON FIST GYM', kind: 'gym', tx: 116, ty: 94, tw: 10, th: 9,
    roofStyle: 'tin', roofColor: '#475569', wallColor: '#7c2d12', awningColor: '#f59e0b',
    interiorPreset: 'gym', shopType: 'gym', shopLabel: 'IRON FIST GYM',
  });
  placeBuilding({
    name: 'CITY MOTEL', kind: 'house', tx: 180, ty: 94, tw: 12, th: 9,
    roofStyle: 'shingle', roofColor: '#78350f', wallColor: '#d97706', awningColor: '#38bdf8',
    interiorPreset: 'house', shopType: 'motel', shopLabel: 'CITY MOTEL ($45 Rest)',
  });
  placeBuilding({
    name: 'DOWNTOWN SAFEHOUSE', kind: 'house', tx: 180, ty: 120, tw: 11, th: 9,
    roofStyle: 'shingle', roofColor: '#1e3a8a', wallColor: '#b5533c', awningColor: '#22c55e',
    interiorPreset: 'house', shopType: 'safehouse', shopLabel: 'SAFEHOUSE DEED',
  });

  // Downtown Central Plaza Props, Fountain, Market Stalls, Work Board & Marco Quest Giver
  setProp(154, 102, 'fountain');
  setProp(146, 97, 'work_board');
  setProp(150, 97, 'market_stall');
  setProp(158, 97, 'market_stall');
  setProp(146, 109, 'picnic_umbrella');
  setProp(158, 109, 'picnic_umbrella');
  setProp(145, 103, 'atm');
  setProp(162, 103, 'vending');
  spawnActor(146, 98, 'quest_giver', 'citizen', 'pistol', {
    hasQuest: true,
    name: 'Fixer Marco',
    personality: 'friendly',
  });
  stations.push({
    id: nextStationId++,
    type: 'work_board',
    label: 'CONTRACT BOARD',
    shortIcon: '📋',
    color: '#facc15',
    x: 146 * TILE_SIZE + 16,
    y: 97 * TILE_SIZE + 16,
    width: 40,
    height: 40,
  });

  // --- MAPLEWOOD SUBURBS (NE: tx 212..312, ty 8..50) ---
  const suburbCoords = [
    [214, 12], [228, 12], [242, 12], [262, 12], [276, 12], [292, 12],
    [214, 30], [228, 30], [262, 30], [280, 30],
  ];
  const roofPalette = ['#7f1d1d', '#1e3a8a', '#365314', '#78350f', '#4c1d95'];
  suburbCoords.forEach(([bx, by], i) => {
    placeBuilding({
      name: `MAPLEWOOD HOME #${i + 1}`,
      kind: 'house',
      tx: bx,
      ty: by,
      tw: 11,
      th: 9,
      roofStyle: 'shingle',
      roofColor: roofPalette[i % roofPalette.length],
      wallColor: i % 2 === 0 ? '#e2e8f0' : '#d6b48c',
      interiorPreset: 'house',
    });
  });
  placeBuilding({
    name: 'SUBURB CORNER MART', kind: 'shop', tx: 294, ty: 30, tw: 11, th: 9,
    roofStyle: 'concrete', roofColor: '#475569', wallColor: '#b5533c', awningColor: '#22c55e',
    interiorPreset: 'shop', shopType: 'diner', shopLabel: 'CORNER MART',
  });

  // --- CLIFFSIDE HEIGHTS RICH VILLAS (West Coast: tx 16..70, ty 62..132) ---
  const villaCoords = [
    [20, 62], [38, 62], [20, 96], [52, 96], [22, 118], [50, 118],
  ];
  villaCoords.forEach(([vx, vy], i) => {
    const b = placeBuilding({
      name: `CLIFFSIDE VILLA #${i + 1}`,
      kind: 'house',
      tx: vx,
      ty: vy,
      tw: 13,
      th: 10,
      roofStyle: 'shingle',
      roofColor: '#1e3a8a',
      wallColor: '#f1f5f9',
      awningColor: '#38bdf8',
      interiorPreset: 'mansion',
    });
    if (b && isAreaFree(vx + 2, vy - 5, 6, 3, 1)) {
      for (let py = vy - 4; py <= vy - 2; py++) {
        for (let px = vx + 2; px <= vx + 6; px++) {
          setTile(px, py, 'pool_water', 'none');
        }
      }
      occupiedRects.push({ x1: vx + 1, y1: vy - 5, x2: vx + 7, y2: vy - 1 });
    }
  });

  // --- THE TRENCHES SLUMS (South-Central: tx 78..182, ty: 142..172) ---
  placeBuilding({
    name: 'RUSTY CHOP SHOP', kind: 'warehouse', tx: 82, ty: 144, tw: 12, th: 9,
    roofStyle: 'tin', roofColor: '#57534e', wallColor: '#78716c', awningColor: '#f97316',
    interiorPreset: 'chop_shop', shopType: 'chop_shop', shopLabel: 'CHOP SHOP',
  });
  placeBuilding({
    name: 'UNDERGROUND BLACK MARKET', kind: 'shop', tx: 102, ty: 144, tw: 11, th: 9,
    roofStyle: 'tin', roofColor: '#27272a', wallColor: '#44403c', awningColor: '#a855f7',
    interiorPreset: 'black_market', shopType: 'black_market', shopLabel: 'BLACK MARKET',
  });
  for (const [sx, sy, idx] of [[122, 144, 1], [158, 144, 2], [84, 160, 3], [116, 160, 4], [160, 160, 5]] as const) {
    placeBuilding({
      name: `TRENCHES SHACK #${idx}`, kind: 'slum_shack', tx: sx, ty: sy, tw: 9, th: 7,
      roofStyle: 'tin', roofColor: '#78350f', wallColor: '#a16207',
      interiorPreset: 'slum',
    });
  }

  // --- RED ZONE MILITARY BASE (N-Central-East: tx 144..198, ty 8..50) ---
  for (let mx = 144; mx <= 198; mx++) {
    if (mx !== 170 && mx !== 171) {
      setProp(mx, 8, 'steel_wall');
      setProp(mx, 50, 'steel_wall');
    }
  }
  for (let my = 8; my <= 50; my++) {
    if (my !== 28 && my !== 29) {
      setProp(144, my, 'steel_wall');
      setProp(198, my, 'steel_wall');
    }
  }
  setProp(146, 10, 'watchtower');
  setProp(196, 10, 'watchtower');
  setProp(146, 48, 'watchtower');
  setProp(196, 48, 'watchtower');
  placeBuilding({
    name: 'RED ZONE COMMAND HQ', kind: 'police', tx: 158, ty: 14, tw: 14, th: 10,
    roofStyle: 'concrete', roofColor: '#3f3f46', wallColor: '#52525b', awningColor: '#ef4444',
    interiorPreset: 'police',
  });
  placeBuilding({
    name: 'MILITARY ARMORY DEPOT', kind: 'warehouse', tx: 176, ty: 32, tw: 14, th: 10,
    roofStyle: 'tin', roofColor: '#365314', wallColor: '#4d7c0f', awningColor: '#eab308',
    interiorPreset: 'armory', shopType: 'gun_shop', shopLabel: 'MILITARY DEPOT',
  });
  for (const [fx, fy] of [[152, 34], [156, 34], [160, 34]] as const) {
    setProp(fx, fy, 'fuel_tank');
    setProp(fx, fy + 3, 'sandbag');
  }

  // --- SKYWAY AIRFIELD (East: tx 212..312, ty 58..134) ---
  placeBuilding({
    name: 'SKYWAY TERMINAL', kind: 'shop', tx: 260, ty: 60, tw: 14, th: 10,
    roofStyle: 'skylight', roofColor: '#0284c7', wallColor: '#e2e8f0', awningColor: '#38bdf8',
    interiorPreset: 'terminal',
  });
  placeBuilding({
    name: 'AIR CARGO HANGAR A', kind: 'warehouse', tx: 220, ty: 94, tw: 16, th: 11,
    roofStyle: 'tin', roofColor: '#475569', wallColor: '#94a3b8',
    interiorPreset: 'warehouse',
  });
  placeBuilding({
    name: 'AIR CARGO HANGAR B', kind: 'warehouse', tx: 280, ty: 94, tw: 16, th: 11,
    roofStyle: 'tin', roofColor: '#334155', wallColor: '#64748b',
    interiorPreset: 'warehouse',
  });

  // --- IRONWORKS INDUSTRIAL & MEGA CARGO PORT (SE: tx 188..314, ty 140..216) ---
  placeBuilding({
    name: 'IRONWORKS FOUNDRY', kind: 'warehouse', tx: 214, ty: 141, tw: 14, th: 8,
    roofStyle: 'tin', roofColor: '#44403c', wallColor: '#78716c',
    interiorPreset: 'warehouse',
  });
  spawnActor(220, 146, 'worker', 'citizen', 'pipe', { name: 'Foreman Gage' });
  placeBuilding({
    name: 'SCRAP & SALVAGE YARD', kind: 'warehouse', tx: 264, ty: 141, tw: 14, th: 8,
    roofStyle: 'tin', roofColor: '#7c2d12', wallColor: '#9a3412', awningColor: '#f59e0b',
    interiorPreset: 'chop_shop', shopType: 'scrap_yard', shopLabel: 'SCRAP YARD',
  });
  setProp(268, 150, 'timber_pile');
  placeBuilding({
    name: 'HARBOR MASTER OFFICE', kind: 'clinic', tx: 234, ty: 158, tw: 11, th: 8,
    roofStyle: 'concrete', roofColor: '#1e3a8a', wallColor: '#e2e8f0', awningColor: '#0284c7',
    interiorPreset: 'terminal',
  });

  // Freight Cars cleanly spaced by 4 tiles along the E-W freight rail track (ty = 152)
  for (let rx = 192; rx <= 304; rx += 5) {
    if (!isMainRoadV(rx) && !isMainRoadV(rx + 1) && !isMainRoadV(rx - 1)) {
      if (rng.chance(0.75)) {
        tiles[152][rx].prop = 'freight_car';
        tiles[152][rx].hp = PROP_META.freight_car.hp;
        tiles[152][rx].maxHp = PROP_META.freight_car.hp;
        tiles[152][rx].solid = true;
      }
    }
  }

  // Harbor Cranes, Shipping Containers, Pallets, Forklifts & Cargo Ships
  const containerTypes: PropType[] = ['container_red', 'container_blue', 'container_yellow', 'container_green'];
  for (const quayX of [200, 240, 282]) {
    setProp(quayX + 2, 180, 'crane_base');
    setProp(quayX + 8, 194, 'crane_base');
    setProp(quayX + 5, 184, 'forklift');
    setProp(quayX + 6, 186, 'pallet_stack');
    for (let cy = 181; cy <= 198; cy += 3) {
      setProp(quayX + 1, cy, rng.pick(containerTypes));
      setProp(quayX + 10, cy, rng.pick(containerTypes));
    }
  }
  for (const sx of [219, 260, 300]) {
    if (tiles[192]?.[sx]?.ground === 'water') {
      tiles[192][sx].prop = 'cargo_ship';
      tiles[192][sx].hp = 999;
      tiles[192][sx].maxHp = 999;
      tiles[192][sx].solid = true;
    }
  }

  // --- BOTANICAL PARK & TIMBERWOOD WILDERNESS & BEACH BUILDINGS ---
  placeBuilding({
    name: 'PARK TEA PAVILION', kind: 'diner', tx: 120, ty: 20, tw: 10, th: 8,
    roofStyle: 'shingle', roofColor: '#166534', wallColor: '#d6b48c', awningColor: '#22c55e',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'TEA PAVILION',
  });
  setProp(104, 38, 'fountain');
  placeBuilding({
    name: 'TIMBERWOOD RANGER CABIN', kind: 'house', tx: 22, ty: 38, tw: 10, th: 8,
    roofStyle: 'shingle', roofColor: '#78350f', wallColor: '#92400e',
    wallProp: 'wood_wall', interiorPreset: 'house',
  });
  // Wilderness Campground & Lumberjack Timber Depot
  setProp(25, 47, 'timber_pile');
  setProp(46, 32, 'campfire');
  setProp(44, 32, 'log');
  setProp(48, 32, 'log');
  setProp(45, 36, 'trail_sign');

  placeBuilding({
    name: 'BAYSHORE BEACH DINER', kind: 'diner', tx: 128, ty: 176, tw: 10, th: 7,
    roofStyle: 'shingle', roofColor: '#0284c7', wallColor: '#fef3c7', awningColor: '#f97316',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'BAYSHORE GRILL',
  });
  // Offshore Yachts
  for (const [yx, yy] of [[105, 206], [150, 207], [4, 86], [4, 122]] as const) {
    if (tiles[yy]?.[yx]?.ground === 'water') {
      tiles[yy][yx].prop = 'yacht';
      tiles[yy][yx].hp = 380;
      tiles[yy][yx].maxHp = 380;
      tiles[yy][yx].solid = true;
    }
  }

  // =========================================================================
  // 5. METRO FAST-TRAVEL KIOSKS AT ALL 9 METRO STOPS
  // =========================================================================
  for (const stop of METRO_STOPS) {
    // Keep stop spawn tile walkable, place metro_kiosk cleanly 1 tile north or east
    if (tiles[stop.ty]?.[stop.tx]) {
      tiles[stop.ty][stop.tx].prop = 'none';
      tiles[stop.ty][stop.tx].solid = false;
      if (tiles[stop.ty][stop.tx].ground === 'water') {
        tiles[stop.ty][stop.tx].ground = 'brick_plaza';
      }
    }
    const kx = stop.tx + 1;
    const ky = stop.ty - 1;
    if (tiles[ky]?.[kx] && !isAnyRoad(kx, ky) && tiles[ky][kx].ground !== 'water') {
      setProp(kx, ky, 'metro_kiosk');
    }
    stations.push({
      id: nextStationId++,
      type: 'metro',
      label: `METRO: ${stop.name}`,
      shortIcon: '🚇',
      color: '#38bdf8',
      x: stop.tx * TILE_SIZE + 16,
      y: stop.ty * TILE_SIZE + 16,
      width: 48,
      height: 48,
    });
  }

  // =========================================================================
  // 6. NATURAL VEGETATION, URBAN PROPS & STREET LIFE (Non-blocking!)
  // =========================================================================
  for (let ty = 3; ty < WORLD_H - 3; ty++) {
    for (let tx = 3; tx < WORLD_W - 3; tx++) {
      const t = tiles[ty][tx];
      if (t.prop !== 'none' || t.buildingId) continue;
      if (isAnyRoad(tx, ty)) continue;

      // Skip metro stop pads and plaza spawn
      if (Math.abs(tx - 148) <= 3 && Math.abs(ty - 106) <= 3) continue;

      // Reeds along pond & riverbanks
      if (t.ground === 'water') {
        const adjLand =
          tiles[ty - 1]?.[tx]?.ground !== 'water' ||
          tiles[ty + 1]?.[tx]?.ground !== 'water' ||
          tiles[ty]?.[tx - 1]?.ground !== 'water' ||
          tiles[ty]?.[tx + 1]?.ground !== 'water';
        if (adjLand && rng.chance(0.14) && t.district !== 'port') {
          setProp(tx, ty, 'reeds');
        }
        continue;
      }

      const d = t.district;

      if (d === 'forest' && (t.ground === 'grass' || t.ground === 'grass_flower')) {
        if (rng.chance(0.18)) {
          const r = rng.next();
          setProp(tx, ty, r < 0.36 ? 'pine' : r < 0.62 ? 'tree' : r < 0.78 ? 'birch' : r < 0.90 ? 'autumn_tree' : r < 0.95 ? 'dead_tree' : 'willow');
        } else if (rng.chance(0.05)) {
          setProp(tx, ty, rng.pick(['rock', 'log', 'mushrooms', 'bush_flower']));
        }
      } else if (d === 'central_park' && (t.ground === 'grass' || t.ground === 'grass_flower')) {
        if (rng.chance(0.09)) {
          setProp(tx, ty, rng.pick(['tree', 'birch', 'autumn_tree', 'willow', 'bamboo']));
        } else if (rng.chance(0.05)) {
          setProp(tx, ty, rng.pick(['bush_flower', 'mushrooms', 'bench', 'street_lamp']));
        }
      } else if (d === 'beach' && t.ground === 'sand') {
        if (ty < coastY(tx) - 2 && rng.chance(0.045)) {
          setProp(tx, ty, rng.pick(['palm', 'picnic_umbrella', 'bench']));
        }
      } else if ((d === 'suburbs' || d === 'rich_hills') && t.ground === 'grass') {
        if (rng.chance(0.04)) {
          setProp(tx, ty, rng.pick(['tree', 'birch', 'palm', 'hedge', 'bush_flower']));
        }
      } else if (d === 'slums' && rng.chance(0.035)) {
        setProp(tx, ty, rng.pick(['dumpster', 'wheelie_bin', 'fire_barrel', 'crate', 'barricade', 'wood_fence']));
      } else if (d === 'industrial' && rng.chance(0.03)) {
        setProp(tx, ty, rng.pick(['crate', 'pallet_stack', 'barrel_explosive', 'smokestack', 'generator']));
      } else if (d === 'downtown' && t.ground === 'sidewalk') {
        const nearRoad = isAnyRoad(tx - 1, ty) || isAnyRoad(tx + 1, ty) || isAnyRoad(tx, ty - 1) || isAnyRoad(tx, ty + 1);
        if (nearRoad && tx % 9 === 0 && ty % 7 === 0) {
          setProp(tx, ty, rng.pick(['street_lamp', 'hydrant', 'trashcan', 'bench', 'bus_stop', 'phone_booth', 'planter_box']));
        }
      }
    }
  }

  // =========================================================================
  // 7. ROAD TRAFFIC VEHICLES & PARKED CARS
  // =========================================================================
  const addVehicle = (type: VehicleType, x: number, y: number, angle: number, aiDriver: boolean, axis?: 'h' | 'v', dir?: 1 | -1) => {
    const spec = VEHICLE_SPECS[type];
    vehicles.push({
      id: nextVehicleId++,
      type,
      x,
      y,
      angle,
      speed: aiDriver ? spec.maxSpeed * 0.45 : 0,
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
      sirenPhase: 0,
      smokeTimer: 0,
      destroyed: false,
      isArmoredLoot: type === 'armored_van',
    });
  };

  // Horizontal lanes
  for (const ry of H_ROADS) {
    for (let tx = 18; tx < WORLD_W - 14; tx += rng.range(18, 28)) {
      if (isMainRoadV(tx) || isMainRoadV(tx + 1) || isMainRoadV(tx - 1)) continue;
      if (tiles[ry][tx].ground === 'water' || tiles[ry][tx].ground === 'bridge') continue;
      const dir: 1 | -1 = rng.chance(0.5) ? 1 : -1;
      const laneTy = dir === 1 ? ry + 1 : ry;
      const vType = rng.pick<VehicleType>(['sedan', 'taxi', 'truck', 'tuktuk', 'bus', 'muscle', 'cop', 'bike']);
      addVehicle(vType, tx * TILE_SIZE + 16, laneTy * TILE_SIZE + 16, dir === 1 ? 0 : Math.PI, true, 'h', dir);
    }
  }
  // Vertical lanes
  for (const rx of V_ROADS) {
    for (let ty = 14; ty < 178; ty += rng.range(18, 28)) {
      if (isMainRoadH(ty) || isMainRoadH(ty + 1) || isMainRoadH(ty - 1)) continue;
      if (tiles[ty][rx].ground === 'water' || tiles[ty][rx].ground === 'bridge') continue;
      const dir: 1 | -1 = rng.chance(0.5) ? 1 : -1;
      const laneTx = dir === 1 ? rx : rx + 1;
      const vType = rng.pick<VehicleType>(['sedan', 'taxi', 'armored_van', 'ambulance', 'firetruck', 'garbage', 'icecream', 'cop']);
      addVehicle(vType, laneTx * TILE_SIZE + 16, ty * TILE_SIZE + 16, dir === 1 ? Math.PI / 2 : -Math.PI / 2, true, 'v', dir);
    }
  }
  // Hand-placed iconic parked getaway vehicles near Plaza, Suburbs, Port & Airfield
  addVehicle('muscle', 166 * TILE_SIZE + 16, 102 * TILE_SIZE + 16, Math.PI / 2, false);
  addVehicle('bike', 142 * TILE_SIZE + 16, 104 * TILE_SIZE + 16, -Math.PI / 2, false);
  addVehicle('cop', 84 * TILE_SIZE + 16, 73 * TILE_SIZE + 16, 0, false);
  addVehicle('truck', 238 * TILE_SIZE + 16, 165 * TILE_SIZE + 16, 0, false);
  addVehicle('swat_van', 168 * TILE_SIZE + 16, 48 * TILE_SIZE + 16, Math.PI / 2, false);

  // =========================================================================
  // 8. LIVING POPULATION, PATROLS, GANGS, BOUNTIES & WILDLIFE ANIMALS
  // =========================================================================
  let gangCount = 0;
  let copCount = 0;
  let civCount = 0;

  for (let i = 0; i < 160 && actors.length < MAX_ACTIVE_NPCS; i++) {
    const tx = rng.range(14, WORLD_W - 10);
    const ty = rng.range(10, 184);
    const t = tiles[ty]?.[tx];
    if (!t || t.solid || t.buildingId || isAnyRoad(tx, ty)) continue;
    if (Math.hypot(tx - 148, ty - 106) < 6) continue;

    const d = t.district;
    if (d === 'slums' && gangCount < 24) {
      gangCount++;
      spawnActor(tx, ty, 'gang', 'gang', rng.pick(['bat', 'pistol', 'smg', 'katana']), {
        isBounty: gangCount <= 3,
      });
    } else if ((d === 'military' || d === 'downtown' || d === 'city_hall') && copCount < 18 && rng.chance(0.38)) {
      copCount++;
      spawnActor(tx, ty, d === 'military' ? 'swat' : 'cop', 'cop', d === 'military' ? 'rifle' : 'pistol');
    } else if (d === 'industrial' || d === 'port') {
      spawnActor(tx, ty, 'worker', 'citizen', 'pipe');
    } else if (d === 'rich_hills' && rng.chance(0.55)) {
      spawnActor(tx, ty, 'rich', 'citizen', 'fists', { isRich: true });
    } else if (civCount < 55) {
      civCount++;
      spawnActor(tx, ty, 'citizen', 'citizen', 'fists');
    }
  }

  // Living Wildlife Animals across parks, forests, suburbs, beach & downtown
  for (let i = 0; i < 42; i++) {
    const tx = rng.range(14, WORLD_W - 10);
    const ty = rng.range(10, 186);
    const t = tiles[ty]?.[tx];
    if (!t || t.solid || t.buildingId || isAnyRoad(tx, ty)) continue;
    const d = t.district;
    const species: AnimalSpecies =
      d === 'forest' ? rng.pick(['deer', 'monkey']) :
      d === 'central_park' ? rng.pick(['pigeon', 'dog', 'deer']) :
      rng.pick(['dog', 'cat', 'pigeon']);

    animals.push({
      id: nextAnimalId++,
      species,
      x: tx * TILE_SIZE + 16,
      y: ty * TILE_SIZE + 16,
      vx: 0,
      vy: 0,
      angle: rng.next() * Math.PI * 2,
      hp: species === 'deer' ? 45 : 22,
      maxHp: species === 'deer' ? 45 : 22,
      speed: species === 'deer' ? 145 : species === 'pigeon' ? 110 : 95,
      state: 'wander',
      timer: rng.range(1, 5),
      hurtTimer: 0,
      hopPhase: rng.next() * 6,
      dead: false,
    });
  }

  // World Pickups (weapons, armor, cash stashes, medkits) in alleys, warehouses & forest camps
  const stashSpots: Array<{ tx: number; ty: number; kind: Pickup['kind']; amount: number; weaponId?: WeaponId }> = [
    { tx: 145, ty: 108, kind: 'cash', amount: 35 },
    { tx: 96, ty: 146, kind: 'weapon', amount: 1, weaponId: 'bat' },
    { tx: 150, ty: 150, kind: 'weapon', amount: 1, weaponId: 'pistol' },
    { tx: 170, ty: 44, kind: 'weapon', amount: 1, weaponId: 'rifle' },
    { tx: 222, ty: 146, kind: 'scrap', amount: 14 },
    { tx: 244, ty: 186, kind: 'armor', amount: 35 },
    { tx: 46, ty: 33, kind: 'medkit', amount: 2 },
    { tx: 106, ty: 36, kind: 'soda', amount: 1 },
  ];
  for (const s of stashSpots) {
    if (tiles[s.ty]?.[s.tx] && !tiles[s.ty][s.tx].solid) {
      pickups.push({
        id: nextPickupId++,
        x: s.tx * TILE_SIZE + 16,
        y: s.ty * TILE_SIZE + 16,
        kind: s.kind,
        amount: s.amount,
        weaponId: s.weaponId,
        bobPhase: rng.next() * 6,
      });
    }
  }

  // Guarantee clean Downtown Plaza player spawn
  if (tiles[106]?.[148]) {
    tiles[106][148].prop = 'none';
    tiles[106][148].solid = false;
  }

  void DISTRICT_NAMES;

  return {
    tiles,
    buildings,
    actors,
    animals,
    vehicles,
    pickups,
    stations,
    playerSpawn: { x: 148 * TILE_SIZE + 16, y: 106 * TILE_SIZE + 16 },
    nextActorId,
    nextAnimalId,
    nextVehicleId,
    nextPickupId,
  };
}
