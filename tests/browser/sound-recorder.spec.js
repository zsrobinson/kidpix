import { test, expect } from '@playwright/test';

const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const readout = page => page.locator('.recorder-time');

async function start(page, { refuse = false } = {}) {
  page.failures = [];
  page.on('pageerror', error => page.failures.push(error.message));
  await page.addInitScript(refuse => {
    const wave = Uint8Array.from(atob('UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA=='), letter => letter.charCodeAt(0));
    window.microphones = 0;
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => {
      if (refuse) throw new DOMException('no', 'NotAllowedError');
      window.microphones++;
      return { getTracks: () => [{ stop: () => { window.microphones--; } }] };
    } } });
    window.MediaRecorder = class {
      state = 'inactive'; mimeType = 'audio/wav';
      start() { this.state = 'recording'; }
      stop() { this.state = 'inactive'; setTimeout(() => { this.ondataavailable({ data: new Blob([wave], { type: 'audio/wav' }) }); this.onstop(); }, 30); }
    };
  }, refuse);
  await page.goto('/');
  await expect(page.locator('#paint-chrome')).toHaveClass(/native/);
  await page.locator('[data-action="tray:media"]').first().click();
  await press(page, 'Open Sound Recording tray');
  await expect(page.getByRole('button', { name: 'Record', exact: true })).toBeEnabled();
}
test.afterEach(async ({ page }) => expect(page.failures).toEqual([]));

test('a recording is counted down, named, opened in My Sounds and kept after a reload', async ({ page }) => {
  await start(page);
  const button = name => page.getByRole('button', { name, exact: true });
  for (const name of ['Stop', 'Play', 'Save']) await expect(button(name)).toBeDisabled();
  await expect(page.locator('#library-tray [data-asset]')).toHaveCount(0);
  await press(page, 'Record');
  await expect(readout(page)).toHaveText(/^(5:00|4:5\d) min left$/);
  await expect(button('Record')).toHaveAttribute('aria-pressed', 'true');
  await expect(button('Close Sound Recording tray')).toBeDisabled();
  await press(page, 'Stop');
  await expect(readout(page)).toHaveText('');
  await expect.poll(() => page.evaluate(() => window.microphones)).toBe(0);
  await press(page, 'Save');
  await page.getByRole('textbox', { name: 'Sound name' }).fill('Hello there');
  await page.keyboard.press('Enter');
  await expect(page.locator('#sound-recorder')).toBeHidden();
  const mine = page.locator('#library-tray [data-asset]');
  await expect(mine).toHaveCount(1);
  await expect(mine).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.original-library-name')).toHaveText('Hello there');
  await expect(page.locator('#category option:checked')).toHaveText('My Sounds');
  expect(await mine.locator('img').evaluate(image => image.decode().then(() => image.naturalWidth))).toBe(48);

  await page.reload();
  await page.locator('[data-action="tray:media"]').first().click();
  await page.locator('#category').selectOption({ label: 'My Sounds' });
  await expect(mine).toHaveCount(1);
  await press(page, 'Remove from My Sounds');
  await expect(page.locator('#dialog-body')).toContainText('delete the selected sound');
  await page.locator('#dialog-actions').getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('#category option', { hasText: 'My Sounds' })).toHaveCount(0);
});

test('leaving with a new sound asks first', async ({ page }) => {
  await start(page);
  await press(page, 'Record');
  await expect(readout(page)).not.toHaveText('');
  // Choosing another tool finishes the sound before asking about it.
  await page.locator('[data-action="tray:paint"]').first().click();
  const ask = page.getByText('Do you want to save your sound?');
  await expect(ask).toBeVisible();
  await press(page, 'Cancel');
  await expect(page.locator('#sound-recorder')).toBeVisible();
  await page.locator('[data-action="tray:paint"]').first().click();
  await expect(ask).toBeVisible();
  await press(page, "Don't Save");
  await expect(page.locator('#sound-recorder')).toBeHidden();
  await expect(page.locator('#library-tray')).toBeHidden();
  // With nothing recorded the tray simply closes.
  await page.locator('[data-action="tray:media"]').first().click();
  await press(page, 'Open Sound Recording tray');
  await press(page, 'Close Sound Recording tray');
  await expect(page.locator('#library-tray [data-asset]').first()).toBeVisible();
});

test('a refused microphone is explained and the tray stays usable', async ({ page }) => {
  await start(page, { refuse: true });
  await press(page, 'Record');
  await expect(page.locator('#dialog-body')).toContainText('cannot use a microphone');
  await press(page, 'OK');
  await expect(page.getByRole('button', { name: 'Record', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(readout(page)).toHaveText('');
});
