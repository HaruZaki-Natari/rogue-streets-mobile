import {
  BeardStyle,
  CharacterAppearance,
  DistrictType,
  ExpressionStyle,
  GlassesStyle,
  HairStyle,
  HatStyle,
  MaskStyle,
  MaterialType,
  MetroStop,
  PropType,
  TopStyle,
  VehicleType,
  WeaponDef,
  WeaponId,
} from './types';

export const TILE_SIZE = 32;
export const WORLD_W = 560;
export const WORLD_H = 320;
export const MAX_ACTIVE_NPCS = 180;
export const MAX_PARTICLES = 180;
export const GAME_VERSION = 'v8.0.0';

export const PROP_META: Record<
  PropType,
  { hp: number; material: MaterialType; solid: boolean; dropCash?: number; dropScrap?: number }
> = {
  none: { hp: 0, material: 'wood', solid: false },
  wood_fence: { hp: 38, material: 'wood', solid: true, dropScrap: 2 },
  wood_wall: { hp: 72, material: 'wood', solid: true, dropScrap: 4 },
  brick_wall: { hp: 160, material: 'brick', solid: true, dropScrap: 6 },
  steel_wall: { hp: 360, material: 'steel', solid: true, dropScrap: 10 },
  interior_wall: { hp: 64, material: 'wood', solid: true, dropScrap: 3 },
  glass_window: { hp: 20, material: 'glass', solid: true, dropScrap: 1 },
  door: { hp: 46, material: 'wood', solid: false, dropScrap: 2 },
  hedge: { hp: 30, material: 'flora', solid: true },
  tree: { hp: 80, material: 'flora', solid: true, dropScrap: 4 },
  pine: { hp: 85, material: 'flora', solid: true, dropScrap: 4 },
  rock: { hp: 170, material: 'stone', solid: true, dropScrap: 5 },
  crate: { hp: 34, material: 'wood', solid: true, dropCash: 26, dropScrap: 3 },
  barrel_explosive: { hp: 22, material: 'explosive', solid: true },
  fire_barrel: { hp: 36, material: 'explosive', solid: true, dropScrap: 2 },
  street_lamp: { hp: 50, material: 'steel', solid: true, dropScrap: 2 },
  utility_pole: { hp: 75, material: 'wood', solid: true, dropScrap: 3 },
  phone_booth: { hp: 58, material: 'steel', solid: true, dropCash: 20, dropScrap: 3 },
  traffic_cone: { hp: 14, material: 'wood', solid: false },
  vending: { hp: 68, material: 'steel', solid: true, dropCash: 45, dropScrap: 3 },
  atm: { hp: 105, material: 'steel', solid: true, dropCash: 145, dropScrap: 4 },
  table: { hp: 32, material: 'wood', solid: true, dropScrap: 2 },
  dining_set: { hp: 44, material: 'wood', solid: true, dropScrap: 3 },
  desk: { hp: 36, material: 'wood', solid: true, dropCash: 24, dropScrap: 2 },
  bed: { hp: 38, material: 'wood', solid: true, dropScrap: 2 },
  sofa: { hp: 38, material: 'wood', solid: true, dropScrap: 2 },
  wardrobe: { hp: 44, material: 'wood', solid: true, dropCash: 20, dropScrap: 3 },
  bookshelf: { hp: 40, material: 'wood', solid: true, dropCash: 18, dropScrap: 3 },
  rug: { hp: 999, material: 'flora', solid: false },
  shelf: { hp: 36, material: 'wood', solid: true, dropCash: 18, dropScrap: 2 },
  freezer_case: { hp: 56, material: 'glass', solid: true, dropCash: 32, dropScrap: 4 },
  fridge: { hp: 64, material: 'steel', solid: true, dropCash: 24, dropScrap: 4 },
  stove: { hp: 60, material: 'steel', solid: true, dropScrap: 4 },
  bathtub: { hp: 85, material: 'stone', solid: true, dropScrap: 3 },
  toilet: { hp: 38, material: 'stone', solid: true, dropScrap: 2 },
  safe: { hp: 120, material: 'steel', solid: true, dropCash: 195, dropScrap: 5 },
  potted_plant: { hp: 18, material: 'flora', solid: true },
  punching_bag: { hp: 85, material: 'wood', solid: true },
  counter: { hp: 52, material: 'wood', solid: true, dropCash: 35, dropScrap: 2 },
  sandbag: { hp: 105, material: 'stone', solid: true },
  statue: { hp: 220, material: 'stone', solid: true, dropCash: 150, dropScrap: 8 },
  generator: { hp: 130, material: 'steel', solid: true, dropCash: 65, dropScrap: 7 },
  hydrant: { hp: 35, material: 'steel', solid: true, dropScrap: 2 },
  trashcan: { hp: 26, material: 'steel', solid: true, dropCash: 12, dropScrap: 2 },
  wheelie_bin: { hp: 28, material: 'wood', solid: true, dropCash: 14, dropScrap: 2 },
  dumpster: { hp: 90, material: 'steel', solid: true, dropCash: 24, dropScrap: 5 },
  bench: { hp: 32, material: 'wood', solid: true, dropScrap: 2 },
  picnic_umbrella: { hp: 42, material: 'wood', solid: true, dropScrap: 3 },
  barricade: { hp: 140, material: 'wood', solid: true, dropScrap: 3 },
  campfire: { hp: 40, material: 'wood', solid: false },
  traffic_light: { hp: 75, material: 'steel', solid: true, dropScrap: 4 },
  bus_stop: { hp: 90, material: 'glass', solid: true, dropScrap: 5 },
  jersey_barrier: { hp: 210, material: 'stone', solid: true, dropScrap: 4 },
  mailbox: { hp: 42, material: 'steel', solid: true, dropCash: 18, dropScrap: 2 },
  palm: { hp: 75, material: 'flora', solid: true, dropScrap: 3 },
  birch: { hp: 76, material: 'flora', solid: true, dropScrap: 4 },
  autumn_tree: { hp: 80, material: 'flora', solid: true, dropScrap: 4 },
  willow: { hp: 90, material: 'flora', solid: true, dropScrap: 5 },
  dead_tree: { hp: 55, material: 'wood', solid: true, dropScrap: 4 },
  log: { hp: 48, material: 'wood', solid: true, dropScrap: 3 },
  bush_flower: { hp: 24, material: 'flora', solid: false },
  reeds: { hp: 16, material: 'flora', solid: false },
  mushrooms: { hp: 12, material: 'flora', solid: false },
  trail_sign: { hp: 28, material: 'wood', solid: true, dropScrap: 2 },
  container_red: { hp: 280, material: 'steel', solid: true, dropCash: 65, dropScrap: 9 },
  container_blue: { hp: 280, material: 'steel', solid: true, dropCash: 55, dropScrap: 9 },
  container_yellow: { hp: 280, material: 'steel', solid: true, dropCash: 75, dropScrap: 9 },
  container_green: { hp: 280, material: 'steel', solid: true, dropCash: 60, dropScrap: 9 },
  pallet_stack: { hp: 32, material: 'wood', solid: true, dropScrap: 4 },
  forklift: { hp: 195, material: 'steel', solid: true, dropCash: 45, dropScrap: 8 },
  freight_car: { hp: 380, material: 'steel', solid: true, dropCash: 95, dropScrap: 14 },
  cargo_ship: { hp: 999, material: 'steel', solid: true },
  crane_base: { hp: 420, material: 'steel', solid: true, dropScrap: 14 },
  smokestack: { hp: 460, material: 'brick', solid: true, dropScrap: 12 },
  fuel_tank: { hp: 120, material: 'explosive', solid: true },
  watchtower: { hp: 260, material: 'steel', solid: true, dropScrap: 10 },
  fountain: { hp: 320, material: 'stone', solid: true },
  yacht: { hp: 380, material: 'wood', solid: true },
  bamboo: { hp: 52, material: 'flora', solid: true, dropScrap: 3 },
  market_stall: { hp: 46, material: 'wood', solid: true, dropCash: 38, dropScrap: 4 },
  neon_sign: { hp: 40, material: 'glass', solid: false, dropScrap: 2 },
  tv_stand: { hp: 32, material: 'glass', solid: true, dropCash: 25, dropScrap: 3 },
  ac_unit: { hp: 48, material: 'steel', solid: true, dropScrap: 4 },
  planter_box: { hp: 44, material: 'stone', solid: true, dropScrap: 2 },
  work_board: { hp: 999, material: 'wood', solid: true },
  metro_kiosk: { hp: 999, material: 'steel', solid: true },
  factory_bench: { hp: 180, material: 'steel', solid: true, dropScrap: 8 },
  timber_pile: { hp: 140, material: 'wood', solid: true, dropScrap: 8 },
};

