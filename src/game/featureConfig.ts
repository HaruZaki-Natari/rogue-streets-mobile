/** ปรับสมดุลระบบ ลอบเร้น / ฟาร์ม / สร้างฐาน / ลูกน้อง / นายกฯ ได้ที่ไฟล์นี้ */
import { PropType, WeaponId } from './types';

export const STEALTH = { speed: 0.55, sight: 165, nightSight: 110, coneDeg: 65, hearing: 34, backstab: 3, pickpocketCash: [20, 70] as [number, number] };

export const FARM = { seedCost: 5, growSeconds: 60, dryGrowRate: 0.25, waterSeconds: 45, sellPrice: 28, heal: 8, maxPlots: 80 };

export interface BuildItem { id: string; name: string; prop: PropType | 'plot'; cash: number; scrap: number; timber: number }
export const BUILD_ITEMS: BuildItem[] = [
  { id: 'plot', name: 'FARM PLOT', prop: 'plot', cash: 0, scrap: 0, timber: 0 },
  { id: 'wall', name: 'WOOD WALL', prop: 'wood_wall', cash: 0, scrap: 2, timber: 1 },
  { id: 'brick', name: 'BRICK WALL', prop: 'brick_wall', cash: 10, scrap: 5, timber: 0 },
  { id: 'fence', name: 'FENCE', prop: 'wood_fence', cash: 0, scrap: 1, timber: 0 },
  { id: 'door', name: 'DOOR', prop: 'door', cash: 0, scrap: 3, timber: 1 },
  { id: 'bed', name: 'BED', prop: 'bed', cash: 25, scrap: 3, timber: 1 },
  { id: 'table', name: 'TABLE', prop: 'table', cash: 5, scrap: 2, timber: 0 },
  { id: 'crate', name: 'CRATE', prop: 'crate', cash: 0, scrap: 2, timber: 0 },
  { id: 'lamp', name: 'LAMP', prop: 'street_lamp', cash: 15, scrap: 4, timber: 0 },
  { id: 'plant', name: 'POT PLANT', prop: 'potted_plant', cash: 5, scrap: 0, timber: 0 },
];
export const MAX_BUILT = 300;

export const CREW = { max: 4, hireCost: 85, mercCost: 220, mercWeapon: 'pistol' as WeaponId, hireWeapon: 'bat' as WeaponId, attackRange: 260, catchUp: 640 };

export const PRIME_MINISTER = { hp: 900, shield: 0.15, crewNeeded: 2, reward: 3000, reinforceAt: 0.5 };
