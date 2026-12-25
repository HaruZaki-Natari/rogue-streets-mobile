export type GroundType =
  | 'water'
  | 'sand'
  | 'grass'
  | 'grass_flower'
  | 'dirt'
  | 'road_h'
  | 'road_v'
  | 'road_x'
  | 'highway_h'
  | 'highway_v'
  | 'highway_x'
  | 'bridge'
  | 'runway_h'
  | 'runway_mark'
  | 'rail_h'
  | 'rail_v'
  | 'pool_water'
  | 'tennis'
  | 'wood_dock'
  | 'cobble'
  | 'brick_plaza'
  | 'sidewalk'
  | 'floor_wood'
  | 'floor_tile'
  | 'floor_diner'
  | 'floor_concrete'
  | 'floor_diamond'
  | 'floor_carpet'
  | 'floor_bath'
  | 'rubble';

export type PropType =
  | 'none'
  | 'wood_fence'
  | 'wood_wall'
  | 'brick_wall'
  | 'steel_wall'
  | 'interior_wall'
  | 'glass_window'
  | 'door'
  | 'hedge'
  | 'tree'
  | 'pine'
  | 'rock'
  | 'crate'
  | 'barrel_explosive'
  | 'fire_barrel'
  | 'street_lamp'
  | 'vending'
  | 'atm'
  | 'table'
  | 'dining_set'
  | 'desk'
  | 'bed'
  | 'sofa'
  | 'wardrobe'
  | 'bookshelf'
  | 'rug'
  | 'shelf'
  | 'freezer_case'
  | 'fridge'
  | 'stove'
  | 'bathtub'
  | 'toilet'
  | 'safe'
  | 'potted_plant'
  | 'punching_bag'
  | 'counter'
  | 'sandbag'
  | 'statue'
  | 'generator'
  | 'hydrant'
  | 'trashcan'
  | 'wheelie_bin'
  | 'dumpster'
  | 'bench'
  | 'picnic_umbrella'
  | 'barricade'
  | 'campfire'
  | 'utility_pole'
  | 'phone_booth'
  | 'traffic_cone'
  | 'traffic_light'
  | 'bus_stop'
  | 'jersey_barrier'
  | 'mailbox'
  | 'palm'
  | 'birch'
  | 'autumn_tree'
  | 'willow'
  | 'dead_tree'
  | 'log'
  | 'bush_flower'
  | 'reeds'
  | 'mushrooms'
  | 'trail_sign'
  | 'container_red'
  | 'container_blue'
  | 'container_yellow'
  | 'container_green'
  | 'pallet_stack'
  | 'forklift'
  | 'freight_car'
  | 'cargo_ship'
  | 'crane_base'
  | 'smokestack'
  | 'fuel_tank'
  | 'watchtower'
  | 'fountain'
  | 'yacht'
  | 'bamboo'
  | 'market_stall'
  | 'neon_sign'
  | 'tv_stand'
  | 'ac_unit'
  | 'planter_box'
  | 'work_board'
  | 'metro_kiosk'
  | 'factory_bench'
  | 'timber_pile';

export type MaterialType = 'flora' | 'wood' | 'glass' | 'brick' | 'steel' | 'explosive' | 'stone';
export type WeatherType = 'clear' | 'rain' | 'storm' | 'fog';
export type WeaponRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'junk';

export interface Tile {
  ground: GroundType;
  prop: PropType;
  hp: number;
  maxHp: number;
  variant: number;
  scorch: number;
  solid: boolean;
  district: DistrictType;
  buildingId?: number;
  burning?: number;
  lootCooldown?: number;
  isDoorOpen?: boolean;
  decal?: string;
  decalTone?: number;
  wallArt?: number;
}

export type DistrictType =
  | 'city_hall'
  | 'downtown'
  | 'slums'
  | 'rich_hills'
  | 'industrial'
  | 'forest'
  | 'beach'
  | 'central_park'
  | 'military'
  | 'suburbs'
  | 'airport'
  | 'port';

export type RoofStyle = 'tin' | 'shingle' | 'concrete' | 'brick_flat' | 'skylight' | 'dome';

export interface BuildingDef {
  id: number;
  name: string;
  kind: 'house' | 'shop' | 'bank' | 'diner' | 'slum_shack' | 'warehouse' | 'gym' | 'city_hall' | 'police' | 'clinic';
  tx: number;
  ty: number;
  tw: number;
  th: number;
  roofStyle: RoofStyle;
  roofColor: string;
  awningColor?: string;
  wallColor: string;
  roofAlpha: number; // 1 = fully closed, 0 = cut away
  hasClothesline?: boolean;
  hasWaterTank?: boolean;
  hasAcUnit?: boolean;
  hasFireEscape?: boolean;
  hasGraffiti?: boolean;
  signText?: string;
  doorTx: number;
  doorTy: number;
}