export const MATERIAL_COLORS: Record<MaterialType, string[]> = {
  flora: ['#3a7d32', '#52a33a', '#6d4c3d'],
  wood: ['#9c6639', '#b87d4b', '#6d4323'],
  glass: ['#a8e4ff', '#d9f4ff', '#62b6de'],
  brick: ['#b5533c', '#943c2b', '#c96b52'],
  steel: ['#7d8a9c', '#a3b1c4', '#4a5568'],
  explosive: ['#ff6b2b', '#ffd166', '#d62828'],
  stone: ['#9ba0a8', '#79808a', '#b8bec7'],
};

export const WEAPON_ORDER: WeaponId[] = [
  'fists',
  'pipe',
  'bat',
  'katana',
  'taser',
  'pistol',
  'shotgun',
  'smg',
  'rifle',
  'flame',
  'molotov',
  'rocket',
  'plunger',
  'fish',
  'banana',
  'confetti',
  'freeze',
  'shrink',
  'tesla',
  'dubstep',
];

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  fists: {
    id: 'fists', name: 'FISTS', icon: '✊', rarity: 'common', damage: 16, wallMult: 0.75,
    fireRate: 5.5, speed: 0, spread: 0, pellets: 1, range: 44, ammoCost: 0,
    color: '#f1c27d', recoil: 1.4, price: 0, source: 'Starter',
  },
  pipe: {
    id: 'pipe', name: 'PIPE', icon: '🔧', rarity: 'junk', damage: 28, wallMult: 1.75,
    fireRate: 2.9, speed: 0, spread: 0, pellets: 1, range: 48, ammoCost: 0,
    color: '#94a3b8', recoil: 2.0, price: 40, source: 'Dumpsters / Workers',
  },
  bat: {
    id: 'bat', name: 'BAT', icon: '🏏', rarity: 'common', damage: 38, wallMult: 1.45,
    fireRate: 2.6, speed: 0, spread: 0, pellets: 1, range: 54, ammoCost: 0,
    color: '#e6c28b', recoil: 2.8, price: 65, source: 'Armory NPC',
  },
  katana: {
    id: 'katana', name: 'KATANA', icon: '⚔️', rarity: 'rare', damage: 58, wallMult: 1.05,
    fireRate: 3.4, speed: 0, spread: 0, pellets: 1, range: 64, ammoCost: 0,
    color: '#e2e8f0', recoil: 2.1, price: 240, source: 'Black Market / Bosses',
  },
  taser: {
    id: 'taser', name: 'TASER', icon: '⚡', rarity: 'uncommon', damage: 14, wallMult: 0.2,
    fireRate: 2.2, speed: 500, spread: 0.03, pellets: 1, range: 205, stun: 3.5,
    ammoCost: 0, color: '#38bdf8', recoil: 1.0, price: 95, source: 'Armory NPC / Police', fireMode: 'charge',
  },
  pistol: {
    id: 'pistol', name: '9MM', icon: '🔫', rarity: 'common', damage: 25, wallMult: 1.0,
    fireRate: 4.8, speed: 640, spread: 0.04, pellets: 1, range: 430, ammoCost: 0,
    color: '#ffe082', recoil: 2.4, price: 110, source: 'Armory NPC / Patrols', fireMode: 'single',
  },
  shotgun: {
    id: 'shotgun', name: 'SHOTGUN', icon: '💥', rarity: 'uncommon', damage: 21, wallMult: 1.6,
    fireRate: 1.45, speed: 540, spread: 0.34, pellets: 6, range: 260, ammoCost: 1,
    color: '#ffb74d', recoil: 5.5, price: 220, source: 'Armory NPC / Guards', fireMode: 'single',
  },
  smg: {
    id: 'smg', name: 'SMG', icon: '🔥', rarity: 'rare', damage: 17, wallMult: 0.9,
    fireRate: 11.5, speed: 650, spread: 0.13, pellets: 1, range: 390, ammoCost: 1,
    color: '#ffd54f', recoil: 1.4, price: 270, source: 'Armory NPC / Drops', fireMode: 'auto',
  },
  rifle: {
    id: 'rifle', name: 'CARBINE', icon: '🎯', rarity: 'epic', damage: 36, wallMult: 1.25,
    fireRate: 6.5, speed: 740, spread: 0.04, pellets: 1, range: 520, ammoCost: 1,
    color: '#fcd34d', recoil: 3.1, price: 380, source: 'SWAT / Arms Dealer', fireMode: 'single',
  },
  flame: {
    id: 'flame', name: 'FLAMER', icon: '🧨', rarity: 'epic', damage: 11, wallMult: 0.7,
    fireRate: 15, speed: 255, spread: 0.38, pellets: 2, range: 175, burn: true,
    ammoCost: 1, color: '#ff7b00', recoil: 0.6, price: 340, source: 'Black Market NPC', fireMode: 'auto',
  },
  molotov: {
    id: 'molotov', name: 'MOLOTOV', icon: '🍾', rarity: 'uncommon', damage: 55, wallMult: 1.8,
    fireRate: 1.3, speed: 300, spread: 0.04, pellets: 1, range: 290, explosive: 88, burn: true, throwable: true,
    ammoCost: 1, color: '#fb923c', recoil: 2.0, price: 115, source: 'Craft / Black Market', fireMode: 'single',
  },
  rocket: {
    id: 'rocket', name: 'RPG', icon: '🚀', rarity: 'legendary', damage: 120, wallMult: 2.8,
    fireRate: 0.9, speed: 460, spread: 0.02, pellets: 1, range: 560, explosive: 110,
    ammoCost: 1, color: '#ff5252', recoil: 8.5, price: 480, source: 'Black Market NPC', fireMode: 'single',
  },
  plunger: {
    id: 'plunger', name: 'PLUNGER', icon: '🪠', rarity: 'junk', damage: 26, wallMult: 0.5,
    fireRate: 3.5, speed: 0, spread: 0, pellets: 1, range: 56, stun: 1.4, ammoCost: 0,
    color: '#ef4444', recoil: 2.2, price: 45, source: 'Gag Shop / Toilets',
  },
  fish: {
    id: 'fish', name: 'GIANT TUNA', icon: '🐟', rarity: 'uncommon', damage: 42, wallMult: 0.9,
    fireRate: 2.5, speed: 0, spread: 0, pellets: 1, range: 62, stun: 1.1, ammoCost: 0,
    color: '#38bdf8', recoil: 3.6, price: 85, source: 'Harbor / Gag Shop',
  },
  banana: {
    id: 'banana', name: 'BANANA GUN', icon: '🍌', rarity: 'uncommon', damage: 19, wallMult: 0.3,
    fireRate: 3.8, speed: 510, spread: 0.08, pellets: 1, range: 350, stun: 2.8, ammoCost: 0,
    color: '#facc15', recoil: 1.8, price: 130, source: 'Gag Shop / Monkeys', fireMode: 'single',
  },
  confetti: {
    id: 'confetti', name: 'PARTY CANNON', icon: '🎊', rarity: 'rare', damage: 16, wallMult: 0.7,
    fireRate: 2.2, speed: 440, spread: 0.55, pellets: 8, range: 260, stun: 0.9, ammoCost: 1,
    color: '#f472b6', recoil: 3.2, price: 195, source: 'Gag Shop / Disco Events', fireMode: 'single',
  },
  freeze: {
    id: 'freeze', name: 'FREEZE RAY', icon: '❄️', rarity: 'epic', damage: 22, wallMult: 0.4,
    fireRate: 5.2, speed: 560, spread: 0.06, pellets: 1, range: 340, stun: 4.2, ammoCost: 1,
    color: '#67e8f9', recoil: 1.1, price: 320, source: 'Black Market / Lab', fireMode: 'auto',
  },
  shrink: {
    id: 'shrink', name: 'SHRINK RAY', icon: '🔬', rarity: 'epic', damage: 18, wallMult: 0.25,
    fireRate: 3.4, speed: 590, spread: 0.04, pellets: 1, range: 370, stun: 3.4, ammoCost: 1,
    color: '#c084fc', recoil: 1.2, price: 360, source: 'Alien Drops / Black Mkt', fireMode: 'single',
  },
  tesla: {
    id: 'tesla', name: 'TESLA COIL', icon: '🌩️', rarity: 'legendary', damage: 28, wallMult: 0.8,
    fireRate: 8.5, speed: 680, spread: 0.16, pellets: 2, range: 320, stun: 1.6, ammoCost: 1,
    color: '#38bdf8', recoil: 1.6, price: 450, source: 'Red Zone / Black Mkt', fireMode: 'auto',
  },
  dubstep: {
    id: 'dubstep', name: 'BASS CANNON', icon: '🔊', rarity: 'legendary', damage: 64, wallMult: 2.2,
    fireRate: 1.2, speed: 390, spread: 0.05, pellets: 1, range: 360, explosive: 105, stun: 1.8, ammoCost: 1,
    color: '#22d3ee', recoil: 6.5, price: 520, source: 'Disco Events / Black Mkt', fireMode: 'single',
  },
};

