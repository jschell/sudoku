import {test,expect} from '@playwright/test';
async function play(page){await page.goto('/');await expect(page.locator('#levels')).toBeVisible();await page.locator('#levels .level-row button').first().click();await expect(page.locator('#play')).toBeVisible();}
test('game grid has semantic rows, one active tool, readable notes and a full cell detail view',async({page})=>{
 await page.setViewportSize({width:320,height:568});await play(page);
 await expect(page.locator('#board > [role=row]')).toHaveCount(9);await expect(page.locator('#board > [role=row]').first().locator('[role=gridcell]')).toHaveCount(9);
 await expect(page.locator('#notation-control')).toBeVisible();await expect(page.locator('.notes-toggle')).toHaveCount(0);
 expect(await page.locator('#board').evaluate(el=>el.getBoundingClientRect().width)).toBeGreaterThan(290);
 await page.locator('#notation-layer').selectOption('notes');await page.locator('#pad button').first().click();
 await page.locator('.cell-detail-button').click();await expect(page.locator('#cell-detail')).toBeVisible();await expect(page.locator('#cell-detail-content')).toContainText('Notes:');await expect(page.locator('#cell-detail-content')).toContainText('Corner:');
 await page.evaluate(()=>document.documentElement.style.fontSize='32px');expect(await page.locator('#cell-detail-content').evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(32);
 await page.locator('#cell-next').click();await expect(page.locator('#cell-detail-title')).toContainText('column');await page.locator('#cell-detail [value=close]').click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
test('default checking explains policy on touch without recording a check',async({page})=>{
 await play(page);const state=()=>page.evaluate(async()=>(await(await import('/js/store.js')).openStore()).loadCurrent());const before=await state();
 await page.locator('#game-more').click();await page.locator('#check-entries').click();await expect(page.locator('#checking-policy')).toBeVisible();expect((await state()).assistance.checks).toBe(before.assistance.checks);
 await page.locator('#checking-settings').click();await expect(page.locator('#settings')).toBeVisible();
});
