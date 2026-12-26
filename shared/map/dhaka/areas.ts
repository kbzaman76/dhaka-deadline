import type { Area } from '../terrain';
import { CENTRE_E, CENTRE_S, KERB, PLAN_SCALE, STREET_Y } from './frame';
/** Real metres east / south of 90.3885 E, 23.7425 N to game coordinates. */
export const at = (e: number, s: number): [number, number] => [(e - CENTRE_E) * PLAN_SCALE, (s - CENTRE_S) * PLAN_SCALE];
const a = (id: string, en: string, bn: string, e: number, s: number, r: number): Area => { const [x, z] = at(e, s); return { id, en, bn, x: Math.round(x), z: Math.round(z), r, h: STREET_Y + KERB }; };
/** Places a player can pick to land on; also the names shown on the map and on arrival. */
export const CITY_AREAS: Area[] = [
  a('shahbagh', 'Shahbagh', 'শাহবাগ', 717, 470, 46),
  a('ramna', 'Ramna Park', 'রমনা পার্ক', 1290, 560, 80),
  a('udyan', 'Suhrawardy Udyan', 'সোহরাওয়ার্দী উদ্যান', 1012, 900, 85),
  a('tsc', 'TSC', 'টিএসসি', 731, 1110, 44),
  a('kolabhaban', 'Kala Bhaban', 'কলা ভবন', 440, 920, 50),
  a('shaheedminar', 'Shaheed Minar', 'শহীদ মিনার', 829, 1690, 46),
  a('curzon', 'Curzon Hall', 'কার্জন হল', 1340, 1700, 56),
  a('highcourt', 'High Court', 'হাইকোর্ট', 1470, 1290, 60),
  a('secretariat', 'Secretariat', 'সচিবালয়', 2060, 1470, 60),
  a('paltan', 'Paltan', 'পল্টন', 2230, 1310, 46),
  a('baitul', 'Baitul Mukarram', 'বায়তুল মোকাররম', 2465, 1450, 44),
  a('stadium', 'National Stadium', 'জাতীয় স্টেডিয়াম', 2553, 1640, 46),
  a('fakirapool', 'Fakirapool', 'ফকিরাপুল', 2758, 1128, 50),
  a('motijheel', 'Shapla Chattar', 'শাপলা চত্বর', 3380, 1768, 60),
];
