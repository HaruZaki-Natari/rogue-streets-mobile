import { PROP_META, TILE_SIZE, VEHICLE_SPECS, WORLD_H, WORLD_W } from './constants';
import { Actor, DistrictType, GroundType, PropType, Station, Tile, Vehicle, VehicleType } from './types';

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface GeneratedWorld {
  tiles: Tile[][];
  actors: Actor[];
  vehicles: Vehicle[];
  stations: Station[];
  spawnX: number;
  spawnY: number;
  bossId: number;
  lampCoords: Array<{ tx: number; ty: number }>;
  nextId: number;
}

export function generateWorld(seed: number): GeneratedWorld {
  const rng = makeRng(seed);
  const tiles: Tile[][] = [];
  const lampCoords: Array<{ tx: number; ty: number }> = [];

  for (let y = 0; y < WORLD_H; y++) {
    const row: Tile[] = [];
    for (let x = 0; x < WORLD_W; x++) {
      let district: DistrictType = 'forest';
      if (x >= 22 && x <= 39 && y >= 22 && y <= 39) district = 'city_hall';
      else if (x >= 42 && x <= 63 && y >= 21 && y <= 62) district = 'downtown';
      else if (x >= 21 && x <= 39 && y >= 43 && y <= 62) district = 'slums';
      if (y >= WORLD_H - 11 || y <= 5 || x <= 5 || x >= WORLD_W - 6) {
        district = 'beach';
      }

      let ground: GroundType = rng() > 0.87 ? 'grass_flower' : 'grass';
      const distEdge = Math.min(x, y, WORLD_W - 1 - x, WORLD_H - 1 - y);
      if (distEdge <= 2) {
        ground = 'water';
      } else if (distEdge <= 5 || (y >= WORLD_H - 10 && distEdge > 2)) {
        ground = 'sand';
      } else if (district === 'slums' && rng() > 0.62) {
        ground = 'dirt';
      }

      row.push({
        ground,
        prop: 'none',
        hp: 0,
        maxHp: 0,
        variant: Math.floor(rng() * 100),
        scorch: 0,
        solid: ground === 'water',
        district,
      });
    }
    tiles.push(row);
  }

  const setProp = (tx: number, ty: number, prop: PropType) => {
    if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return;
    const t = tiles[ty][tx];
    if (t.ground === 'water') return;
    const meta = PROP_META[prop];
    t.prop = prop;
    t.hp = meta.hp;
    t.maxHp = meta.hp;
    t.solid = meta.solid;
  };

  const setGround = (tx: number, ty: number, ground: GroundType) => {
    if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return;
    const t = tiles[ty][tx];
    if (t.ground === 'water') return;
    t.ground = ground;
    if (t.prop === 'none') t.solid = ground === 'water';
  };

  const hRoads = [18, 40, 62];
  const vRoads = [18, 40, 62];

  for (let x = 6; x < WORLD_W - 6; x++) {
    for (const ry of hRoads) {
      setGround(x, ry - 1, 'sidewalk');
      setGround(x, ry + 3, 'sidewalk');
      for (let d = 0; d < 3; d++) {
        setGround(x, ry + d, 'road_h');
        setProp(x, ry + d, 'none');
      }
      if (x % 9 === 0 && x % 18 !== 0) {
        setProp(x, ry - 1, 'street_lamp');
        lampCoords.push({ tx: x, ty: ry - 1 });
      } else if (x % 14 === 0 && x % 28 !== 0) {
        setProp(x, ry + 3, rng() > 0.5 ? 'trashcan' : 'hydrant');
      } else if (x % 17 === 0) {
        setProp(x, ry - 1, 'bench');
      }
    }
  }
  for (let y = 6; y < WORLD_H - 9; y++) {
    for (const rx of vRoads) {
      setGround(rx - 1, y, 'sidewalk');
      setGround(rx + 3, y, 'sidewalk');
      for (let d = 0; d < 3; d++) {
        const g = tiles[y][rx + d].ground;
        setGround(rx + d, y, g === 'road_h' ? 'road_x' : 'road_v');
        setProp(rx + d, y, 'none');
      }
    }
  }

  const buildBuilding = (
    x: number,
    y: number,
    w: number,
    h: number,
    wallType: PropType,
    floor: GroundType,
    doorSide: 'n' | 's' | 'e' | 'w',
    isBank = false,
    isCityHall = false
  ) => {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const tx = x + dx;
        const ty = y + dy;
        setGround(tx, ty, floor);
        setProp(tx, ty, 'none');

        const isEdge = dx === 0 || dy === 0 || dx === w - 1 || dy === h - 1;
        if (isEdge) {
          const isDoor =
            (doorSide === 's' && dy === h - 1 && (dx === Math.floor(w / 2) || (isCityHall && dx === Math.floor(w / 2) - 1))) ||
            (doorSide === 'n' && dy === 0 && dx === Math.floor(w / 2)) ||
            (doorSide === 'w' && dx === 0 && dy === Math.floor(h / 2)) ||
            (doorSide === 'e' && dx === w - 1 && dy === Math.floor(h / 2));
          if (isDoor) continue;

          const isWindow =
            !isCityHall && (dy === 0 || dy === h - 1) && dx > 1 && dx < w - 2 && dx % 3 === 0;
          setProp(tx, ty, isWindow ? 'glass_window' : wallType);
        }
      }
    }

    if (isCityHall) {
      setProp(x + 2, y + 2, 'crate');
      setProp(x + w - 3, y + 2, 'atm');
      setProp(x + 2, y + h - 3, 'sandbag');
      setProp(x + w - 3, y + h - 3, 'sandbag');
      setProp(x + 3, y + Math.floor(h / 2), 'barrel_explosive');
      setProp(x + w - 4, y + Math.floor(h / 2), 'barrel_explosive');
    } else if (isBank) {
      setProp(x + 2, y + 1, 'atm');
      setProp(x + w - 3, y + 1, 'atm');
      setProp(x + Math.floor(w / 2), y + 2, 'crate');
      setProp(x + 1, y + h - 2, 'vending');
    } else {
      setProp(x + 1, y + 1, 'table');
      if (rng() > 0.35) setProp(x + w - 2, y + 1, 'crate');
      if (rng() > 0.5) setProp(x + 1, y + h - 2, 'barrel_explosive');
      if (rng() > 0.65) setProp(x + w - 2, y + h - 2, 'vending');
    }
  };

  // === CITY HALL COMPOUND ===
  buildBuilding(24, 24, 13, 11, 'brick_wall', 'floor_tile', 's', false, true);
  setProp(30, 36, 'statue');
  setProp(22, 31, 'generator');
  setProp(38, 31, 'generator');
  setProp(26, 36, 'sandbag');
  setProp(27, 36, 'sandbag');
  setProp(33, 36, 'sandbag');
  setProp(34, 36, 'sandbag');
  setProp(23, 34, 'barrel_explosive');
  setProp(37, 34, 'barrel_explosive');
  setProp(23, 25, 'steel_wall');
  setProp(37, 25, 'steel_wall');

  // === DOWNTOWN COMMERCIAL ===
  buildBuilding(45, 22, 8, 7, 'brick_wall', 'floor_tile', 's', true); // Bank
  buildBuilding(54, 23, 6, 6, 'brick_wall', 'floor_concrete', 's'); // Shop
  buildBuilding(46, 31, 7, 7, 'brick_wall', 'floor_wood', 'n'); // Diner
  setProp(55, 33, 'vending');
  setProp(56, 33, 'atm');
  setProp(58, 34, 'barrel_explosive');
  setProp(54, 35, 'crate');

  // === EAST SLUMS ===
  buildBuilding(23, 46, 7, 6, 'wood_wall', 'floor_wood', 'e');
  buildBuilding(32, 45, 6, 6, 'wood_wall', 'floor_wood', 's');
  buildBuilding(24, 54, 8, 5, 'wood_wall', 'floor_wood', 'n');
  for (let i = 22; i <= 38; i++) {
    if (i % 4 !== 0 && tiles[44][i].prop === 'none') setProp(i, 44, 'wood_fence');
  }
  setProp(34, 55, 'barrel_explosive');
  setProp(35, 55, 'crate');
  setProp(36, 56, 'crate');

  // === SE WAREHOUSE & PARK ===
  buildBuilding(46, 46, 10, 7, 'brick_wall', 'floor_concrete', 's');
  setProp(57, 48, 'barrel_explosive');
  setProp(57, 49, 'barrel_explosive');
  setProp(48, 55, 'crate');
  setProp(50, 56, 'crate');
  for (let i = 0; i < 14; i++) {
    const tx = 45 + Math.floor(rng() * 16);
    const ty = 53 + Math.floor(rng() * 7);
    if (tiles[ty][tx].prop === 'none') setProp(tx, ty, rng() > 0.4 ? 'tree' : 'hedge');
  }

  // === WILDERNESS FOREST ===
  for (let y = 7; y < WORLD_H - 11; y++) {
    for (let x = 7; x < WORLD_W - 7; x++) {
      const t = tiles[y][x];
      if (t.ground !== 'grass' && t.ground !== 'grass_flower') continue;
      if (t.prop !== 'none') continue;
      const inCityCore = x >= 21 && x <= 61 && y >= 21 && y <= 61;
      const chance = inCityCore ? 0.032 : 0.16;
      const r = rng();
      if (r < chance) {
        setProp(x, y, r < chance * 0.45 ? 'tree' : r < chance * 0.78 ? 'pine' : r < chance * 0.9 ? 'rock' : 'crate');
      }
    }
  }

  // Spawn player near Central Crossroads — clear sightlines to Work Board, Gun Shop, Cars & Slums!
  const spawnX = 41.5 * TILE_SIZE;
  const spawnY = 47.0 * TILE_SIZE;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const tx = 41 + dx;
      const ty = 47 + dy;
      if (tiles[ty]?.[tx]) {
        tiles[ty][tx].prop = 'none';
        tiles[ty][tx].solid = false;
      }
    }
  }

  let nextId = 1;

  // === INTERACTIVE WORLD STATIONS ===
  const stations: Station[] = [
    {
      id: nextId++,
      type: 'gun_shop',
      label: 'GUN SHOP',
      shortIcon: '🔫',
      color: '#f5a623',
      x: 45.5 * TILE_SIZE,
      y: 44.5 * TILE_SIZE,
      width: 66,
      height: 44,
    },
    {
      id: nextId++,
      type: 'work_board',
      label: 'JOBS & QUESTS',
      shortIcon: '📋',
      color: '#3abff8',
      x: 39.5 * TILE_SIZE,
      y: 44.5 * TILE_SIZE,
      width: 66,
      height: 44,
    },
    {
      id: nextId++,
      type: 'clinic',
      label: 'CLINIC',
      shortIcon: '➕',
      color: '#4ef29c',
      x: 50.5 * TILE_SIZE,
      y: 38.5 * TILE_SIZE,
      width: 60,
      height: 40,
    },
    {
      id: nextId++,
      type: 'scrap_yard',
      label: 'SELL SCRAP',
      shortIcon: '🧱',
      color: '#e6a82e',
      x: 55.5 * TILE_SIZE,
      y: 44.5 * TILE_SIZE,
      width: 66,
      height: 44,
    },
    {
      id: nextId++,
      type: 'chop_shop',
      label: 'CHOP SHOP',
      shortIcon: '🔧',
      color: '#ff8a4c',
      x: 45.5 * TILE_SIZE,
      y: 59.5 * TILE_SIZE,
      width: 72,
      height: 48,
    },
    {
      id: nextId++,
      type: 'black_market',
      label: 'BLACK MARKET',
      shortIcon: '💀',
      color: '#e8483c',
      x: 22.5 * TILE_SIZE,
      y: 59.5 * TILE_SIZE,
      width: 68,
      height: 44,
    },
  ];

  // Clear tiles under stations so players never get stuck
  for (const st of stations) {
    const cx = Math.floor(st.x / TILE_SIZE);
    const cy = Math.floor(st.y / TILE_SIZE);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const t = tiles[cy + dy]?.[cx + dx];
        if (t && t.ground !== 'water') {
          t.prop = 'none';
          t.solid = false;
          t.ground = 'floor_concrete';
        }
      }
    }
  }

  // === VEHICLES (with a few AI traffic cruisers!) ===
  const vehicles: Vehicle[] = [];
  const spawnVehicle = (
    type: VehicleType,
    tx: number,
    ty: number,
    angle: number,
    aiDriver = false
  ) => {
    const spec = VEHICLE_SPECS[type];
    vehicles.push({
      id: nextId++,
      type,
      x: tx * TILE_SIZE,
      y: ty * TILE_SIZE,
      angle,
      speed: 0,
      maxSpeed: spec.maxSpeed,
      accel: spec.accel,
      turnRate: spec.turnRate,
      width: spec.width,
      length: spec.length,
      hp: spec.hp,
      maxHp: spec.hp,
      color: spec.colors[Math.floor(rng() * spec.colors.length)],
      ramPower: spec.ramPower,
      driverId: null,
      aiDriver,
      aiDirX: Math.cos(angle),
      aiDirY: Math.sin(angle),
      sirenPhase: rng() * Math.PI * 2,
      smokeTimer: 0,
      destroyed: false,
    });
  };

  spawnVehicle('muscle', 41.5, 42.0, Math.PI * 0.5);
  spawnVehicle('truck', 34.5, 41.5, Math.PI);
  spawnVehicle('cop', 39.5, 31.0, Math.PI * 0.5);
  spawnVehicle('sedan', 49.0, 41.5, 0, true); // AI cruiser!
  spawnVehicle('sedan', 56.0, 19.5, Math.PI, true);
  spawnVehicle('cop', 25.0, 19.5, 0, true);
  spawnVehicle('truck', 41.5, 58.0, -Math.PI * 0.5);
  spawnVehicle('muscle', 22.0, 63.5, 0);

  // === ACTORS ===
  const actors: Actor[] = [];
  const spawnNpc = (
    faction: Actor['faction'],
    tx: number,
    ty: number,
    opts?: Partial<Actor>
  ): Actor => {
    const skinTones = ['#f1c27d', '#e0ac69', '#c68642', '#ffdbac'];
    const hairTones = ['#2b1e14', '#4f351e', '#1a1a1f', '#8c5d2f', '#3b3b42'];
    const base: Actor = {
      id: nextId++,
      x: tx * TILE_SIZE,
      y: ty * TILE_SIZE,
      vx: 0,
      vy: 0,
      radius: 11,
      angle: rng() * Math.PI * 2,
      hp: 65,
      maxHp: 65,
      armor: 0,
      speed: 88,
      faction,
      isPlayer: false,
      bodyColor: skinTones[Math.floor(rng() * skinTones.length)],
      shirtColor: '#6b7a90',
      hatColor: '',
      hairColor: hairTones[Math.floor(rng() * hairTones.length)],
      walkPhase: rng() * 10,
      swingTimer: 0,
      hurtTimer: 0,
      fireCooldown: rng() * 0.8,
      meleeCooldown: 0,
      dashTimer: 0,
      dashCooldown: 0,
      aiState: 'wander',
      aiTimer: 1 + rng() * 3,
      hostileToPlayer: false,
      weapon: 'fists',
      vehicleId: null,
      dead: false,
    };

    if (faction === 'cop') {
      base.shirtColor = '#2b5ea8';
      base.hatColor = '#1c3e70';
      base.sunglasses = rng() > 0.5;
      base.hp = base.maxHp = 88;
      base.speed = 118;
      base.weapon = 'pistol';
    } else if (faction === 'gang') {
      base.shirtColor = '#b8322a';
      base.hatColor = '#3a1412';
      base.sunglasses = rng() > 0.4;
      base.hp = base.maxHp = 75;
      base.speed = 112;
      base.weapon = rng() > 0.45 ? 'pistol' : 'shotgun';
      base.hostileToPlayer = true;
    } else if (faction === 'guard') {
      base.shirtColor = '#3a4a3c';
      base.hatColor = '#1f2b20';
      base.sunglasses = true;
      base.hp = base.maxHp = 105;
      base.speed = 112;
      base.weapon = rng() > 0.5 ? 'smg' : 'pistol';
      base.hostileToPlayer = true;
    } else {
      const citizenShirts = ['#46a87d', '#d99b38', '#5282c2', '#c96f8f', '#8e7cc3', '#d9d4c7'];
      base.shirtColor = citizenShirts[Math.floor(rng() * citizenShirts.length)];
      base.hp = base.maxHp = 48;
      base.speed = 76;
    }

    Object.assign(base, opts);
    actors.push(base);
    return base;
  };

  // Corrupt Mayor BOSS
  const boss = spawnNpc('guard', 30.5, 29.0, {
    isBoss: true,
    name: 'CORRUPT MAYOR',
    hp: 460,
    maxHp: 460,
    speed: 108,
    shirtColor: '#8a1c1c',
    hatColor: '#ffd166',
    hairColor: '#e2e8f0',
    weapon: 'shotgun',
    hostileToPlayer: true,
    radius: 14,
  });

  // City Hall Guards
  spawnNpc('guard', 27, 33);
  spawnNpc('guard', 34, 33);
  spawnNpc('guard', 26, 27);
  spawnNpc('guard', 35, 27);
  spawnNpc('guard', 30.5, 38.5);

  // Patrol Cops
  spawnNpc('cop', 42, 34);
  spawnNpc('cop', 48, 39.5);
  spawnNpc('cop', 25, 39.5);
  spawnNpc('cop', 56, 42);
  spawnNpc('cop', 40, 22);

  // Slums Gangsters
  spawnNpc('gang', 28, 49);
  spawnNpc('gang', 34, 52);
  spawnNpc('gang', 27, 56);
  spawnNpc('gang', 31, 48);
  spawnNpc('gang', 52, 51);

  // Rich Citizens (robbable briefcases!)
  for (let i = 0; i < 4; i++) {
    const tx = 44 + Math.floor(rng() * 14);
    const ty = 22 + Math.floor(rng() * 16);
    if (!tiles[ty][tx].solid) {
      spawnNpc('citizen', tx + 0.5, ty + 0.5, {
        isRich: true,
        shirtColor: '#252936',
        hatColor: '#11141c',
        sunglasses: true,
      });
    }
  }

  // Quest-giver NPC near central road!
  spawnNpc('citizen', 43.2, 46.5, {
    hasQuest: true,
    shirtColor: '#e6a82e',
    hatColor: '#8c5a08',
    speed: 0,
  });

  // Wandering Citizens
  for (let i = 0; i < 16; i++) {
    const tx = 20 + Math.floor(rng() * 44);
    const ty = 20 + Math.floor(rng() * 44);
    if (!tiles[ty][tx].solid) {
      spawnNpc('citizen', tx + 0.5, ty + 0.5);
    }
  }

  return {
    tiles,
    actors,
    vehicles,
    stations,
    spawnX,
    spawnY,
    bossId: boss.id,
    lampCoords,
    nextId,
  };
}
