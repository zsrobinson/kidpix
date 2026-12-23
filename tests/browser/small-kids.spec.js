import { expect, test } from '@playwright/test';

const command = (page, action) => page.locator(`#menu-items [data-action="${action}"]`).evaluate(node => node.click());
const inked = (page, x, y) => page.locator('#paper-canvas').evaluate((canvas, [left, top]) => {
  const { data } = canvas.getContext('2d').getImageData(left - 24, top - 24, 48, 48), found = new Set();
  for (let at = 0; at < data.length; at += 4) if (data[at + 3] > 250) found.add([...data.slice(at, at + 3)].join());
  return found.has('255,44,0') ? 'red' : found.has('0,104,255') ? 'blue' : found.has('0,0,0') ? 'black' : 'none';
}, [x - 164, y - 67]);

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#paper-canvas')).toHaveAttribute('data-paint-ready', 'ready');
});

test('Small Kids Mode stamps named letters in the clipboard colors', async ({ page }) => {
  const names = [];
  page.on('request', request => { if (/packs\/names\//.test(request.url())) names.push(request.url().match(/(\d+)\.mp3/)[1]); });
  await command(page, 'small-kids');
  await expect(page.locator('#clipboard')).toBeVisible();
  await expect(page.locator('#color-button')).toBeHidden();
  await page.getByRole('button', { name: 'Text Tools', exact: true }).click();
  await expect(page.getByRole('button', { name: 'A', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // No waiting between choosing and tapping: the letter is stamped at once.
  await page.getByRole('button', { name: 'Blue', exact: true }).click();
  await page.getByRole('button', { name: 'E', exact: true }).click();
  await page.mouse.click(400, 250);
  await page.getByRole('button', { name: 'Red', exact: true }).click();
  await page.mouse.click(500, 250);
  expect(await inked(page, 400, 250)).toBe('blue');
  expect(await inked(page, 500, 250)).toBe('red');
  await expect.poll(() => names).toEqual(expect.arrayContaining(['22000', '22004']));
  await expect(page.locator('#objects [data-object]')).toHaveCount(0);
});

test('Small Kids Mode shuts what children could get lost in, and gives it back', async ({ page }) => {
  await command(page, 'small-kids');
  await expect(page.locator('#hit-layer [data-action="print"]')).toBeDisabled();
  await expect(page.locator('#hit-layer [data-action="slideshow"]')).toBeDisabled();
  await expect(page.locator('#menu-items [data-action="open"]')).toBeDisabled();
  await expect(page.locator('#menu-items [data-action="small-kids"]')).toHaveText('Turn Small Kids Mode Off');
  await page.mouse.move(300, 250); await page.mouse.down(); await page.mouse.move(400, 300); await page.mouse.up();
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toHaveAttribute('aria-disabled', 'true');

  await page.reload();
  await expect(page.locator('#clipboard')).toBeVisible();
  await page.getByRole('button', { name: 'Text Tools', exact: true }).click();
  await expect(page.getByRole('button', { name: 'A', exact: true })).toBeVisible();

  await command(page, 'small-kids');
  await expect(page.locator('#clipboard')).toBeHidden();
  await expect(page.locator('#color-button')).toBeVisible();
  await expect(page.locator('#hit-layer [data-action="print"]')).toBeEnabled();
  await expect(page.locator('#hit-layer [data-action="slideshow"]')).toBeEnabled();
  await expect(page.locator('#menu-items [data-action="open"]')).toBeEnabled();
  await expect(page.getByRole('button', { name: 'A', exact: true })).toHaveCount(0);
  await page.mouse.click(400, 250);
  await expect(page.locator('#objects [data-object]').first()).toBeAttached();
});

test('the Undo Guy still takes things back, by face or by keyboard', async ({ page }) => {
  await command(page, 'small-kids');
  await page.getByRole('button', { name: 'Text Tools', exact: true }).click();
  await expect(page.getByRole('button', { name: 'A', exact: true })).toBeVisible();
  await page.mouse.click(400, 250);
  expect(await inked(page, 400, 250)).toBe('black');
  await page.keyboard.press('Control+z');
  await expect.poll(() => inked(page, 400, 250)).toBe('none');
});
