import type { Rng } from '../shared/math';

/** Handles as they are, no decoration. */
const FULL = [
  'Rakib', 'Tanvir_07', 'Nayeem', 'Sakib.exe', 'Arif Vai', 'Shuvo', 'Rifat99', 'Mehedi', 'Sabbir_BD', 'Tushar', 'Fahim', 'Jubayer', 'Rony Bhai', 'Asif_K', 'Zihad',
  'Imran_18', 'Nahid', 'Shanto', 'Ovi', 'Pial', 'Sourav', 'Anik_Dada', 'Dipto', 'Mizan', 'Apon', 'Tamim_X', 'Hridoy', 'Saiful', 'Emon', 'Labib', 'Mahin', 'Siam',
  'রাকিব', 'শুভ', 'তুষার', 'অপু', 'নীল আকাশ', 'মেঘ', 'হৃদয়', 'সজীব', 'একলা পথিক', 'বাঘ মামা', 'ঝড়', 'রাজু ভাই', 'মায়া', 'জোনাকি', 'তূর্য',
  'Aarav', 'Rohan_TV', 'Karan', 'Vikram_S', 'Arjun', 'Dev', 'Ishaan', 'Kabir', 'Yash', 'Aditya_07', 'Nikhil', 'Prince', 'Ravi', 'Sameer', 'Zain', 'Hamza', 'Bilal_PK',
  'Usman', 'Ali Raza', 'Shahzaib', 'Danish', 'Faizan', 'Ahmed', 'Omar', 'Yusuf', 'Khalid', 'Prakash', 'Bibek', 'Sujan', 'Nimal', 'Kasun',
  'Priya', 'Nusrat', 'Tania', 'Mim', 'Sadia', 'Riya', 'Ananya', 'Jannat', 'Meher', 'Puja', 'Oishi',
  'Kaito', 'Minh', 'Budi', 'Reza', 'Farhan', 'Jhon', 'Lucas', 'Mateo', 'Leo', 'Marcus', 'Ivan', 'Dmitri', 'Emre', 'Felix', 'Noah_11', 'Sven', 'Pedro', 'Thiago',
];
/** Words that take a number, a tag or stand alone. */
const NICK = [
  'Shadow', 'Ghost', 'Viper', 'Cobra', 'Storm', 'Raven', 'Falcon', 'Blaze', 'Frost', 'Hunter', 'Rogue', 'Phantom', 'Venom', 'Sniper', 'Rider', 'Joker', 'Tiger', 'Wolf',
  'Lucky', 'Silent', 'Toxic', 'Nitro', 'Pixel', 'Turbo', 'Mystic', 'Zero', 'Psycho', 'Legend', 'Noob', 'Badshah', 'Nawab', 'Mastan', 'Pagla', 'Toofan', 'Bagha', 'Raju',
  'Kobra', 'Maverick', 'Drift', 'Echo', 'Onyx', 'Reaper', 'Savage', 'Sultan', 'Titan', 'Vortex', 'Yeti', 'Zeus', 'Aloo', 'Biryani', 'Chaiwala', 'Dada', 'Mamu',
];
const TAG = ['BD', 'DHK', 'CTG', 'SYL', 'KHL', 'TSK', 'NOA', 'OP', 'JSR', 'XD', 'GG', 'IND', 'NPL', 'KOL', 'ACE', 'TMR', 'BOSS', 'RAJ'];
const TAIL = ['_TV', 'xD', '_OP', ' Bhai', '_Live', ' Vai', 'Gaming', '_Pro', 'Plays'];
const NUM = ['07', '11', '99', '47', '10', '21', '01', '333', '2k', '55', '23', '007', '18', '360'];

const of = <T>(r: Rng, a: readonly T[]) => a[Math.floor(r() * a.length)];
/** Recent handles per generator, so one island rarely shows the same name twice. */
const recent = new WeakMap<Rng, string[]>();

/** A believable handle, at most 16 characters. */
export function botName(r: Rng): string {
  let s = '', last = recent.get(r);
  if (!last) recent.set(r, (last = []));
  for (let k = 0; k < 8; k++) {
    const q = r();
    if (q < 0.5) s = of(r, FULL);
    else if (q < 0.62) s = of(r, NICK) + of(r, NUM);
    else if (q < 0.7) s = of(r, NICK) + '_' + of(r, NUM);
    else if (q < 0.79) s = of(r, TAG) + '•' + of(r, NICK);
    else if (q < 0.86) s = of(r, TAG) + '_' + of(r, FULL.slice(0, 32));
    else if (q < 0.92) s = of(r, NICK) + of(r, TAIL);
    else if (q < 0.96) s = 'x' + of(r, NICK) + 'x';
    else s = of(r, NICK).toLowerCase() + '.' + of(r, FULL.slice(0, 32)).toLowerCase();
    if (s.length <= 16 && !last.includes(s)) break;
  }
  if (s.length > 16) s = of(r, NICK);
  last.push(s);
  if (last.length > 40) last.splice(0, 10);
  return s;
}
