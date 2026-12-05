// Routes generator-worker replies to the request that caused them (engine §7.6 requestIds).
export class WorkerClient {
  constructor(worker) {
    this.worker = worker;
    this.pending = new Map();
    this.n = 0;
    worker.onmessage = (e) => {
      const msg = e.data;
      if (msg?.type === 'error' && !msg.requestId) {
        for (const [, resolve] of this.pending) resolve(msg);
        this.pending.clear();
        return;
      }
      const resolve = this.pending.get(msg?.requestId);
      if (resolve) { this.pending.delete(msg.requestId); resolve(msg); }
    };
  }

  /** Send a request; resolves with the worker's reply (generated, generateFailed, graded or error). */
  request(msg) {
    const requestId = `r${++this.n}`;
    return new Promise((resolve) => {
      this.pending.set(requestId, resolve);
      this.worker.postMessage({ ...msg, requestId });
    });
  }

  /** Stop the running and queued generates; they reply generateFailed {reason: 'stopped'}. */
  stop() { this.worker.postMessage({ type: 'stop' }); }
}
