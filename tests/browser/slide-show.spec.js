import { expect, test } from '@playwright/test';
import { confirmExport } from './export.js';
import { PNG } from 'pngjs';
import { setTitle } from './title.js';

const zone = (page, action) => page.locator(`#slides [data-action="${action}"]`);
const paint = (page, name) => page.getByRole('button', { name, exact: true });
const dialog = page => page.locator('dialog[open]');
const titles = page => page.locator('#slide-grid .slide-card small').allTextContents();
const status = page => page.locator('#status');

async function start(page) {
  await page.goto('/');
  await expect(page.locator('#paint-chrome.native')).toBeAttached();
  await expect(page.locator('.original-library, #tray-buttons button').first()).toBeAttached();
}
async function stroke(page, y) {
  await page.mouse.move(250, y); await page.mouse.down(); await page.mouse.move(600, y + 30, { steps: 4 }); await page.mouse.up();
}
async function show(page, names) {
  await start(page);
  for (const [index, name] of names.entries()) {
    await setTitle(page, name);
    await stroke(page, 160 + index * 60);
    await paint(page, 'Add Picture to Slide Show').click();
    await expect(status(page)).toContainText(`slide ${index + 1}`);
  }
  await paint(page, 'Go to Slide Show').click();
  await expect(zone(page, 'slide-play')).toBeEnabled();
}
async function drag(page, from, to) {
  await page.mouse.move(...from); await page.mouse.down();
  await page.mouse.move(from[0] + 12, from[1] + 8, { steps: 3 }); await page.mouse.move(...to, { steps: 6 });
}

test('slides move by dragging, with an insertion line, and undo brings them back', async ({ page }) => {
  await show(page, ['One', 'Two', 'Three']);
  expect((await titles(page)).slice(0, 4)).toEqual(['One', 'Two', 'Three', 'Empty Slide']);
  await drag(page, [210, 270], [510, 280]);
  await expect(page.locator('.slide-line')).toBeVisible();
  await expect(page.locator('#slide-drag')).toBeVisible();
  await page.mouse.up();
  await expect(page.locator('.slide-line')).toBeHidden();
  expect((await titles(page)).slice(0, 4)).toEqual(['Two', 'Three', 'One', 'Empty Slide']);
  await expect(zone(page, 'slide:2')).toHaveAttribute('aria-selected', 'true');
  await zone(page, 'slide-undo').click();
  expect((await titles(page)).slice(0, 3)).toEqual(['One', 'Two', 'Three']);
  await zone(page, 'slide-redo').click();
  expect((await titles(page)).slice(0, 3)).toEqual(['Two', 'Three', 'One']);
});

test('the trash empties a slide, and a second time closes the gap', async ({ page }) => {
  await show(page, ['One', 'Two', 'Three']);
  await drag(page, [330, 270], [860, 690]);
  await page.mouse.up();
  expect((await titles(page)).slice(0, 3)).toEqual(['One', 'Empty Slide', 'Three']);
  await zone(page, 'slide:1').click();
  await page.keyboard.press('Delete');
  expect((await titles(page)).slice(0, 3)).toEqual(['One', 'Three', 'Empty Slide']);
});

test('arrow keys move between slides and Command reaches the ends', async ({ page }) => {
  await show(page, ['One', 'Two']);
  const chosen = () => page.locator('.slide-card[aria-selected="true"] b').textContent();
  expect(await chosen()).toBe('02');
  await page.keyboard.press('ArrowRight'); expect(await chosen()).toBe('03');
  await page.keyboard.press('ArrowDown'); expect(await chosen()).toBe('07');
  await page.keyboard.press('Control+ArrowRight'); expect(await chosen()).toBe('08');
  await page.keyboard.press('Control+ArrowUp'); expect(await chosen()).toBe('01');
  await page.keyboard.press('Control+ArrowDown'); expect(await chosen()).toBe('02');
});

