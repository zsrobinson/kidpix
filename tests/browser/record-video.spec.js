import { test, expect } from '@playwright/test';

test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });
test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium offers a pretend camera');

const open = async page => {
  await page.goto('/');
  await expect(page.locator('#paint-chrome')).toHaveClass(/native/);
  await page.locator('[data-action="tray:media"]').first().click();
  await page.locator('[data-action="library-tab:movies"]').first().click();
  await page.locator('#library-tray [data-action="record-video"]').click();
};

test('a video counts down, records until Space, plays and goes onto the picture small and low on the left', async ({ page }) => {
  await open(page);
  const dialog = page.getByRole('dialog', { name: 'Record Video' });
  const record = dialog.getByRole('button', { name: 'Record' }), play = dialog.getByRole('button', { name: 'Play' }), add = dialog.getByRole('button', { name: 'Add to Picture' });
  await expect(record).toBeEnabled();
  await expect(play).toBeDisabled();
  await expect(add).toBeDisabled();
  const guideline = dialog.locator('.video-guideline');
  await expect(guideline).toBeVisible();
  await dialog.getByText('Show costume frame guideline').click();
  await expect(guideline).toBeHidden();
  await record.click();
  await expect(dialog.locator('.video-count .now')).toHaveText('3');
  await expect(record).toBeDisabled();
  await expect(record).toHaveAttribute('aria-pressed', 'true', { timeout: 8000 });
  await expect(dialog.locator('.video-time')).toHaveText('00:00:01');
  await page.keyboard.press(' ');
  await expect(add).toBeEnabled();
  await play.click();
  await expect(play).toHaveAttribute('aria-pressed', 'true');
  await add.click();
  const movie = page.locator('#objects .scene-object');
  await expect(movie).toHaveCount(1);
  const page0 = await page.locator('#paper-canvas').boundingBox(), box = await movie.boundingBox();
  expect(box.width).toBeLessThanOrEqual(321);
  expect(box.x + box.width / 2 - page0.x).toBeCloseTo(230, -1);
  expect(box.y + box.height / 2 - page0.y).toBeCloseTo(369, -1);
});

test('cancelling in the middle turns the camera off and adds nothing', async ({ page }) => {
  await page.addInitScript(() => {
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async options => { window.camera = await real(options); return window.camera; };
  });
  await open(page);
  const dialog = page.getByRole('dialog', { name: 'Record Video' });
  await dialog.getByRole('button', { name: 'Record' }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(() => window.camera.getTracks().every(track => track.readyState === 'ended'))).toBe(true);
  await page.waitForTimeout(3500);
  await expect(page.locator('#objects .scene-object')).toHaveCount(0);
});
