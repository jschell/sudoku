// Routes replies and worker failures to every request that is waiting on them.
export class WorkerClient {
  constructor(worker, { onFailure = () => {}, timeoutMs = 70000, workerFactory = null, generationGraceMs = 250 } = {}) {
    this.worker = worker;
    this.workerFactory = workerFactory;
    this.generationGraceMs = generationGraceMs;
    this.pending = new Map();
    this.n = 0;
    this.failed = null;
    this.onFailure = onFailure;
    this.timeoutMs = timeoutMs;
    this.attach(worker);
  }

  attach(worker) {
    this.worker = worker;
    const active = () => this.worker === worker;
    worker.addEventListener?.('error', () => { if (active()) this.fail('The puzzle worker failed.'); });
    worker.addEventListener?.('messageerror', () => { if (active()) this.fail('The puzzle worker returned an unreadable reply.'); });
    worker.onmessage = (e) => {
      if (!active()) return;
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
    this.worker?.terminate?.();
    this.onFailure(this.failed);
  }

  request(msg) {
    if (this.failed) return Promise.resolve(this.failed);
    const requestId = `r${++this.n}`;
    return new Promise((resolve) => {
      const deadline = msg.type === 'generate' && this.workerFactory && Number.isFinite(msg.budgetMs) ? Math.min(this.timeoutMs, msg.budgetMs + this.generationGraceMs) : this.timeoutMs;
      const timer = setTimeout(() => {
        if (msg.type === 'generate' && this.workerFactory) this.replace('timeout');
        else this.fail('The puzzle worker timed out.');
      }, deadline);
      this.pending.set(requestId, { resolve, timer, type: msg.type });
      try { this.worker.postMessage({ ...msg, requestId }); }
      catch { this.fail('The puzzle worker could not accept the request.'); }
    });
  }

  replace(reason) {
    const previous = this.worker;
    this.worker = null;
    previous?.terminate?.();
    for (const [requestId, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.resolve(entry.type === 'generate' ? { type: 'generateFailed', requestId, reason } : { type: 'error', requestId, message: 'The puzzle check was cancelled.' });
    }
    this.pending.clear();
    try { this.attach(this.workerFactory()); }
    catch { this.fail('The puzzle worker could not restart.'); }
  }

  stop() {
    if (this.failed) return;
    if (this.workerFactory) { if (this.pending.size) this.replace('stopped'); return; }
    try { this.worker.postMessage({ type: 'stop' }); }
    catch { this.fail('The puzzle worker could not be stopped.'); }
  }
}
