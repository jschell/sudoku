import { test, expect } from '@playwright/test';

const givens = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
const solution = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
async function ready(page) {
  await expect(page.locator('#levels .level-row')).toHaveCount(5);
}
async function controlledWorker(page, memoryOnly = false) {
  await page.addInitScript(({ givens, solution, memoryOnly }) => {
    window.puzzleRequests = [];
    globalThis.Worker = class extends EventTarget {
      postMessage(msg) {
        if (!['generate', 'grade'].includes(msg.type)) return;
        window.puzzleRequests.push(msg);
        window.replyToPuzzle = (type = 'generated') => {
          if (!this.terminated) this.onmessage?.({ data: { type, requestId: msg.requestId,
            puzzle: { id: 'generated-fixture', givens, solution, stars: 1, maxScore: 12, effort: 0 },
          } });
        };
      }
      terminate() { this.terminated = true; }
    };
    if (memoryOnly) Object.defineProperty(globalThis, 'indexedDB', { value: {
      open() { const r = {}; setTimeout(() => { r.error = new Error('unavailable'); r.onerror?.(); }, 0); return r; },
    } });
  }, { givens, solution, memoryOnly });
}
async function enterCode(page) {
  const code = await page.evaluate(async () => (await import('/js/code.js')).encodeGenCode({ engine: 4, stars: 1, hex: '0123456789' }));
  await page.locator('#enter').click(); await page.locator('#enter-dialog textarea').fill(code);
  await page.locator('#enter-go').click();
  await expect.poll(() => page.evaluate(() => window.puzzleRequests.length)).toBe(1);
}

for (const outcome of ['generated', 'generateFailed']) test(`generated-code ${outcome} clears both status surfaces`, async ({ page }) => {
  await controlledWorker(page); await page.goto('/'); await ready(page); await enterCode(page);
  await expect(page.locator('#banner')).toContainText('Making the puzzle…');
  await expect(page.locator('#enter-go')).toBeDisabled();
  // Programmatic dispatch also checks the re-entry guard independently of disabled styling.
  await page.locator('#enter-go').dispatchEvent('click');
  expect(await page.evaluate(() => window.puzzleRequests.length)).toBe(1);
  await page.evaluate((outcome) => window.replyToPuzzle(outcome), outcome);
  await expect(page.locator('#banner')).toBeHidden(); await expect(page.locator('#toast')).toBeHidden();
  await expect(page.locator('#enter-go')).toBeEnabled();
  if (outcome === 'generated') {
    await expect(page.locator('#play')).toBeVisible(); await expect(page.locator('#board .cell')).toHaveCount(81);
    await expect(page.locator('#board .cell').first().locator('.v')).toHaveText('5');
    await expect(page.locator('#confirm-dialog')).not.toBeVisible();
  } else await expect(page.locator('#enter-error')).toContainText('couldn’t be made');
});

test('generated-code cleanup preserves a memory-only storage warning', async ({ page }) => {
  await controlledWorker(page, true); await page.goto('/'); await ready(page); await enterCode(page);
  await page.evaluate(() => window.replyToPuzzle());
  await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('#banner')).toBeVisible(); await expect(page.locator('#banner')).toContainText('Games are kept for this visit only');
});

test('closing Enter cancels a pending result and permits a fresh request', async ({ page }) => {
  await controlledWorker(page); await page.goto('/'); await ready(page); await enterCode(page);
  await page.locator('#enter-dialog button[value="cancel"]').click();
  await page.evaluate(() => window.replyToPuzzle());
  await expect(page.locator('#enter-go')).toBeEnabled(); await expect(page.locator('#play')).toBeHidden();
  await expect(page.locator('#banner')).toBeHidden();
  await page.locator('#enter').click(); await page.locator('#enter-go').click();
  await expect.poll(() => page.evaluate(() => window.puzzleRequests.length)).toBe(2);
  await page.evaluate(() => window.replyToPuzzle()); await expect(page.locator('#play')).toBeVisible();
});

test('history failures preserve a rendered board and eventually update the latest digits', async ({ page }) => {
  await page.goto('/'); await ready(page);
  await page.evaluate(() => {
    const replace = history.replaceState.bind(history);
    window.addressAttempts = 0; window.blockAddress = true;
    history.replaceState = (...args) => { window.addressAttempts++; if (window.blockAddress) throw new DOMException('rate limit', 'SecurityError'); return replace(...args); };
  });
  await page.locator('#levels .level-row button').first().click();
  await expect(page.locator('#play')).toBeVisible(); await expect(page.locator('#board .cell')).toHaveCount(81);
  const cell = await page.locator('#board .cell').evaluateAll(cells => cells.findIndex(c => !c.classList.contains('given')));
  await page.locator('#board .cell').nth(cell).click();
  await page.locator('#pad button').first().click();
  expect(await page.evaluate(() => window.addressAttempts)).toBeGreaterThan(0);
  await page.evaluate(() => { window.blockAddress = false; });
  await expect.poll(() => page.evaluate(() => location.hash)).toContain('&e=');
  await expect(page.locator('#board .cell').nth(cell).locator('.v')).toHaveText('1');
});

