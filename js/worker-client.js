// Routes replies and worker failures to every request that is waiting on them.
export class WorkerClient {
  constructor(worker, { onFailure = () => {}, timeoutMs = 70000 } = {}) {
    this.worker = worker;
    this.pending = new Map();
    this.n = 0;
    this.failed = null;
    this.onFailure = onFailure;
    this.timeoutMs = timeoutMs;
    worker.addEventListener?.('error', () => this.fail('The puzzle worker failed.'));
    worker.addEventListener?.('messageerror', () => this.fail('The puzzle worker returned an unreadable reply.'));
    worker.onmessage = (e) => {
      const msg = e.data;
      if (msg?.type === 'error' && !msg.requestId) { this.fail(msg.message); return; }
      const entry = this.pending.get(msg?.requestId);
      if (entry) {
        clearTimeout(entry.timer);
        this.pending.delete(msg.requestId);
        entry.resolve(msg);
      }
    };
  }

  fail(message) {
    if (this.failed) return;
    this.failed = { type: 'error', message: message || 'The puzzle worker failed.' };
    for (const [requestId, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.resolve({ ...this.failed, requestId });
    }
    this.pending.clear();
    this.worker.terminate?.();
    this.onFailure(this.failed);
  }

  request(msg) {
    if (this.failed) return Promise.resolve(this.failed);
    const requestId = `r${++this.n}`;
    return new Promise((resolve) => {
      const timer = setTimeout(() => this.fail('The puzzle worker timed out.'), this.timeoutMs);
      this.pending.set(requestId, { resolve, timer });
      try { this.worker.postMessage({ ...msg, requestId }); }
      catch { this.fail('The puzzle worker could not accept the request.'); }
    });
  }

  stop() {
    if (this.failed) return;
    try { this.worker.postMessage({ type: 'stop' }); }
    catch { this.fail('The puzzle worker could not be stopped.'); }
  }
}
