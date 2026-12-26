import { recipes, render } from './bank';
const post = (globalThis as unknown as { postMessage(m: unknown, t?: Transferable[]): void }).postMessage.bind(globalThis);
for (const r of recipes(/city$/.test((globalThis as { name?: string }).name ?? ''))) { const s = render(r); post(s, [s.data.buffer]); }
post('done');
