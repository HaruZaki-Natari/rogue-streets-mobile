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
import { OLD_WORLD_W, PM_OFFICE } from './governmentQuarter';
import { PRIME_MINISTER } from './featureConfig';
import { ROAD_CONFIG } from './config';
import { decorateWorld, hash } from './decor';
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

// Main arterial avenues across the 480x320 mega world
export const H_ROADS = [78, 130, 200, 254];
export const V_ROADS = [110, 210, 312, 388, 520];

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
  if (tx >= 286) {
    // Deep cargo harbor basin along SE coast
    return 260 + Math.round(Math.sin(tx * 0.1) * 1.5);
  }
  // Organic undulating Sunset Bayshore along south coast
  const wave = Math.sin(tx * 0.032) * 5.2 + Math.cos(tx * 0.09) * 2.4;
  return Math.round(274 + wave);
}

function westCoastX(ty: number): number {
  if (ty < 92) return 0;
  return Math.max(0, Math.round(14 + Math.sin(ty * 0.06) * 4.2 + Math.cos(ty * 0.13) * 2.0));
}

function riverCenterX(ty: number): number {
  // Scenic winding river from Timberwood Forest Lake (~48, 34) down to Sunset Bayshore (~54, 274)
  return Math.round(52 + Math.sin(ty * 0.048) * 8 + Math.cos(ty * 0.11) * 3);
}

function districtFor(tx: number, ty: number): DistrictType {
  // เขตตะวันออกใหม่
  if (tx >= OLD_WORLD_W) {
    if (ty >= 262) return 'port';
    if (ty <= 77 || ty >= 202) return 'suburbs';
    return 'city_hall';
  }
  if (ty >= 262) {
    return tx >= 284 ? 'port' : 'beach';
  }
  if (ty >= 200) {
    return tx >= 284 ? (ty >= 230 ? 'port' : 'industrial') : 'slums';
  }
  if (ty <= 77) {
    if (tx <= 109) return 'forest';
    if (tx <= 209) return 'central_park';
    if (tx <= 311) return 'military';
    return 'suburbs';
  }
  // Middle band: ty 78..199
  if (tx <= 109) return 'rich_hills';
  if (tx >= 314) return 'airport';
  if (tx >= 214 && tx <= 260 && ty >= 82 && ty <= 128) return 'city_hall';
  return 'downtown';
}

function isMainRoadH(ty: number): boolean {
  for (const r of H_ROADS) {
    if (ty >= r - ROAD_CONFIG.tilesBeforeCenter && ty <= r + ROAD_CONFIG.tilesAfterCenter) return true;
  }
  return false;
}

function isMainRoadV(tx: number): boolean {
  for (const r of V_ROADS) {
    if (tx >= r - ROAD_CONFIG.tilesBeforeCenter && tx <= r + ROAD_CONFIG.tilesAfterCenter) return true;
  }
  return false;
}

function isMinorRoadH(ty: number, tx: number): boolean {
  if (ty >= 163 && ty <= 166 && tx >= 112 && tx <= 311) return true; // Downtown mid-street (4 tiles)
  if (ty >= 225 && ty <= 228 && tx >= 112 && tx <= 282) return true; // Trenches inner street (4 tiles)
  if (ty >= 39 && ty <= 42 && tx >= 314 && tx <= 474) return true; // Suburbs northern street (4 tiles)
  return false;
}

