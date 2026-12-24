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
  | 'statue';

export type MaterialType = 'flora' | 'wood' | 'glass' | 'brick' | 'steel' | 'explosive' | 'stone';

export interface Tile {
  ground: GroundType;
  prop: PropType;
  hp: number;
  maxHp: number;
  variant: number;
  scorch: number; // 0..1 explosion scorch mark
  solid: boolean;
  district: DistrictType;
}

export type DistrictType = 'city_hall' | 'downtown' | 'slums' | 'forest' | 'beach';

export type Faction = 'player' | 'citizen' | 'cop' | 'gang' | 'guard' | 'shopkeeper';

export type ClassId = 'soldier' | 'rebel' | 'bruiser' | 'ninja';

export interface CharacterClassDef {
  id: ClassId;
  name: string;
  icon: string;
  desc: string;
  hp: number;
  speed: number;
  meleeDmg: number;
  bodyColor: string;
  shirtColor: string;
  hatColor: string;
  startCash: number;
  startGrenades: number;
  startWeapon: WeaponId;
}

export type WeaponId = 'bat' | 'pistol' | 'shotgun' | 'smg' | 'rocket';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  icon: string;
  damage: number;
  wallMult: number;
  fireRate: number; // shots per second
  speed: number;
  spread: number;
  pellets: number;
  range: number;
  explosive?: number; // radius
  ammoCost: number;
  color: string;
  recoil: number;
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
  speed: number;
  faction: Faction;
  isPlayer: boolean;
  isBoss?: boolean;
  name?: string;
  bodyColor: string;
  shirtColor: string;
  hatColor: string;
  walkPhase: number;
  hurtTimer: number;
  fireCooldown: number;
  meleeCooldown: number;
  dashTimer: number;
  dashCooldown: number;
  aiState: 'idle' | 'wander' | 'chase' | 'flee' | 'attack';
  aiTimer: number;
  aiTargetX: number;
  aiTargetY: number;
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
  vx: number;
  vy: number;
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
  ramPower: number; // 1=wood, 2=brick, 3=heavy
  driverId: number | null;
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
  kind: 'cash' | 'scrap' | 'medkit' | 'ammo' | 'grenade';
  amount: number;
  bobPhase: number;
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
  mode: 'title' | 'playing' | 'paused' | 'gameover' | 'victory';
  hp: number;
  maxHp: number;
  cash: number;
  scrap: number;
  wanted: number;
  grenades: number;
  ammo: Record<WeaponId, number>;
  activeWeapon: WeaponId;
  vehicleName: string | null;
  vehicleHp: number;
  vehicleMaxHp: number;
  bossAlive: boolean;
  bossHp: number;
  bossMaxHp: number;
  dayClock: string;
  kills: number;
  destroyedProps: number;
  missionText: string;
  contextPrompt: string | null;
  useSubLabel: string;
  muted: boolean;
}
