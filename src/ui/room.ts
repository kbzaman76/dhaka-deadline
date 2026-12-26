/** Private rooms: the window to make or enter one, the card in its lobby, and the code in the pause menu. */
import './room.css';
import type { RoomView, UIHandlers } from '../contracts';
import { readCode } from '../../shared/room';
import { el, Flag, replay, tap, Txt } from './dom';
import { keys, topField } from './field';
import { bind, onLang, t, type Key } from './i18n';
import { glyph } from './icons';
import { view } from './viewport';

const linkOf = (code: string) => `${location.origin}${location.pathname}?room=${code}`;
const canShare = () => typeof navigator.share === 'function';
/** The clipboard API is missing on plain http, so there is the old way too. False = neither worked. */
async function copy(s: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(s); return true; } catch { /* not allowed or not there */ }
  const a = document.createElement('textarea'); // outside the stage, which forbids selecting
  a.value = s; a.readOnly = true; a.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px;user-select:text;-webkit-user-select:text';
  document.body.append(a); a.focus({ preventScroll: true }); a.select(); a.setSelectionRange(0, s.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* gone from this browser */ }
  a.remove();
  return ok;
}
/** Sends the link through the phone's share sheet, or copies it. */
class Share {
  readonly e: HTMLElement; private tx = new Txt(el('span')); code = ''; private told: ReturnType<typeof setTimeout> | undefined;
  constructor(private root: HTMLElement, cls: string) {
    this.e = el('button.btn' + cls, glyph('users'), this.tx.el);
    tap(this.e, () => void this.go());
    onLang(() => this.draw()); this.draw();
  }
  private draw(k: Key = canShare() ? 'r_share' : 'r_copy') { this.tx.set(t(k)); }
  private async go() {
    if (!this.code) return;
    // everything in one text with the link last: chat apps drop either the text or the address when they come separately
    const s = t('r_msg', this.code, linkOf(this.code));
    if (canShare()) try { await navigator.share({ text: s }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
    if (await copy(s)) { this.draw('r_copied'); clearTimeout(this.told); this.told = setTimeout(() => this.draw(), 2200); } else topField(this.root, 'r_link', linkOf(this.code), 200, () => {}, { readOnly: true });
  }
}

/** Make a room, or type the code of one. */
export class RoomSheet {
  readonly e = el('div.rsheet');
  private input = el<HTMLInputElement>('input'); private shown = new Txt(el('b')); private bad = el('em.rbad'); private box: HTMLElement;
  constructor(private h: UIHandlers, private close: () => void, root: HTMLElement) {
    const x = el('button.x', glyph('close')); tap(x, close);
    const make = el('button.btn.go', bind(el('span'), 'r_new')); tap(make, () => { close(); h.room('new'); });
    const i = this.input, join = el('button.btn', bind(el('span'), 'r_join'));
    i.type = 'text'; i.autocomplete = 'off'; i.spellcheck = false; i.maxLength = 200; bind(i, 'r_hint', 'placeholder');
    this.box = el('div.name.rcode', i, this.shown.el, glyph('edit'));
    keys(i);
    i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') this.join(i.value); });
    i.addEventListener('input', () => { this.bad.textContent = ''; if (readCode(i.value)) this.join(i.value); });
    const ask = () => topField(root, 'r_hint', i.value, 200, (v) => { i.value = v; if (v.trim()) this.join(v); else this.draw(); }, { ready: (v) => !!readCode(v), caps: true });
    this.box.addEventListener('pointerup', () => { if (view.touch) ask(); else i.focus(); });
    tap(join, () => { if (i.value.trim()) this.join(i.value); else if (view.touch) ask(); else i.focus(); });
    this.e.append(el('div.ph', bind(el('b'), 'r_title'), x),
      el('div.r2', el('div', bind(el('p'), 'r_why'), make), el('div', bind(el('label'), 'r_have'), this.box, this.bad, join)));
    onLang(() => { this.bad.textContent = ''; this.draw(); });
    this.draw();
  }
  private draw() { this.shown.set(this.input.value || t('r_hint')); this.box.classList.toggle('none', !this.input.value); }
  private join(v: string) {
    const code = readCode(v);
    if (!code) { this.bad.textContent = t('r_bad'); replay(this.box, 'no'); this.draw(); return; }
    this.clear(); this.input.blur(); this.close(); this.h.room('join', code);
  }
  clear() { this.input.value = ''; this.bad.textContent = ''; this.draw(); }
}

const WHY = { net: 'r_net', away: 'r_net', code: 'r_none', wait: 'r_wait', full: 'r_full', busy: 'r_busy', idle: 'r_idle' } satisfies Record<NonNullable<RoomView['why']>, Key>;
/** Stands in the lobby where the rules are otherwise. */
export class RoomCard {
  readonly e = el('div.rcard');
  private code = new Txt(el('b.rnum')); private n = new Txt(el('i')); private say = el('p.rsay'); private list = el('ul'); private share: Share;
  private state: string | null = null; private who = ''; private v: RoomView | null = null; private known: Flag;
  constructor(h: UIHandlers, other: () => void, root: HTMLElement) {
    this.share = new Share(root, '.go');
    const open = el('button.btn.ropen', glyph('door'), bind(el('span'), 'r_open')), retry = el('button.btn.go.rtry', bind(el('span'), 'r_back')), code = el('button.btn.go.rother', bind(el('span'), 'r_other'));
    tap(open, () => h.room('leave')); tap(retry, () => h.room('retry')); tap(code, other);
    this.known = new Flag(this.e, 'known');
    this.e.append(bind(el('h3'), 'r_code'), this.code.el, this.say, el('div.rrow', this.share.e, retry, code, open), el('div.rwho', el('h3', bind(el('span'), 'r_here'), this.n.el), this.list));
    onLang(() => { this.state = null; this.who = ''; this.set(this.v); });
  }
  set(v: RoomView | null) {
    this.v = v;
    if (!v) return;
    this.code.set(v.code || '\u2026'); this.share.code = v.code; this.known.set(!!v.code);
    const st = v.state + (v.why ?? '');
    if (st !== this.state) { this.state = st; this.e.dataset.state = v.state; this.e.dataset.why = v.why ?? ''; this.say.textContent = v.state === 'out' ? t(WHY[v.why ?? 'net']) : v.state === 'connecting' ? t('r_in') : ''; }
    const who = JSON.stringify(v.mates);
    if (who === this.who) return;
    this.who = who; this.n.set('' + (v.mates.length + 1));
    // forty names do not fit: the first ones and a number
    const max = v.mates.length > 7 ? 6 : 7;
    this.list.replaceChildren(...(v.mates.length ? [el('li.me', t('you')), ...v.mates.slice(0, max).map(([n, on]) => el(on ? 'li.on' : 'li', n))] : [el('li.none', t('r_alone'))]), v.mates.length > max ? el('li', '+' + (v.mates.length - max)) : '');
  }
}
/** The code at the bottom of the pause menu. */
export class RoomBar {
  readonly e = el('div.rbar'); private code = new Txt(el('b.rnum')); private share: Share;
  constructor(root: HTMLElement) { this.share = new Share(root, '.rs'); this.e.append(bind(el('span'), 'r_code'), this.code.el, this.share.e); }
  set(v: RoomView | null) { this.code.set(v?.code ?? ''); this.share.code = v?.code ?? ''; }
}
