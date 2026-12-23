import { test, expect } from '@playwright/test';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const objects = page => page.locator('#objects .scene-object');
const ghost = page => page.locator('.library-ghost');
const tiles = page => page.locator('#library-tray [data-asset]');

test.beforeEach(async ({ page }) => {
  page.failures = [];
  page.on('pageerror', error => page.failures.push(error.stack || error.message));
  await page.goto('/');
  await expect(page.locator('#paint-chrome')).toHaveClass(/native/);
});
test.afterEach(async ({ page }) => { expect(page.failures).toEqual([]); });

async function open(page, name = 'Stickers') {
  await button(page, name).click();
  await expect(tiles(page).first()).toBeVisible();
}
async function center(locator) {
  // The tray draws itself again as the rest of its art arrives.
  let box = null;
  await expect.poll(async () => { box = await locator.boundingBox(); return box; }).not.toBeNull();
  return [box.x + box.width / 2, box.y + box.height / 2];
}
async function pagePoint(page, x, y) {
  const box = await page.locator('#paper-canvas').boundingBox();
  return [box.x + x * box.width / 720, box.y + y * box.height / 542];
}
// One contact, delivered to the element under its first point like a capture.
async function contact(page, pointerType, from, to, end = 'pointerup') {
  await page.evaluate(([pointerType, from, to, end]) => {
    const node = document.elementFromPoint(...from);
    const fire = (type, [clientX, clientY], buttons) => node.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 31, pointerType, isPrimary: true, clientX, clientY, buttons, button: type === 'pointermove' ? -1 : 0,
    }));
    fire('pointerdown', from, 1);
    for (let i = 1; i <= 8; i++) fire('pointermove', from.map((value, axis) => value + (to[axis] - value) * i / 8), 1);
    if (end) fire(end, to, 0);
  }, [pointerType, from, to, end]);
}

for (const type of ['touch', 'pen']) test(`${type} drags a sticker onto the page where it is released`, async ({ page }) => {
  await open(page);
  const target = await pagePoint(page, 400, 260);
  await contact(page, type, await center(tiles(page).first()), target);
  await expect(objects(page)).toHaveCount(1);
  await expect(ghost(page)).toHaveCount(0);
  const placed = await center(objects(page).first());
  expect(Math.hypot(placed[0] - target[0], placed[1] - target[1])).toBeLessThan(3);
});

test('the carried sticker has the size it lands with', async ({ page }) => {
  await open(page);
  const from = await center(tiles(page).first()), target = await pagePoint(page, 400, 260);
  await contact(page, 'touch', from, target, null);
  await expect(ghost(page)).toHaveClass(/is-over-page/);
  await expect(ghost(page)).toHaveAttribute('src', /^(?!.*thumb)/);
  const carried = await ghost(page).evaluate(node => [parseFloat(node.style.width), parseFloat(node.style.height)]);
  await page.evaluate(([x, y]) => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 31, pointerType: 'touch', clientX: x, clientY: y })), target);
  const placed = await objects(page).first().boundingBox();
  expect(Math.abs(placed.width - carried[0])).toBeLessThan(2);
  expect(Math.abs(placed.height - carried[1])).toBeLessThan(2);
});

test('a drag released off the page or cancelled places nothing', async ({ page }) => {
  await open(page);
  const from = await center(tiles(page).first());
  await contact(page, 'touch', from, [5, 5]);
  await contact(page, 'touch', from, await pagePoint(page, 300, 200), 'pointercancel');
  await expect(ghost(page)).toHaveCount(0);
  await expect(objects(page)).toHaveCount(0);
  // The page still accepts the next contact.
  await contact(page, 'touch', from, await pagePoint(page, 300, 200));
  await expect(objects(page)).toHaveCount(1);
});

test('picking a sticker then pressing the page puts it there', async ({ page }) => {
  await open(page);
  await tiles(page).first().click();
  const target = await pagePoint(page, 200, 300);
  await page.mouse.click(...target);
  await expect(objects(page)).toHaveCount(1);
  const placed = await center(objects(page).first());
  expect(Math.hypot(placed[0] - target[0], placed[1] - target[1])).toBeLessThan(3);
});

test('pressing the page never swaps the background', async ({ page }) => {
  await open(page, 'Backgrounds');
  await tiles(page).first().click();
  const before = await page.locator('#paper-canvas').evaluate(node => node.toDataURL());
  await page.mouse.click(...await pagePoint(page, 200, 300));
  await page.waitForTimeout(300);
  expect(await page.locator('#paper-canvas').evaluate(node => node.toDataURL())).toBe(before);
});