export const VEHICLE_SPECS: Record<
  VehicleType,
  {
    label: string;
    maxSpeed: number;
    accel: number;
    turnRate: number;
    hp: number;
    width: number;
    length: number;
    ramPower: number;
    colors: string[];
  }
> = {
  sedan: {
    label: 'SEDAN', maxSpeed: 325, accel: 355, turnRate: 3.0, hp: 180, width: 30, length: 52, ramPower: 1.2,
    colors: ['#3b82c4', '#d9534f', '#e6a82e', '#4aa372', '#d9dde6', '#6b7280'],
  },
  taxi: {
    label: 'CITY TAXI', maxSpeed: 335, accel: 365, turnRate: 3.1, hp: 175, width: 30, length: 52, ramPower: 1.2,
    colors: ['#facc15'],
  },
  tuktuk: {
    label: 'TUK-TUK', maxSpeed: 345, accel: 460, turnRate: 3.9, hp: 140, width: 24, length: 42, ramPower: 0.95,
    colors: ['#2563eb', '#16a34a', '#dc2626', '#facc15'],
  },
  bus: {
    label: 'CITY BUS', maxSpeed: 245, accel: 215, turnRate: 1.75, hp: 520, width: 38, length: 78, ramPower: 4.2,
    colors: ['#dc2626', '#0284c7', '#f97316', '#16a34a'],
  },
  cop: {
    label: 'CRUISER', maxSpeed: 370, accel: 440, turnRate: 3.2, hp: 230, width: 30, length: 54, ramPower: 1.5,
    colors: ['#1e2736'],
  },
  swat_van: {
    label: 'SWAT VAN', maxSpeed: 295, accel: 305, turnRate: 2.25, hp: 440, width: 38, length: 64, ramPower: 3.2,
    colors: ['#1e293b'],
  },
  armored_van: {
    label: 'ARMORED VAN', maxSpeed: 270, accel: 270, turnRate: 2.15, hp: 480, width: 38, length: 66, ramPower: 3.5,
    colors: ['#64748b'],
  },
  ambulance: {
    label: 'AMBULANCE', maxSpeed: 315, accel: 335, turnRate: 2.65, hp: 275, width: 34, length: 60, ramPower: 1.8,
    colors: ['#f1f5f9'],
  },
  firetruck: {
    label: 'FIRE TRUCK', maxSpeed: 285, accel: 280, turnRate: 2.1, hp: 460, width: 40, length: 72, ramPower: 3.9,
    colors: ['#dc2626'],
  },
  truck: {
    label: 'PICKUP', maxSpeed: 285, accel: 295, turnRate: 2.4, hp: 310, width: 34, length: 60, ramPower: 2.4,
    colors: ['#d9822b', '#4d613c', '#8c3b32', '#334155'],
  },
  garbage: {
    label: 'TRASH TRUCK', maxSpeed: 225, accel: 230, turnRate: 1.9, hp: 460, width: 40, length: 70, ramPower: 3.8,
    colors: ['#3a6b48', '#2c5364'],
  },
  icecream: {
    label: 'ICE CREAM', maxSpeed: 265, accel: 260, turnRate: 2.5, hp: 210, width: 32, length: 56, ramPower: 1.4,
    colors: ['#fbcfe8'],
  },
  muscle: {
    label: 'MUSCLE GT', maxSpeed: 425, accel: 510, turnRate: 3.45, hp: 165, width: 30, length: 54, ramPower: 1.4,
    colors: ['#e8483c', '#f5a623', '#1d8a99', '#a855f7'],
  },
  bike: {
    label: 'MOTORBIKE', maxSpeed: 440, accel: 590, turnRate: 4.1, hp: 95, width: 16, length: 34, ramPower: 0.7,
    colors: ['#ef4444', '#facc15', '#38bdf8', '#f8fafc'],
  },
  monkey: {
    label: 'MONKEY MOUNT', maxSpeed: 375, accel: 620, turnRate: 5.0, hp: 165, width: 22, length: 30, ramPower: 1.05,
    colors: ['#8b5a2b', '#a47148', '#6f4518'],
  },
  wheelchair: {
    label: 'TURBO CHAIR', maxSpeed: 390, accel: 640, turnRate: 4.8, hp: 130, width: 24, length: 32, ramPower: 1.35,
    colors: ['#38bdf8', '#ef4444', '#facc15'],
  },
  hoverboard: {
    label: 'HOVERBOARD', maxSpeed: 460, accel: 660, turnRate: 5.2, hp: 115, width: 18, length: 34, ramPower: 0.85,
    colors: ['#22d3ee', '#ec4899', '#a3e635'],
  },
  golfcart: {
    label: 'GOLD CART', maxSpeed: 295, accel: 360, turnRate: 3.7, hp: 190, width: 28, length: 44, ramPower: 1.4,
    colors: ['#facc15', '#f8fafc', '#10b981'],
  },
  tank: {
    label: 'MINI TANK', maxSpeed: 215, accel: 210, turnRate: 1.95, hp: 920, width: 42, length: 68, ramPower: 6.5,
    colors: ['#4d613c', '#334155', '#7f1d1d'],
  },
  monster: {
    label: 'MONSTER TRUCK', maxSpeed: 320, accel: 370, turnRate: 2.5, hp: 620, width: 44, length: 72, ramPower: 5.2,
    colors: ['#e8483c', '#f59e0b', '#06b6d4'],
  },
};

