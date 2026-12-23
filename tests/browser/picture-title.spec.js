import { test, expect } from '@playwright/test';
import { confirmExport } from './export.js';

const title = page => page.locator('#picture-title');
const dialog = page => page.locator('dialog[open]');
async function start(page) {
  await page.goto('/');
  await expect(page.locator('#tray-buttons button').first()).toBeAttached();
}

test('double-clicking the title saves the picture under another name', async ({ page }) => {
  await start(page);
  await title(page).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(title(page)).not.toBeFocused();
  await title(page).dblclick();
  await expect(dialog(page).getByRole('heading')).toHaveText('Save Picture As');
  const name = dialog(page).getByRole('textbox', { name: 'Name' });
  await expect(name).toHaveValue('KidPix1');
  await name.fill('My Boat');
  await name.press('Enter');
  await expect(page.locator('#status')).toContainText('My Boat is saved');
  await expect(title(page)).toHaveValue('My Boat');
});

test('cancelling Save As keeps the name', async ({ page }) => {
  await start(page);
  await title(page).dblclick();
  await dialog(page).getByRole('textbox', { name: 'Name' }).fill('Other');
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(title(page)).toHaveValue('KidPix1');
});

test('a picture without a 3D background still exports in 3D', async ({ page }) => {
  await start(page);
  await page.locator('#paper-canvas').click({ position: { x: 300, y: 300 } });
  const file = page.waitForEvent('download');
  await page.locator('#hit-layer [data-action="stereo"]').click();
  await confirmExport(page);
  expect((await file).suggestedFilename()).toBe('KidPix1 3D.png');
});
