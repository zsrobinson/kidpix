import { test, expect } from '@playwright/test';
import { setTitle } from './title.js';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const ink = page => page.locator('#paper-canvas').evaluate(canvas => canvas.toDataURL());
const title = page => page.getByRole('textbox', { name: 'Picture title', exact: true });
const text = page => page.getByLabel('Picture text', { exact: true });

test.beforeEach(async ({ page }) => {
  page.failures = [];
  page.on('pageerror', error => page.failures.push(error.stack || error.message));
  await open(page);
});
test.afterEach(async ({ page }) => { expect(page.failures).toEqual([]); });

async function open(page) {
  await page.goto('/');
  await expect(page.locator('#paint-chrome')).toHaveClass(/native/);
  await expect(page.locator('#paper-canvas')).toHaveAttribute('data-paint-ready', 'ready');
}
async function stroke(page, y = 100) {
  const box = await page.locator('#paper-canvas').boundingBox();
  await page.mouse.move(box.x + 80, box.y + y);
  await page.mouse.down();
  await page.mouse.move(box.x + 260, box.y + y + 40, { steps: 5 });
  await page.mouse.up();
}
const saved = page => page.evaluate(() => new Promise((resolve, reject) => {
  const request = indexedDB.open('kidpix', 1);
  request.onupgradeneeded = () => request.transaction.abort();
  request.onerror = () => resolve(null);
  request.onsuccess = () => {
    const read = request.result.transaction('documents').objectStore('documents').get('picture');
    read.onsuccess = () => { request.result.close(); resolve(read.result ? { title: read.result.title, objects: read.result.objects.length } : null); };
    read.onerror = () => reject(read.error);
  };
}));

test('a drawing, its words and its title come back after a reload', async ({ page }) => {
  const blank = await ink(page);
  await stroke(page);
  const drawn = await ink(page);
  expect(drawn).not.toBe(blank);
  await button(page, 'Text Tools').click();
  const box = await page.locator('#paper-canvas').boundingBox();
  await page.mouse.click(box.x + 200, box.y + 300);
  await text(page).fill('Still here');
  await setTitle(page, 'Rocket');
  await expect.poll(() => saved(page)).toEqual({ title: 'Rocket', objects: 1 });
  await page.waitForTimeout(1000);
  await open(page);
  await expect(title(page)).toHaveValue('Rocket');
  await expect(page.locator('#objects .scene-object')).toHaveText('Still here');
  expect(await ink(page), 'Every restored pixel matches').toBe(drawn);
});

test('leaving straight after a stroke still keeps it', async ({ page }) => {
  await stroke(page);
  const drawn = await ink(page);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')));
  await expect.poll(() => saved(page)).not.toBeNull();
  await open(page);
  await expect.poll(() => ink(page)).toBe(drawn);
});

test('undo is saved as the picture now looks', async ({ page }) => {
  const blank = await ink(page);
  await stroke(page);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => ink(page)).toBe(blank);
  await setTitle(page, 'Undone');
  await expect.poll(() => saved(page)).toEqual({ title: 'Undone', objects: 0 });
  await open(page);
  await expect(title(page)).toHaveValue('Undone');
  expect(await ink(page)).toBe(blank);
});
