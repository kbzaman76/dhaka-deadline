/** Shop and office signs: invented Bangla names by district, painted once onto an atlas. No real companies, no politics. */
import type { QualityName } from '../../quality';
import { kh } from './blocks-plan';
import type { District } from './blocks-plan';

/** L long board over a shop, B big board on an upper floor, S small blade sign. */
export type SignShape = 'L' | 'B' | 'S';
/** Letters: F Fakirapool, P Paltan, M Motijheel, S stadium and Gulistan, N Nilkhet, H Shahbagh, R quiet streets, G everywhere. */
const L: [string, string][] = [
  // printing and packaging
  ['F', 'মুদ্রণ বীথি প্রেস'], ['F', 'বর্ণচ্ছটা অফসেট প্রিন্টার্স'], ['F', 'কাগজ কুটির'], ['F', 'নিউ শাপলা বাইন্ডিং হাউস'], ['F', 'মেসার্স হাশেম পেপার হাউস'], ['F', 'রংধনু স্ক্রিন প্রিন্ট'], ['F', 'আদর্শ প্যাকেজিং'], ['F', 'ছাপাখানা ডিজিটাল'],
  ['F', 'সাদাকালো প্লেট ও পজিটিভ'], ['F', 'মায়ের দোয়া কার্টন হাউস'], ['F', 'ক্যালেন্ডার ঘর'], ['F', 'নবরূপা ব্লক মেকার্স'], ['F', 'তুলিকা গ্রাফিক্স'], ['F', 'বিসমিল্লাহ লেমিনেশন'], ['F', 'সুলেখা কার্ড সেন্টার'], ['F', 'পাণ্ডুলিপি প্রিন্টিং'], ['F', 'রোলার ও কালি ঘর'], ['F', 'আল মদিনা ডাইকাটিং'],
  ['F', 'হোটেল নীলপদ্ম আবাসিক'], ['F', 'ফকিরাপুল ভাত ঘর'], ['F', 'ওয়াসা গলি টি স্টল'], ['F', 'সততা রিক্রুটিং এজেন্সি'], ['F', 'গন্তব্য ওভারসিজ'], ['F', 'বিদেশ যাত্রা ট্রাভেলস'],
  // travel, opticians, stationers, law books
  ['P', 'আকাশযাত্রা ট্রাভেলস'], ['P', 'দূরদেশ ট্যুরস এন্ড ট্রাভেলস'], ['P', 'কাফেলা হজ্জ ও ওমরাহ সার্ভিস'], ['P', 'মেঘদূত এয়ার টিকেটিং'], ['P', 'দৃষ্টিনন্দন অপটিকস'], ['P', 'চশমা ঘর'], ['P', 'নয়নতারা অপটিক্যাল'], ['P', 'আলোর দিশা চশমা বিতান'], ['P', 'আইন বই বিতান'], ['P', 'পুরানা পল্টন বুক সেন্টার'],
  ['P', 'কলম ও কাগজ স্টেশনারি'], ['P', 'সিল ও নেমপ্লেট ঘর'], ['P', 'ক্যামেরা ক্লিনিক'], ['P', 'তোপখানা ফটোস্ট্যাট'], ['P', 'ঘড়ি মেলা'], ['P', 'বিজয়নগর টাইলস গ্যালারি'], ['P', 'স্যানিটারি ও ফিটিংস প্যালেস'], ['P', 'আলোকবর্তিকা লাইটিং'], ['P', 'দাওয়াত কাচ্চি ঘর'], ['P', 'প্রেসপাড়া ক্যাফে'], ['P', 'ভিসা প্রসেসিং সেন্টার'], ['P', 'কম্পিউটার মেরামত ঘর'],
  // banks, insurance, brokers
  ['M', 'দোয়েল ব্যাংক'], ['M', 'কাশফুল ব্যাংক'], ['M', 'মেঘশিলা ব্যাংক'], ['M', 'নীলাচল ব্যাংক'], ['M', 'শালবন ইন্স্যুরেন্স'], ['M', 'নবধারা জীবন বীমা'], ['M', 'আস্থাবান সাধারণ বীমা'], ['M', 'বটবৃক্ষ ইনভেস্টমেন্ট'], ['M', 'ধানসিঁড়ি সিকিউরিটিজ'], ['M', 'মুনাফা ব্রোকারেজ হাউস'],
  ['M', 'পাটশিল্প রপ্তানি ঘর'], ['M', 'দিগন্ত শিপিং লাইনস'], ['M', 'কর্ণফুলি ঘাট ইন্ডেন্টিং'], ['M', 'হিসাবরক্ষক ও অডিট ফার্ম'], ['M', 'মতিঝিল লাঞ্চ বক্স'], ['M', 'অফিস পাড়া ক্যান্টিন'], ['M', 'টাকা বদল মানি এক্সচেঞ্জ'], ['M', 'দিলকুশা স্টেশনার্স'], ['M', 'শেয়ার বাজার তথ্য কেন্দ্র'], ['M', 'পদ্মপাতা লিজিং'],
  // sports, electronics, wholesale
  ['S', 'খেলাঘর স্পোর্টস'], ['S', 'চ্যাম্পিয়ন ক্রীড়া সামগ্রী'], ['S', 'উইকেট ও বল স্পোর্টস'], ['S', 'গোলপোস্ট স্পোর্টস কর্নার'], ['S', 'মেডেল ও ট্রফি ঘর'], ['S', 'জার্সি মেলা'], ['S', 'তরঙ্গ ইলেকট্রনিক্স'], ['S', 'সুরধ্বনি রেডিও সার্ভিস'], ['S', 'টিভি ফ্রিজ মেরামত'], ['S', 'মোবাইল পয়েন্ট গুলিস্তান'], ['S', 'জুতার হাট'], ['S', 'ব্যাগ বাজার'], ['S', 'বঙ্গ শাড়ি বিতান'], ['S', 'পাইকারি শার্ট প্যান্ট'], ['S', 'ফ্যান ও মোটর ঘর'],
  // books and photocopy
  ['N', 'নীলক্ষেত বই ঘর'], ['N', 'পুরাতন বই কেনা হয়'], ['N', 'ফটোকপি ৳২ প্রিন্ট ৳৩'], ['N', 'থিসিস বাঁধাই ঘর'], ['N', 'জ্ঞানপিপাসু বুক হাউস'], ['N', 'বিসিএস বই সেন্টার'], ['N', 'মেডিকেল বই বিতান'], ['N', 'কম্পোজ ও স্পাইরাল'], ['N', 'তেহারি ঘর নীলক্ষেত'], ['N', 'খাতা কলম স্টোর'],
  // flowers, medicine
  ['H', 'ফুলেশ্বরী পুষ্পালয়'], ['H', 'গাঁদা ও গোলাপ ফুলের দোকান'], ['H', 'মালঞ্চ ফুল বিতান'], ['H', 'বাসর সাজ ও গায়ে হলুদ'], ['H', 'রজনীগন্ধা ফ্লাওয়ার'], ['H', 'শাহবাগ মেডিকেল হল'], ['H', 'সার্জিক্যাল সামগ্রী ঘর'], ['H', 'আরোগ্য ফার্মেসি ২৪ ঘণ্টা'], ['H', 'কাঁটাবন পাখি ঘর'], ['H', 'অ্যাকুরিয়াম ও রঙিন মাছ'], ['H', 'বইপাড়া প্রকাশন'], ['H', 'রিপোর্ট ও এক্সরে সেন্টার'],
  // quiet streets
  ['R', 'সেগুন ডিপার্টমেন্ট স্টোর'], ['R', 'অঙ্কুর কিন্ডারগার্টেন'], ['R', 'শিশুস্বর্গ কোচিং'], ['R', 'গৃহিণী মুদি ঘর'], ['R', 'শান্তিনগর কাঁচাবাজার'], ['R', 'লাবণ্য বিউটি পার্লার'], ['R', 'সুরের ধারা সংগীত নিকেতন'], ['R', 'ঘরোয়া মিষ্টান্ন'], ['R', 'সেবা ডেন্টাল কেয়ার'], ['R', 'ফ্ল্যাট ভাড়া তথ্য কেন্দ্র'], ['R', 'আঁচল টেইলার্স'], ['R', 'সাদা মেঘ ড্রাই ক্লিনার্স'],
  // everywhere
  ['G', 'মায়ের দোয়া স্টোর'], ['G', 'ভাই ভাই হোটেল এন্ড রেস্টুরেন্ট'], ['G', 'বিসমিল্লাহ ভাতের হোটেল'], ['G', 'নিউ ঢাকা বিরিয়ানি হাউস'], ['G', 'মিষ্টিমুখ সুইটস'], ['G', 'সেবা ফার্মেসি'], ['G', 'জননী মেডিসিন কর্নার'], ['G', 'তরুণ হেয়ার কাটিং সেলুন'], ['G', 'ফ্যাশন টেইলার্স'], ['G', 'রহমত জেনারেল স্টোর'], ['G', 'মোবাইল রিচার্জ ও বিকিকিনি'],
  ['G', 'টাটকা ফলের দোকান'], ['G', 'মদিনা হার্ডওয়্যার'], ['G', 'লাইব্রেরি ও ফটোকপি'], ['G', 'রসনাবিলাস রেস্তোরাঁ'], ['G', 'চা আড্ডা'], ['G', 'কনফেকশনারি ও বেকারি'], ['G', 'তালা চাবি মেরামত'], ['G', 'আল আমিন লন্ড্রি'], ['G', 'হাসান ইলেকট্রিক'], ['G', 'কাঠগোলাপ ফার্নিচার'], ['G', 'রঙের দোকান'],
];
/** Second line in small print. */
const B: [string, string, string][] = [
  ['F', 'বর্ণমালা প্রিন্টিং প্রেস', 'ফকিরাপুল, ঢাকা-১০০০'], ['F', 'হোটেল মেঘালয়', 'আবাসিক • এসি / নন-এসি'], ['F', 'পোস্টার ব্যানার প্যানা', '২৪ ঘণ্টায় ডেলিভারি'], ['F', 'নকশি প্যাকেজিং', 'বাক্স • লেবেল • ট্যাগ'],
  ['P', 'সাগরপাড়ি ট্রাভেলস', 'বিমান টিকেট • ভিসা • হজ্জ'], ['P', 'নয়ন জুড়ানো চশমা', 'কম্পিউটারে চক্ষু পরীক্ষা'], ['P', 'কম্পিউটার প্রশিক্ষণ', 'ভর্তি চলছে'], ['P', 'আইন সহায়তা চেম্বার', 'পুরানা পল্টন, ঢাকা'], ['P', 'জাফরান কাবাব ঘর', 'দোতলায় আসুন'], ['P', 'মাটির ছোঁয়া সিরামিকস', 'টাইলস • স্যানিটারি'],
  ['M', 'দোয়েল ব্যাংক পিএলসি', 'মতিঝিল শাখা'], ['M', 'নবধারা জীবন বীমা', 'প্রধান কার্যালয়'], ['M', 'ধানসিঁড়ি সিকিউরিটিজ', 'শেয়ার • ডিবেঞ্চার'], ['M', 'মেঘশিলা ব্যাংক', 'বৈদেশিক বাণিজ্য শাখা'], ['M', 'বটবৃক্ষ গ্রুপ', 'দিলকুশা বা/এ, ঢাকা'], ['M', 'শালবন ইন্স্যুরেন্স', 'অগ্নি • নৌ • মোটর'],
  ['S', 'বিজয়ী স্পোর্টস', 'পাইকারি ও খুচরা'], ['S', 'ইলেকট্রনিক্স প্লাজা', 'নিচতলা থেকে ৩য় তলা'], ['N', 'ভর্তি গাইড ও সাজেশন', 'নীলক্ষেত মোড়'], ['H', 'সুস্থ জীবন ডায়াগনস্টিক', 'রক্ত • এক্সরে • আলট্রাসনো'], ['H', 'ফুলের হাট', 'পাইকারি • শাহবাগ'],
  ['R', 'আলোকিত পাঠশালা', 'প্লে থেকে দশম শ্রেণি'], ['R', 'নীড় আবাসন', 'তৈরি ফ্ল্যাট বিক্রয়'], ['G', 'কাচ্চি ডাইন ইন', 'পারিবারিক পরিবেশ'], ['G', 'ইংরেজি শিক্ষা কেন্দ্র', '৩ মাসে কথা বলুন'], ['G', 'ডেন্টাল সার্জারি', 'সকাল ৯টা - রাত ৯টা'], ['G', 'চাইনিজ রেস্তোরাঁ', 'শীতাতপ নিয়ন্ত্রিত'], ['G', 'কমিউনিটি সেন্টার', 'বিয়ে • জন্মদিন'],
];
const S: [string, string, string][] = [
  ['G', 'টু-লেট', 'TO-LET'], ['G', 'ফার্মেসি', '✚'], ['G', 'ফটোকপি', 'PHOTOCOPY'], ['G', 'হোটেল', 'আবাসিক'], ['G', 'সেলুন', 'এসি'], ['G', 'ডেন্টাল', 'কেয়ার'], ['G', 'কোচিং', '৩য় তলা'], ['G', 'বিরিয়ানি', 'হাউস'], ['G', 'লন্ড্রি', '১ ঘণ্টায়'], ['F', 'অফসেট', 'প্রেস'], ['F', 'বাইন্ডিং', '২য় তলা'], ['F', 'কাগজ', 'পাইকারি'], ['F', 'ডিজাইন', 'গ্রাফিক্স'],
  ['P', 'ভিসা', 'VISA'], ['P', 'চশমা', 'OPTICS'], ['P', 'টিকেট', 'AIR'], ['P', 'আইনজীবী', '৪র্থ তলা'], ['M', 'এটিএম', 'ATM'], ['M', 'ব্যাংক', 'BANK'], ['M', 'বীমা', '৫ম তলা'], ['S', 'খেলাধুলা', 'SPORTS'], ['S', 'মোবাইল', 'সার্ভিস'], ['N', 'বই', 'BOOKS'], ['H', 'ফুল', 'FLOWER'], ['H', 'রক্ত পরীক্ষা', 'ল্যাব'], ['R', 'টিউটর', 'দিচ্ছি'], ['G', 'চা', 'TEA'],
];
export const SIGN_COUNT = L.length + B.length + S.length;
const LETTER: Record<District, string> = { fakir: 'F', paltan: 'P', segun: 'R', shanti: 'R', motijheel: 'M', gulistan: 'S', secretariat: 'P', court: 'P', campus: 'N', nilkhet: 'N', shahbagh: 'H', ramna: 'R' };

