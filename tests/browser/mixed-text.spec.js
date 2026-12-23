import { test, expect } from '@playwright/test';

const click = (page, action) => page.locator(`[data-action="${action}"]`).last().evaluate(node => node.click());
const editor = page => page.locator('.object-text').last();
const spans = page => editor(page).locator('[data-run]').evaluateAll(nodes => nodes.map(node => {
  const { fontWeight, color, fontSize } = getComputedStyle(node);
  return { text: node.textContent, bold: fontWeight === '700', color, size: parseFloat(fontSize) };
}));
async function start(page, words) {
  await page.goto('/'); await click(page, 'tray:text');
  await page.locator('#paper-canvas').click({ position: { x: 150, y: 140 } });
  await expect(editor(page)).toBeFocused();
  if (words) await page.keyboard.type(words);
}
async function choose(page, from, to) {
  await page.keyboard.press('Control+Home');
  for (let index = 0; index < from; index++) await page.keyboard.press('ArrowRight');
  for (let index = from; index < to; index++) await page.keyboard.press('Shift+ArrowRight');
}

test('styles only the chosen letters, and undoes it', async ({ page }) => {
  await start(page, 'one two three');
  await choose(page, 4, 7);
  await page.locator('#tray-buttons [data-action="bold"]').click();
  expect((await spans(page)).map(({ text, bold }) => [text, bold])).toEqual([['one ', false], ['two', true], [' three', false]]);
  await expect(editor(page)).toBeFocused();
  expect(await page.evaluate(() => String(getSelection()))).toBe('two');
  await click(page, 'undo');
  await expect(editor(page).locator('[data-run]')).toHaveCount(0);
  await expect(editor(page)).toHaveText('one two three');
  await click(page, 'redo');
  expect((await spans(page))[1]).toMatchObject({ text: 'two', bold: true });
});

test('a style chosen at the caret waits for the next letters, unless the caret moves', async ({ page }) => {
  await start(page, 'ab');
  await page.locator('#tray-buttons [data-action="bold"]').click();
  await expect(editor(page).locator('[data-run]')).toHaveCount(0);
  await page.keyboard.type('cd');
  expect((await spans(page)).map(({ text, bold }) => [text, bold])).toEqual([['ab', false], ['cd', true]]);
  await page.locator('#tray-buttons [data-action="bold"]').click();
  // The browser reports a moved caret a moment later.
  for (const key of ['ArrowLeft', 'ArrowRight']) { await page.keyboard.press(key); await page.waitForTimeout(100); }
  await page.keyboard.type('e');
  expect((await spans(page)).map(({ text, bold }) => [text, bold])).toEqual([['ab', false], ['cde', true]]);
});

test('colors the chosen letters from the swatch without losing them', async ({ page }) => {
  await start(page, 'red blue');
  await choose(page, 0, 3);
  await page.locator('#color-button').click();
  await expect(page.locator('#palette')).toBeVisible();
  await expect(page.locator('#palette')).toHaveAttribute('data-phase', /open|fallback/);
  await expect(editor(page)).toBeFocused();
  expect(await page.evaluate(() => String(getSelection()))).toBe('red');
  const box = await page.locator('#palette').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(editor(page).locator('[data-run]')).toHaveCount(2);
  const [first, second] = await spans(page);
  expect(first.text).toBe('red');
  expect(first.color).not.toBe(second.color);
});

test('an empty box waits while its font is chosen, and takes it whole', async ({ page }) => {
  await start(page);
  await page.locator('#font').focus();
  await page.locator('#font').selectOption('serif');
  await expect(page.locator('.object-text')).toHaveCount(1);
  await expect(editor(page)).toHaveCSS('font-family', 'serif');
  await editor(page).click();
  await page.keyboard.type('Hi');
  await expect(editor(page)).toHaveCSS('font-family', 'serif');
  await click(page, 'undo');
  await expect(page.locator('.object-text')).toHaveCount(0);
});

test('an empty box left alone goes away without a trace', async ({ page }) => {
  await start(page);
  await page.locator('#tray-buttons [data-action="bold"]').click();
  await expect(page.locator('.object-text')).toHaveCount(1);
  await click(page, 'tray:grab');
  await expect(page.locator('[data-object]')).toHaveCount(0);
  await expect(page.locator('#hit-layer [data-action="undo"], [data-action="undo"]').first()).toBeAttached();
  await click(page, 'undo');
  await expect(page.locator('[data-object]')).toHaveCount(0);
});

test('mixed letters are drawn on the page where they were shown', async ({ page }) => {
  await start(page, 'small BIG small again and more words to wrap');
  await choose(page, 6, 9);
  await page.locator('#font-size').selectText();
  await page.locator('#font-size').fill('72');
  await page.locator('#font-size').press('Tab');
  await expect(editor(page).locator('[data-run]')).toHaveCount(3);
  // Where the ink is, on screen and once flattened into the picture.
  const node = page.locator('[data-object]').last();
  const shown = await page.evaluate(() => {
    const editor = document.querySelector('.object-text'), canvas = document.querySelector('#paper-canvas');
    const scale = canvas.width / canvas.getBoundingClientRect().width, origin = canvas.getBoundingClientRect();
    return [...editor.querySelectorAll('[data-run]')].flatMap(run => [...run.getClientRects()].map(rect => ({
      left: (rect.left - origin.left) * scale, top: (rect.top - origin.top) * scale, right: (rect.right - origin.left) * scale, bottom: (rect.bottom - origin.top) * scale })));
  });
  await click(page, 'tray:grab');
  await click(page, 'flatten:text');
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(node).toHaveCount(0);
  const ink = await page.evaluate(() => {
    const canvas = document.querySelector('#paper-canvas'), { data, width, height } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    let left = width, top = height, right = 0, bottom = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 128 && data[(y * width + x) * 4] < 128) {
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    return { left, top, right, bottom };
  });
  const box = { left: Math.min(...shown.map(rect => rect.left)), top: Math.min(...shown.map(rect => rect.top)), right: Math.max(...shown.map(rect => rect.right)), bottom: Math.max(...shown.map(rect => rect.bottom)) };
  expect(ink.left).toBeGreaterThanOrEqual(box.left - 2);
  expect(ink.top).toBeGreaterThanOrEqual(box.top - 2);
  expect(ink.right).toBeLessThanOrEqual(box.right + 2);
  expect(ink.bottom).toBeLessThanOrEqual(box.bottom + 2);
  expect(box.bottom - ink.bottom).toBeLessThan(20);
});
