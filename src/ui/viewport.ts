/**
 * The whole game lives inside #stage, which is ALWAYS landscape.
 * When a phone is held upright, #stage is rotated 90 degrees with CSS and pointer coordinates are remapped,
 * so the game is landscape even with rotation lock on or on iPhones that cannot lock orientation.
 */
export const view = { w: 1280, h: 720, rotated: false, touch: false, u: 1 };
const subs = new Set<() => void>();
export const onViewChange = (fn: () => void) => { subs.add(fn); return () => subs.delete(fn); };

/** Client (screen) coordinates to stage coordinates. */
export function toStage(cx: number, cy: number): { x: number; y: number } {
  return view.rotated ? { x: cy, y: view.h - cx } : { x: cx, y: cy };
}
/** Client-space movement to stage-space movement. */
export function toStageDelta(dx: number, dy: number): { x: number; y: number } {
  return view.rotated ? { x: dy, y: -dx } : { x: dx, y: dy };
}

export function initViewport(stage: HTMLElement) {
  const apply = () => {
    const vv = window.visualViewport;
    const w = Math.round(vv ? vv.width : innerWidth), h = Math.round(vv ? vv.height : innerHeight);
    view.touch = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
    view.rotated = view.touch && h > w;
    view.w = view.rotated ? h : w;
    view.h = view.rotated ? w : h;
    // one HUD unit: a phone in landscape (390 px tall) is 1; a monitor scales the same layout up
    view.u = Math.max(0.78, Math.min(view.h / 400, view.w / 780));
    if (!view.touch) view.u = Math.min(view.u, 0.55 + view.h / 1000);
    const s = stage.style;
    s.position = 'fixed'; s.left = '0'; s.top = '0';
    s.width = view.w + 'px'; s.height = view.h + 'px';
    s.transformOrigin = '0 0';
    s.transform = view.rotated ? `translateX(${view.h}px) rotate(90deg)` : 'none';
    s.setProperty('--u', view.u.toFixed(4) + 'px');
    stage.classList.toggle('touch', view.touch);
    stage.classList.toggle('rotated', view.rotated);
    subs.forEach((f) => f());
  };
  addEventListener('resize', apply);
  addEventListener('orientationchange', () => setTimeout(apply, 120));
  window.visualViewport?.addEventListener('resize', apply);
  apply();
}

/** Call from a tap: full screen plus a landscape lock where the browser allows it. */
export async function goFullscreen() {
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  try {
    if (!document.fullscreenElement) await (el.requestFullscreen?.({ navigationUI: 'hide' }) ?? el.webkitRequestFullscreen?.());
    await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch { /* the CSS rotation covers browsers that refuse */ }
}
