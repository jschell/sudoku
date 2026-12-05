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
    this.supported = Boolean(globalThis.navigator?.locks?.request);
    this.channel = globalThis.BroadcastChannel ? new BroadcastChannel(CHANNEL) : null;
    this.channel?.addEventListener('message', async (e) => {
      if (e.data?.type === 'takeover' && this.release) {
        await this.beforeRelease?.();
        this.drop();
        this.onLost?.();
      }
    });
  }

  get held() { return this.release !== null; }

  /** 'granted', 'busy' or 'unsupported'. Never waits for another window. */
  async acquire() {
    if (!this.supported) return 'unsupported';
    if (this.release) return 'granted';
    let granted = false;
    await new Promise((resolve) => {
      navigator.locks.request(LOCK_NAME, { ifAvailable: true }, (lock) => {
        if (!lock) { resolve(); return null; }
        granted = true;
        const held = new Promise((r) => { this.release = r; });
        resolve();
        return held;
      });
    });
    return granted ? 'granted' : 'busy';
  }

  /** "Use here instead": ask the active window to hand over, then wait in the queue. */
  takeOver() {
    this.channel?.postMessage({ type: 'takeover' });
    return new Promise((resolve) => {
      navigator.locks.request(LOCK_NAME, () => {
        const held = new Promise((r) => { this.release = r; });
        resolve('granted');
        return held;
      });
    });
  }

  /** Release the lock (pagehide, or handing over). */
  drop() {
    const r = this.release;
    this.release = null;
    r?.();
  }
}
