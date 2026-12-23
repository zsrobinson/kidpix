import { test, expect } from '@playwright/test';

const dialog = page => page.getByRole('dialog', { name: 'Check Spelling' });
const press = (page, name) => page.locator('dialog[open]').getByRole('button', { name, exact: true }).click();
const boxes = page => page.locator('.object-text');
async function write(page, x, y, text) {
  await page.locator('#hit-layer [data-action="tray:text"]').click();
  await page.locator('#paper-canvas').click({ position: { x, y } });
  await page.keyboard.type(text);
  await page.mouse.click(3, 700);
}
const check = page => page.locator('#menu-items [data-action="check-spelling"]').evaluate(node => node.click());

test('goes through every text box, changing, skipping and learning', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#tray-buttons button').first()).toBeAttached();
  await write(page, 60, 40, 'My frend saw a Zorbly');
  await write(page, 60, 320, 'wuz it an elefant');
  await page.locator('#hit-layer [data-action="tray:draw"]').click();
  await check(page);
  const word = dialog(page).getByLabel('Unknown word:'), change = dialog(page).getByLabel('Change to:');
  await expect(word).toHaveText('frend');
  await expect(page.locator('#hit-layer [data-action="tray:text"]')).toHaveAttribute('aria-pressed', 'true');
  // A tablet's keyboard would cover the page, so there it waits for a tap.
  const touch = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
  if (touch) await expect(change).not.toBeFocused(); else await expect(change).toBeFocused();
  const above = (await dialog(page).boundingBox()).y;
  const offered = dialog(page).getByRole('listbox', { name: 'Suggestions:' }).getByRole('option');
  await expect(offered.first()).toHaveText('friend');
  const second = await offered.nth(1).textContent();
  await offered.nth(1).click();
  await expect(change).toHaveValue(second);
  await page.keyboard.press('ArrowUp');
  await expect(change).toHaveValue('friend');
  await press(page, 'Change');
  await expect(boxes(page).first()).toHaveText('My friend saw a Zorbly');
  await expect(word).toHaveText('Zorbly');
  await press(page, 'Learn');
  // The words now lie low on the page, so the dialog moves off them.
  await expect(word).toHaveText('wuz');
  expect((await dialog(page).boundingBox()).y).toBeLessThan(above);
  await press(page, 'Skip');
  await expect(word).toHaveText('elefant');
  await expect(change).toHaveValue('elephant');
  await page.keyboard.press('Enter');
  await expect(page.locator('dialog[open]')).toContainText('Spelling check is completed.');
  await press(page, 'OK');
  await expect(boxes(page).last()).toHaveText('wuz it an elephant');
  await page.locator('#hit-layer [data-action="undo"]').click();
  await expect(boxes(page).last()).toHaveText('wuz it an elefant');
  // The open picture is kept a moment after the last change.
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(boxes(page)).toHaveCount(2);
  await check(page);
  await expect(word).toHaveText('wuz');
  await press(page, 'Done');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('a page without unknown words is completed at once', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#tray-buttons button').first()).toBeAttached();
  await check(page);
  await expect(page.locator('dialog[open]')).toContainText('Spelling check is completed.');
});