export const SIGN_ASPECT: Record<SignShape, number> = { L: 6.4, B: 3, S: 1.6 };
const PX: Record<SignShape, [number, number]> = { L: [256, 39], B: [204, 68], S: [102, 58] };
const base = { L: 0, B: L.length, S: L.length + B.length };
const lists = new Map<string, number[]>();
for (const shape of ['L', 'B', 'S'] as const) { const src = shape === 'L' ? L : shape === 'B' ? B : S; for (const k of 'FPMSNHRG') { const own: number[] = [], any: number[] = []; src.forEach((s, i) => { if (s[0] === k) own.push(base[shape] + i); else if (s[0] === 'G') any.push(base[shape] + i); }); lists.set(shape + k, k === 'G' ? any : [...own, ...any]); } }
/** What a shop sells, read from its name, so that no bookshop gets the board of a kitchen. */
export type Trade = 'food' | 'book' | 'print' | 'desk' | 'goods';
const TRADES: [Trade, RegExp][] = [['food', /ভাত|বিরিয়ানি|কাচ্চি|তেহারি|মিষ্ট|সুইটস|রেস্ত|রেস্টু|চা আড্ডা|টি স্টল|বেকারি|ক্যান্টিন|লাঞ্চ|পিঠা|জুস|কাবাব|ফলের/], ['book', /বই|বুক|লাইব্রেরি|প্রকাশ|আইন/], ['print', /প্রেস|প্রিন্ট|কাগজ|পেপার|বাইন্ডিং|বাঁধাই|কার্টন|লেমিনেশন|প্লেট|ব্লক|গ্রাফিক্স|ফটোকপি|ফটোস্ট্যাট|ক্যালেন্ডার|প্যাকেজিং|কালি|স্টেশনারি|সিল /], ['desk', /ব্যাংক|বীমা|ইন্স্যু|ইনভেস্ট|সিকিউরিটিজ|ব্রোকার|ট্রাভেলস|টিকেট|এজেন্সি|ওভারসিজ|সার্ভিস|ফার্ম|শিপিং|ইন্ডেন্টিং|কোচিং|কিন্ডারগার্টেন|কুরিয়ার|আবাসিক|এন্টারপ্রাইজ/]];
const trade = L.map((s) => TRADES.find(([, r]) => r.test(s[1]))?.[0] ?? 'goods');
/** Hands out signs so that the same name never hangs twice within sight: of all that fit, the first one whose twins are 90 m away, else the one farthest from its twin. */
export class SignPicker {
  private readonly at = new Map<string, number>(); private readonly used = new Map<number, number[]>(); private x = 0; private z = 0;
  /** The wall that gets the next signs. Walls come in strips from west to east, so the search can stop at the first twin far behind. */
  move(x: number, z: number) { this.x = x; this.z = z; }
  /** Best of a list and the square of the distance to its twin. */
  private far = 0; private i = 0;
  private find(key: string, l: number[]): number {
    let i = this.at.get(key) ?? 0, best = l[0], far = -1;
    for (let k = 0; k < l.length && far < 8100; k++, i++) { const c = l[i % l.length], u = this.used.get(c); let d = 1e9; if (u) for (let j = u.length - 2; j >= 0 && d > far && this.x - u[j] < 150; j -= 2) { const e = (u[j] - this.x) ** 2 + (u[j + 1] - this.z) ** 2; if (e < d) d = e; } if (d > far) { far = d; best = c; } }
    this.far = far; this.i = i; return best;
  }
  private take(key: string, c: number): number { this.at.set(key, this.i); const u = this.used.get(c); if (u) u.push(this.x, this.z); else this.used.set(c, [this.x, this.z]); return c; }
  /** A long board for a certain trade; any board of the district when those already hang close by. */
  shop(d: District, want: Trade): number {
    const k = 'L' + LETTER[d] + want; let l = trades.get(k); if (!l) { const own = lists.get('L' + LETTER[d])!.filter((i) => trade[i] === want); trades.set(k, (l = [...own, ...lists.get('LG')!.filter((i) => trade[i] === want && !own.includes(i))])); }
    if (l.length) { const c = this.find(k, l); if (this.far > 1600) return this.take(k, c); } return this.next(d, 'L');
  }
  next(d: District, s: SignShape): number { const k = s + LETTER[d]; return this.take(k, this.find(k, lists.get(k)!)); }
  /** Like next, but -1 when the same name hangs within 45 m. */
  fresh(d: District, s: SignShape): number { const k = s + LETTER[d], c = this.find(k, lists.get(k)!); return this.far > 2000 ? this.take(k, c) : -1; }
}
const trades = new Map<string, number[]>();

