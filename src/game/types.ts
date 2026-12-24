export type GroundType =
  | 'water'
  | 'sand'
  | 'grass'
  | 'grass_flower'
  | 'dirt'
  | 'road_h'
  | 'road_v'
  | 'road_x'
  | 'sidewalk'
  | 'floor_wood'
  | 'floor_tile'
  | 'floor_concrete'
  | 'rubble';

export type PropType =
  | 'none'
  | 'wood_fence'
  | 'wood_wall'
  | 'brick_wall'
  | 'steel_wall'
  | 'glass_window'
  | 'hedge'
  | 'tree'
  | 'pine'
  | 'rock'
  | 'crate'
  | 'barrel_explosive'
  | 'street_lamp'
  | 'vending'
  | 'atm'
  | 'table'
  | 'sandbag'
  | 'statue'
  | 'generator'
  | 'hydrant'
  | 'trashcan'
  | 'bench';

export type MaterialType = 'flora' | 'wood' | 'glass' | 'brick' | 'steel' | 'explosive' | 'stone';

export interface Tile {
  ground: GroundType;
  prop: PropType;
  hp: number;
  maxHp: number;
  variant: number;
  scorch: number;
  solid: boolean;
  district: DistrictType;
}

export type DistrictType = 'city_hall' | 'downtown' | 'slums' | 'forest' | 'beach';

export type Faction = 'player' | 'citizen' | 'cop' | 'gang' | 'guard' | 'shopkeeper';

export type ClassId = 'drifter' | 'brawler' | 'hustler' | 'tinker';

export interface CharacterClassDef {
  id: ClassId;
  name: string;
  icon: string;
  perk: string;
  hp: number;
  armor: number;
  speed: number;
  meleeDmg: number;
  bodyColor: string;
  shirtColor: string;
  hatColor: string;
  hairColor: string;
  startCash: number;
  startGrenades: number;
}

export type WeaponId = 'fists' | 'bat' | 'pistol' | 'shotgun' | 'smg' | 'rocket';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  icon: string;
  damage: number;
  wallMult: number;
  fireRate: number;
  speed: number;
  spread: number;
  pellets: number;
  range: number;
  explosive?: number;
  ammoCost: number;
  color: string;
  recoil: number;
  price: number;
}

export interface Actor {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  hp: number;
  maxHp: number;
  armor: number;
  speed: number;
  faction: Faction;
  isPlayer: boolean;
  isBoss?: boolean;
  isRich?: boolean;
  isBounty?: boolean;
  isFollower?: boolean;
  hasQuest?: boolean;
  name?: string;
  bodyColor: string;
  shirtColor: string;
  hatColor: string;
  hairColor: string;
  sunglasses?: boolean;
  walkPhase: number;
  swingTimer: number;
  hurtTimer: number;
  fireCooldown: number;
  meleeCooldown: number;
  dashTimer: number;
  dashCooldown: number;
  aiState: 'idle' | 'wander' | 'chase' | 'flee' | 'attack' | 'follow';
  aiTimer: number;
  hostileToPlayer: boolean;
  weapon: WeaponId;
  vehicleId: number | null;
  dead: boolean;
}

export type VehicleType = 'sedan' | 'cop' | 'truck' | 'muscle';

export interface Vehicle {
  id: number;
  type: VehicleType;
  x: number;
  y: number;
  angle: number;
  speed: number;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  width: number;
  length: number;
  hp: number;
  maxHp: number;
  color: string;
  ramPower: number;
  driverId: number | null;
  aiDriver?: boolean;
  aiDirX?: number;
  aiDirY?: number;
  sirenPhase: number;
  smokeTimer: number;
  destroyed: boolean;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  wallMult: number;
  ownerId: number;
  ownerFaction: Faction;
  life: number;
  maxLife: number;
  radius: number;
  color: string;
  explosive: number;
  isGrenade?: boolean;
}

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  isSmoke?: boolean;
}

export interface Decal {
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
  color: string;
  alpha: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface Pickup {
  id: number;
  x: number;
  y: number;
  kind: 'cash' | 'scrap' | 'medkit' | 'ammo' | 'grenade' | 'package' | 'armor';
  amount: number;
  bobPhase: number;
}

export type StationType = 'gun_shop' | 'clinic' | 'work_board' | 'scrap_yard' | 'chop_shop' | 'black_market';

export interface Station {
  id: number;
  type: StationType;
  label: string;
  shortIcon: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Quest {
  id: string;
  kind: 'main' | 'side';
  title: string;
  desc: string;
  type: 'earn' | 'buy_weapon' | 'kill_gang' | 'destroy_statue' | 'destroy_gen' | 'kill_boss' | 'delivery' | 'bounty' | 'smash_props' | 'atm_heist';
  progress: number;
  target: number;
  rewardCash: number;
  targetX?: number;
  targetY?: number;
  targetActorId?: number;
  completed: boolean;
}

export interface ShopItem {
  id: string;
  name: string;
  icon: string;
  desc: string;
  price: number;
  owned?: boolean;
}

export interface InputState {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  aimActive: boolean;
  fireHeld: boolean;
  mouseWorldX: number;
  mouseWorldY: number;
  mouseActive: boolean;
  meleePressed: boolean;
  dashPressed: boolean;
  bombPressed: boolean;
  usePressed: boolean;
  weaponCycle: number;
  selectWeaponIdx: number;
}

export interface HudSnapshot {
  mode: 'title' | 'playing' | 'paused' | 'gameover' | 'victory' | 'shop' | 'quests' | 'map';
  hp: number;
  maxHp: number;
  armor: number;
  cash: number;
  scrap: number;
  wanted: number;
  grenades: number;
  ownedWeapons: WeaponId[];
  ammo: Record<WeaponId, number>;
  activeWeapon: WeaponId;
  vehicleName: string | null;
  vehicleHp: number;
  vehicleMaxHp: number;
  bossAlive: boolean;
  bossHp: number;
  bossMaxHp: number;
  dayClock: string;
  dayNumber: number;
  kills: number;
  destroyedProps: number;
  followers: number;
  mainQuest: Quest | null;
  sideQuest: Quest | null;
  eventBanner: string | null;
  contextPrompt: string | null;
  useSubLabel: string;
  muted: boolean;
  fps: number;
  district: string;
}
