import { test, expect } from '@playwright/test';

const dialog = page => page.locator('dialog[open]');
async function start(page) {
  await page.addInitScript(() => {
    window.printed = [];
    window.print = () => {
      // A tablet keeps its sheets until it hears that printing is over.
      setTimeout(() => window.dispatchEvent(new Event('afterprint')));
      window.printed.push([...document.querySelectorAll('#print-slides .print-page')].map(sheet => {
        const image = sheet.querySelector('img'), canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0);
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
        let ink = 0;
        for (let i = 0; i < data.length; i += 4) if (data[i] < 128) ink++;
        return { own: sheet.classList.contains('own-size'), ink: ink > 50 };
      }));
    };
  });
  await page.goto('/');
  await expect(page.locator('#tray-buttons button').first()).toBeAttached();
  // A line in the top left corner only.
  const box = await page.locator('#paper-canvas').boundingBox();
  await page.mouse.move(box.x + 40, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 160, box.y + 90, { steps: 5 });
  await page.mouse.up();
}
async function print(page, ...choices) {
  await page.locator('#hit-layer [data-action="print"]').click();
  for (const choice of choices) await dialog(page).getByLabel(choice).click();
  await dialog(page).getByRole('button', { name: 'Print', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.printed.length)).toBeGreaterThan(0);
  await expect(page.locator('#print-slides')).toHaveCount(0);
  return page.evaluate(() => window.printed.pop());
}

test('Print asks how, and prints one page to fit', async ({ page }) => {
  await start(page);
  await page.locator('#hit-layer [data-action="print"]').click();
  await expect(dialog(page).getByLabel('Full Page')).toBeChecked();
  await expect(dialog(page).getByLabel('3 x 3 Pages')).toBeDisabled();
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  expect(await page.evaluate(() => window.printed)).toEqual([]);
  expect(await print(page)).toEqual([{ own: false, ink: true }]);
  expect(await print(page, 'Fit to page')).toEqual([{ own: true, ink: true }]);
});

test('a poster goes across its sheets, and Reverse print mirrors it', async ({ page }) => {
  await start(page);
  expect((await print(page, 'Poster')).map(sheet => sheet.ink)).toEqual([true, false, false, false]);
  expect((await print(page, 'Poster', '3 x 3 Pages', 'Reverse print')).map(sheet => sheet.ink))
    .toEqual([false, false, true, false, false, false, false, false, false]);
});
