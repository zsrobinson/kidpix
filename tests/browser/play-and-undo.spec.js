import { test, expect } from '@playwright/test';

const control = (page, action) => page.locator(`#hit-layer [data-action="${action}"]`);
async function start(page) {
  await page.goto('/');
  await expect(page.locator('#tray-buttons button').first()).toBeAttached();
}

test('Play turns into the Stop button while the picture plays', async ({ page }) => {
  await start(page);
  const play = control(page, 'play');
  await play.click();
  await expect(play).toHaveAttribute('aria-label', 'Stop Picture');
  await expect(play).toHaveCSS('background-image', /1045-0\.png/);
  await play.click();
  await expect(play).toHaveAttribute('aria-label', 'Play Picture');
  await expect(play).toHaveCSS('background-image', 'none');
});

test('words being typed can be undone from the button', async ({ page }) => {
  await start(page);
  await control(page, 'tray:text').click();
  await page.locator('#paper-canvas').click({ position: { x: 200, y: 200 } });
  await expect(control(page, 'undo')).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.type('Hi');
  await expect(control(page, 'undo')).toHaveAttribute('aria-disabled', 'false');
  await control(page, 'undo').click();
  await expect(page.locator('.object-text')).toHaveCount(0);
});

test('a resized object stretches, and stays in hand through Undo and Redo', async ({ page }) => {
  await start(page);
  await control(page, 'tray:media').click();
  await page.locator('[data-action="library-tab:movies"]').click();
  await page.locator('#library-tray [data-asset]').first().dblclick();
  const frame = page.locator('#object-frame'), corner = frame.locator('[data-object-control="corner:se"]');
  await expect(corner).toBeVisible();
  const media = page.locator('.scene-object > *').first();
  const before = await page.locator('.scene-object').boundingBox(), from = await corner.boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 60, from.y + 150, { steps: 6 });
  await page.mouse.up();
  const after = await page.locator('.scene-object').boundingBox();
  expect(after.height / after.width).toBeGreaterThan(before.height / before.width + .1);
  await expect(media).toHaveCSS('object-fit', 'fill');
  await page.keyboard.press('Control+z');
  await expect(corner).toBeVisible();
  expect((await page.locator('.scene-object').boundingBox()).width).toBeCloseTo(before.width, 0);
  await page.keyboard.press('Control+Shift+z');
  await expect(corner).toBeVisible();
  expect((await page.locator('.scene-object').boundingBox()).width).toBeCloseTo(after.width, 0);
});
