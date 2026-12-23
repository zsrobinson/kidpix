import { test, expect } from '@playwright/test'

// Stands in for a voice: a tone whose loudness the test sets.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext()
      await context.resume()
      const out = context.createMediaStreamDestination(), voice = context.createOscillator(), level = context.createGain()
      voice.frequency.value = 440
      level.gain.value = 0
      voice.connect(level).connect(out)
      voice.start()
      window.sing = value => { level.gain.value = value }
      return out.stream
    }
  })
  await page.goto('/')
  await expect(page.locator('#paper-canvas')).toHaveAttribute('data-paint-ready', 'ready')
  await page.locator('[data-action="tray:paint"]').click()
  await page.locator('[data-action="tool:sound"]').click()
  await page.waitForFunction(() => window.sing)
})

const inked = page => page.locator('#paper-canvas').evaluate(canvas => {
  const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
  let count = 0
  for (let at = 0; at < data.length; at += 4) if (data[at + 3] && data[at] + data[at + 1] + data[at + 2] < 600) count++
  return count
})

test('a held Sound Art brush paints to the sound, even standing still, as one undo step', async ({ page }) => {
  const box = await page.locator('#paper-canvas').boundingBox()
  await page.mouse.move(box.x + 200, box.y + 200)
  await page.mouse.down()
  await page.waitForTimeout(300)
  expect(await inked(page)).toBe(0)
  await page.evaluate(() => sing(.4))
  await expect.poll(() => inked(page)).toBeGreaterThan(100)
  await page.mouse.up()
  await page.evaluate(() => sing(0))
  await page.keyboard.press('Control+z')
  await expect.poll(() => inked(page)).toBe(0)
})

test('Hands-free paints with no pointer, rests in silence and undoes in one step', async ({ page }) => {
  await page.locator('[data-action="mode:true"]').click()
  await page.waitForTimeout(300)
  expect(await inked(page)).toBe(0)
  await page.evaluate(() => sing(.4))
  await expect.poll(() => inked(page)).toBeGreaterThan(500)
  await page.evaluate(() => sing(0))
  await page.waitForTimeout(900)
  const rested = await inked(page)
  await page.waitForTimeout(300)
  expect(await inked(page)).toBe(rested)
  await page.keyboard.press('Control+z')
  await expect.poll(() => inked(page)).toBe(0)
})

test('the colour-turning brushes keep only what they touched', async ({ page }) => {
  await page.locator('[data-action="effect:3"]').click()
  const box = await page.locator('#paper-canvas').boundingBox()
  await page.evaluate(() => sing(.4))
  await page.mouse.move(box.x + 200, box.y + 200)
  await page.mouse.down()
  await page.waitForTimeout(700)
  await page.mouse.up()
  const untouched = await page.locator('#paper-canvas').evaluate(canvas => [...canvas.getContext('2d').getImageData(canvas.width - 40, canvas.height - 40, 1, 1).data])
  const count = await inked(page)
  expect(count).toBeGreaterThan(20)
  expect(count).toBeLessThan(20000)
  expect(untouched[0] === 255 || untouched[3] === 0).toBe(true)
})
