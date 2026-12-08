// Address updates are best effort: browser history limits must never interrupt play.
export class UrlSync {
  constructor({ location = globalThis.location, history = globalThis.history,
    intervalMs = 1000, retryMs = 2000, now = Date.now,
    schedule = (fn, delay) => setTimeout(fn, delay), unschedule = (timer) => clearTimeout(timer) } = {}) {
    Object.assign(this, { location, history, intervalMs, retryMs, now, schedule, unschedule });
    this.nextAt = 0;
    this.timer = null;
    this.pending = null;
  }

  sync(hash) {
    this.pending = hash;
    this.unschedule(this.timer);
    this.timer = null;
    if (hash === this.location.hash) { this.pending = null; return; }
    const wait = this.nextAt - this.now();
    if (wait > 0) this.timer = this.schedule(() => this.write(), wait);
    else this.write();
  }

  write() {
    this.timer = null;
    if (this.pending === null) return;
    try {
      this.history.replaceState(null, '', this.location.pathname + this.location.search + this.pending);
      this.pending = null;
      this.nextAt = this.now() + this.intervalMs;
    } catch {
      this.nextAt = this.now() + this.retryMs;
      this.timer = this.schedule(() => this.write(), this.retryMs);
    }
  }

  cancel() {
    this.unschedule(this.timer);
    this.timer = null;
    this.pending = null;
  }

  // A final best-effort write keeps a rapid reload from reopening an older puzzle.
  flush() {
    this.unschedule(this.timer);
    this.timer = null;
    this.write();
    this.cancel();
  }
}
