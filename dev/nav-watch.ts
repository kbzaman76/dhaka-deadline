/** Says where the program is when it has stopped making progress, then ends it. Call the returned function whenever it does make progress. */
import { Worker } from 'node:worker_threads';
export function watch(seconds = 12): () => void {
  const beat = new Int32Array(new SharedArrayBuffer(4));
  new Worker(`
    const { Session } = require('node:inspector'), { workerData } = require('node:worker_threads');
    let last = -1, at = Date.now(), n = 0;
    setInterval(() => {
      const v = Atomics.load(workerData.beat, 0);
      if (v !== last) { last = v; at = Date.now(); return; }
      if (!v || Date.now() - at < workerData.ms) return;
      at = Date.now() + 1e9;
      const s = new Session(); s.connectToMainThread();
      s.on('Debugger.paused', (m) => {
        require('node:fs').writeSync(2, 'NO PROGRESS, now in ' + m.params.callFrames.slice(0, 9).map((f) => f.functionName + ':' + (f.location.lineNumber + 1)).join(' < ') + '\\n');
        s.post('Debugger.resume'); if (++n >= 3) process.kill(process.pid); else setTimeout(() => s.post('Debugger.pause'), 200);
      });
      s.post('Debugger.enable'); s.post('Debugger.pause');
    }, 500);`, { eval: true, workerData: { beat, ms: seconds * 1000 } }).unref();
  return () => { Atomics.add(beat, 0, 1); };
}
