import { test, expect } from '@playwright/test';

test('Video Frames puts the chosen frame round the movie, and the trash can takes the movie away', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#paint-chrome')).toHaveClass(/native/);
  await page.locator('[data-action="tray:media"]').first().click();
  await page.locator('[data-action="library-tab:movies"]').first().click();
  await page.locator('#library-tray [data-asset]').first().dblclick();
  const movie = page.locator('#objects .scene-object');
  await expect(movie).toHaveCount(1);
  const before = await movie.boundingBox();
  await page.locator('#library-tray [data-action="movie-frame"]').click();
  const dialog = page.getByRole('dialog', { name: 'Video Frames' });
  await expect(dialog.getByRole('tab')).toHaveText(['Adventure', 'Everyday', 'Fantasy']);
  await expect(dialog.getByRole('button', { name: 'Add' })).toBeDisabled();
  await dialog.getByRole('tab', { name: 'Everyday' }).click();
  await expect(dialog.getByRole('option')).toHaveCount(5);
  await dialog.getByRole('option', { name: 'Kid Pix TV' }).click();
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect.poll(async () => (await movie.boundingBox())?.width ?? 0).toBeGreaterThan(before.width);
  await expect(movie).toHaveCount(1);
  await page.locator('#library-tray [data-action="delete-movie"]').click();
  await expect(movie).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(movie).toHaveCount(1);
});