test('a newer code link cancels the previous request without opening its result', async ({ page }) => {
  await controlledWorker(page); await page.goto('/'); await ready(page);
  const codes = await page.evaluate(async () => {
    const { encodeGenCode } = await import('/js/code.js');
    return ['0123456789', '012345678a'].map(hex => encodeGenCode({ engine: 4, stars: 1, hex }));
  });
  await page.evaluate(code => { location.hash = '#c=' + code; }, codes[0]);
  await expect.poll(() => page.evaluate(() => window.puzzleRequests.length)).toBe(1);
  await page.evaluate(code => { location.hash = '#c=' + code; }, codes[1]);
  await expect.poll(() => page.evaluate(() => window.puzzleRequests.length)).toBe(2);
  await page.evaluate(() => window.replyToPuzzle()); await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('#confirm-dialog')).not.toBeVisible();
  await expect.poll(() => page.evaluate(async () => (await (await (await import('/js/store.js')).openStore()).loadCurrent())?.puzzle.seed)).toBe('g4-1-012345678a');
});

test('Daily checkmark excludes solution-seen finishes but retains completed previews', async ({ page }) => {
  await page.goto('/'); await ready(page);
  await page.evaluate(async () => {
    const store = await (await import('/js/store.js')).openStore();
    const { seDailyPuzzle, localDate } = await import('/js/daily.js');
    const pack = (await (await import('/js/library.js')).openLibrary()).pack;
    for (const [level, solutionSeen] of [[1, true], [2, false]]) {
      const p = await seDailyPuzzle(localDate(), level, { pack, store });
      await store.backend.run(['history'], 'readwrite', s => s.history.put(`daily-${level}`, {
        puzzleId: p.id, stars: p.stars, status: 'solved', solutionSeen, startedAt: 1,
      }));
    }
  });
  await page.reload(); await ready(page);
  await expect(page.locator('#levels .daily').nth(0)).not.toHaveClass(/done/);
  await expect(page.locator('#levels .daily').nth(1)).toHaveClass(/done/);
  await page.locator('#levels .daily').first().click(); await expect(page.locator('#done')).toBeVisible();
  await expect(page.locator('#done-level')).toContainText('solution seen');
});

test('competing three-window takeovers settle, clear the queue and can retry', async ({ page, context }) => {
  await context.route('**/lock-test.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Lock test</title>' }));
  const pages = [page, await context.newPage(), await context.newPage()];
  for (const p of pages) {
    await p.goto('/lock-test.html');
    await p.evaluate(async () => {
      const { TabLock } = await import('/js/lock.js');
      window.releaseGate = new Promise(resolve => { window.releaseOwner = resolve; });
      window.lock = new TabLock({ beforeRelease: () => window.releaseGate });
      window.takeoversSeen = 0;
      window.lock.channel.addEventListener('message', () => { window.takeoversSeen++; });
    });
  }
  expect(await page.evaluate(() => window.lock.acquire())).toBe('granted');
  await pages[2].evaluate(() => { window.cancelledRequest = window.lock.takeOver(); window.lock.drop(); });
  expect(await pages[2].evaluate(() => window.cancelledRequest)).toBe('cancelled');
  for (const p of pages.slice(1)) await p.evaluate(() => { window.result = null; window.lock.takeOver({ timeoutMs: 1500 }).then(r => { window.result = r; }); });
  await expect.poll(() => page.evaluate(async () => (await navigator.locks.query()).pending.length)).toBe(2);
  await expect.poll(() => pages[1].evaluate(() => window.takeoversSeen)).toBe(2);
  await expect.poll(() => pages[2].evaluate(() => window.takeoversSeen)).toBe(1);
  await page.evaluate(() => window.releaseOwner());
  await expect.poll(async () => Promise.all(pages.slice(1).map(p => p.evaluate(() => window.result)))).toEqual(['granted', 'busy']);
  expect(await page.evaluate(async () => (await navigator.locks.query()).pending.length)).toBe(0);
  await pages[1].evaluate(() => { window.releaseOwner(); });
  expect(await pages[2].evaluate(() => window.lock.takeOver())).toBe('granted');
  await pages[2].evaluate(() => window.lock.drop());
  for (const p of pages.slice(1)) await p.close();
});

test('takeover timeout restores the retry control', async ({ page, context }) => {
  await page.goto('/'); await ready(page);
  const other = await context.newPage();
  await other.addInitScript(() => { globalThis.BroadcastChannel = class { addEventListener() {} postMessage() {} }; });
  await other.goto('/'); await expect(other.locator('#locked')).toBeVisible();
  await other.locator('#use-here').click();
  await expect(other.locator('#use-here')).toBeVisible({ timeout: 8000 });
  await expect(other.locator('#use-here')).toHaveText('Try again');
  await other.locator('#use-here').click();
  await other.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  await expect(other.locator('#use-here')).toBeVisible();
  expect(await page.evaluate(async () => (await navigator.locks.query()).pending.length)).toBe(0);
  await other.close();
});
