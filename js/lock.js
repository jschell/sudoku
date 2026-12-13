// Single-instance behaviour (README): Web Lock 'sudoku-active-tab' plus a BroadcastChannel
// 'sudoku' for "Use here instead".
export const LOCK_NAME = 'sudoku-active-tab';
export const CHANNEL = 'sudoku';

export class TabLock {
  /** onLost(): another window took over; beforeRelease(): save before handing over. */
  constructor({ onLost, beforeRelease }) {
    this.onLost = onLost;
    this.beforeRelease = beforeRelease;
    this.release = null;
    this.takeover = null;
    this.supported = Boolean(globalThis.navigator?.locks?.request);
    this.channel = globalThis.BroadcastChannel ? new BroadcastChannel(CHANNEL) : null;
    this.channel?.addEventListener('message', async (e) => {
      if (e.data?.type === 'takeover' && this.release) {
        try { if(await this.beforeRelease?.()===false)return; } catch { return; }
        this.drop();
        this.onLost?.();
      }
    });
  }

  get held() { return this.release !== null; }

  /** 'granted', 'busy', 'unsupported' or 'error'. Never waits for another window. */
  async acquire() {
    if (!this.supported) return 'unsupported';
    if (this.release) return 'granted';
    let granted = false, failed = false;
    await new Promise((resolve) => {
      const failure = () => { failed = true; resolve(); };
      try { Promise.resolve(navigator.locks.request(LOCK_NAME, { ifAvailable: true }, (lock) => {
        if (!lock) { resolve(); return null; }
        granted = true;
        const held = new Promise((r) => { this.release = r; });
        resolve();
        return held;
      })).catch(failure); } catch { failure(); }
    });
    return failed ? 'error' : granted ? 'granted' : 'busy';
  }

  /** Ask once, then bound the queued wait so competing requests can be retried. */
  takeOver({ timeoutMs = 5000 } = {}) {
    if (!this.supported) return Promise.resolve('unsupported');
    if (this.held) return Promise.resolve('granted');
    if (this.takeover) return this.takeover.promise;
    const attempt = { controller: new AbortController(), cancelled: false };
    this.takeover = attempt;
    attempt.promise = new Promise((resolve) => {
      const timer = setTimeout(() => attempt.controller.abort(), timeoutMs);
      const finish = (result) => {
        clearTimeout(timer);
        if (this.takeover === attempt) this.takeover = null;
        resolve(result);
      };
      navigator.locks.request(LOCK_NAME, { signal: attempt.controller.signal }, () => {
        const held = new Promise((r) => { this.release = r; });
        finish('granted');
        return held;
      }).catch(() => finish(attempt.cancelled ? 'cancelled' : 'busy'));
      this.channel?.postMessage({ type: 'takeover' });
    });
    return attempt.promise;
  }

  /** Release the lock (pagehide, or handing over). */
  drop() {
    if (this.takeover) {
      this.takeover.cancelled = true;
      this.takeover.controller.abort();
    }
    const r = this.release;
    this.release = null;
    r?.();
  }
}
