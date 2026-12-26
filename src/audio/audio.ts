import type { AudioApi } from '../contracts';
import { Bank, fill } from './bank';
import { Engine } from './engine';
import { Music } from './music';

/** What the dev page looks at. Not part of the contract. */
export interface AudioDebug { readonly bank: Bank; readonly engine: Engine | null; readonly ctx: AudioContext | null }

/**
 * Starts rendering sounds in a worker at once; the audio device opens on the first unlock().
 * Calls made before that are safe and silent, except music(), which is remembered.
 * city: also make the sounds of Dhaka, for createCitySound() in city.ts.
 */
export function createAudio(city = false): AudioApi & { debug: AudioDebug } {
  const bank = new Bank(); fill(bank, city);
  let ctx: AudioContext | null = null, eng: Engine | null = null, mus: Music | null = null;
  let vol = 1, mvol = 0.7, muted = false, mode: 'menu' | 'game' | 'off' = 'off', opened = -1e9;
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  /** Running, or opened by this very gesture and about to run: the first click must be heard too. */
  const live = () => ctx !== null && (ctx.state === 'running' || (!document.hidden && performance.now() - opened < 500));
  const wake = () => { if (ctx && ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); };
  const onVis = () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else wake(); };
  function open(): void {
    const AC = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
    eng = new Engine(ctx, bank, { touch }); mus = new Music(ctx, eng.musicOut, bank);
    eng.setVolume(vol, mvol, muted); mus.set(mode);
    setInterval(() => { if (ctx!.state === 'running') { mus!.update(); eng!.sweepLoops(); } }, 100);
    document.addEventListener('visibilitychange', onVis);
    // Phones drop the audio session on calls, Bluetooth changes and app switches: any later touch brings it back.
    for (const e of ['pointerup', 'touchend', 'keydown'] as const) window.addEventListener(e, wake, { passive: true, capture: true });
  }
  return {
    unlock() {
      if (!ctx) {
        open(); if (!ctx) return;
        opened = performance.now();
        const s = (ctx as AudioContext).createBufferSource(); s.buffer = new AudioBuffer({ length: 1, sampleRate: 22050 }); s.connect((ctx as AudioContext).destination); s.start(); // iOS wants a sound started inside the gesture
      }
      wake();
    },
    setVolume(m, u) { vol = Math.min(1, Math.max(0, m)); mvol = Math.min(1, Math.max(0, u)); eng?.setVolume(vol, mvol, muted); },
    mute(m) { muted = m; eng?.setVolume(vol, mvol, muted); },
    listener(x, y, z, yaw) { eng?.listener(x, y, z, yaw); },
    shot(w, x, y, z, self) { if (live()) eng!.shot(w, x, y, z, self); },
    step(s, x, y, z, loud, self) { if (live()) eng!.step(s, x, y, z, loud, self); },
    play(n, o) { if (live()) eng!.play(n, o); },
    loop(n, level, x, y, z) { if (live()) eng!.loop(n, level, x, y, z); },
    music(m) { mode = m; mus?.set(m); },
    debug: { bank, get engine() { return eng; }, get ctx() { return ctx; } },
  };
}
