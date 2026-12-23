import { test, expect } from '@playwright/test';
import { PNG } from 'pngjs';
import { readFileSync } from 'node:fs';

const hose = page => page.locator('.firehose-hose');
const tank = page => page.getByRole('button', { name: 'Firehose Screen Eraser', exact: true });
const ink = page => page.locator('#paper-canvas').evaluate(canvas => canvas.toDataURL());
const art = pose => PNG.sync.read(readFileSync(`public/original/ui/big-eraser/firehose-${pose + 1}.png`));

test.beforeEach(async ({ page }) => {
  page.failures = [];
  page.on('pageerror', error => page.failures.push(error.stack || error.message));
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await page.goto('/');
  await expect(page.locator('#paint-chrome')).toHaveClass(/native/);
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'));
  await page.waitForLoadState('networkidle');
  const box = await page.locator('#paper-canvas').boundingBox();
  await page.mouse.move(box.x + 80, box.y + 80);
  await page.mouse.down();
  await page.mouse.move(box.x + 500, box.y + 300, { steps: 4 });
  await page.mouse.up();
});
test.afterEach(async ({ page }) => { expect(page.failures).toEqual([]); });

// Every opaque source pixel of the pose must be on screen at its place.
async function expectPose(page, pose) {
  await expect(hose(page)).toHaveAttribute('data-pose', String(pose));
  const shot = PNG.sync.read(await page.locator('#studio').screenshot()), source = art(pose);
  expect([shot.width, shot.height]).toEqual([1024, 768]);
  let opaque = 0, wrong = 0;
  for (let y = 0; y < source.height; y++) for (let x = 0; x < source.width; x++) {
    const from = (y * source.width + x) * 4, to = ((y + 67) * 1024 + x + 554) * 4;
    if (source.data[from + 3] !== 255) continue;
    opaque++;
    if ([0, 1, 2].some(channel => Math.abs(source.data[from + channel] - shot.data[to + channel]) > 2)) wrong++;
  }
  expect(opaque).toBeGreaterThan(5000);
  expect(wrong, `pose ${pose} drawn over the studio`).toBe(0);
}

test('the hose sprays through its source poses and hands the tank back when the page is clean', async ({ page }) => {
  await tank(page).click();
  await expect(hose(page)).toHaveCount(1);
  await expectPose(page, 0);
  await page.clock.runFor(420);
  await expectPose(page, 4);
  await page.clock.runFor(700);
  await expectPose(page, 10);
  await page.clock.runFor(1500);
  await expect(hose(page)).toHaveCount(0);
  await expect(page.locator('#surface')).not.toHaveAttribute('aria-busy', 'true');
  expect(await page.locator('#native-buttons .native-sprite').evaluateAll(nodes => nodes.filter(node => node.style.visibility === 'hidden').length)).toBe(0);
});

test('Escape stops the hose at once and keeps the drawing', async ({ page }) => {
  const before = await ink(page);
  await tank(page).click();
  await expect(hose(page)).toHaveCount(1);
  await page.clock.runFor(420);
  await page.keyboard.press('Escape');
  await expect(hose(page)).toHaveCount(0);
  expect(await ink(page)).toBe(before);
  // A later press starts from the first pose again.
  await tank(page).click();
  await expect(hose(page)).toHaveAttribute('data-pose', '0');
});