export type Faction = 'player' | 'citizen' | 'cop' | 'gang' | 'guard' | 'shopkeeper' | 'medic';

export type NpcRole =
  | 'citizen'
  | 'worker'
  | 'rich'
  | 'cop'
  | 'swat'
  | 'gang'
  | 'guard'
  | 'medic'
  | 'shopkeeper'
  | 'quest_giver'
  | 'mayor'
  | 'maniac'
  | 'travel_agent';

export type EmotionIcon = '' | '!' | '?' | 'eye' | 'phone' | 'angry' | 'chat' | 'heart' | 'cash' | 'honk';

export type HairStyle = 'bald' | 'short' | 'mullet' | 'wolf' | 'braids' | 'rock';
export type HatStyle = 'none' | 'cap' | 'beanie' | 'helmet' | 'cop_hat' | 'crown';
export type MaskStyle = 'none' | 'surgical' | 'bandana' | 'gas' | 'clown';
export type GlassesStyle = 'none' | 'shades' | 'nerd' | 'visor';
export type TopStyle = 'tee' | 'tank' | 'hoodie' | 'jacket' | 'shirt' | 'suit';
export type ArmorStyle = 'none' | 'vest' | 'heavy';
export type ExpressionStyle = 'calm' | 'angry' | 'smirk' | 'hurt';
export type BeardStyle = 'none' | 'stubble' | 'beard';

export interface CharacterAppearance {
  name: string;
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  beard: BeardStyle;
  expression: ExpressionStyle;
  hat: HatStyle;
  hatColor: string;
  mask: MaskStyle;
  glasses: GlassesStyle;
  top: TopStyle;
  topColor: string;
  armor: ArmorStyle;
  pantsColor: string;
  shoesColor: string;
  hasBackpack: boolean;
  scar: boolean;
}

export interface CharacterStats {
  str: number;
  agi: number;
  end: number;
  int: number;
  cha: number;
  lck: number;
}

export type WeaponId =
  | 'fists'
  | 'pipe'
  | 'bat'
  | 'katana'
  | 'taser'
  | 'pistol'
  | 'shotgun'
  | 'smg'
  | 'rifle'
  | 'flame'
  | 'molotov'
  | 'rocket'
  | 'banana'
  | 'shrink'
  | 'dubstep'
  | 'plunger'
  | 'fish'
  | 'confetti'
  | 'tesla'
  | 'freeze';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  icon: string;
  rarity: WeaponRarity;
  damage: number;
  wallMult: number;
  fireRate: number;
  speed: number;
  spread: number;
  pellets: number;
  range: number;
  explosive?: number;
  stun?: number;
  burn?: boolean;
  throwable?: boolean;
  ammoCost: number;
  color: string;
  recoil: number;
  price: number;
  source: string;
  fireMode?: 'single' | 'auto' | 'charge';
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
  role: NpcRole;
  isPlayer: boolean;
  isBoss?: boolean;
  isRich?: boolean;
  isBounty?: boolean;
  isFollower?: boolean;
  hasQuest?: boolean;
  name?: string;
  personality?: 'brave' | 'coward' | 'greedy' | 'friendly' | 'grumpy';
  bodyColor: string;
  shirtColor: string;
  hatColor: string;
  hairColor: string;
  sunglasses?: boolean;
  appearance?: CharacterAppearance;
  walkPhase: number;
  swingTimer: number;
  hurtTimer: number;
  fireCooldown: number;
  meleeCooldown: number;
  dashTimer: number;
  dashCooldown: number;
  stunTimer?: number;
  burnTimer?: number;
  buffTimer?: number;
  aiState: 'idle' | 'wander' | 'chase' | 'flee' | 'attack' | 'follow' | 'routine' | 'chat' | 'witness_report' | 'investigate' | 'sweep';
  aiTimer: number;
  homeX?: number;
  homeY?: number;
  workX?: number;
  workY?: number;
  targetX?: number;
  targetY?: number;
  witnessTimer?: number;
  witnessCrimeX?: number;
  witnessCrimeY?: number;
  emotion?: EmotionIcon;
  emotionTimer?: number;
  speech?: string;
  speechTimer?: number;
  speechCooldown?: number;
  hostileToPlayer: boolean;
  weapon: WeaponId;
  vehicleId: number | null;
  dead: boolean;
  buildingId?: number;
  warnedPlayer?: boolean;
  knockVx?: number;
  knockVy?: number;
  knockTimer?: number;
  knockWallBreak?: boolean;
  ejectTimer?: number;
  ejectSpin?: number;
  ejectHeight?: number;
  ejectVz?: number;
  ejectBounced?: boolean;
  shopType?: StationType;
  shopLabel?: string;
  isTravelAgent?: boolean;
  punchTimer?: number;
  punchHand?: 0 | 1;
  chargeRatio?: number;
  lungeVx?: number;
  lungeVy?: number;
  lungeTimer?: number;
  lungeDmg?: number;
  lungeReach?: number;
  lungeWallBreak?: boolean;
  lungeHitSet?: Set<number>;
  encounterRole?: 'mugger' | 'victim' | 'carjacker' | 'stranded' | 'hiker';
  encounterRewarded?: boolean;
}

