/** GLB props as plain arrays, baked to their node transforms. Duck-typed, so the renderer and the offline light bake share one copy of the maths. */
import type { PropGeo } from './mesh';

interface Attr { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number }
interface Node3 { name: string; parent: Node3 | null; isMesh?: boolean; matrixWorld: { elements: ArrayLike<number> }; geometry?: { getAttribute(n: string): unknown; index: { array: ArrayLike<number> } | null }; updateMatrixWorld(force?: boolean): void; traverse(cb: (o: never) => void): void }

export function propGeometry(rootNode: unknown): Map<string, PropGeo> {
  const out = new Map<string, PropGeo>(), root = rootNode as Node3;
  root.updateMatrixWorld(true);
  root.traverse(((m: Node3) => {
    if (!m.isMesh || !m.geometry) return;
    const g = m.geometry, P = g.getAttribute('position') as Attr, N = g.getAttribute('normal') as Attr, C = g.getAttribute('color') as Attr, e = m.matrixWorld.elements, n = P.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Uint8Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N.getX(i), b = N.getY(i), c = N.getZ(i);
      for (let r = 0; r < 3; r++) pos[i * 3 + r] = e[r] * x + e[4 + r] * y + e[8 + r] * z + e[12 + r];
      // props are only turned and evenly scaled, so the same matrix serves the normals
      const p = e[0] * a + e[4] * b + e[8] * c, q = e[1] * a + e[5] * b + e[9] * c, s = e[2] * a + e[6] * b + e[10] * c, l = Math.hypot(p, q, s) || 1;
      nor[i * 3] = p / l; nor[i * 3 + 1] = q / l; nor[i * 3 + 2] = s / l;
      col[i * 3] = C.getX(i) * 255; col[i * 3 + 1] = C.getY(i) * 255; col[i * 3 + 2] = C.getZ(i) * 255;
    }
    out.set((m.name || m.parent!.name).replace(/_\d+$/, ''), { pos, nor, col, idx: g.index!.array });
  }) as (o: never) => void);
  return out;
}