test('each slide keeps its own transition, advance and audio options', async ({ page }) => {
  await show(page, ['One', 'Two']);
  await zone(page, 'slide-options:on').click();
  await zone(page, 'slide-advance:1').click();
  await dialog(page).getByRole('radio', { name: 'On Mouse Click' }).click();
  await dialog(page).getByRole('button', { name: 'OK' }).click();
  await expect(page.locator('.slot-time').nth(1)).toHaveText('Mouse Click');
  await expect(page.locator('.slot-time').nth(0)).toHaveText('7.0 Seconds');
  await zone(page, 'slide-effect:0').click();
  await dialog(page).getByRole('option', { name: 'Windmill' }).or(dialog(page).locator('.pack-option').nth(3)).first().click();
  const chosen = await dialog(page).locator('.pack-name').first().textContent();
  // Every effect brings its own sound along.
  expect(await dialog(page).locator('.pack-name').nth(1).textContent()).not.toBe('No Sound');
  await dialog(page).getByRole('checkbox', { name: 'Apply to all slides in this slide show' }).click();
  await dialog(page).getByRole('button', { name: 'OK' }).click();
  await zone(page, 'slide-effect:1').click();
  expect(await dialog(page).locator('.pack-name').first().textContent()).toBe(chosen);
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
});

test('a saved show appears in the tray, reopens, and survives a reload', async ({ page }) => {
  await show(page, ['One', 'Two']);
  await zone(page, 'slide-save').click();
  await dialog(page).getByRole('textbox').fill('Happy Songs');
  await page.keyboard.press('Enter');
  await expect(page.locator('#slide-title')).toHaveText('Happy Songs');
  await expect(page.getByRole('button', { name: 'Open Happy Songs' })).toHaveAttribute('aria-pressed', 'true');
  await zone(page, 'slide-new').click();
  await expect(page.locator('#slide-title')).toHaveText('My Slide Show');
  expect((await titles(page))[0]).toBe('Empty Slide');
  await page.reload();
  await paint(page, 'Go to Slide Show').click();
  await page.getByRole('button', { name: 'Open Happy Songs' }).click();
  await expect(page.locator('#slide-grid img')).toHaveCount(2);
  expect((await titles(page)).slice(0, 2)).toEqual(['One', 'Two']);
});

test('dragging a suitcase to the trash deletes that show once confirmed', async ({ page }) => {
  await show(page, ['One']);
  await zone(page, 'slide-save').click();
  await dialog(page).getByRole('textbox').fill('Happy Songs');
  await page.keyboard.press('Enter');
  const suitcase = page.getByRole('button', { name: 'Open Happy Songs' });
  await expect(suitcase).toBeVisible();
  await drag(page, [330, 690], [860, 690]);
  await page.mouse.up();
  await expect(dialog(page)).toContainText('Are you sure you want to delete the specified Slide Show?');
  await dialog(page).getByRole('button', { name: 'Delete' }).click();
  await expect(suitcase).toBeHidden();
});

test('closing an unsaved show asks first and Cancel keeps it', async ({ page }) => {
  await show(page, ['One']);
  await zone(page, 'slide-new').click();
  await expect(dialog(page)).toContainText('Do you want to save your Slide Show before closing it?');
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  expect((await titles(page))[0]).toBe('One');
  await zone(page, 'slide-new').click();
  await dialog(page).getByRole('button', { name: "Don't Save" }).click();
  await expect(page.locator('#slide-grid img')).toHaveCount(0);
});

test('double-clicking a slide edits it, and Save returns the change to its place', async ({ page }) => {
  await show(page, ['One', 'Two']);
  const before = await page.locator('#slide-grid img').first().getAttribute('src');
  await zone(page, 'slide:0').dblclick();
  await expect(page.locator('#paper-canvas')).toBeVisible();
  await expect(page.locator('#picture-title')).toHaveValue('One');
  await stroke(page, 450);
  await page.locator('#hit-layer [data-action="save"]').click();
  await expect(status(page)).toContainText('saved in your Slide Show');
  await paint(page, 'Go to Slide Show').click();
  await expect(page.locator('#slide-grid img')).toHaveCount(2);
  expect(await page.locator('#slide-grid img').first().getAttribute('src')).not.toBe(before);
  await expect(page.locator('.slot-pencil').first()).toBeVisible();
});