export type AnimalSpecies = 'dog' | 'cat' | 'deer' | 'pigeon' | 'monkey';

export interface Animal {
  id: number;
  species: AnimalSpecies;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  speed: number;
  state: 'wander' | 'idle' | 'flee';
  timer: number;
  hurtTimer: number;
  hopPhase: number;
  dead: boolean;
}

export interface Corpse {
  x: number;
  y: number;
  angle: number;
  shirtColor: string;
  skinColor: string;
  hairColor: string;
  hatColor: string;
  bloodRadius: number;
  isAnimal?: boolean;
  species?: AnimalSpecies;
  looted?: boolean;
}

export type VehicleType =
  | 'sedan'
  | 'taxi'
  | 'cop'
  | 'swat_van'
  | 'armored_van'
  | 'truck'
  | 'muscle'
  | 'ambulance'
  | 'firetruck'
  | 'garbage'
  | 'icecream'
  | 'bike'
  | 'tuktuk'
  | 'bus'
  | 'monkey'
  | 'wheelchair'
  | 'hoverboard'
  | 'tank'
  | 'golfcart'
  | 'monster';

export interface Vehicle {
  id: number;
  type: VehicleType;
  x: number;
  y: number;
  angle: number;
  steerAngle?: number;
  braking?: boolean;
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
  driverMood?: 'flee' | 'speed' | 'fight';
  stolen?: boolean;
  aiDriver?: boolean;
  aiLaneAxis?: 'h' | 'v';
  aiDir?: 1 | -1;
  aiWaitTimer?: number;
  honkCooldown?: number;
  sirenPhase: number;
  smokeTimer: number;
  destroyed: boolean;
  isArmoredLoot?: boolean;
  prevX?: number;
  prevY?: number;
  prevAngle?: number;
  driftSlip?: number;
  engineLv?: number;
  turboLv?: number;
  armorLv?: number;
  tireLv?: number;
  underglow?: string;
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
  isMolotov?: boolean;
  isFlame?: boolean;
  isTaser?: boolean;
  stun?: number;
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
  isShell?: boolean;
  isEmber?: boolean;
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

export interface TireTrack {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  alpha: number;
  color: string;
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
  kind: 'cash' | 'scrap' | 'medkit' | 'ammo' | 'grenade' | 'armor' | 'soda' | 'weapon';
  amount: number;
  weaponId?: WeaponId;
  bobPhase: number;
}

export interface RainDrop {
  x: number;
  y: number;
  speed: number;
  len: number;
}

export type StationType =
  | 'gun_shop'
  | 'clinic'
  | 'work_board'
  | 'scrap_yard'
  | 'chop_shop'
  | 'garage'
  | 'black_market'
  | 'diner'
  | 'gym'
  | 'motel'
  | 'safehouse'
  | 'metro';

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

export interface MetroStop {
  id: string;
  name: string;
  district: DistrictType;
  desc: string;
  tx: number;
  ty: number;
  fare: number;
}

export interface Quest {
  id: string;
  kind: 'main' | 'side';
  alignment?: 'white' | 'black';
  title: string;
  desc: string;
  type:
    | 'earn'
    | 'buy_weapon'
    | 'kill_gang'
    | 'destroy_gen'
    | 'kill_boss'
    | 'delivery'
    | 'bounty'
    | 'smash_props'
    | 'atm_heist'
    | 'salvage'
    | 'loot_safe'
    | 'lumberjack'
    | 'factory'
    | 'smuggle'
    | 'chop_car';
  progress: number;
  target: number;
  rewardCash: number;
  rewardRep?: number;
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
  scrapCost?: number;
  owned?: boolean;
  rarity?: WeaponRarity;
}

export interface TalkOption {
  id: string;
  label: string;
  icon: string;
  desc: string;
  cost?: number;
}

export interface SaveSlotMeta {
  slot: number;
  empty: boolean;
  name: string;
  day: number;
  cash: number;
  district: string;
  repLabel: string;
  weaponLevel: number;
  seed: number;
  updatedAt: number;
}

export type WantedPhase = 'none' | 'witnessed' | 'active' | 'searching';

export interface InputState {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  aimActive: boolean;
  aimMagnitude: number;
  releaseFirePressed: boolean;
  firePressed?: boolean;
  fireHeld: boolean;
  mouseWorldX: number;
  mouseWorldY: number;
  mouseActive: boolean;
  meleePressed: boolean;
  dashPressed: boolean;
  bombPressed: boolean;
  usePressed: boolean;
  healPressed: boolean;
  skillPressed: boolean;
  craftPressed: boolean;
  driveBoostHeld: boolean;
  driveBrakeHeld: boolean;
  driveGasHeld?: boolean;
  driveSteerLeft?: boolean;
  driveSteerRight?: boolean;
  driveHornPressed?: boolean;
  chargeHeld?: boolean;
  aimStickHeld?: boolean;
  mouseDownHeld?: boolean;
  weaponCycle: number;
  selectWeaponIdx: number;
}

export type QualityTier = 'potato' | 'low' | 'med' | 'high' | 'ultra';
export type AutoPickupMode = 'off' | 'ammo' | 'all';
export type GoreLevel = 'off' | 'low' | 'normal' | 'full';
export type ShadowMode = 'off' | 'blob' | 'dynamic';
export type LightingMode = 'off' | 'basic' | 'bloom';

export interface GameSettings {
  quality: QualityTier;
  showFps: boolean;
  autoFireSmg: boolean;
  aimRelease: boolean;
  autoPickup: AutoPickupMode;
  gore: GoreLevel;
  shake: boolean;
  muted: boolean;
  hitstop?: boolean;
  volMaster?: number;
  volSfx?: number;
  volBgm?: number;
  volAmbience?: number;
  shadows?: ShadowMode;
  lighting?: LightingMode;
  postFx?: boolean;
  resScale?: number;
}

export interface ContextAction {
  kind: 'none' | 'vehicle' | 'exit' | 'station' | 'dumpster' | 'safe' | 'vending' | 'atm' | 'npc' | 'bag' | 'motel' | 'safehouse' | 'shop_npc' | 'metro' | 'factory' | 'timber' | 'encounter' | 'pickup' | 'corpse' | 'hide_corpse';
  label: string;
  subLabel: string;
}

export interface HudSnapshot {
  mode:
    | 'title'
    | 'playing'
    | 'paused'
    | 'gameover'
    | 'victory'
    | 'shop'
    | 'quests'
    | 'map'
    | 'craft'
    | 'talk'
    | 'customizer'
    | 'saves'
    | 'stats'
    | 'phone'
    | 'metro'
    | 'minigame_safe'
    | 'minigame_hack'
    | 'minigame_factory'
    | 'minigame_sink';
  hp: number;
  maxHp: number;
  armor: number;
  energy: number;
  cash: number;
  scrap: number;
  timber: number;
  medkits: number;
  wanted: number;
  wantedPhase: WantedPhase;
  searchTimer: number;
  witnessCount: number;
  reputation: number;
  repLabel: string;
  weaponLevel: number;
  grenades: number;
  ownedWeapons: WeaponId[];
  ammo: Record<WeaponId, number>;
  activeWeapon: WeaponId;
  stats: CharacterStats;
  level: number;
  xp: number;
  xpNext: number;
  skillReadyRatio: number;
  skillCdSec: number;
  vehicleName: string | null;
  vehicleHp: number;
  vehicleMaxHp: number;
  vehicleSpeed: number;
  inBuildingName: string | null;
  bossAlive: boolean;
  bossHp: number;
  bossMaxHp: number;
  dayClock: string;
  dayNumber: number;
  weather: WeatherType;
  kills: number;
  destroyedProps: number;
  followers: number;
  mainQuest: Quest | null;
  sideQuests: Quest[];
  availableContracts: Quest[];
  eventBanner: string | null;
  contextAction: ContextAction;
  muted: boolean;
  fps: number;
  district: string;
  activeSlot: number;
  npcCount: number;
  disguiseHeatWarning: boolean;
  bankCash: number;
  safehouseOwned: boolean;
  motelRented: boolean;
  swimming?: boolean;
  breath?: number;
  breathMax?: number;
  waypoint: { x: number; y: number; distM: number } | null;
  meleeCharge: number;
  corpseCount: number;
  animalCount: number;
}