export const DISTRICT_NAMES: Record<DistrictType, string> = {
  city_hall: 'CAPITOL CITADEL',
  downtown: 'DOWNTOWN CORE',
  slums: 'THE TRENCHES',
  rich_hills: 'CLIFFSIDE HEIGHTS',
  industrial: 'IRONWORKS YARD',
  forest: 'TIMBERWOOD WILDERNESS',
  beach: 'SUNSET BAYSHORE',
  central_park: 'BOTANICAL PARK',
  military: 'RED ZONE BASE',
  suburbs: 'MAPLEWOOD SUBURBS',
  airport: 'SKYWAY AIRFIELD',
  port: 'MEGA CARGO PORT',
};

export const METRO_STOPS: MetroStop[] = [
  { id: 'downtown', name: 'Downtown Grand Plaza', district: 'downtown', desc: 'Shops, Armory, Bank & Contract Board', tx: 226, ty: 144, fare: 0 },
  { id: 'city_hall', name: 'Capitol Citadel Gate', district: 'city_hall', desc: 'Mayor Palace, Supreme Court & Civic Gardens', tx: 236, ty: 120, fare: 10 },
  { id: 'park', name: 'Botanical Swan Park', district: 'central_park', desc: 'Swan Lake, Tea Pavilion & Bamboo Trails', tx: 168, ty: 56, fare: 10 },
  { id: 'rich_hills', name: 'Cliffside Resort Heights', district: 'rich_hills', desc: 'Luxury Villas, Private Pools & Yacht Club', tx: 76, ty: 140, fare: 15 },
  { id: 'forest', name: 'Timberwood Wilderness', district: 'forest', desc: 'Forest Lake, Cabins, Campgrounds & Sawmill', tx: 66, ty: 54, fare: 15 },
  { id: 'slums', name: 'The Trenches Underground', district: 'slums', desc: 'Black Market, Chop Shop & Pit Fight Club', tx: 186, ty: 220, fare: 10 },
  { id: 'industrial', name: 'Ironworks Rail Yard', district: 'industrial', desc: 'Foundry Press, Scrap Yard & Freight Tracks', tx: 334, ty: 218, fare: 15 },
  { id: 'port', name: 'Mega Cargo Harbor', district: 'port', desc: 'Deep Quays, Gantry Cranes & Container Ships', tx: 356, ty: 248, fare: 15 },
  { id: 'suburbs', name: 'Maplewood Suburbs', district: 'suburbs', desc: 'Multi-Room Family Homes, Clinic & Corner Mart', tx: 368, ty: 48, fare: 10 },
  { id: 'airport', name: 'Skyway Twin-Runway Airfield', district: 'airport', desc: 'Twin Runways, Control Tower & Cargo Hangars', tx: 398, ty: 102, fare: 15 },
  { id: 'beach', name: 'Sunset Bayshore Boardwalk', district: 'beach', desc: 'Oceanfront Boardwalk, Tiki Bar & Beach Grill', tx: 192, ty: 264, fare: 10 },
];