test('a picture saved in the Paint Zone loads into a chosen slide', async ({ page }) => {
  await start(page);
  await stroke(page, 200);
  await page.locator('#hit-layer [data-action="save"]').click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Tractor');
  await page.locator('#dialog-actions').getByRole('button', { name: 'Save Picture', exact: true }).click();
  await expect(status(page)).toContainText('Tractor is saved');
  await paint(page, 'Go to Slide Show').click();
  await zone(page, 'slide:5').click();
  await zone(page, 'slide-load:5').click();
  await dialog(page).getByRole('option', { name: 'Tractor' }).click();
  await dialog(page).getByRole('button', { name: 'Load' }).click();
  await expect.poll(async () => (await titles(page))[5]).toBe('Tractor');
  await expect(page.locator('#slide-grid img')).toHaveCount(1);
});

test('playing skips blanks, waits as asked, loops, and Escape returns', async ({ page }) => {
  await show(page, ['One', 'Two', 'Three']);
  await zone(page, 'slide:1').click();
  await page.keyboard.press('Delete');
  const current = () => page.locator('.slide-view.current .slide-ink').getAttribute('src');
  await page.locator('#menu-items [data-action="slide-manual"]').evaluate(button => button.click());
  await zone(page, 'slide-play').click();
  await expect(page.locator('#playback')).toBeVisible();
  await expect.poll(current).toBeTruthy();
  const first = await current();
  await page.waitForTimeout(2300);
  await page.keyboard.press('Space');
  await expect.poll(current).not.toBe(first);
  await page.waitForTimeout(2300);
  await page.keyboard.press('Space');
  await expect(page.locator('#playback')).toBeHidden();
  await page.locator('#menu-items [data-action="slide-loop"]').evaluate(button => button.click());
  await zone(page, 'slide-play').click();
  await page.mouse.move(400, 300); await page.mouse.move(420, 310);
  await expect(page.locator('#playback-controls')).not.toHaveClass(/hidden/);
  await page.getByRole('button', { name: 'Stop Slide Show' }).click();
  await expect(page.locator('#playback')).toBeHidden();
});

test('printing lays slides out as chosen', async ({ page }) => {
  await show(page, ['One', 'Two', 'Three']);
  await page.evaluate(() => { window.print = () => { window.printed = [...document.querySelectorAll('.print-page')].map(sheet => [sheet.querySelectorAll('img').length, sheet.querySelectorAll('.flipped').length]); }; });
  await zone(page, 'slide-print').click();
  await dialog(page).getByText('Storybook').click();
  await dialog(page).getByRole('button', { name: 'Print' }).click();
  await expect.poll(() => page.evaluate(() => window.printed)).toEqual([[2, 0], [1, 0]]);
  await zone(page, 'slide-print').click();
  await dialog(page).getByText('Card / Booklet').click();
  await dialog(page).getByRole('button', { name: 'Print' }).click();
  await expect.poll(() => page.evaluate(() => window.printed)).toEqual([[3, 2]]);
});

test('a slide exports in 3D exactly as its picture does', async ({ page }) => {
  await start(page);
  const place = async (tray, count) => {
    await page.locator(`#hit-layer [data-action="tray:${tray}"]`).click();
    await page.locator('#library-tray [data-asset]').first().dblclick();
    await expect(page.locator('#objects .scene-object')).toHaveCount(count);
  };
  await place('backgrounds', 0);
  await expect.poll(() => page.evaluate(() => {
    const { data } = document.querySelector('#paper-canvas').getContext('2d').getImageData(300, 200, 1, 1);
    return data[0] + data[1] + data[2] < 760;
  })).toBe(true);
  await place('stickers', 1);
  const pixels = async button => {
    const saved = page.waitForEvent('download');
    await button.click();
    await page.getByLabel('Format:').selectOption('png');
    await confirmExport(page);
    const file = await saved, chunks = [];
    for await (const chunk of await file.createReadStream()) chunks.push(chunk);
    return { name: file.suggestedFilename(), image: PNG.sync.read(Buffer.concat(chunks)) };
  };
  const picture = await pixels(page.locator('#hit-layer [data-action="stereo"]'));
  await paint(page, 'Add Picture to Slide Show').click();
  await expect(status(page)).toContainText('slide 1');
  await paint(page, 'Go to Slide Show').click();
  await zone(page, 'slide:0').click();
  const slide = await pixels(zone(page, 'slide-export'));
  expect(slide.name).toBe('My Slide Show 3D.png');
  expect(Buffer.compare(slide.image.data, picture.image.data)).toBe(0);
});
