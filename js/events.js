// App-wide event bus (README "Events"). Events are CustomEvents; the payload is event.detail.
export const bus = new EventTarget();

export function emit(target, type, detail = {}) {
  target.dispatchEvent(new CustomEvent(type, { detail }));
}
