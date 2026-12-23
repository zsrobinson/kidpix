import { expect, test } from '@playwright/test';

const command = page => page.locator('#menu-items [data-action="make-sticker"]');
const make = page => command(page).evaluate(node => node.click());
const objects = page => page.locator('#objects [data-object]');
const box = node => node.evaluate(item => [item.style.left, item.style.top, item.style.width, item.style.height].map(parseFloat));
const colors = node => node.locator('img, canvas, video').first().evaluate(media => {
  const canvas = document.createElement('canvas');
  canvas.width = 534; canvas.height = 378;
  canvas.getContext('2d').drawImage(media, 0, 0, 534, 378);
  const { data } = canvas.getContext('2d').getImageData(0, 0, 534, 378);
  // Every 37th value, as it would look over black.
  return Array.from({ length: Math.floor(data.length / 37) }, (_, at) => Math.round(data[at * 37] * data[at * 37 | 3] / 255));
});

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#paper-canvas')).toHaveAttribute('data-paint-ready', 'ready');
  await expect(page.locator('#native-buttons img').first()).toBeAttached();
});

for (const [kind, tray, tab] of [['animation', 'toons'], ['movie', 'media', 'movies']]) {
  test(`Make Sticker keeps the frame a paused ${kind} is showing`, async ({ page }) => {
    await expect(command(page)).toBeDisabled();
    await page.locator(`#hit-layer [data-action="tray:${tray}"]`).click();
    if (tab) await page.locator(`[data-action="library-tab:${tab}"]`).first().click();
    await page.locator('#library-tray [data-asset]').first().dblclick();
    await expect(objects(page)).toHaveCount(1);
    await page.waitForTimeout(500);
    const pause = page.locator('[data-object-control="pause"]');
    await pause.click();
    await expect(pause).toBeHidden();
    // A press that moves nothing must leave the command on.
    await objects(page).first().click();
    await expect(command(page)).toBeEnabled();
    const at = await box(objects(page).first());
    await make(page);
    await expect(objects(page)).toHaveCount(2);
    const sticker = objects(page).nth(1);
    await expect(sticker).toHaveClass(/is-selected/);
    await expect(page.getByRole('button', { name: 'Grab Tools', exact: true })).toHaveAttribute('aria-pressed', 'true');
    const landed = await box(sticker);
    expect(landed[0]).toBeCloseTo(at[0] + 20, 0);
    expect(landed[1]).toBeCloseTo(at[1] + 20, 0);
    expect(landed.slice(2)).toEqual(at.slice(2));
    if (kind === 'animation') {
      const shown = await colors(objects(page).first()), kept = await colors(sticker);
      expect(kept.reduce((sum, value, index) => sum + Math.abs(value - shown[index]), 0) / kept.length).toBeLessThan(3);
    }
    // A sticker is one already.
    await expect(command(page)).toBeDisabled();
    await page.keyboard.press('ControlOrMeta+z');
    await expect(objects(page)).toHaveCount(1);
  });
}

test('Make Sticker turns a text box into a picture of its words', async ({ page }) => {
  await page.locator('#hit-layer [data-action="tray:text"]').click();
  await page.mouse.click(400, 250);
  await page.keyboard.type('Hello');
  await expect(command(page)).toBeEnabled();
  await make(page);
  await expect(objects(page)).toHaveCount(2);
  await expect(objects(page).nth(1).locator('img')).toHaveCount(1);
  expect((await colors(objects(page).nth(1))).some(value => value > 100)).toBe(true);
});
