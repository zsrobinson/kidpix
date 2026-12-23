import { expect, test } from '@playwright/test';

const objects = page => page.locator('#objects [data-object]');
const box = node => node.evaluate(item => [item.style.left, item.style.top, item.style.width, item.style.height].map(parseFloat));
const pixel = (page, x, y) => page.locator('#paper-canvas').evaluate((canvas, at) => [...canvas.getContext('2d').getImageData(...at, 1, 1).data], [x, y]);

// A 200 by 100 picture, red on the left and blue on the right.
async function choose(page, kind) {
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 200; canvas.height = 100;
    const context = canvas.getContext('2d');
    context.fillStyle = 'red'; context.fillRect(0, 0, 100, 100);
    context.fillStyle = 'blue'; context.fillRect(100, 0, 100, 100);
    return canvas.toDataURL().split(',')[1];
  });
  const picker = page.waitForEvent('filechooser');
  await page.locator(`#menu-items [data-action="import-${kind}"]`).evaluate(node => node.click());
  await (await picker).setFiles({ name: 'flag.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') });
  return page.getByRole('dialog', { name: kind === 'image' ? 'Import Graphic' : 'Import Background' });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#paper-canvas')).toHaveAttribute('data-paint-ready', 'ready');
});

for (const [choice, expected] of [
  ['Shrink/stretch to fill canvas', [0, 0, 720, 542]],
  ['Fill canvas without shrinking/stretching', [0, 91, 720, 360]],
  ['Center at original size', [260, 221, 200, 100]],
  ['Repeat many times', [0, 0, 720, 542]],
]) test(`an imported graphic lands as an object: ${choice}`, async ({ page }) => {
  const dialog = await choose(page, 'image');
  await dialog.getByRole('radio', { name: choice }).check();
  await dialog.getByRole('button', { name: 'Import' }).click();
  await expect(objects(page)).toHaveCount(1);
  expect(await box(objects(page).first())).toEqual(expected);
  await expect(objects(page).first()).toHaveClass(/is-selected/);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(objects(page)).toHaveCount(0);
});

test('a background can repeat, and stays out of the library when asked to', async ({ page }) => {
  await page.locator('#hit-layer [data-action="tray:backgrounds"]').click();
  let dialog = await choose(page, 'background');
  await dialog.getByRole('radio', { name: 'Repeat many times' }).check();
  await dialog.getByRole('checkbox', { name: 'Add to My Backgrounds library when importing' }).uncheck();
  await dialog.getByRole('button', { name: 'Import' }).click();
  await expect.poll(() => pixel(page, 10, 10)).toEqual([255, 0, 0, 255]);
  expect(await pixel(page, 35, 10)).toEqual([0, 0, 255, 255]);
  expect(await pixel(page, 60, 35)).toEqual([255, 0, 0, 255]);
  await expect(objects(page)).toHaveCount(0);
  await expect(page.locator('#library-tray')).not.toContainText('My Backgrounds');

  dialog = await choose(page, 'background');
  await dialog.getByRole('button', { name: 'Import' }).click();
  await expect.poll(() => pixel(page, 300, 500)).toEqual([255, 0, 0, 255]);
  await expect(page.locator('#library-tray')).toContainText('My Backgrounds');
});

test('Cancel leaves the page as it was', async ({ page }) => {
  const dialog = await choose(page, 'image');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(objects(page)).toHaveCount(0);
});
