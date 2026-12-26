/** Typing on a phone: the keyboard covers half the screen, so the field moves to a bar at the top edge. */
import { el, tap } from './dom';
import { bind, type Key } from './i18n';

/** Keys typed here are not for the game. Enter and Escape finish. */
export const keys = (i: HTMLInputElement) => {
  for (const n of ['keydown', 'keyup', 'keypress']) i.addEventListener(n, (ev) => { ev.stopPropagation(); if (n === 'keydown' && ((ev as KeyboardEvent).key === 'Enter' || (ev as KeyboardEvent).key === 'Escape')) i.blur(); });
};
/** done gets the text once. `ready`: finish by itself as soon as this is true. */
export function topField(root: HTMLElement, label: Key, value: string, max: number, done: (v: string) => void, o: { ready?: (v: string) => boolean; readOnly?: boolean; caps?: boolean } = {}) {
  const i = el<HTMLInputElement>('input'), ok = el('button.btn.go', bind(el('span'), 'ok')), e = el('div.nedit', bind(el('span'), label), i, ok);
  i.type = 'text'; i.maxLength = max; i.value = value; i.autocomplete = 'off'; i.spellcheck = false; i.readOnly = !!o.readOnly;
  i.setAttribute('enterkeyhint', 'done'); i.setAttribute('autocapitalize', o.caps ? 'characters' : 'off');
  let live = true;
  const end = () => { if (!live) return; live = false; e.remove(); done(i.value); };
  keys(i); i.addEventListener('blur', () => setTimeout(end, 60)); tap(ok, end);
  if (o.ready) i.addEventListener('input', () => { if (o.ready!(i.value)) end(); });
  e.addEventListener('pointerdown', (ev) => { if (ev.target === e) end(); });
  root.append(e); i.focus(); i.select();
}
