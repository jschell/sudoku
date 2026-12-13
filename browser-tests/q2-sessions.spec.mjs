import {test,expect} from '@playwright/test';
test('same-puzzle saves have distinct text identities and previews; Auto notes targets its named layer',async({page})=>{
 await page.goto('/');await expect(page.locator('#levels')).toBeVisible();await page.locator('#levels .level-row button').first().click();await expect(page.locator('#play')).toBeVisible();
 await page.locator('#game-settings').click();await page.locator('[name=advancedNotation]').check();await page.locator('#settings .back').click();await page.locator('#notation-layer').selectOption('centre');
 await page.locator('#game-more').click();await page.locator('#fill').click();await expect(page.locator('#notes-dialog')).toContainText('ordinary Notes');await page.locator('#notes-fill').click();await expect(page.locator('#notation-layer')).toHaveValue('notes');
 await page.locator('#to-home').click();await expect(page.locator('.session-preview')).toHaveCount(1);await expect(page.locator('.saved-game')).toContainText('Last played');
 await page.evaluate(async()=>{const store=await(await import('/js/store.js')).openStore(),old=await store.loadCurrent();const copy=structuredClone(old);copy.sessionId='same-puzzle-second';delete copy.lastPlayedAt;await store.createSession(copy);});
 await page.locator('#to-settings').click();await page.locator('#settings .back').click();await expect(page.locator('.session-preview')).toHaveCount(2);await expect(page.locator('#session-list')).toContainText('Last played unknown');
 const names=await page.locator('.saved-game strong').allTextContents();expect(new Set(names).size).toBe(2);await expect(page.locator('.session-preview').first()).toHaveAttribute('aria-hidden','true');
});
