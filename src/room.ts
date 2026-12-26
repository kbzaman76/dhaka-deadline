/** Private rooms on the page: the link in the address bar, the lobby of the room, and what happens when it cannot be entered. */
import { readCode } from '../shared/room';
import type { S2C } from '../shared/protocol';
import type { RoomView, UIApi } from './contracts';
import type { Link, LinkState } from './net/link';

/** Seconds between two looks at the other servers while nobody else is here, and how often that is worth it. */
const LOOK_EVERY = 9, LOOKS = 12;

export class Room {
  private v: RoomView | null = null;
  private lookIn = LOOK_EVERY; private looks = 0;
  constructor(private link: Link, private ui: UIApi) {}
  get on() { return !!this.v; }
  /** The page was opened with ?room=. */
  boot() {
    const asked = new URLSearchParams(location.search).get('room');
    if (asked === null) return;
    const code = readCode(asked);
    if (code) this.enter(code); else this.out('code', asked.slice(0, 12));
  }
  /** code 'new' makes a room. */
  enter(code: string) {
    this.link.stop();
    this.v = { code: code === 'new' ? '' : code, state: 'connecting', mates: [] };
    this.looks = 0; this.lookIn = LOOK_EVERY;
    this.link.name = this.ui.settings.name;
    this.show();
    this.link.start(false, code);
  }
  leave() { this.link.stop(); this.v = null; this.show(); }
  /** Back in the lobby of the same room, after a match or a failed attempt. */
  again() { if (this.v) this.enter(this.v.code || 'new'); }
  out(why: RoomView['why'], code = this.v?.code ?? '') { this.link.stop(); this.v = { code, state: 'out', why, mates: [] }; this.show(); }
  rename(name: string) { if (this.v?.state === 'ready' && this.link.name !== name) { this.link.name = name; this.link.send({ t: 'name', name }); } }

  onState(s: LinkState) {
    if (!this.v) return;
    if (s === 'noroom') { this.out(this.link.why); return; }
    if (s === 'lost') { this.v = { ...this.v, state: 'connecting' }; this.show(); }
  }
  onMsg(m: S2C) {
    if (!this.v) return;
    if (m.t === 'welcome' && m.room) { this.v = { ...this.v, code: m.room, state: 'ready' }; this.show(); }
    else if (m.t === 'mates') { this.v = { ...this.v, mates: m.who }; this.show(); }
  }
  /** Once a second. Only for servers that come in several copies: friends may have been sent to another one. */
  tick(lobby: boolean) {
    if (!lobby || !this.link.many || this.v?.state !== 'ready' || this.v.mates.length || document.hidden || this.looks >= LOOKS || --this.lookIn > 0) return;
    this.looks++; this.lookIn = LOOK_EVERY - 2 + Math.floor(Math.random() * 6); // not in step with the friend who is looking for me
    this.link.look();
  }
  private show() {
    // the address bar always holds the link: a reload comes back here, and copying it works too
    const u = new URL(location.href), code = this.v?.code;
    if (code) u.searchParams.set('room', code); else u.searchParams.delete('room');
    if (u.href !== location.href) history.replaceState(null, '', u);
    this.ui.room(this.v);
  }
}
