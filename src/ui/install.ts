/** The game as an app on the phone: the button of the start screen and, where the browser has no window of its own for it, the steps by hand. */
import { el, Flag, tap } from './dom';
import { bind, type Key } from './i18n';
import { glyph } from './icons';
import { view } from './viewport';

/** What Chrome, Edge and Samsung hand over once they would install the page. It works a single time. */
interface Offer extends Event { prompt(): Promise<unknown>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
let offer: Offer | null = null; const subs = new Set<() => void>(), told = () => subs.forEach((f) => f());
const KEPT = 'deadline.app';
const kept = () => { try { return !!localStorage.getItem(KEPT); } catch { return false; } };
const keep = (on: boolean) => { try { if (on) localStorage.setItem(KEPT, '1'); else localStorage.removeItem(KEPT); } catch { /* private window */ } };
/** Started from the home screen. Only asked now: later the same words are true for any page in full screen. */
const inside = matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches || !!(navigator as { standalone?: boolean }).standalone;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as Offer; keep(false); told(); });
addEventListener('appinstalled', () => { offer = null; keep(true); told(); });

export type Way = 'ios' | 'android' | 'app';
/** Which steps lead there. Facebook, Messenger, Instagram and others open links in a window of their own, which cannot install anything. */
export function wayOf(ua: string, touchPoints: number): Way {
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1); // an iPad calls itself a Mac
  if (/FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|TikTok|musical_ly|BytedanceWebview|Snapchat|; wv\)/i.test(ua)) return 'app';
  return ios ? 'ios' : 'android';
}
const STEPS: Record<Way, [string, Key][]> = {
  ios: [['share', 'in_ios1'], ['plus', 'in_ios2'], ['home', 'in_last']],
  android: [['dots', 'in_and1'], ['install', 'in_and2'], ['home', 'in_last']],
  app: [['dots', 'in_app1'], ['out', 'in_app2'], ['install', 'in_app3']],
};

export class Install {
  /** In the row of the start screen. */
  readonly button = el('button.btn.insb', glyph('install'), bind(el('span.ins-p'), 'ins'), bind(el('span.ins-c'), 'ins_pc'));
  /** The steps by hand. */
  readonly e = el('div.rsheet.isheet');
  private off = new Flag(this.button, 'off');
  constructor(open: () => void, close: () => void, private say: (k: Key) => void) {
    const x = el('button.x', glyph('close')), way = wayOf(navigator.userAgent, navigator.maxTouchPoints); tap(x, close);
    this.e.append(el('div.ph', bind(el('b'), 'in_title'), x), el('ol.ist', ...STEPS[way].map(([g, k]) => el('li', el('i', glyph(g)), bind(el('span'), k)))));
    // directly inside the tap: the browser's own window only opens for a finger
    tap(this.button, () => { if (offer) void this.ask(offer); else open(); });
    subs.add(() => this.draw()); this.draw();
    addEventListener('appinstalled', () => { close(); this.say('in_done'); });
  }
  private async ask(o: Offer) {
    offer = null;
    try { await o.prompt(); await o.userChoice; } catch { /* the browser changed its mind: next time the steps are shown */ }
    this.draw();
  }
  /** A computer only shows it when the browser has offered to. */
  private draw() { this.off.set(inside || (!offer && (kept() || !view.touch))); }
}