export const SKIN_TONES = ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3818'];
export const WARDROBE_COLORS = [
  '#e8483c', '#f5a623', '#3b82c4', '#2ea043', '#8b5cf6', '#f472b6',
  '#1e293b', '#475569', '#f1f5f9', '#78350f', '#0f766e', '#be123c',
];
export const HAIR_STYLES: HairStyle[] = ['bald', 'short', 'mullet', 'wolf', 'braids', 'rock'];
export const HAT_STYLES: HatStyle[] = ['none', 'cap', 'beanie', 'helmet', 'cop_hat', 'crown'];
export const MASK_STYLES: MaskStyle[] = ['none', 'surgical', 'bandana', 'gas', 'clown'];
export const GLASSES_STYLES: GlassesStyle[] = ['none', 'shades', 'nerd', 'visor'];
export const TOP_STYLES: TopStyle[] = ['tee', 'tank', 'hoodie', 'jacket', 'shirt', 'suit'];
export const EXPRESSION_STYLES: ExpressionStyle[] = ['calm', 'angry', 'smirk', 'hurt'];
export const BEARD_STYLES: BeardStyle[] = ['none', 'stubble', 'beard'];

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  name: 'DRIFTER',
  skinColor: '#f1c27d',
  hairStyle: 'short',
  hairColor: '#2b1e14',
  beard: 'none',
  expression: 'calm',
  hat: 'cap',
  hatColor: '#e8483c',
  mask: 'none',
  glasses: 'shades',
  top: 'jacket',
  topColor: '#3b82c4',
  armor: 'none',
  pantsColor: '#1e293b',
  shoesColor: '#0f172a',
  hasBackpack: true,
  scar: false,
};

