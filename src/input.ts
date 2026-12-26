import type { Action, TouchState } from './contracts';

/** Keyboard + mouse with PUBG-style defaults. Touch comes from the UI's TouchState and is merged by the game. */
export class Input {
  keys = new Set<string>();
  fire = false;
  firePressed = false; // edge, cleared by the game
  ads = false;
  dx = 0; dy = 0; // mouse movement since last read
  locked = false;
  private tabAt = 0;
  enabled = false; // false while a panel is open or in the menu
  constructor(private el: HTMLElement, private act: (a: Action) => void, private onLock: (l: boolean) => void) {
    const map: Record<string, Action> = {
      KeyR: 'reload', KeyF: 'pick', Digit1: 'slot0', Digit2: 'slot1', Digit3: 'slot2', KeyQ: 'nextGun', KeyG: 'frag', KeyT: 'smoke', KeyH: 'med', Digit7: 'med', KeyX: 'adren', KeyE: 'use', Digit4: 'seat3',
      KeyB: 'shop', KeyM: 'map', Tab: 'board', KeyC: 'toggleCrouch',
    };
    const typing = (e: Event) => { const t = e.target as HTMLElement | null; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT'); };
    addEventListener('keydown', (e) => {
      if (typing(e)) return;
      if (e.code === 'Escape' && !this.locked) { this.act('menu'); return; }
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.repeat || e.ctrlKey || e.metaKey) return;
      this.keys.add(e.code);
      if (e.code === 'Tab') this.tabAt = performance.now();
      const a = map[e.code];
      if (a) this.act(a);
    });
    addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Tab' && performance.now() - this.tabAt > 260) this.act('board'); // held: closes on release; tapped: stays open
    });
    addEventListener('blur', () => this.release());
    el.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (!this.locked) { this.lock(); return; }
      if (e.button === 0) { this.fire = true; this.firePressed = true; }
      if (e.button === 2) this.ads = true;
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.fire = false; if (e.button === 2) this.ads = false; });
    addEventListener('mousemove', (e) => {
      if (!this.locked || Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.dx += e.movementX; this.dy += e.movementY;
    });
    addEventListener('wheel', (e) => { if (this.locked && this.enabled && Math.abs(e.deltaY) > 4) this.act('nextGun'); }, { passive: true });
    addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === el;
      if (was !== this.locked) { if (!this.locked) this.release(); this.onLock(this.locked); }
    });
  }
  lock() {
    if (this.locked || matchMedia('(pointer: coarse)').matches) return;
    try { (this.el.requestPointerLock({ unadjustedMovement: true } as never) as unknown as Promise<void> | undefined)?.catch?.(() => { try { this.el.requestPointerLock(); } catch { /* user can click again */ } }); } catch { /* same */ }
  }
  unlock() { if (this.locked) document.exitPointerLock(); }
  release() { this.keys.clear(); this.fire = false; this.ads = false; this.firePressed = false; }
  axis(pos: string, neg: string) { return (this.keys.has(pos) ? 1 : 0) - (this.keys.has(neg) ? 1 : 0); }
}
export const zeroTouch = (): TouchState => ({ mx: 0, mz: 0, sprint: false, lookX: 0, lookY: 0, fire: false, ads: false, jump: false, crouch: false, gas: false, brake: false, horn: false });
