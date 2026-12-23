import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const press = (page, name) => page.locator('dialog[open]').getByRole('button', { name, exact: true }).click();
const run = (page, action) => page.locator(`[data-action="${action}"]`).last().evaluate(node => node.click());
const color = (page, name) => page.evaluate(fill => {
  const canvas = Object.assign(document.createElement('canvas'), { width: 720, height: 542 }), context = canvas.getContext('2d');
  context.fillStyle = fill; context.fillRect(0, 0, 720, 542);
  return canvas.toDataURL();
}, name);
async function start(page) {
  await page.goto('/');
  await expect(page.locator('#tray-buttons button').first()).toBeAttached();
}
async function exported(page) {
  const download = page.waitForEvent('download', { timeout: 40_000 });
  await press(page, 'Export');
  const file = await download;
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
}
// What a movie shows at some moments, and how long it lasts.
const watch = (page, bytes, type, times) => page.evaluate(async ([data, type, times]) => {
  const video = document.createElement('video');
  video.muted = true;
  video.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(data), letter => letter.charCodeAt())], { type }));
  const once = name => new Promise((resolve, reject) => { video.addEventListener(name, resolve, { once: true }); video.addEventListener('error', () => reject(new Error('unplayable')), { once: true }); });
  await once('loadeddata');
  // A recorded movie may only learn its length by looking for its end.
  if (!Number.isFinite(video.duration)) { video.currentTime = 1e6; await once('seeked'); }
  const canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }), context = canvas.getContext('2d', { willReadFrequently: true }), seen = [];
  for (const time of times) {
    video.currentTime = time; await once('seeked');
    context.drawImage(video, 10, 10, 20, 20, 0, 0, 1, 1);
    const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
    seen.push(red > 150 && green < 90 ? 'red' : blue > 150 && red < 90 ? 'blue' : `${red},${green},${blue},${alpha}`);
  }
  return { duration: video.duration, width: video.videoWidth, height: video.videoHeight, seen };
}, [bytes.toString('base64'), type, times]);

test('Export writes each picture format under the chosen name', async ({ page }) => {
  await start(page);
  for (const [format, magic] of [['png', '\x89PNG'], ['jpg', '\xff\xd8\xff'], ['bmp', 'BM'], ['tiff', 'II*'], ['pdf', '%PDF']]) {
    await run(page, 'export');
    const name = page.getByLabel('Save as:');
    await expect(name).toHaveValue('KidPix1');
    await name.fill(`My ${format}`);
    await page.getByLabel('Format:').selectOption(format);
    await expect(page.getByLabel(/Reduce the movie size/)).toBeDisabled();
    const file = await exported(page);
    expect(file.name.replace("_", " ")).toBe(`My ${format}.${format}`);
    expect(file.bytes.toString('latin1').startsWith(magic)).toBe(true);
  }
  await run(page, 'export');
  await expect(page.getByLabel('Format:')).toHaveValue('pdf');
  await press(page, 'Cancel');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('a picture becomes a movie as long as its path', async ({ page }) => {
  await start(page);
  test.skip(!await page.evaluate(() => Boolean(globalThis.MediaRecorder)), 'This browser cannot record');
  const [red, blue] = [await color(page, 'red'), await color(page, 'blue')];
  await page.locator('#picture-file').setInputFiles({ name: 'p.kidpix-web', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
    version: 1, format: 'kidpix-web', title: 'Mover', paint: { version: 1, art: blue }, objects: [{ id: 'a', kind: 'image', src: red, name: 'red', x: 0, y: 0, width: 100, height: 100,
      path: [{ x: 0, y: 0, t: 0 }, { x: 0, y: 0, t: 2000 }, { x: 600, y: 400, t: 2100 }, { x: 600, y: 400, t: 4000 }], pathDuration: 4000 }] })) });
  await expect(page.locator('#picture-title')).toHaveValue('Mover');
  await run(page, 'export');
  await page.getByLabel('Format:').selectOption('movie');
  const file = await exported(page);
  expect(file.name).toMatch(/^Mover\.(mp4|webm)$/);
  const movie = await watch(page, file.bytes, file.name.endsWith('mp4') ? 'video/mp4' : 'video/webm', [1, 3]);
  expect(movie).toMatchObject({ width: 720, height: 542, seen: ['red', 'blue'] });
  expect(movie.duration).toBeGreaterThan(3.6);
  expect(movie.duration).toBeLessThan(6);
  await expect(page.locator('.movie-reels')).toHaveCount(0);
});

test('a Slide Show becomes a small movie, and Cancel stops one', async ({ page }) => {
  await start(page);
  test.skip(!await page.evaluate(() => Boolean(globalThis.MediaRecorder)), 'This browser cannot record');
  const slides = [];
  for (const [name, seconds] of [['red', 1.5], ['blue', 1.5]]) {
    const art = await color(page, name);
    slides.push({ preview: art, picture: { version: 1, format: 'kidpix-web', title: name, objects: [], paint: { version: 1, art } }, transition: name === 'red' ? 30 : 4, transitionSound: 30, advance: 'seconds', seconds });
  }
  await page.locator('#picture-file').setInputFiles({ name: 's.kidpix-web', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ version: 1, format: 'kidpix-web-slides', title: 'Trip', slides })) });
  await expect(page.locator('#studio')).toHaveClass(/in-slides/);
  await run(page, 'slide-movie');
  await page.getByLabel(/Reduce the movie size/).check();
  await press(page, 'Export');
  await expect(page.locator('dialog[open] progress')).toBeVisible();
  await press(page, 'Cancel');
  await expect(page.locator('.movie-reels')).toHaveCount(0);
  await run(page, 'slide-movie');
  await page.getByLabel(/Reduce the movie size/).check();
  const file = await exported(page);
  expect(file.name).toMatch(/^Trip\.(mp4|webm)$/);
  const movie = await watch(page, file.bytes, file.name.endsWith('mp4') ? 'video/mp4' : 'video/webm', [.7, 4.2]);
  expect(movie).toMatchObject({ width: 320, height: 240, seen: ['red', 'blue'] });
  expect(movie.duration).toBeGreaterThan(4.5);
});