function isMinorRoadV(tx: number, ty: number): boolean {
  if (tx >= 159 && tx <= 162 && ty >= 80 && ty <= 199) return true; // Downtown West avenue (4 tiles)
  if (tx >= 261 && tx <= 264 && ty >= 80 && ty <= 199) return true; // Downtown East avenue (4 tiles)
  if (tx >= 427 && tx <= 430 && ty >= 8 && ty <= 77) return true; // Suburbs East street (4 tiles)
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

  // 1. BASE TERRAIN & BIOMES (480 x 320)
  for (let ty = 0; ty < WORLD_H; ty++) {
    const row: Tile[] = [];
    for (let tx = 0; tx < WORLD_W; tx++) {
      const dist = districtFor(tx, ty);
      if (tx >= OLD_WORLD_W) {
        const h = hash(tx, ty, seed);
        const sea = ty >= coastY(tx);
        const lawn = dist === 'city_hall' ? (h < 0.12 ? 'grass_flower' : 'grass') : h < 0.14 ? 'grass_flower' : 'grass';
        row.push({ ground: sea ? 'water' : lawn, prop: 'none', hp: 0, maxHp: 0, variant: Math.floor(h * 100), scorch: 0, solid: sea, district: dist });
        continue;
      }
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
        ground = ty >= 260 ? 'sand' : 'grass';
      }

      // Ocean coastlines
      const cy = coastY(tx);
      const wx = westCoastX(ty);
      if (ty >= cy || tx < wx) {
        ground = 'water';
      } else if (ty >= cy - 6 && tx < 284) {
        ground = 'sand';
      } else if (tx >= wx && tx <= wx + 3 && ty >= 92) {
        ground = 'sand';
      }

      // Organic scenic river from north forest lake down into bay
      if (ty >= 34 && ty < cy - 1 && tx >= 34 && tx <= 74) {
        const rcx = riverCenterX(ty);
        if (Math.abs(tx - rcx) <= 2) {
          ground = 'water';
        } else if (Math.abs(tx - rcx) === 3 && dist !== 'downtown') {
          ground = 'sand';
        }
      }

      // Timberwood Forest Lake (tx: 37..59, ty: 27..41)
      if (Math.hypot((tx - 48) / 11, (ty - 34) / 7) <= 1.0) {
        ground = 'water';
      }

      // Botanical Central Park Swan Lake (tx: 142..174, ty: 29..47)
      if (Math.hypot((tx - 158) / 16, (ty - 38) / 9) <= 1.0) {
        ground = 'water';
      }

      // Maplewood Suburbs Reflection Pond (tx: 351..365, ty: 54..62)
      if (Math.hypot((tx - 358) / 7, (ty - 58) / 4.2) <= 1.0) {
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

  // 2. ARTERIAL HIGHWAYS, STREETS, BRIDGES, TWIN RUNWAYS & FREIGHT RAIL
  for (let ty = 0; ty < WORLD_H; ty++) {
    for (let tx = 0; tx < WORLD_W; tx++) {
      const cy = coastY(tx);
      const wx = westCoastX(ty);
      if (ty >= cy || tx < wx) continue;

      const rh = isMainRoadH(ty) || isMinorRoadH(ty, tx);
      const rv = isMainRoadV(tx) || isMinorRoadV(tx, ty);
      if (rh || rv) {
        const isHwyH = (ty >= 77 && ty <= 80) || (ty >= 199 && ty <= 202);
        const isHwyV = (tx >= 109 && tx <= 112) || (tx >= 311 && tx <= 314);
        const wasWater = tiles[ty][tx].ground === 'water';
        if (wasWater) {
          tiles[ty][tx].ground = 'bridge';
          tiles[ty][tx].solid = false;
        } else if (rh && rv) {
          tiles[ty][tx].ground = isHwyH || isHwyV ? 'highway_x' : 'road_x';
        } else if (rh) {
          tiles[ty][tx].ground = isHwyH ? 'highway_h' : 'road_h';
        } else {
          tiles[ty][tx].ground = isHwyV ? 'highway_v' : 'road_v';
        }
        tiles[ty][tx].solid = false;

        // Clean 2-tile sidewalk apron along non-bridge roads so curb props stay clear of cars
        const pad = ROAD_CONFIG.sidewalkSetbackTiles;
        for (let oy = -pad; oy <= pad; oy++) {
          for (let ox = -pad; ox <= pad; ox++) {
            if (ox === 0 && oy === 0) continue;
            if (Math.abs(ox) === pad && Math.abs(oy) === pad) continue;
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
  }

  // Winding park cobble path & forest dirt hiking trail
  for (let tx = 116; tx <= 204; tx++) {
    const py = Math.round(54 + Math.sin(tx * 0.11) * 4.2);
    for (let dy = 0; dy <= 1; dy++) {
      if (tiles[py + dy]?.[tx] && tiles[py + dy][tx].ground !== 'water') {
        tiles[py + dy][tx].ground = 'cobble';
      }
    }
  }
  for (let tx = 16; tx <= 104; tx++) {
    const py = Math.round(58 + Math.cos(tx * 0.085) * 4.8);
    if (tiles[py]?.[tx] && tiles[py][tx].ground !== 'water') {
      tiles[py][tx].ground = 'dirt';
    }
  }

  // Skyway Airfield Twin Runways (preserve E-W crossing at V_388)
  for (const [ry1, ry2, rx1, rx2] of [[112, 119, 324, 470], [150, 157, 330, 466]] as const) {
    const midY = Math.floor((ry1 + ry2) / 2);
    for (let ty = ry1; ty <= ry2; ty++) {
      for (let tx = rx1; tx <= rx2; tx++) {
        if (tiles[ty]?.[tx] && !isMainRoadV(tx)) {
          const isCenter = ty === midY || ty === midY + 1;
          tiles[ty][tx].ground = isCenter && tx % 4 < 2 ? 'runway_mark' : 'runway_h';
          tiles[ty][tx].solid = false;
        }
      }
    }
  }
  occupiedRects.push({ x1: 322, y1: 110, x2: 472, y2: 121 });
  occupiedRects.push({ x1: 328, y1: 148, x2: 468, y2: 159 });

  // Industrial & Port Freight Rail Line (ty: 222..223, tx: 284..475)
  for (let tx = 284; tx <= 475; tx++) {
    for (let ty = 222; ty <= 223; ty++) {
      if (tiles[ty]?.[tx] && !isMainRoadV(tx)) {
        tiles[ty][tx].ground = 'rail_h';
        tiles[ty][tx].solid = false;
      }
    }
  }
  occupiedRects.push({ x1: 284, y1: 220, x2: 476, y2: 225 });

  // Downtown Central Grand Brick Plaza (tx: 218..252, ty: 138..160)
  for (let ty = 138; ty <= 160; ty++) {
    for (let tx = 218; tx <= 252; tx++) {
      if (tiles[ty]?.[tx] && !isAnyRoad(tx, ty)) {
        tiles[ty][tx].ground = 'brick_plaza';
        tiles[ty][tx].solid = false;
      }
    }
  }
  occupiedRects.push({ x1: 217, y1: 137, x2: 253, y2: 161 });

  // Sunset Bayshore Boardwalk & 3 Ocean Piers + Cliffside Heights West Coast Piers
  for (let tx = 132; tx <= 246; tx++) {
    if (tiles[268]?.[tx] && tiles[268][tx].ground !== 'water') {
      tiles[268][tx].ground = 'wood_dock';
      tiles[269][tx].ground = 'wood_dock';
    }
  }
  for (const px of [148, 194, 232]) {
    for (let py = 270; py <= 294; py++) {
      for (let dx = 0; dx <= 2; dx++) {
        if (tiles[py]?.[px + dx]) {
          tiles[py][px + dx].ground = 'wood_dock';
          tiles[py][px + dx].solid = false;
        }
      }
    }
  }
  for (const py of [98, 136, 174]) {
    const startX = Math.max(4, westCoastX(py) - 1);
    for (let px = Math.max(2, startX - 10); px <= startX + 3; px++) {
      for (let dy = 0; dy <= 1; dy++) {
        if (tiles[py + dy]?.[px]) {
          tiles[py + dy][px].ground = 'wood_dock';
          tiles[py + dy][px].solid = false;
        }
      }
    }
  }

  // 4 Mega Harbor Quays protruding into Mega Cargo Port bay (ty: 258..304)
  const harborQuays = [300, 344, 396, 442];
  for (const quayX of harborQuays) {
    for (let py = 257; py <= 304; py++) {
      for (let qx = quayX; qx < quayX + 14; qx++) {
        if (tiles[py]?.[qx]) {
          tiles[py][qx].ground = py > 299 ? 'wood_dock' : 'floor_concrete';
          tiles[py][qx].solid = false;
        }
      }
    }
    occupiedRects.push({ x1: quayX - 1, y1: 256, x2: quayX + 15, y2: 305 });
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
    const baseHp = opts?.hp ?? (role === ('boss' as never) || opts?.isBoss ? 520 : role === 'swat' ? 140 : role === 'cop' || role === 'guard' ? 95 : role === 'gang' ? 78 : 55);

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

    const outsideTy = opts.doorSide === 'north' ? doorTy - 1 : doorTy + 1;
    if (tiles[outsideTy]?.[doorTx]) {
      tiles[outsideTy][doorTx].prop = 'none';
      tiles[outsideTy][doorTx].solid = false;
      if (tw >= 10 && tiles[outsideTy]?.[doorTx + 1]) {
        tiles[outsideTy][doorTx + 1].prop = 'none';
        tiles[outsideTy][doorTx + 1].solid = false;
      }
    }

    // ผนังกั้นห้องต้องไม่ลงตรงช่องประตูหน้า (doorTx, doorTx+1)
    let splitX = tx + Math.floor(tw * 0.52);
    if (splitX >= doorTx - 1 && splitX <= doorTx + 1) splitX = Math.min(doorTx + 2, tx + tw - 4);
    const splitY = ty + Math.floor(th * 0.5);

    if (opts.interiorPreset === 'house' || opts.interiorPreset === 'mansion') {
      if (tw >= 9 && th >= 8) {
        for (let y = ty + 1; y < ty + th - 1; y++) {
          if (y !== ty + 2 && y !== ty + th - 3) {
            setTile(splitX, y, baseFloor, 'interior_wall', bid);
          } else {
            setTile(splitX, y, baseFloor, 'door', bid);
          }
        }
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

        setProp(tx + tw - 2, ty + th - 2, 'bed');
        setProp(splitX + 1, ty + th - 2, 'wardrobe');
        setProp(tx + tw - 3, ty + th - 2, 'rug');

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
      if (!tiles[outsideTy]?.[tx + 1]?.solid) setProp(tx + 1, outsideTy, 'mailbox');
      if (!tiles[outsideTy]?.[tx + tw - 2]?.solid) setProp(tx + tw - 2, outsideTy, 'wheelie_bin');
      if (opts.interiorPreset === 'mansion' && !tiles[outsideTy]?.[tx]?.solid) {
        setProp(tx, outsideTy, 'hedge');
      }
    } else if (opts.interiorPreset === 'shop') {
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
          shopType: opts.shopType ?? 'chop_shop',
          shopLabel: opts.shopLabel ?? opts.name,
          name:
            opts.shopType === 'scrap_yard'
              ? 'Scrapper Gus'
              : opts.shopType === 'garage'
              ? 'Tuner Vince'
              : 'Grease Rat',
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

    if (opts.shopType) {
      const isGarageLike = opts.shopType === 'garage' || opts.shopType === 'chop_shop';
      stations.push({
        id: nextStationId++,
        type: opts.shopType,
        label: opts.shopLabel ?? opts.name,
        shortIcon:
          opts.shopType === 'gun_shop'
            ? '🔫'
            : opts.shopType === 'clinic'
            ? '🏥'
            : isGarageLike
            ? '🔧'
            : opts.shopType === 'scrap_yard'
            ? '⚙️'
            : opts.shopType === 'black_market'
            ? '🕶'
            : opts.shopType === 'gym'
            ? '🥊'
            : '🍔',
        color: isGarageLike ? '#06b6d4' : opts.awningColor ?? '#38bdf8',
        // Put garage service bays outside the front door apron so players can drive straight up!
        x: (isGarageLike ? doorTx : tx + 2) * TILE_SIZE + 16,
        y: (isGarageLike ? Math.min(WORLD_H - 2, ty + th + 2) : ty + 2) * TILE_SIZE + 16,
        width: isGarageLike ? 64 : 44,
        height: isGarageLike ? 64 : 44,
      });
    }
    return def;
  };

  // =========================================================================
  // 4. HAND-CRAFTED 480x320 HERO DISTRICTS & BUILDINGS (Zero overlaps!)
  // =========================================================================

  // --- CAPITOL CITADEL & SUPREME COURT (tx: 214..260, ty: 82..128) ---
  placeBuilding({
    name: 'CAPITOL CITADEL', kind: 'city_hall', tx: 218, ty: 86, tw: 18, th: 13,
    roofStyle: 'dome', roofColor: '#475569', wallColor: '#e2e8f0', awningColor: '#f59e0b',
    interiorPreset: 'city_hall',
  });
  placeBuilding({
    name: 'SUPREME COURTHOUSE', kind: 'bank', tx: 240, ty: 86, tw: 15, th: 11,
    roofStyle: 'dome', roofColor: '#64748b', wallColor: '#cbd5e1', awningColor: '#eab308',
    interiorPreset: 'bank',
  });
  setProp(234, 105, 'fountain');
  setProp(222, 108, 'statue');
  setProp(246, 108, 'statue');
  setProp(222, 102, 'planter_box');
  setProp(246, 102, 'planter_box');

  // --- DOWNTOWN CORE WEST-NORTH (tx: 114..157, ty: 82..127) ---
  placeBuilding({
    name: 'CENTRAL PRECINCT', kind: 'police', tx: 115, ty: 84, tw: 14, th: 10,
    roofStyle: 'concrete', roofColor: '#1e293b', wallColor: '#64748b', awningColor: '#2563eb',
    interiorPreset: 'police',
  });
  placeBuilding({
    name: '24/7 CONVENIENCE MART', kind: 'shop', tx: 132, ty: 84, tw: 11, th: 9,
    roofStyle: 'concrete', roofColor: '#334155', wallColor: '#b5533c', awningColor: '#e11d48',
    interiorPreset: 'shop', shopType: 'diner', shopLabel: '24/7 MART',
  });
  placeBuilding({
    name: 'STARLIGHT 24/7 DINER', kind: 'diner', tx: 145, ty: 84, tw: 11, th: 9,
    roofStyle: 'concrete', roofColor: '#475569', wallColor: '#cbd5e1', awningColor: '#f97316',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'STARLIGHT DINER',
  });
  placeBuilding({
    name: 'CYBER HARDWARE', kind: 'shop', tx: 115, ty: 98, tw: 12, th: 9,
    roofStyle: 'concrete', roofColor: '#0f172a', wallColor: '#334155', awningColor: '#06b6d4',
    interiorPreset: 'armory', shopType: 'gun_shop', shopLabel: 'CYBER HARDWARE',
  });
  placeBuilding({
    name: 'DOWNTOWN PAWN & GOLD', kind: 'bank', tx: 131, ty: 98, tw: 11, th: 9,
    roofStyle: 'brick_flat', roofColor: '#3f3f46', wallColor: '#b45309', awningColor: '#f59e0b',
    interiorPreset: 'bank',
  });
  placeBuilding({
    name: 'ESPRESSO & BAKERY', kind: 'diner', tx: 145, ty: 98, tw: 11, th: 9,
    roofStyle: 'shingle', roofColor: '#78350f', wallColor: '#fde68a', awningColor: '#ea580c',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'ESPRESSO BAKERY',
  });
  placeBuilding({
    name: 'PUBLIC LIBRARY', kind: 'house', tx: 115, ty: 112, tw: 14, th: 10,
    roofStyle: 'shingle', roofColor: '#475569', wallColor: '#d6d3d1', awningColor: '#0284c7',
    interiorPreset: 'mansion',
  });
  placeBuilding({
    name: 'ARCADE & BOWLING', kind: 'gym', tx: 133, ty: 112, tw: 12, th: 9,
    roofStyle: 'concrete', roofColor: '#312e81', wallColor: '#4338ca', awningColor: '#ec4899',
    interiorPreset: 'gym', shopType: 'gym', shopLabel: 'ARCADE CLUB',
  });

  // --- DOWNTOWN CORE CENTER-WEST NORTH (tx: 164..207, ty: 82..127) ---
  placeBuilding({
    name: 'MERCY URGENT CLINIC', kind: 'clinic', tx: 166, ty: 84, tw: 12, th: 9,
    roofStyle: 'concrete', roofColor: '#cbd5e1', wallColor: '#f8fafc', awningColor: '#10b981',
    interiorPreset: 'clinic', shopType: 'clinic', shopLabel: 'MERCY CLINIC',
  });
  placeBuilding({
    name: 'TACTICAL ARMORY', kind: 'shop', tx: 181, ty: 84, tw: 12, th: 9,
    roofStyle: 'brick_flat', roofColor: '#27272a', wallColor: '#991b1b', awningColor: '#dc2626',
    interiorPreset: 'armory', shopType: 'gun_shop', shopLabel: 'TACTICAL ARMORY',
  });
  placeBuilding({
    name: 'IRON FIST GYM', kind: 'gym', tx: 195, ty: 84, tw: 11, th: 9,
    roofStyle: 'tin', roofColor: '#475569', wallColor: '#7c2d12', awningColor: '#f59e0b',
    interiorPreset: 'gym', shopType: 'gym', shopLabel: 'IRON FIST GYM',
  });
  placeBuilding({
    name: 'NATIONAL RESERVE BANK', kind: 'bank', tx: 166, ty: 98, tw: 14, th: 10,
    roofStyle: 'brick_flat', roofColor: '#3f3f46', wallColor: '#d4d4d8', awningColor: '#eab308',
    interiorPreset: 'bank',
  });
  placeBuilding({
    name: 'GOLDEN DRAGON NOODLE', kind: 'diner', tx: 184, ty: 98, tw: 12, th: 9,
    roofStyle: 'shingle', roofColor: '#991b1b', wallColor: '#fef3c7', awningColor: '#dc2626',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'GOLDEN DRAGON',
  });
  placeBuilding({
    name: 'ROYAL CITY PHARMACY', kind: 'clinic', tx: 166, ty: 113, tw: 12, th: 9,
    roofStyle: 'concrete', roofColor: '#e2e8f0', wallColor: '#f1f5f9', awningColor: '#14b8a6',
    interiorPreset: 'clinic', shopType: 'clinic', shopLabel: 'CITY PHARMACY',
  });
  placeBuilding({
    name: 'GRAND CITY MOTEL', kind: 'house', tx: 182, ty: 113, tw: 14, th: 10,
    roofStyle: 'shingle', roofColor: '#78350f', wallColor: '#d97706', awningColor: '#38bdf8',
    interiorPreset: 'house', shopType: 'motel', shopLabel: 'CITY MOTEL ($45 Rest)',
  });

  // --- DOWNTOWN MID-BAND & SOUTH-BAND ---
  placeBuilding({
    name: 'DOWNTOWN BOXING CLUB', kind: 'gym', tx: 115, ty: 135, tw: 12, th: 9,
    roofStyle: 'tin', roofColor: '#7c2d12', wallColor: '#9a3412', awningColor: '#f97316',
    interiorPreset: 'gym', shopType: 'gym', shopLabel: 'BOXING CLUB',
  });
  placeBuilding({
    name: 'NEON NIGHTCLUB', kind: 'diner', tx: 131, ty: 135, tw: 12, th: 10,
    roofStyle: 'concrete', roofColor: '#1e1b4b', wallColor: '#312e81', awningColor: '#ec4899',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'NEON CLUB',
  });
  placeBuilding({
    name: 'MIDTOWN SUPERMARKET', kind: 'shop', tx: 145, ty: 135, tw: 12, th: 10,
    roofStyle: 'concrete', roofColor: '#334155', wallColor: '#e2e8f0', awningColor: '#16a34a',
    interiorPreset: 'shop', shopType: 'diner', shopLabel: 'SUPERMARKET',
  });
  placeBuilding({
    name: 'METRO LOFTS RESIDENCE', kind: 'house', tx: 115, ty: 148, tw: 13, th: 10,
    roofStyle: 'brick_flat', roofColor: '#44403c', wallColor: '#b5533c',
    interiorPreset: 'mansion',
  });
  placeBuilding({
    name: 'TELEGRAPH DISPATCH', kind: 'shop', tx: 132, ty: 149, tw: 12, th: 9,
    roofStyle: 'concrete', roofColor: '#1e3a8a', wallColor: '#cbd5e1', awningColor: '#38bdf8',
    interiorPreset: 'terminal',
  });
  placeBuilding({
    name: 'BRICKHOUSE BISTRO', kind: 'diner', tx: 166, ty: 135, tw: 11, th: 9,
    roofStyle: 'brick_flat', roofColor: '#7f1d1d', wallColor: '#b5533c', awningColor: '#f59e0b',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'BRICK BISTRO',
  });
  placeBuilding({
    name: 'SECURITY ANNEX', kind: 'police', tx: 180, ty: 135, tw: 12, th: 9,
    roofStyle: 'concrete', roofColor: '#1e293b', wallColor: '#475569', awningColor: '#2563eb',
    interiorPreset: 'police',
  });
  placeBuilding({
    name: 'CORNER BODEGA', kind: 'shop', tx: 195, ty: 135, tw: 11, th: 9,
    roofStyle: 'brick_flat', roofColor: '#57534e', wallColor: '#d97706', awningColor: '#22c55e',
    interiorPreset: 'shop', shopType: 'diner', shopLabel: 'CORNER BODEGA',
  });
  placeBuilding({
    name: 'HIGHRISE APARTMENTS', kind: 'house', tx: 166, ty: 148, tw: 14, th: 10,
    roofStyle: 'concrete', roofColor: '#334155', wallColor: '#94a3b8',
    interiorPreset: 'mansion',
  });
  placeBuilding({
    name: 'MIDTOWN MEDICAL LAB', kind: 'clinic', tx: 184, ty: 148, tw: 12, th: 10,
    roofStyle: 'concrete', roofColor: '#e2e8f0', wallColor: '#f8fafc', awningColor: '#10b981',
    interiorPreset: 'clinic', shopType: 'clinic', shopLabel: 'MEDICAL LAB',
  });
  placeBuilding({
    name: 'NIGHT OWL BURGERS', kind: 'diner', tx: 115, ty: 170, tw: 12, th: 9,
    roofStyle: 'concrete', roofColor: '#475569', wallColor: '#fde68a', awningColor: '#f97316',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'NIGHT OWL',
  });
  placeBuilding({
    name: 'BAIL BONDS & LOANS', kind: 'bank', tx: 131, ty: 170, tw: 12, th: 9,
    roofStyle: 'brick_flat', roofColor: '#3f3f46', wallColor: '#d6d3d1', awningColor: '#eab308',
    interiorPreset: 'bank',
  });
  placeBuilding({
    name: 'UNION HARDWARE', kind: 'shop', tx: 146, ty: 170, tw: 11, th: 9,
    roofStyle: 'tin', roofColor: '#57534e', wallColor: '#9a3412', awningColor: '#f59e0b',
    interiorPreset: 'shop', shopType: 'diner', shopLabel: 'UNION MART',
  });
  placeBuilding({
    name: 'GOLD VAULT EXCHANGE', kind: 'bank', tx: 166, ty: 170, tw: 14, th: 10,
    roofStyle: 'brick_flat', roofColor: '#27272a', wallColor: '#e2e8f0', awningColor: '#facc15',
    interiorPreset: 'bank',
  });
  placeBuilding({
    name: 'DOWNTOWN SAFEHOUSE', kind: 'house', tx: 184, ty: 170, tw: 12, th: 9,
    roofStyle: 'shingle', roofColor: '#1e3a8a', wallColor: '#b5533c', awningColor: '#22c55e',
    interiorPreset: 'house', shopType: 'safehouse', shopLabel: 'SAFEHOUSE DEED',
  });
  placeBuilding({
    name: 'PLAZA DELI & GROCERY', kind: 'shop', tx: 216, ty: 170, tw: 12, th: 9,
    roofStyle: 'concrete', roofColor: '#334155', wallColor: '#b5533c', awningColor: '#22c55e',
    interiorPreset: 'shop', shopType: 'diner', shopLabel: 'PLAZA DELI',
  });
  placeBuilding({
    name: 'CENTRAL GUNS & AMMO', kind: 'shop', tx: 232, ty: 170, tw: 12, th: 9,
    roofStyle: 'brick_flat', roofColor: '#27272a', wallColor: '#7f1d1d', awningColor: '#ef4444',
    interiorPreset: 'armory', shopType: 'gun_shop', shopLabel: 'CENTRAL GUNS',
  });
  placeBuilding({
    name: 'CAPITOL SUITES HOTEL', kind: 'house', tx: 247, ty: 170, tw: 12, th: 10,
    roofStyle: 'shingle', roofColor: '#312e81', wallColor: '#e2e8f0', awningColor: '#38bdf8',
    interiorPreset: 'mansion', shopType: 'motel', shopLabel: 'CAPITOL SUITES ($45)',
  });
  placeBuilding({
    name: 'CITY PRECINCT SOUTH', kind: 'police', tx: 216, ty: 184, tw: 14, th: 10,
    roofStyle: 'concrete', roofColor: '#1e293b', wallColor: '#64748b', awningColor: '#2563eb',
    interiorPreset: 'police',
  });
  placeBuilding({
    name: 'CIVIC URGENT CARE', kind: 'clinic', tx: 235, ty: 184, tw: 12, th: 10,
    roofStyle: 'concrete', roofColor: '#cbd5e1', wallColor: '#f8fafc', awningColor: '#10b981',
    interiorPreset: 'clinic', shopType: 'clinic', shopLabel: 'CIVIC CARE',
  });
  placeBuilding({
    name: 'MIDTOWN AUTO GARAGE', kind: 'warehouse', tx: 251, ty: 184, tw: 13, th: 9,
    roofStyle: 'tin', roofColor: '#0f172a', wallColor: '#475569', awningColor: '#06b6d4',
    interiorPreset: 'chop_shop', shopType: 'garage', shopLabel: 'MOD GARAGE',
  });

  // --- DOWNTOWN EAST SIDE (tx: 266..309, ty: 82..197) ---
  placeBuilding({
    name: 'EASTSIDE MART', kind: 'shop', tx: 268, ty: 84, tw: 11, th: 9,
    roofStyle: 'concrete', roofColor: '#334155', wallColor: '#cbd5e1', awningColor: '#e11d48',
    interiorPreset: 'shop', shopType: 'diner', shopLabel: 'EASTSIDE MART',
  });
  placeBuilding({
    name: 'TOKYO RAMEN BAR', kind: 'diner', tx: 282, ty: 84, tw: 11, th: 9,
    roofStyle: 'shingle', roofColor: '#7f1d1d', wallColor: '#fef3c7', awningColor: '#f97316',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'TOKYO RAMEN',
  });
  placeBuilding({
    name: 'EAST BANK TRUST', kind: 'bank', tx: 296, ty: 84, tw: 12, th: 10,
    roofStyle: 'brick_flat', roofColor: '#3f3f46', wallColor: '#d4d4d8', awningColor: '#eab308',
    interiorPreset: 'bank',
  });
  placeBuilding({
    name: 'EASTSIDE FITNESS', kind: 'gym', tx: 268, ty: 100, tw: 11, th: 9,
    roofStyle: 'tin', roofColor: '#475569', wallColor: '#7c2d12', awningColor: '#f59e0b',
    interiorPreset: 'gym', shopType: 'gym', shopLabel: 'EASTSIDE GYM',
  });
  placeBuilding({
    name: 'AIRLINE CREW INN', kind: 'house', tx: 284, ty: 100, tw: 14, th: 10,
    roofStyle: 'shingle', roofColor: '#1e3a8a', wallColor: '#e2e8f0', awningColor: '#38bdf8',
    interiorPreset: 'mansion', shopType: 'motel', shopLabel: 'CREW INN ($45)',
  });
  placeBuilding({
    name: 'EASTSIDE CLINIC', kind: 'clinic', tx: 268, ty: 136, tw: 12, th: 9,
    roofStyle: 'concrete', roofColor: '#cbd5e1', wallColor: '#f8fafc', awningColor: '#10b981',
    interiorPreset: 'clinic', shopType: 'clinic', shopLabel: 'EASTSIDE CLINIC',
  });
  placeBuilding({
    name: 'PIZZA PALACE', kind: 'diner', tx: 284, ty: 136, tw: 12, th: 9,
    roofStyle: 'brick_flat', roofColor: '#7f1d1d', wallColor: '#b5533c', awningColor: '#ef4444',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'PIZZA PALACE',
  });
  placeBuilding({
    name: 'COPPER SAFEHOUSE', kind: 'house', tx: 268, ty: 150, tw: 12, th: 9,
    roofStyle: 'shingle', roofColor: '#365314', wallColor: '#d6b48c', awningColor: '#22c55e',
    interiorPreset: 'house', shopType: 'safehouse', shopLabel: 'COPPER SAFEHOUSE',
  });
  placeBuilding({
    name: 'EASTSIDE MOD SHOP', kind: 'warehouse', tx: 285, ty: 150, tw: 12, th: 9,
    roofStyle: 'tin', roofColor: '#1e293b', wallColor: '#64748b', awningColor: '#06b6d4',
    interiorPreset: 'chop_shop', shopType: 'garage', shopLabel: 'EASTSIDE MODS',
  });
  placeBuilding({
    name: 'FREIGHT LOGISTICS HQ', kind: 'warehouse', tx: 268, ty: 170, tw: 14, th: 10,
    roofStyle: 'tin', roofColor: '#475569', wallColor: '#64748b',
    interiorPreset: 'warehouse',
  });
  placeBuilding({
    name: '24H GAS & SNACKS', kind: 'shop', tx: 286, ty: 170, tw: 12, th: 9,
    roofStyle: 'concrete', roofColor: '#0284c7', wallColor: '#f8fafc', awningColor: '#eab308',
    interiorPreset: 'shop', shopType: 'diner', shopLabel: '24H SNACKS',
  });

  // --- DOWNTOWN GRAND CENTRAL PLAZA (tx: 218..252, ty: 138..160) ---
  setProp(235, 149, 'fountain');
  setProp(222, 141, 'work_board');
  setProp(230, 140, 'market_stall');
  setProp(242, 140, 'market_stall');
  setProp(222, 156, 'picnic_umbrella');
  setProp(244, 156, 'picnic_umbrella');
  setProp(219, 149, 'atm');
  setProp(250, 149, 'vending');
  spawnActor(222, 142, 'quest_giver', 'citizen', 'pistol', {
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
    x: 222 * TILE_SIZE + 16,
    y: 141 * TILE_SIZE + 16,
    width: 40,
    height: 40,
  });

  // --- MAPLEWOOD SUBURBS (NE: tx 316..474, ty 8..74) ---
  const suburbHomes: Array<[number, number, number, number]> = [
    [318, 12, 11, 9], [332, 12, 11, 9], [346, 12, 12, 9], [361, 12, 11, 9], [375, 12, 11, 9],
    [318, 26, 12, 9], [334, 26, 11, 9], [366, 26, 12, 9],
    [393, 12, 11, 9], [408, 12, 12, 9], [409, 26, 12, 9],
    [434, 12, 12, 9], [450, 12, 12, 9], [434, 26, 14, 10], [452, 26, 12, 9],
    [318, 46, 11, 9], [333, 46, 11, 9], [333, 61, 11, 9], [374, 58, 11, 9],
    [393, 46, 11, 9], [393, 61, 11, 9], [408, 61, 11, 9],
    [450, 46, 12, 9], [434, 61, 12, 9], [450, 61, 12, 9],
  ];
  const roofPalette = ['#7f1d1d', '#1e3a8a', '#365314', '#78350f', '#4c1d95', '#0f766e'];
  suburbHomes.forEach(([bx, by, tw, th], i) => {
    placeBuilding({
      name: i === 13 ? 'MAPLEWOOD ACADEMY' : `MAPLEWOOD HOME #${i + 1}`,
      kind: 'house',
      tx: bx,
      ty: by,
      tw,
      th,
      roofStyle: 'shingle',
      roofColor: roofPalette[i % roofPalette.length],
      wallColor: i % 3 === 0 ? '#e2e8f0' : i % 3 === 1 ? '#d6b48c' : '#fde68a',
      interiorPreset: tw >= 13 ? 'mansion' : 'house',
    });
  });
  placeBuilding({
    name: 'SUBURB FAMILY CLINIC', kind: 'clinic', tx: 349, ty: 26, tw: 12, th: 9,
    roofStyle: 'shingle', roofColor: '#0284c7', wallColor: '#f8fafc', awningColor: '#10b981',
    interiorPreset: 'clinic', shopType: 'clinic', shopLabel: 'SUBURB CLINIC',
  });
  placeBuilding({
    name: 'SUBURB PANCAKE DINER', kind: 'diner', tx: 393, ty: 26, tw: 12, th: 9,
    roofStyle: 'shingle', roofColor: '#9a3412', wallColor: '#fef3c7', awningColor: '#f97316',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'PANCAKE DINER',
  });
  placeBuilding({
    name: 'SUBURB CORNER MART', kind: 'shop', tx: 318, ty: 61, tw: 11, th: 9,
    roofStyle: 'concrete', roofColor: '#475569', wallColor: '#b5533c', awningColor: '#22c55e',
    interiorPreset: 'shop', shopType: 'diner', shopLabel: 'CORNER MART',
  });
  placeBuilding({
    name: 'SUBURB SAFEHOUSE', kind: 'house', tx: 408, ty: 46, tw: 11, th: 9,
    roofStyle: 'shingle', roofColor: '#166534', wallColor: '#e2e8f0', awningColor: '#22c55e',
    interiorPreset: 'house', shopType: 'safehouse', shopLabel: 'SUBURB SAFEHOUSE',
  });
  placeBuilding({
    name: 'MAPLEWOOD BAKERY', kind: 'diner', tx: 434, ty: 46, tw: 11, th: 9,
    roofStyle: 'shingle', roofColor: '#78350f', wallColor: '#fde68a', awningColor: '#f59e0b',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'MAPLE BAKERY',
  });

  // --- CLIFFSIDE HEIGHTS LUXURY VILLAS (West Coast: tx 22..107, ty 82..197) ---
  const villaCoords = [
    [24, 84], [24, 108], [24, 136],
    [74, 84], [92, 84], [74, 108], [92, 108],
    [74, 160], [92, 160],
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
      roofColor: i % 2 === 0 ? '#1e3a8a' : '#0f766e',
      wallColor: '#f8fafc',
      awningColor: '#38bdf8',
      interiorPreset: 'mansion',
    });
    if (b && isAreaFree(vx + 2, vy + 12, 6, 3, 1)) {
      for (let py = vy + 12; py <= vy + 14; py++) {
        for (let px = vx + 2; px <= vx + 6; px++) {
          setTile(px, py, 'pool_water', 'none');
        }
      }
      occupiedRects.push({ x1: vx + 1, y1: vy + 11, x2: vx + 7, y2: vy + 15 });
    }
  });
  placeBuilding({
    name: 'CLIFFSIDE YACHT CLUB', kind: 'diner', tx: 24, ty: 166, tw: 13, th: 10,
    roofStyle: 'shingle', roofColor: '#0284c7', wallColor: '#f8fafc', awningColor: '#38bdf8',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'YACHT CLUB',
  });
  placeBuilding({
    name: 'CLIFFSIDE BOUTIQUE', kind: 'shop', tx: 92, ty: 136, tw: 12, th: 9,
    roofStyle: 'concrete', roofColor: '#334155', wallColor: '#f1f5f9', awningColor: '#ec4899',
    interiorPreset: 'shop', shopType: 'diner', shopLabel: 'BOUTIQUE MART',
  });
  placeBuilding({
    name: 'ESTATE SECURITY GATE', kind: 'police', tx: 74, ty: 184, tw: 12, th: 9,
    roofStyle: 'concrete', roofColor: '#1e293b', wallColor: '#94a3b8', awningColor: '#2563eb',
    interiorPreset: 'police',
  });

  // --- THE TRENCHES SLUMS (South-Central: tx 114..280, ty: 204..252) ---
  placeBuilding({
    name: 'RUSTY CHOP SHOP', kind: 'warehouse', tx: 116, ty: 206, tw: 13, th: 9,
    roofStyle: 'tin', roofColor: '#57534e', wallColor: '#78716c', awningColor: '#f97316',
    interiorPreset: 'chop_shop', shopType: 'chop_shop', shopLabel: 'CHOP SHOP',
  });
  placeBuilding({
    name: 'UNDERGROUND BLACK MARKET', kind: 'shop', tx: 135, ty: 206, tw: 12, th: 9,
    roofStyle: 'tin', roofColor: '#27272a', wallColor: '#44403c', awningColor: '#a855f7',
    interiorPreset: 'black_market', shopType: 'black_market', shopLabel: 'BLACK MARKET',
  });
  placeBuilding({
    name: 'PIT FIGHT CLUB', kind: 'gym', tx: 153, ty: 206, tw: 12, th: 9,
    roofStyle: 'tin', roofColor: '#7f1d1d', wallColor: '#451a03', awningColor: '#ef4444',
    interiorPreset: 'gym', shopType: 'gym', shopLabel: 'PIT FIGHT CLUB',
  });
  placeBuilding({
    name: 'SCRAPYARD BAR & GRILL', kind: 'diner', tx: 194, ty: 206, tw: 12, th: 9,
    roofStyle: 'tin', roofColor: '#78350f', wallColor: '#9a3412', awningColor: '#f59e0b',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'SCRAPYARD BAR',
  });
  placeBuilding({
    name: 'BACK-ALLEY ARMS', kind: 'shop', tx: 248, ty: 206, tw: 12, th: 9,
    roofStyle: 'tin', roofColor: '#27272a', wallColor: '#57534e', awningColor: '#dc2626',
    interiorPreset: 'armory', shopType: 'gun_shop', shopLabel: 'ALLEY ARMS',
  });
  placeBuilding({
    name: 'BACK-ALLEY CLINIC', kind: 'clinic', tx: 148, ty: 232, tw: 11, th: 9,
    roofStyle: 'tin', roofColor: '#475569', wallColor: '#94a3b8', awningColor: '#10b981',
    interiorPreset: 'clinic', shopType: 'clinic', shopLabel: 'ALLEY CLINIC',
  });
  placeBuilding({
    name: 'TRENCHES HIDEOUT', kind: 'house', tx: 250, ty: 232, tw: 12, th: 9,
    roofStyle: 'tin', roofColor: '#3f3f46', wallColor: '#78716c', awningColor: '#22c55e',
    interiorPreset: 'house', shopType: 'safehouse', shopLabel: 'SLUM HIDEOUT',
  });
  for (const [sx, sy, idx] of [
    [170, 206, 1], [216, 206, 2], [232, 206, 3], [265, 206, 4],
    [116, 232, 5], [132, 232, 6], [165, 232, 7], [182, 232, 8],
    [216, 232, 9], [232, 232, 10],
  ] as const) {
    placeBuilding({
      name: `TRENCHES SHACK #${idx}`, kind: 'slum_shack', tx: sx, ty: sy, tw: 10, th: 7,
      roofStyle: 'tin', roofColor: idx % 2 === 0 ? '#78350f' : '#57534e', wallColor: '#a16207',
      interiorPreset: 'slum',
    });
  }

  // --- RED ZONE MILITARY BASE (N-Central-East: tx 214..306, ty 10..73) ---
  for (let mx = 214; mx <= 306; mx++) {
    if (mx !== 258 && mx !== 259) {
      setProp(mx, 10, 'steel_wall');
      setProp(mx, 73, 'steel_wall');
    }
  }
  for (let my = 10; my <= 73; my++) {
    if (my !== 41 && my !== 42) {
      setProp(214, my, 'steel_wall');
      setProp(306, my, 'steel_wall');
    }
  }
  for (const [wx, wy] of [[216, 12], [304, 12], [216, 71], [304, 71], [260, 12], [260, 71]] as const) {
    setProp(wx, wy, 'watchtower');
  }
  placeBuilding({
    name: 'RED ZONE COMMAND HQ', kind: 'police', tx: 226, ty: 18, tw: 16, th: 11,
    roofStyle: 'concrete', roofColor: '#3f3f46', wallColor: '#52525b', awningColor: '#ef4444',
    interiorPreset: 'police',
  });
  placeBuilding({
    name: 'MILITARY ARMORY DEPOT', kind: 'warehouse', tx: 272, ty: 18, tw: 16, th: 11,
    roofStyle: 'tin', roofColor: '#365314', wallColor: '#4d7c0f', awningColor: '#eab308',
    interiorPreset: 'armory', shopType: 'gun_shop', shopLabel: 'MILITARY DEPOT',
  });
  placeBuilding({
    name: 'ARMORED MOTOR POOL', kind: 'warehouse', tx: 226, ty: 48, tw: 16, th: 11,
    roofStyle: 'tin', roofColor: '#44403c', wallColor: '#57534e',
    interiorPreset: 'warehouse',
  });
  placeBuilding({
    name: 'RADAR & INTEL BUNKER', kind: 'bank', tx: 272, ty: 48, tw: 15, th: 11,
    roofStyle: 'concrete', roofColor: '#27272a', wallColor: '#52525b', awningColor: '#facc15',
    interiorPreset: 'bank',
  });
  for (const [fx, fy] of [[252, 34], [256, 34], [260, 34], [264, 34], [252, 54], [258, 54]] as const) {
    setProp(fx, fy, 'fuel_tank');
    setProp(fx, fy + 3, 'sandbag');
  }

  // --- SKYWAY TWIN-RUNWAY AIRFIELD (East: tx 316..474, ty 82..197) ---
  placeBuilding({
    name: 'SKYWAY TERMINAL', kind: 'shop', tx: 324, ty: 86, tw: 16, th: 11,
    roofStyle: 'skylight', roofColor: '#0284c7', wallColor: '#e2e8f0', awningColor: '#38bdf8',
    interiorPreset: 'terminal',
  });
  placeBuilding({
    name: 'AIR TRAFFIC CONTROL', kind: 'police', tx: 348, ty: 86, tw: 12, th: 10,
    roofStyle: 'concrete', roofColor: '#1e293b', wallColor: '#94a3b8', awningColor: '#38bdf8',
    interiorPreset: 'police',
  });
  placeBuilding({
    name: 'DUTY FREE MART', kind: 'shop', tx: 366, ty: 86, tw: 14, th: 10,
    roofStyle: 'skylight', roofColor: '#0369a1', wallColor: '#f1f5f9', awningColor: '#22c55e',
    interiorPreset: 'shop', shopType: 'diner', shopLabel: 'DUTY FREE',
  });
  placeBuilding({
    name: 'JET FUEL DEPOT', kind: 'warehouse', tx: 414, ty: 86, tw: 15, th: 10,
    roofStyle: 'tin', roofColor: '#7c2d12', wallColor: '#9a3412',
    interiorPreset: 'warehouse',
  });
  placeBuilding({
    name: 'CHARTER CAFE LOUNGE', kind: 'diner', tx: 440, ty: 86, tw: 14, th: 10,
    roofStyle: 'concrete', roofColor: '#0284c7', wallColor: '#e2e8f0', awningColor: '#f59e0b',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'CHARTER CAFE',
  });
  placeBuilding({
    name: 'AIR CARGO HANGAR A', kind: 'warehouse', tx: 324, ty: 125, tw: 16, th: 11,
    roofStyle: 'tin', roofColor: '#475569', wallColor: '#94a3b8',
    interiorPreset: 'warehouse',
  });
  placeBuilding({
    name: 'AIR CARGO HANGAR B', kind: 'warehouse', tx: 352, ty: 125, tw: 16, th: 11,
    roofStyle: 'tin', roofColor: '#334155', wallColor: '#64748b',
    interiorPreset: 'warehouse',
  });
  placeBuilding({
    name: 'AVIATION REPAIR BAY', kind: 'warehouse', tx: 402, ty: 125, tw: 16, th: 11,
    roofStyle: 'tin', roofColor: '#57534e', wallColor: '#78716c', awningColor: '#f97316',
    interiorPreset: 'chop_shop', shopType: 'chop_shop', shopLabel: 'AVIATION REPAIR',
  });
  placeBuilding({
    name: 'CUSTOMS & BAGGAGE', kind: 'warehouse', tx: 428, ty: 125, tw: 15, th: 11,
    roofStyle: 'tin', roofColor: '#1e3a8a', wallColor: '#94a3b8',
    interiorPreset: 'warehouse',
  });
  placeBuilding({
    name: 'HANGAR DELTA', kind: 'warehouse', tx: 324, ty: 166, tw: 18, th: 12,
    roofStyle: 'tin', roofColor: '#475569', wallColor: '#94a3b8',
    interiorPreset: 'warehouse',
  });
  placeBuilding({
    name: 'HANGAR ECHO', kind: 'warehouse', tx: 354, ty: 166, tw: 18, th: 12,
    roofStyle: 'tin', roofColor: '#334155', wallColor: '#64748b',
    interiorPreset: 'warehouse',
  });
  placeBuilding({
    name: 'AIRPORT FIRE STATION', kind: 'police', tx: 400, ty: 166, tw: 15, th: 11,
    roofStyle: 'concrete', roofColor: '#991b1b', wallColor: '#e2e8f0', awningColor: '#ef4444',
    interiorPreset: 'police',
  });
  placeBuilding({
    name: 'CARGO LOGISTICS HQ', kind: 'bank', tx: 426, ty: 166, tw: 16, th: 11,
    roofStyle: 'concrete', roofColor: '#1e293b', wallColor: '#cbd5e1', awningColor: '#eab308',
    interiorPreset: 'bank',
  });

  // --- IRONWORKS INDUSTRIAL & MEGA CARGO PORT (SE: tx 284..476, ty 202..314) ---
  placeBuilding({
    name: 'IRONWORKS FOUNDRY', kind: 'warehouse', tx: 316, ty: 204, tw: 15, th: 10,
    roofStyle: 'tin', roofColor: '#44403c', wallColor: '#78716c',
    interiorPreset: 'warehouse',
  });
  spawnActor(323, 211, 'worker', 'citizen', 'pipe', { name: 'Foreman Gage' });
  placeBuilding({
    name: 'REFINERY PLANT #2', kind: 'warehouse', tx: 342, ty: 204, tw: 15, th: 10,
    roofStyle: 'tin', roofColor: '#57534e', wallColor: '#78716c',
    interiorPreset: 'warehouse',
  });
  placeBuilding({
    name: 'STEEL LOGISTICS DEPOT', kind: 'warehouse', tx: 364, ty: 204, tw: 15, th: 10,
    roofStyle: 'tin', roofColor: '#334155', wallColor: '#64748b',
    interiorPreset: 'warehouse',
  });
  placeBuilding({
    name: 'SCRAP & SALVAGE YARD', kind: 'warehouse', tx: 394, ty: 204, tw: 16, th: 10,
    roofStyle: 'tin', roofColor: '#7c2d12', wallColor: '#9a3412', awningColor: '#f59e0b',
    interiorPreset: 'chop_shop', shopType: 'scrap_yard', shopLabel: 'SCRAP YARD',
  });
  setProp(402, 217, 'timber_pile');
  placeBuilding({
    name: 'CHEMICAL PLANT', kind: 'warehouse', tx: 418, ty: 204, tw: 16, th: 10,
    roofStyle: 'tin', roofColor: '#365314', wallColor: '#64748b',
    interiorPreset: 'warehouse',
  });
  placeBuilding({
    name: 'HEAVY EQUIPMENT BAY', kind: 'warehouse', tx: 442, ty: 204, tw: 16, th: 10,
    roofStyle: 'tin', roofColor: '#44403c', wallColor: '#94a3b8',
    interiorPreset: 'warehouse',
  });

  placeBuilding({
    name: 'HARBOR MASTER OFFICE', kind: 'clinic', tx: 316, ty: 230, tw: 13, th: 9,
    roofStyle: 'concrete', roofColor: '#1e3a8a', wallColor: '#e2e8f0', awningColor: '#0284c7',
    interiorPreset: 'terminal',
  });
  placeBuilding({
    name: 'PORT CUSTOMS HOUSE', kind: 'police', tx: 334, ty: 230, tw: 13, th: 9,
    roofStyle: 'concrete', roofColor: '#1e293b', wallColor: '#64748b', awningColor: '#2563eb',
    interiorPreset: 'police',
  });
  placeBuilding({
    name: 'DOCKWORKER CANTEEN', kind: 'diner', tx: 352, ty: 230, tw: 12, th: 9,
    roofStyle: 'tin', roofColor: '#7c2d12', wallColor: '#fde68a', awningColor: '#f97316',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'DOCK CANTEEN',
  });
  placeBuilding({
    name: 'MARITIME UNION HALL', kind: 'gym', tx: 394, ty: 230, tw: 14, th: 9,
    roofStyle: 'concrete', roofColor: '#334155', wallColor: '#94a3b8', awningColor: '#f59e0b',
    interiorPreset: 'gym', shopType: 'gym', shopLabel: 'UNION HALL',
  });
  placeBuilding({
    name: 'COLD STORAGE DEPOT', kind: 'warehouse', tx: 416, ty: 230, tw: 16, th: 10,
    roofStyle: 'concrete', roofColor: '#0284c7', wallColor: '#e2e8f0',
    interiorPreset: 'warehouse',
  });
  placeBuilding({
    name: 'SHIPYARD SUPPLY', kind: 'shop', tx: 440, ty: 230, tw: 14, th: 9,
    roofStyle: 'tin', roofColor: '#475569', wallColor: '#cbd5e1', awningColor: '#22c55e',
    interiorPreset: 'shop', shopType: 'diner', shopLabel: 'SHIP SUPPLY',
  });

  // Freight Cars cleanly spaced along the E-W freight rail track (ty = 222)
  for (let rx = 290; rx <= 468; rx += 5) {
    if (!isMainRoadV(rx) && !isMainRoadV(rx + 1) && !isMainRoadV(rx - 1)) {
      if (rng.chance(0.75)) {
        tiles[222][rx].prop = 'freight_car';
        tiles[222][rx].hp = PROP_META.freight_car.hp;
        tiles[222][rx].maxHp = PROP_META.freight_car.hp;
        tiles[222][rx].solid = true;
      }
    }
  }

  // Harbor Cranes, Shipping Containers, Pallets, Forklifts & Cargo Ships
  const containerTypes: PropType[] = ['container_red', 'container_blue', 'container_yellow', 'container_green'];
  for (const quayX of harborQuays) {
    setProp(quayX + 3, 263, 'crane_base');
    setProp(quayX + 10, 286, 'crane_base');
    setProp(quayX + 6, 268, 'forklift');
    setProp(quayX + 7, 272, 'pallet_stack');
    for (let cy = 264; cy <= 294; cy += 3) {
      setProp(quayX + 1, cy, rng.pick(containerTypes));
      setProp(quayX + 12, cy, rng.pick(containerTypes));
    }
  }
  for (const sx of [328, 376, 424, 466]) {
    if (tiles[282]?.[sx]?.ground === 'water') {
      tiles[282][sx].prop = 'cargo_ship';
      tiles[282][sx].hp = 999;
      tiles[282][sx].maxHp = 999;
      tiles[282][sx].solid = true;
    }
  }

  // --- BOTANICAL PARK, TIMBERWOOD WILDERNESS & SUNSET BAYSHORE ---
  placeBuilding({
    name: 'BOTANICAL CONSERVATORY', kind: 'clinic', tx: 122, ty: 22, tw: 13, th: 10,
    roofStyle: 'skylight', roofColor: '#0f766e', wallColor: '#e2e8f0', awningColor: '#10b981',
    interiorPreset: 'clinic', shopType: 'clinic', shopLabel: 'CONSERVATORY',
  });
  placeBuilding({
    name: 'PARK TEA PAVILION', kind: 'diner', tx: 182, ty: 22, tw: 11, th: 9,
    roofStyle: 'shingle', roofColor: '#166534', wallColor: '#d6b48c', awningColor: '#22c55e',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'TEA PAVILION',
  });
  setProp(158, 56, 'fountain');

  placeBuilding({
    name: 'TIMBERWOOD RANGER CABIN', kind: 'house', tx: 22, ty: 52, tw: 11, th: 9,
    roofStyle: 'shingle', roofColor: '#78350f', wallColor: '#92400e',
    wallProp: 'wood_wall', interiorPreset: 'house',
  });
  placeBuilding({
    name: 'WOODCUTTER LODGE', kind: 'house', tx: 74, ty: 20, tw: 12, th: 9,
    roofStyle: 'shingle', roofColor: '#451a03', wallColor: '#78350f',
    wallProp: 'wood_wall', interiorPreset: 'house',
  });
  // Wilderness Campground & Lumberjack Timber Depot
  setProp(34, 65, 'timber_pile');
  setProp(74, 42, 'campfire');
  setProp(72, 42, 'log');
  setProp(76, 42, 'log');
  setProp(74, 45, 'trail_sign');

  placeBuilding({
    name: 'BAYSHORE BEACH DINER', kind: 'diner', tx: 152, ty: 258, tw: 12, th: 8,
    roofStyle: 'shingle', roofColor: '#0284c7', wallColor: '#fef3c7', awningColor: '#f97316',
    interiorPreset: 'diner', shopType: 'diner', shopLabel: 'BAYSHORE GRILL',
  });
  placeBuilding({
    name: 'SUNSET TIKI BAR', kind: 'shop', tx: 216, ty: 258, tw: 11, th: 8,
    roofStyle: 'shingle', roofColor: '#a16207', wallColor: '#fef3c7', awningColor: '#ec4899',
    interiorPreset: 'shop', shopType: 'diner', shopLabel: 'SUNSET TIKI',
  });

  // Offshore Yachts
  for (const [yx, yy] of [[138, 296], [190, 298], [244, 295], [4, 102], [4, 140], [4, 178]] as const) {
    if (tiles[yy]?.[yx]?.ground === 'water') {
      tiles[yy][yx].prop = 'yacht';
      tiles[yy][yx].hp = 380;
      tiles[yy][yx].maxHp = 380;
      tiles[yy][yx].solid = true;
    }
  }

  // --- เขตรัฐบาล (ส่วนขยายตะวันออก) ---
  {
    const { house, annex } = PM_OFFICE;
    const pave = (x0: number, y0: number, x1: number, y1: number, g: GroundType) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const t = tiles[y][x];
        if (!isAnyRoad(x, y) && !t.buildingId) t.ground = g;
      }
    };
    pave(488, 108, 517, 126, 'brick_plaza'); // ลานหน้าทำเนียบ
    pave(501, 107, 504, 199, 'sidewalk');
    placeBuilding({
      name: 'GOVERNMENT HOUSE', kind: 'city_hall', ...house,
      roofStyle: 'dome', roofColor: '#475569', wallColor: '#f1f5f9', awningColor: '#dc2626',
      wallProp: 'brick_wall', interiorPreset: 'mansion',
    });
    placeBuilding({
      name: 'GOVERNMENT ANNEX', kind: 'bank', ...annex,
      roofStyle: 'concrete', roofColor: '#334155', wallColor: '#cbd5e1', awningColor: '#eab308',
      interiorPreset: 'police',
    });
    const houses: [string, number, number][] = [
      ['EASTGATE HOME #1', 490, 20], ['EASTGATE HOME #2', 506, 20], ['EASTGATE HOME #3', 530, 20], ['EASTGATE HOME #4', 546, 20],
      ['EASTGATE HOME #5', 490, 50], ['EASTGATE HOME #6', 530, 50], ['GARDEN HOME #1', 492, 212], ['GARDEN HOME #2', 532, 212],
    ];
    for (const [name, tx, ty] of houses) {
      placeBuilding({
        name, kind: 'house', tx, ty, tw: 11, th: 9,
        roofStyle: 'shingle', roofColor: ['#1e3a8a', '#7f1d1d', '#065f46'][tx % 3], wallColor: ['#d6b48c', '#cbd5e1', '#b5533c'][ty % 3],
        interiorPreset: 'house',
      });
    }
    const pm = spawnActor(house.tx + 6, house.ty + 6, 'mayor', 'guard', 'smg', {
      isBoss: true, hp: PRIME_MINISTER.hp, name: 'PRIME MINISTER', personality: 'grumpy',
      appearance: { hat: 'none', hairColor: '#cbd5e1', top: 'suit', topColor: '#111827', glasses: 'shades' },
    });
    if (pm) { pm.aiState = 'idle'; pm.speed = 90; }
    for (const [gx, gy, w] of [[499, 109, 'rifle'], [506, 109, 'rifle'], [494, 98, 'smg'], [508, 98, 'shotgun'], [529, 154, 'pistol']] as const) {
      spawnActor(gx, gy, 'guard', 'guard', w, { name: 'PM Security' });
    }
    // สวนหน้าทำเนียบ จัดสมมาตร
    setProp(502, 117, 'fountain');
    for (const x of [486, 517]) for (let y = 92; y <= 124; y += 8) setProp(x, y, 'tree');
    setProp(497, 108, 'statue'); setProp(508, 108, 'statue');
  }

  // =========================================================================
  // 5. METRO FAST-TRAVEL KIOSKS AT ALL 11 METRO STOPS
  // =========================================================================
  for (const stop of METRO_STOPS) {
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

      // Skip plaza spawn and metro pads
      if (Math.abs(tx - 226) <= 3 && Math.abs(ty - 152) <= 3) continue;
      if (METRO_STOPS.some((m) => Math.abs(tx - m.tx) <= 2 && Math.abs(ty - m.ty) <= 2)) continue;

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
      } else if (d === 'airport' && t.ground === 'floor_concrete' && rng.chance(0.015)) {
        setProp(tx, ty, rng.pick(['traffic_cone', 'jersey_barrier', 'crate', 'fuel_tank']));
      } else if (d === 'downtown' && t.ground === 'sidewalk') {
        const adjRoad = isAnyRoad(tx - 1, ty) || isAnyRoad(tx + 1, ty) || isAnyRoad(tx, ty - 1) || isAnyRoad(tx, ty + 1);
        const setBack2 = isAnyRoad(tx - 2, ty) || isAnyRoad(tx + 2, ty) || isAnyRoad(tx, ty - 2) || isAnyRoad(tx, ty + 2);
        if (!adjRoad && setBack2 && tx % 9 === 0 && ty % 7 === 0) {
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

  // Horizontal lanes (4-tile roads r-1..r+2 -> centerline at (r+1)*32, lane centers at r*32 and (r+2)*32!)
  for (const ry of H_ROADS) {
    for (let tx = 20; tx < WORLD_W - 16; tx += rng.range(ROAD_CONFIG.spawnStepMin, ROAD_CONFIG.spawnStepMax)) {
      if (isMainRoadV(tx) || isMainRoadV(tx + 2) || isMainRoadV(tx - 2)) continue;
      if (tiles[ry][tx].ground === 'water' || tiles[ry][tx].ground === 'bridge') continue;
      const dir: 1 | -1 = rng.chance(0.5) ? 1 : -1;
      const laneY = (dir === 1 ? ry + 2 : ry) * TILE_SIZE;
      const vType = rng.pick<VehicleType>(['sedan', 'taxi', 'truck', 'tuktuk', 'bus', 'muscle', 'cop', 'bike']);
      addVehicle(vType, tx * TILE_SIZE + 16, laneY, dir === 1 ? 0 : Math.PI, true, 'h', dir);
    }
  }
  // Vertical lanes (4-tile roads r-1..r+2 -> centerline at (r+1)*32, lane centers at r*32 and (r+2)*32!)
  for (const rx of V_ROADS) {
    for (let ty = 14; ty < 252; ty += rng.range(ROAD_CONFIG.spawnStepMin, ROAD_CONFIG.spawnStepMax)) {
      if (isMainRoadH(ty) || isMainRoadH(ty + 2) || isMainRoadH(ty - 2)) continue;
      if (tiles[ty][rx].ground === 'water' || tiles[ty][rx].ground === 'bridge') continue;
      const dir: 1 | -1 = rng.chance(0.5) ? 1 : -1;
      const laneX = (dir === 1 ? rx : rx + 2) * TILE_SIZE;
      const vType = rng.pick<VehicleType>(['sedan', 'taxi', 'armored_van', 'ambulance', 'firetruck', 'garbage', 'icecream', 'cop']);
      addVehicle(vType, laneX, ty * TILE_SIZE + 16, dir === 1 ? Math.PI / 2 : -Math.PI / 2, true, 'v', dir);
    }
  }
  // Hand-placed iconic parked getaway vehicles near Plaza, Suburbs, Port, Military & Airfield
  addVehicle('muscle', 255 * TILE_SIZE + 16, 148 * TILE_SIZE + 16, Math.PI / 2, false);
  addVehicle('bike', 216 * TILE_SIZE + 16, 150 * TILE_SIZE + 16, -Math.PI / 2, false);
  addVehicle('cop', 114 * TILE_SIZE + 16, 96 * TILE_SIZE + 16, 0, false);
  addVehicle('truck', 348 * TILE_SIZE + 16, 245 * TILE_SIZE + 16, 0, false);
  addVehicle('swat_van', 258 * TILE_SIZE + 16, 68 * TILE_SIZE + 16, Math.PI / 2, false);
  addVehicle('tuktuk', 194 * TILE_SIZE + 16, 224 * TILE_SIZE + 16, 0, false);
  addVehicle('muscle', 392 * TILE_SIZE + 16, 108 * TILE_SIZE + 16, 0, false);

  // =========================================================================
  // 8. LIVING POPULATION, PATROLS, GANGS, BOUNTIES & WILDLIFE ANIMALS
  // =========================================================================
  let gangCount = 0;
  let copCount = 0;
  let civCount = 0;

  for (let i = 0; i < 290 && actors.length < MAX_ACTIVE_NPCS; i++) {
    const tx = rng.range(18, WORLD_W - 12);
    const ty = rng.range(10, 266);
    const t = tiles[ty]?.[tx];
    if (!t || t.solid || t.buildingId || isAnyRoad(tx, ty)) continue;
    if (Math.hypot(tx - 226, ty - 152) < 6) continue;

    const d = t.district;
    if (d === 'slums' && gangCount < 32) {
      gangCount++;
      spawnActor(tx, ty, 'gang', 'gang', rng.pick(['bat', 'pistol', 'smg', 'katana']), {
        isBounty: gangCount <= 5,
      });
    } else if ((d === 'military' || d === 'downtown' || d === 'city_hall') && copCount < 24 && rng.chance(0.4)) {
      copCount++;
      spawnActor(tx, ty, d === 'military' ? 'swat' : 'cop', 'cop', d === 'military' ? 'rifle' : 'pistol');
    } else if (d === 'industrial' || d === 'port' || d === 'airport') {
      spawnActor(tx, ty, 'worker', 'citizen', 'pipe');
    } else if (d === 'rich_hills' && rng.chance(0.55)) {
      spawnActor(tx, ty, 'rich', 'citizen', 'fists', { isRich: true });
    } else if (civCount < 76) {
      civCount++;
      spawnActor(tx, ty, 'citizen', 'citizen', 'fists');
    }
  }

  // Living Wildlife Animals across parks, forests, suburbs, beach & downtown
  for (let i = 0; i < 92; i++) {
    const tx = rng.range(16, WORLD_W - 12);
    const ty = rng.range(10, 268);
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

  // World Pickups (weapons, armor, cash stashes, medkits) across all 12 districts
  const stashSpots: Array<{ tx: number; ty: number; kind: Pickup['kind']; amount: number; weaponId?: WeaponId }> = [
    { tx: 221, ty: 154, kind: 'cash', amount: 40 },
    { tx: 132, ty: 208, kind: 'weapon', amount: 1, weaponId: 'bat' },
    { tx: 162, ty: 214, kind: 'weapon', amount: 1, weaponId: 'pistol' },
    { tx: 266, ty: 44, kind: 'weapon', amount: 1, weaponId: 'rifle' },
    { tx: 270, ty: 214, kind: 'weapon', amount: 1, weaponId: 'katana' },
    { tx: 330, ty: 216, kind: 'scrap', amount: 16 },
    { tx: 356, ty: 266, kind: 'armor', amount: 35 },
    { tx: 74, ty: 44, kind: 'medkit', amount: 2 },
    { tx: 166, ty: 54, kind: 'soda', amount: 1 },
    { tx: 374, ty: 46, kind: 'cash', amount: 65 },
    { tx: 406, ty: 108, kind: 'armor', amount: 40 },
    { tx: 190, ty: 266, kind: 'soda', amount: 2 },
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

  // Guarantee clean Downtown Plaza player spawn (226, 152)
  if (tiles[152]?.[226]) {
    tiles[152][226].prop = 'none';
    tiles[152][226].solid = false;
  }

  // ชั้นตกแต่งโลก (ดู decorConfig.ts)
  const reserved = new Set<string>();
  const reserve = (x: number, y: number, r = 0) => {
    const cx = Math.floor(x / TILE_SIZE), cy = Math.floor(y / TILE_SIZE);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) reserved.add(`${cx + dx},${cy + dy}`);
  };
  actors.forEach((a) => reserve(a.x, a.y));
  animals.forEach((a) => reserve(a.x, a.y));
  pickups.forEach((p) => reserve(p.x, p.y, 1));
  vehicles.forEach((v) => reserve(v.x, v.y, 2));
  stations.forEach((s) => reserve(s.x, s.y, 1));
  reserve(226 * TILE_SIZE, 152 * TILE_SIZE, 3);
  decorateWorld(tiles, buildings, reserved, seed);
  // ช่องเก็บแฟ้มลับต้องว่างและมองเห็น
  Object.assign(tiles[PM_OFFICE.evidence.y][PM_OFFICE.evidence.x], { prop: 'none', solid: false, hp: 0, maxHp: 0 });

  void DISTRICT_NAMES;

  return {
    tiles,
    buildings,
    actors,
    animals,
    vehicles,
    pickups,
    stations,
    playerSpawn: { x: 226 * TILE_SIZE + 16, y: 152 * TILE_SIZE + 16 },
    nextActorId,
    nextAnimalId,
    nextVehicleId,
    nextPickupId,
  };
}