export const NPC_FIRST_NAMES = [
  'Alex', 'Maya', 'Ken', 'Nora', 'Jax', 'Mina', 'Leo', 'Rina', 'Cole', 'Tara',
  'Zane', 'Pim', 'Natt', 'Yuki', 'Ren', 'Ji-Hoon', 'Wei', 'Arjun', 'Priya', 'Kiko',
  'Sora', 'Mei', 'Raj', 'Min-Seo', 'Som', 'Tan', 'Bo', 'Dev', 'Ananya', 'Hana',
];

export const NPC_SPEECH = {
  greet: ['Nice day.', 'Stay safe.', 'City feels tense...', 'Watch traffic!', 'Hey there.'],
  rain: ['Dang rain!', 'My shoes...', 'Storm coming!', 'Slippery road!'],
  panic: ['RUN!!', 'GUNSHOTS!', 'HELP! POLICE!', 'CALL 911!', 'OH NO!'],
  witness: ['I saw that!', 'Calling cops!', 'Hey! Stop!'],
  gangTaunt: ['Wrong turf!', 'Hand it over!', 'Get lost!', 'You dead!'],
  copWarn: ['FREEZE!', 'POLICE! STOP!', 'Hands up!', 'Drop it!'],
  medicHelp: ['Hold still!', 'Patching up!', 'Need help?'],
  richBrag: ['Time is money!', 'Move aside.', 'Nice watch, huh?'],
  ally: ['Got your back!', 'Right behind you!', 'Moving!'],
  work: ['Busy shift...', 'Payday soon!', 'Need coffee...'],
  honk: ['BEEP!', 'MOVE IT!', 'HEY!'],
  carjackFlee: ['Take it! Dont shoot!', 'My car!!'],
  carjackFight: ['Out of my ride!', 'Wrong car, punk!'],
  carjackSpeed: ['LOCKED! BYE!', 'Nice try!'],
};
