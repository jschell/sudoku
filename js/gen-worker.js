// Module worker: new Worker('js/gen-worker.js', { type: 'module' }). Protocol in gen-protocol.js.
import { createGenWorkerHandler } from './gen-protocol.js';

const handle = createGenWorkerHandler((m) => self.postMessage(m));
self.onmessage = (e) => handle(e.data);
self.onerror = (e) => self.postMessage({ type: 'error', message: String(e.message ?? e) });
