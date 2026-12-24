import { CharacterClassDef, MaterialType, PropType, VehicleType, WeaponDef, WeaponId } from './types';

export const TILE_SIZE = 32;
export const WORLD_W = 84; // 2688 px
export const WORLD_H = 84; // 2688 px

export const PROP_META: Record<
  PropType,
  { hp: number; material: MaterialType; solid: boolean; dropCash?: number; dropScrap?: number }
> = {
  none: { hp: 0, material: 'wood', solid: false },
  wood_fence: { hp: 40, material: 'wood', solid: true, dropScrap: 2 },
  wood_wall: { hp: 75, material: 'wood', solid: true, dropScrap: 4 },
  brick_wall: { hp: 165, material: 'brick', solid: true, dropScrap: 6 },
  steel_wall: { hp: 360, material: 'steel', solid: true, dropScrap: 10 },
  glass_window: { hp: 22, material: 'glass', solid: true, dropScrap: 1 },
  hedge: { hp: 32, material: 'flora', solid: true },
  tree: { hp: 85, material: 'flora', solid: true, dropScrap: 4 },
  pine: { hp: 90, material: 'flora', solid: true, dropScrap: 4 },
  rock: { hp: 180, material: 'stone', solid: true, dropScrap: 5 },
  crate: { hp: 38, material: 'wood', solid: true, dropCash: 18, dropScrap: 2 },
  barrel_explosive: { hp: 24, material: 'explosive', solid: true },
  street_lamp: { hp: 55, material: 'steel', solid: true, dropScrap: 2 },
  vending: { hp: 70, material: 'steel', solid: true, dropCash: 35, dropScrap: 3 },
  atm: { hp: 110, material: 'steel', solid: true, dropCash: 95, dropScrap: 4 },
  table: { hp: 34, material: 'wood', solid: true, dropScrap: 2 },
  sandbag: { hp: 110, material: 'stone', solid: true },
  statue: { hp: 220, material: 'stone', solid: true, dropCash: 120, dropScrap: 8 },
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

export const WEAPON_ORDER: WeaponId[] = ['bat', 'pistol', 'shotgun', 'smg', 'rocket'];

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  bat: {
    id: 'bat',
    name: 'BAT',
    icon: '🏏',
    damage: 34,
    wallMult: 1.4,
    fireRate: 2.6,
    speed: 0,
    spread: 0,
    pellets: 1,
    range: 46,
    ammoCost: 0,
    color: '#e6c28b',
    recoil: 2,
  },
  pistol: {
    id: 'pistol',
    name: 'PISTOL',
    icon: '🔫',
    damage: 24,
    wallMult: 1.0,
    fireRate: 4.5,
    speed: 580,
    spread: 0.05,
    pellets: 1,
    range: 420,
    ammoCost: 0, // infinite reliable sidearm!
    color: '#ffe082',
    recoil: 2.5,
  },
  shotgun: {
    id: 'shotgun',
    name: 'SHOTGUN',
    icon: '💥',
    damage: 19,
    wallMult: 1.5,
    fireRate: 1.35,
    speed: 520,
    spread: 0.34,
    pellets: 6,
    range: 250,
    ammoCost: 1,
    color: '#ffb74d',
    recoil: 5.5,
  },
  smg: {
    id: 'smg',
    name: 'SMG',
    icon: '🔥',
    damage: 15,
    wallMult: 0.85,
    fireRate: 11,
    speed: 620,
    spread: 0.14,
    pellets: 1,
    range: 380,
    ammoCost: 1,
    color: '#ffd54f',
    recoil: 1.5,
  },
  rocket: {
    id: 'rocket',
    name: 'ROCKET',
    icon: '🚀',
    damage: 95,
    wallMult: 2.4,
    fireRate: 0.9,
    speed: 410,
    spread: 0.03,
    pellets: 1,
    range: 520,
    explosive: 98,
    ammoCost: 1,
    color: '#ff5252',
    recoil: 8,
  },
};

export const CLASSES: CharacterClassDef[] = [
  {
    id: 'soldier',
    name: 'SOLDIER',
    icon: '🪖',
    desc: 'อึด + บู๊แหลก',
    hp: 130,
    speed: 175,
    meleeDmg: 34,
    bodyColor: '#f1c27d',
    shirtColor: '#4c6b3c',
    hatColor: '#2f4524',
    startCash: 60,
    startGrenades: 4,
    startWeapon: 'smg',
  },
  {
    id: 'rebel',
    name: 'REBEL',
    icon: '💣',
    desc: 'ระเบิดพังตึก',
    hp: 105,
    speed: 185,
    meleeDmg: 30,
    bodyColor: '#e0ac69',
    shirtColor: '#c94338',
    hatColor: '#2d3142',
    startCash: 80,
    startGrenades: 7,
    startWeapon: 'shotgun',
  },
  {
    id: 'bruiser',
    name: 'ENFORCER',
    icon: '🕶️',
    desc: 'หมัดหนัก + รถถึก',
    hp: 145,
    speed: 165,
    meleeDmg: 52,
    bodyColor: '#c68642',
    shirtColor: '#2d5a8c',
    hatColor: '#1b3554',
    startCash: 90,
    startGrenades: 3,
    startWeapon: 'pistol',
  },
  {
    id: 'ninja',
    name: 'ROGUE',
    icon: '🥷',
    desc: 'วิ่งไว + หลบพริ้ว',
    hp: 95,
    speed: 222,
    meleeDmg: 42,
    bodyColor: '#f1c27d',
    shirtColor: '#252936',
    hatColor: '#e8483c',
    startCash: 100,
    startGrenades: 5,
    startWeapon: 'rocket',
  },
];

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
    label: 'SEDAN',
    maxSpeed: 310,
    accel: 340,
    turnRate: 2.9,
    hp: 170,
    width: 30,
    length: 52,
    ramPower: 1.15,
    colors: ['#3b82c4', '#d9534f', '#e6a82e', '#4aa372', '#d9dde6'],
  },
  cop: {
    label: 'POLICE CAR',
    maxSpeed: 345,
    accel: 410,
    turnRate: 3.1,
    hp: 210,
    width: 30,
    length: 54,
    ramPower: 1.45,
    colors: ['#1e2736'],
  },
  truck: {
    label: 'BULLDOZER TRUCK',
    maxSpeed: 245,
    accel: 250,
    turnRate: 2.15,
    hp: 360,
    width: 38,
    length: 66,
    ramPower: 3.2,
    colors: ['#d9822b', '#4d613c', '#8c3b32'],
  },
  muscle: {
    label: 'MUSCLE GT',
    maxSpeed: 395,
    accel: 470,
    turnRate: 3.35,
    hp: 150,
    width: 30,
    length: 54,
    ramPower: 1.35,
    colors: ['#e8483c', '#f5a623', '#1d8a99'],
  },
};
