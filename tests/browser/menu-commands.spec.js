import { test, expect } from '@playwright/test'

const act = (page, action) => page.evaluate(name => document.querySelector(`#menu-items [data-action="${name}"]`).click(), action)
const objects = page => page.locator('#objects [data-object]')
const ink = page => page.locator('#paper-canvas').evaluate(canvas => {
  const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
  let count = 0
  for (let at = 0; at < data.length; at += 4) if (data[at + 3] && data[at] + data[at + 1] + data[at + 2] < 600) count++
  return count
})

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#paper-canvas')).toHaveAttribute('data-paint-ready', 'ready')
})

async function addText(page, text, x, y) {
  await page.locator('[data-action="tray:text"]').click()
  const box = await page.locator('#paper-canvas').boundingBox()
  await page.mouse.click(box.x + x, box.y + y)
  await page.keyboard.type(text)
}

test('Flatten Text joins the chosen boxes to the picture as one undo step', async ({ page }) => {
  await addText(page, 'one', 80, 60)
  await addText(page, 'two', 80, 300)
  await expect(objects(page)).toHaveCount(2)
  expect(await ink(page)).toBe(0)
  await act(page, 'flatten:text')
  await page.getByRole('dialog', { name: 'What should be flattened?' }).getByRole('button', { name: 'Selected' }).click()
  await expect(objects(page)).toHaveCount(1)
  await expect(objects(page)).toContainText('one')
  const single = await ink(page)
  expect(single).toBeGreaterThan(100)
  await act(page, 'flatten:text')
  await page.getByRole('button', { name: 'All', exact: true }).click()
  await expect(objects(page)).toHaveCount(0)
  expect(await ink(page)).toBeGreaterThan(single)
  await act(page, 'undo')
  await act(page, 'undo')
  await expect(objects(page)).toHaveCount(2)
  expect(await ink(page)).toBe(0)
  await act(page, 'redo')
  await expect(objects(page)).toHaveCount(1)
  expect(await ink(page)).toBe(single)
})

test('Flatten says when there is nothing of that kind', async ({ page }) => {
  await act(page, 'flatten:movies')
  await expect(page.locator('#status')).toContainText('no movie')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('Alphabet Text sets what the Letters brush writes', async ({ page }) => {
  await act(page, 'letters')
  const field = page.getByLabel('Letters for the Letters brush')
  await expect(field).toBeFocused()
  await field.fill('kid')
  await page.getByRole('button', { name: 'OK' }).click()
  await act(page, 'letters')
  await expect(field).toHaveValue('kid')
})

test('Say It This Way teaches a word and stays open for the next', async ({ page }) => {
  await act(page, 'pronounce')
  await page.getByLabel('Original word').fill('Philip')
  await page.getByLabel('Pronounce as').fill('Filip')
  await page.getByRole('button', { name: 'Enter' }).click()
  await expect(page.getByLabel('Original word')).toHaveValue('')
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('kidpix.pronunciations'))).toBe('{"philip":"Filip"}')
})

test('a template joins the Idea Machine and opens as a new picture', async ({ page }) => {
  await addText(page, 'my card', 80, 60)
  await page.keyboard.press('Control+Shift+Alt+s')
  await page.getByRole('textbox', { name: 'Save As Template' }).fill('Card')
  await page.getByRole('button', { name: 'OK' }).click()
  await expect(page.locator('#status')).toContainText('Card is in the Idea Machine')
  await act(page, 'new')
  await page.getByRole('button', { name: "Don't Save" }).click()
  await expect(objects(page)).toHaveCount(0)
  await act(page, 'ideas')
  await page.getByRole('button', { name: 'Card', exact: true }).click()
  await expect(objects(page)).toContainText('my card')
  await expect(page.locator('#picture-title')).toHaveValue('Card')
})

test('Open Recent lists saved pictures under its own menu item', async ({ page }) => {
  await addText(page, 'kept', 80, 60)
  await page.keyboard.press('Control+Shift+s')
  await page.locator('#dialog-actions').getByRole('button', { name: 'Save Picture' }).click()
  await expect(page.locator('#status')).toContainText('saved in My Pictures')
  await act(page, 'new')
  await expect(objects(page)).toHaveCount(0)
  await page.locator('#menu-trigger').click()
  await page.locator('#menu-items summary', { hasText: 'File' }).click()
  await page.locator('#menu-items [data-action="recent"]').click()
  await page.locator('#recent-pictures button').first().click()
  await expect(objects(page)).toContainText('kept')
})

test('Select All Text and spelling reach the text box being typed in', async ({ page }) => {
  await addText(page, 'hello there', 80, 60)
  await act(page, 'select-text')
  await expect.poll(() => page.evaluate(() => getSelection().toString())).toBe('hello there')
  const editor = page.locator('.object-text')
  await expect(editor).toHaveAttribute('spellcheck', 'true')
  await act(page, 'spelling')
  await expect(editor).toHaveAttribute('spellcheck', 'false')
})
