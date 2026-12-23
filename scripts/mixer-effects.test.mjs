import assert from 'node:assert/strict'
import test from 'node:test'
import { createMixerWand, mixPage, mixerWandDab } from '../src/mixer-effects.js'

const picture = (width, height, colorAt) => {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set([...colorAt(x, y), 255], (y * width + x) * 4)
  return { width, height, data }
}
const at = (image, x, y) => [...image.data.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 3)]
const flat = color => picture(8, 8, () => color)
const press = (color, variant, settings) => at(mixPage(flat(color), variant, { point: { x: 4, y: 4 }, ...settings }), 2, 2)

test('Mega Mixer colours follow the original whole-number arithmetic', () => {
  assert.deepEqual(press([200, 100, 50], 'Invert'), [55, 155, 205])
  assert.deepEqual(press([200, 100, 50], 'Nuclear'), [50, 150, 200])
  assert.deepEqual(press([250, 100, 0], 'Lighten'), [255, 108, 8])
  assert.deepEqual(press([250, 100, 0], 'Lighten', { option: true }), [242, 92, 0])
  assert.deepEqual(press([200, 100, 50], 'Greyscale'), [200, 200, 200])
  assert.deepEqual(press([255, 0, 0], 'Color Cycle'), [255, 128, 0])
  assert.deepEqual(press([255, 0, 0], 'Color Cycle', { option: true }), [255, 0, 128])
  assert.deepEqual(press([90, 90, 90], 'Colorize', { color: [255, 0, 0] }), [90, 0, 0])
  assert.deepEqual(press([100, 100, 100], 'Posterize'), [128, 128, 128])
  assert.deepEqual(press([200, 200, 200], 'Solarize'), [110, 110, 110])
  assert.deepEqual(press([80, 80, 80], 'Emboss'), [127, 127, 127])
})

test('Flip mirrors, and Option turns it upside down', () => {
  const columns = () => picture(8, 6, (x, y) => [x, y, 0])
  assert.deepEqual(at(mixPage(columns(), 'Flip', { point: { x: 0, y: 0 } }), 1, 2), [6, 2, 0])
  assert.deepEqual(at(mixPage(columns(), 'Flip', { point: { x: 0, y: 0 }, option: true }), 1, 2), [1, 3, 0])
})

test('warps leave the pressed pixel alone and show paper past the edge', () => {
  const image = mixPage(picture(40, 40, (x, y) => [x, y, 9]), 'Pinch', { point: { x: 2, y: 20 } })
  assert.deepEqual(at(image, 2, 20), [2, 20, 9])
  assert.deepEqual(at(image, 0, 20), [255, 255, 255])
  assert.deepEqual(at(image, 39, 20), [39, 20, 9])
})

function wand(image, name, settings, places) {
  const shown = new Uint8ClampedArray(image.data)
  const overlay = {
    createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
    putImageData(pixels) { for (let i = 0; i < shown.length; i += 4) shown.set(pixels.data[i + 3] ? pixels.data.subarray(i, i + 4) : image.data.subarray(i, i + 4), i) },
  }
  const mask = { width: 2, height: 2, data: new Uint8ClampedArray([80, 80, 80, 0]) }
  const stroke = createMixerWand(image, overlay, name, settings)
  for (const place of places) stroke.draw(mask, place)
  stroke.flush()
  const during = { ...image, data: new Uint8ClampedArray(shown) }
  stroke.finish(); stroke.flush()
  return { during, after: { ...image, data: shown } }
}

test('the wand shows a negative trail, then the effect when it is let go', () => {
  const { during, after } = wand(flat([200, 100, 50]), 'Nuclear', {}, [{ x: 2, y: 2 }, { x: 2, y: 2 }])
  assert.deepEqual(at(during, 2, 2), [55, 155, 205])
  assert.deepEqual(at(after, 2, 2), [50, 150, 200])
  assert.deepEqual(at(after, 3, 3), [200, 100, 50])
})

test('Option puts the effect everywhere the wand did not go', () => {
  const { after } = wand(flat([200, 100, 50]), 'Inverter', { option: true }, [{ x: 2, y: 2 }])
  assert.deepEqual(at(after, 2, 2), [200, 100, 50])
  assert.deepEqual(at(after, 5, 5), [55, 155, 205])
})

test('Smear carries colour along with the brush', () => {
  const image = picture(12, 12, x => x < 5 ? [255, 0, 0] : [0, 0, 255])
  const { after } = wand(image, 'Smear', {}, [{ x: 3, y: 4 }, { x: 5, y: 4 }])
  assert.deepEqual(at(after, 5, 4), [161, 0, 94])
  assert.deepEqual(at(after, 4, 4), [255, 0, 0])
})

test('wand sizes and spacing come from KPD3.cfg', () => {
  assert.deepEqual([0, 1, 2].map(size => mixerWandDab('Smear', size).id), [1001, 1002, 1003])
  assert.deepEqual(['Smear', 'Smooth', 'Mosaic'].map(name => mixerWandDab(name).spacing), [2, 0, 1])
})