const LOOK: { bg: string; fg: string; ac: string }[] = [
  { bg: '#b3261d', fg: '#fff6de', ac: '#f3c83c' }, { bg: '#16427a', fg: '#ffffff', ac: '#e8b93a' }, { bg: '#1c6a43', fg: '#fff7da', ac: '#efc344' }, { bg: '#f0c531', fg: '#a3150f', ac: '#1d3d72' }, { bg: '#f4f0e3', fg: '#b01f18', ac: '#1c5a3a' }, { bg: '#f1eee4', fg: '#143a78', ac: '#b8231b' },
  { bg: '#1b1d20', fg: '#ffd23e', ac: '#d4382a' }, { bg: '#6c1f4b', fg: '#fdeccb', ac: '#f0b63c' }, { bg: '#0f6f86', fg: '#ffffff', ac: '#f5d34a' }, { bg: '#d5561d', fg: '#fffbe8', ac: '#2b2f33' }, { bg: '#e9e2cb', fg: '#1d5a37', ac: '#b8231b' }, { bg: '#3a2a63', fg: '#fff1c9', ac: '#e2483a' },
];
/** Where every sign lies on the sheet of a quality level, in pixels: x, y, w, h. k: pixels per unit of its layout. z: 1 when all fit at full size. */
export interface SignSheet { W: number; H: number; k: number; z: number; cells: number[][] }
export function signSheet(q: QualityName): SignSheet {
  const W = q === 'low' ? 1024 : q === 'mid' ? 2048 : 3072, k = W / 2048, rows = 1024, H = rows * k, count = [L.length, B.length, S.length]; let cells: number[][] = [];
  /** Lay all signs out at a size; true when they fit. */
  const lay = (z: number) => { let y = 0; cells = []; (['L', 'B', 'S'] as const).forEach((s, j) => { const w = Math.floor(PX[s][0] * z), h = Math.floor(PX[s][1] * z), per = Math.max(1, Math.floor(2048 / w)); for (let i = 0; i < count[j]; i++) cells.push([(i % per) * w * k, (y + Math.floor(i / per) * h) * k, w * k, h * k]); y += Math.ceil(count[j] / per) * h; }); return y <= rows; };
  let z = 1; while (!lay(z) && z > 0.3) z -= 0.05; return { W, H, k, z, cells };
}
/** Boards without letters. */
export function bareSigns(g: CanvasRenderingContext2D, s: SignSheet) { g.fillStyle = '#8b877c'; g.fillRect(0, 0, s.W, s.H); s.cells.forEach((r, i) => { g.fillStyle = LOOK[kh(i, 1, 60) % LOOK.length].bg; g.fillRect(r[0], r[1], r[2], r[3]); }); }
/** Paints signs from number `from` until the clock says stop; returns the number of the next one. */
export function paintSigns(g: CanvasRenderingContext2D, k: number, cells: number[][], from: number, until: number): number {
  const font = (px: number) => `700 ${px}px "Deadline Bangla", "Saira Variable", "Nirmala UI", "Noto Sans Bengali", sans-serif`;
  const fit = (t: string, px: number, w: number, cx: number, cy: number) => { g.font = font(px); const m = g.measureText(t).width; if (m > w) g.font = font((px * w) / m); g.fillText(t, cx, cy); };
  const item = (i: number, shape: SignShape, t: string, sub: string) => {
    const [x, y, w, h] = cells[i], r = (n: number) => (kh(i, n, 61) & 0xffff) / 65536, c = LOOK[kh(i, 1, 60) % LOOK.length], cx = x + w / 2;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = c.bg; g.fillRect(x, y, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
    const toLet = t === 'টু-লেট'; if (toLet) { g.fillStyle = '#efe9d8'; g.fillRect(x, y, w, h); }
    const st = toLet ? 9 : (kh(i, 2, 60) % 5); let ix = h * 0.25;
    if (shape === 'L') {
      if (st === 0) { g.strokeStyle = c.ac; g.lineWidth = h * 0.06; g.strokeRect(x + h * 0.08, y + h * 0.08, w - h * 0.16, h * 0.84); }
      else if (st === 1) { g.fillStyle = c.ac; g.fillRect(x, y + h * 0.86, w, h * 0.14); g.fillRect(x, y, w, h * 0.05); }
      else if (st === 2) { g.fillStyle = c.ac; for (const s of [0, 1]) { g.beginPath(); g.arc(s ? x + w - h * 0.55 : x + h * 0.55, y + h / 2, h * 0.36, 0, 7); g.fill(); } ix = h * 1.05; }
      else if (st === 3) { const q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, c.ac); q.addColorStop(0.16, c.bg); q.addColorStop(0.84, c.bg); q.addColorStop(1, c.ac); g.fillStyle = q; g.fillRect(x, y, w, h); }
      const cy = y + h * (st === 1 ? 0.5 : 0.56); g.fillStyle = 'rgba(0,0,0,.35)'; fit(t, h * 0.7, w - ix * 2, cx + h * 0.03, cy + h * 0.04); g.fillStyle = c.fg; fit(t, h * 0.7, w - ix * 2, cx, cy);
    } else {
      const b = shape === 'B'; if (!toLet) { g.fillStyle = c.ac; if (st < 2) g.fillRect(x, y + h * 0.7, w, h * 0.3); else if (st === 2) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.2, y); g.lineTo(x + w * 0.08, y + h); g.lineTo(x, y + h); g.fill(); } else { g.lineWidth = h * 0.05; g.strokeStyle = c.ac; g.strokeRect(x + h * 0.05, y + h * 0.05, w - h * 0.1, h * 0.9); } }
      g.fillStyle = toLet ? '#b01f18' : c.fg; fit(t, h * (b ? 0.44 : 0.42), w * 0.88, cx, y + h * 0.4);
      g.fillStyle = toLet ? '#1c2f63' : st < 2 ? c.bg : c.fg; fit(sub, h * (b ? 0.2 : 0.26), w * 0.84, cx, y + h * 0.83);
    }
    // dust along the lower edge, faded streaks, a few peeled spots
    const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, 'rgba(60,48,34,.20)'); q.addColorStop(0.25, 'rgba(60,48,34,0)'); q.addColorStop(1, 'rgba(120,104,80,.30)'); g.fillStyle = q; g.fillRect(x, y, w, h);
    for (let n = 0; n < 9; n++) { g.fillStyle = `rgba(${n % 2 ? '80,66,48' : '240,232,215'},${0.05 + r(n) * 0.1})`; g.fillRect(x + r(n + 20) * w, y, 1 + r(n + 40) * h * 0.08, h * (0.3 + r(n + 60) * 0.7)); }
    if (r(99) < 0.3) { g.fillStyle = 'rgba(110,100,86,.8)'; for (let n = 0; n < 4; n++) g.fillRect(x + r(n + 70) * w, y + (r(n + 80) < 0.5 ? 0 : h * 0.9), k * (3 + r(n + 90) * 12), h * 0.1); }
    g.restore();
  };
  for (let i = from; i < SIGN_COUNT && performance.now() < until; i++, from++) i < base.B ? item(i, 'L', L[i][1], '') : i < base.S ? item(i, 'B', B[i - base.B][1], B[i - base.B][2]) : item(i, 'S', S[i - base.S][1], S[i - base.S][2]);
  return from;
}
