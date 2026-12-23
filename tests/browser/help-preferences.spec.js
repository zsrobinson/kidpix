import { test, expect } from '@playwright/test';

const control = (page, action) => page.locator(`#hit-layer [data-action="${action}"]`);
const canvas = page => page.locator('#paper-canvas');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(canvas(page)).toHaveAttribute('data-paint-ready', 'ready');
  await expect(page.locator('[data-native-command-motion="help"]')).toBeVisible();
});

async function draw(page) {
  const box = await canvas(page).boundingBox();
  await page.mouse.move(box.x + 60, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 220, box.y + 160, { steps: 6 });
  await page.mouse.up();
}

test('Extended Help explains what is under the pointer, and the next click only leaves it', async ({ page }) => {
  await control(page, 'help').click();
  await expect(page.locator('#studio')).toHaveClass(/helping/);
  await expect(page.locator('#paper-canvas')).toHaveCSS('cursor', /10023-0\.png/);
  await control(page, 'save').hover();
  await expect(page.locator('#help-layer')).toContainText(/save/i);
  await control(page, 'save').click();
  await expect(page.locator('#studio')).not.toHaveClass(/helping/);
  await expect(page.locator('#dialog')).toBeHidden();
  await expect(page.locator('#help-layer')).toBeHidden();
});

test('help tags wait, and can be turned off', async ({ page }) => {
  await control(page, 'print').hover();
  await page.waitForTimeout(1000);
  await expect(page.locator('#help-layer')).toBeHidden();
  await expect(page.locator('#help-layer')).toContainText(/print/i, { timeout: 4000 });
  await page.locator('#menu [data-action="help-tags"]').evaluate(button => button.click());
  await expect(page.locator('#menu [data-action="help-tags"]')).toHaveText('Turn Help Tags On');
  await control(page, 'save').hover();
  await page.waitForTimeout(3500);
  await expect(page.locator('#help-layer')).toBeHidden();
});

test('preferences are kept and set the text a new box starts with', async ({ page }) => {
  await page.keyboard.press('ControlOrMeta+,');
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Size:').selectOption('96');
  await dialog.getByRole('button', { name: 'OK', exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(canvas(page)).toHaveAttribute('data-paint-ready', 'ready');
  await control(page, 'tray:text').click();
  await expect(page.locator('#font-size')).toHaveValue('96');
});

test('a picture is only asked about when something would be lost', async ({ page }) => {
  await control(page, 'new').click();
  await expect(page.locator('#dialog')).toBeHidden();
  await draw(page);
  await control(page, 'new').click();
  await expect(page.locator('#dialog')).toContainText('Do you want to save your picture before creating a new one?');
  await page.locator('#dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(control(page, 'undo')).toBeDisabled();
  await control(page, 'new').click();
  await expect(page.locator('#dialog')).toBeHidden();
  await page.keyboard.press('ControlOrMeta+o');
  await expect(page.locator('.document-tile')).toHaveCount(1);
});

test('the counter says which slide is open', async ({ page }) => {
  await expect(page.locator('#slide-count')).toHaveText('');
  await draw(page);
  await control(page, 'flipbook').click();
  await expect(page.locator('#slide-count')).toHaveText('0 of 1');
});

test('dialog frames are joined into one picture', async ({ page }) => {
  await page.keyboard.press('ControlOrMeta+,');
  const panel = page.locator('.pack-panel');
  await expect.poll(() => panel.evaluate(node => getComputedStyle(node).backgroundImage)).toContain('data:image/png');
  expect(await panel.evaluate(node => getComputedStyle(node).borderImageSource)).toBe('none');
});
