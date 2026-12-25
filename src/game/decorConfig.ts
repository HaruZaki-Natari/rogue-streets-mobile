/** ค่าปรับแต่งการตกแต่งโลกทั้งหมด (world decoration tuning) — แก้ตัวเลขที่นี่ ไม่ต้องแก้โค้ด */
import { DistrictType, PropType } from './types';

export type GroundDecal =
  | 'crack' | 'manhole' | 'drain' | 'puddle' | 'oil' | 'litter' | 'paper' | 'leaves'
  | 'tuft' | 'flowers' | 'shrub' | 'pebbles' | 'moss' | 'tyre' | 'glass';

export interface DistrictDecor {
  /** โอกาสมีลายพื้นต่อ 1 tile (0..1) */
  decalRate: number;
  decals: GroundDecal[];
  /** โอกาสเป็นจุดเริ่มกลุ่มต้นไม้/พุ่ม */
  clusterRate: number;
  clusterSize: [number, number];
  plants: PropType[];
  /** ของแต่งข้างทาง วางทุก streetSpacing tile */
  streetSpacing: number;
  street: PropType[];
}

const urban: GroundDecal[] = ['crack', 'litter', 'paper', 'oil', 'moss', 'puddle'];
const green: GroundDecal[] = ['tuft', 'tuft', 'flowers', 'shrub', 'pebbles', 'leaves'];

export const DISTRICT_DECOR: Record<DistrictType, DistrictDecor> = {
  downtown: { decalRate: 0.11, decals: urban, clusterRate: 0.004, clusterSize: [3, 5], plants: ['planter_box', 'potted_plant', 'tree'], streetSpacing: 6, street: ['street_lamp', 'bench', 'street_lamp', 'trashcan', 'planter_box', 'street_lamp', 'vending', 'hydrant', 'mailbox'] },
  city_hall: { decalRate: 0.05, decals: ['leaves', 'crack', 'moss'], clusterRate: 0.008, clusterSize: [3, 6], plants: ['hedge', 'planter_box', 'tree'], streetSpacing: 5, street: ['street_lamp', 'planter_box', 'bench'] },
  slums: { decalRate: 0.3, decals: ['litter', 'litter', 'paper', 'crack', 'puddle', 'oil', 'glass', 'moss', 'tuft'], clusterRate: 0.009, clusterSize: [3, 6], plants: ['crate', 'trashcan', 'wheelie_bin', 'dead_tree', 'fire_barrel'], streetSpacing: 7, street: ['utility_pole', 'dumpster', 'utility_pole', 'market_stall', 'utility_pole', 'trashcan'] },
  rich_hills: { decalRate: 0.2, decals: green, clusterRate: 0.012, clusterSize: [3, 8], plants: ['palm', 'hedge', 'bush_flower', 'tree', 'bush_flower'], streetSpacing: 7, street: ['street_lamp', 'palm', 'planter_box'] },
  suburbs: { decalRate: 0.2, decals: green, clusterRate: 0.012, clusterSize: [3, 8], plants: ['tree', 'birch', 'bush_flower', 'hedge', 'autumn_tree'], streetSpacing: 7, street: ['street_lamp', 'tree', 'mailbox', 'hydrant'] },
  central_park: { decalRate: 0.28, decals: green, clusterRate: 0.014, clusterSize: [4, 10], plants: ['tree', 'bamboo', 'willow', 'bush_flower', 'bush_flower', 'birch'], streetSpacing: 8, street: ['street_lamp', 'bench'] },
  forest: { decalRate: 0.32, decals: ['tuft', 'tuft', 'leaves', 'shrub', 'pebbles', 'flowers'], clusterRate: 0.012, clusterSize: [3, 8], plants: ['pine', 'tree', 'birch', 'mushrooms', 'bush_flower', 'log'], streetSpacing: 12, street: ['trail_sign', 'log'] },
  beach: { decalRate: 0.1, decals: ['pebbles', 'pebbles', 'paper', 'tuft'], clusterRate: 0.008, clusterSize: [3, 5], plants: ['palm', 'picnic_umbrella', 'palm', 'bench'], streetSpacing: 7, street: ['street_lamp', 'palm', 'bench', 'market_stall'] },
  industrial: { decalRate: 0.2, decals: ['oil', 'oil', 'tyre', 'crack', 'drain', 'manhole', 'litter', 'glass'], clusterRate: 0.008, clusterSize: [3, 6], plants: ['pallet_stack', 'crate', 'barrel_explosive', 'traffic_cone'], streetSpacing: 7, street: ['utility_pole', 'jersey_barrier', 'utility_pole', 'generator'] },
  port: { decalRate: 0.16, decals: ['oil', 'tyre', 'puddle', 'crack', 'drain', 'paper'], clusterRate: 0.008, clusterSize: [3, 6], plants: ['pallet_stack', 'crate', 'traffic_cone'], streetSpacing: 8, street: ['street_lamp', 'jersey_barrier'] },
  military: { decalRate: 0.14, decals: ['tyre', 'crack', 'pebbles', 'oil', 'tuft'], clusterRate: 0.006, clusterSize: [3, 5], plants: ['sandbag', 'crate'], streetSpacing: 8, street: ['street_lamp', 'sandbag', 'barricade'] },
  airport: { decalRate: 0.08, decals: ['tyre', 'oil', 'drain', 'crack'], clusterRate: 0.003, clusterSize: [3, 4], plants: ['traffic_cone', 'crate'], streetSpacing: 9, street: ['street_lamp', 'traffic_cone'] },
};

/** ตัวคูณความหนาแน่นรวม: ลดถ้ารู้สึกรก */
export const DECAL_DENSITY = 0.6;
export const CLUSTER_DENSITY = 0.7;
/** ขนาดหย่อมพื้น (tile) — ใช้แทนลายหมากรุกแบบเดิม */
export const GROUND_PATCH_SIZE = 7;
/** มุมซ้ายบนของแปลงปลูก 3x3 บนลานกลางเมือง (สมมาตรรอบจุดกลาง 235,149) */
export const PLAZA_BEDS: [number, number][] = [
  // ลานหน้าทำเนียบรัฐบาล
  [492, 111], [510, 111], [492, 119], [510, 119],[221, 140], [229, 140], [239, 140], [247, 140], [221, 154], [229, 154], [239, 154], [247, 154]];
/** ครึ่งความกว้าง/สูงสูงสุดของพรมกลางห้อง (tile) */
export const RUG_HALF: [number, number] = [2, 1];
/** สายไฟระหว่างเสา: ระยะสูงสุดที่จะต่อถึงกัน (tile) */
export const WIRE_MAX_SPAN = 9;
/** ของแต่งในอาคาร: สัดส่วนช่องติดผนังที่จะมีของ (0..1) */
export const INTERIOR_FILL = 0.55;
/** ของติดผนังด้านในทุก N ช่อง */
export const WALL_ART_EVERY = 2;
