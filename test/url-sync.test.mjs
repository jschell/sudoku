import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UrlSync } from '../js/url-sync.js';

function harness() {
  let time = 0, serial = 0, fail = false;
  const timers = new Map(), writes = [];
  const location = { pathname: '/sudoku/', search: '?test=1', hash: '' };
  const sync = new UrlSync({ location, now: () => time,
    history: { replaceState: (_, __, url) => {
      if (fail) throw new DOMException('History rate limit', 'SecurityError');
      writes.push(url); location.hash = url.includes('#') ? url.slice(url.indexOf('#')) : '';
    } },
    schedule: (fn, delay) => { timers.set(++serial, { fn, at: time + delay }); return serial; },
    unschedule: (id) => timers.delete(id),
  });
  return { sync, location, writes, fail: (value) => { fail = value; }, advance(ms) {
    const target = time + ms;
    for (;;) {
      const next = [...timers].filter(([, t]) => t.at <= target).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      time = next[1].at; timers.delete(next[0]); next[1].fn();
    }
    time = target;
  } };
}

test('rapid moves coalesce to the latest address while preserving path and query', () => {
  const h = harness();
  h.sync.sync('#first');
  for (let i = 0; i < 100; i++) h.sync.sync(`#move${i}`);
  h.advance(999); assert.equal(h.writes.length, 1);
  h.advance(1); assert.deepEqual(h.writes, ['/sudoku/?test=1#first', '/sudoku/?test=1#move99']);
  h.sync.sync(''); h.advance(1000); assert.equal(h.location.hash, '');
});

test('history exceptions do not escape and retry the latest requested address', () => {
  const h = harness(); h.fail(true);
  assert.doesNotThrow(() => h.sync.sync('#first'));
  h.sync.sync('#latest'); h.advance(1999); assert.equal(h.writes.length, 0);
  h.fail(false); h.advance(1); assert.equal(h.location.hash, '#latest');
});

test('ownership loss and returning to the current address discard queued updates', () => {
  const h = harness(); h.sync.sync('#first'); h.sync.sync('#obsolete');
  h.sync.sync('#first'); h.advance(1000); assert.equal(h.writes.length, 1);
  h.sync.sync('#second'); h.sync.sync('#third'); h.sync.cancel(); h.advance(5000);
  assert.equal(h.location.hash, '#second');
  h.fail(true); h.sync.sync('#failed'); h.sync.cancel(); h.fail(false); h.advance(5000);
  assert.equal(h.location.hash, '#second');
});

test('leaving the active page writes its final address without leaving retry timers', () => {
  const h = harness(); h.sync.sync('#first'); h.sync.sync('#latest'); h.sync.flush();
  assert.equal(h.location.hash, '#latest');
  h.fail(true); h.sync.sync('#blocked'); assert.doesNotThrow(() => h.sync.flush());
  h.fail(false); h.advance(10000); assert.equal(h.location.hash, '#latest');
});
