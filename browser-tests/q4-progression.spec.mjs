import {test,expect} from '@playwright/test';
async function learn(p){await p.goto('/');await expect(p.locator('#levels')).toBeVisible();await p.locator('#to-learn').click();await expect(p.locator('#learn')).toBeVisible();}
test('demonstrations progress to distinct guided/fresh examples and repeated/exposed work is review',async({page})=>{
 await learn(page);await expect(page.locator('[data-example][data-stage=demonstration]')).toHaveCount(6);await expect(page.locator('[data-example][data-stage=guided]')).toHaveCount(6);await expect(page.locator('[data-example][data-stage=unseen]')).toHaveCount(12);
 await page.locator('[data-example=fullHouse]').click();await expect(page.locator('#practice-stage')).toContainText('Demonstration');await page.locator('#practice-help').click();await page.locator('#practice-help').click();await page.locator('#practice-next').click();await expect(page.locator('#practice-stage')).toContainText('Guided');
 await page.locator('#practice-topics').click();await page.locator('[data-example="pointing-2"]').click();await expect(page.locator('#practice-stage')).toContainText('Fresh attempt this visit');
 await page.locator('#practice-topics').click();await page.locator('[data-example="pointing-2"]').click();await expect(page.locator('#practice-stage')).toContainText('Review');
 await page.locator('#practice-topics').click();await page.locator('[data-example="pointing-3"]').click();await page.locator('#practice-print').click();await page.locator('#learning-print-answers').check();await page.evaluate(()=>window.print=()=>window.dispatchEvent(new Event('beforeprint')));await page.locator('#learning-print-go').click();await expect(page.locator('#practice-stage')).toContainText('Review');
});
