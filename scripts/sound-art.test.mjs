import assert from 'node:assert/strict'
import test from 'node:test'
import { latestWindow, measureSound, SILENCE, SOUND_RATE, startHandsFree, startSoundStroke } from '../src/sound-art.js'

const tone = (hertz, level, rate = SOUND_RATE, length = 1024) =>
  Float32Array.from({ length }, (_, i) => level * Math.sin(2 * Math.PI * hertz * i / rate))
const hearing = (bin, peak) => {
  const values = new Uint16Array(512)
  values[bin] = peak
  return { values, bin, peak }
}

// Remembers every oval and line asked of it.
function surface(size = 2, color = [255, 0, 0]) {
  const marks = []
  let path = []
  const ink = {
    beginPath() { path = [] }, moveTo(x, y) { path.push(['move', x, y]) }, lineTo(x, y) { path.push(['line', x, y]) },
    ellipse(x, y, rx, ry) { path.push(['oval', x, y, rx, ry]) }, rect() {}, save() {}, restore() {}, drawImage() {}, clearRect() {},
    fill() { marks.push({ how: 'fill', color: ink.fillStyle, path }) },
    stroke() { marks.push({ how: 'stroke', color: ink.strokeStyle, pen: ink.lineWidth, path }) },
  }
  return { marks, ink, under: () => ink, make: () => ink, page: { width: 720, height: 542 }, color, size, random: () => 0 }
}

test('a tone is heard at its own pitch and in proportion to its loudness', () => {
  const bin = 40
  const { peak, bin: found, values } = measureSound(tone(bin * SOUND_RATE / 1024, .1))
  assert.equal(found, bin)
  // |X| / sqrt(1024) / 256 for a 16-bit sine: amplitude / 16.
  assert.ok(Math.abs(peak - 3276 / 16) <= 1, String(peak))
  assert.equal(values.length, 512)
  assert.deepEqual(measureSound(new Float32Array(1024)), SILENCE)
})

test('a microphone at another rate is brought to the program\'s own', () => {
  const heard = measureSound(latestWindow(tone(1000, .2, 48000, 8192), 48000))
  assert.ok(Math.abs(heard.bin - 1000 / SOUND_RATE * 1024) <= 1, String(heard.bin))
})

test('pitch turns the colour and silence leaves the first brush without a mark', () => {
  const paper = surface()
  const stroke = startSoundStroke(0, paper, { x: 100, y: 100 })
  stroke.poll(SILENCE, { x: 100, y: 100 })
  assert.equal(paper.marks.length, 0)
  // Bin 1 at 1256 % is a pitch of 125.6: red turns to a green.
  stroke.poll(hearing(1, 100), { x: 100, y: 100 })
  assert.equal(paper.marks.length, 1)
  assert.equal(paper.marks[0].color, 'rgb(0 255 21)')
})

test('a moving stroke marks every third pixel and its end', () => {
  const paper = surface()
  const stroke = startSoundStroke(1, paper, { x: 100, y: 100 })
  stroke.poll(hearing(5, 200), { x: 110, y: 100 })
  assert.equal(paper.marks.length, 4)
  assert.deepEqual(paper.marks.map(mark => mark.path[0][1]), [103.5, 106.5, 109.5, 110.5])
})

test('the tenth brush scribbles around where the press began', () => {
  const paper = surface()
  const stroke = startSoundStroke(9, paper, { x: 100, y: 100 })
  for (let x = 110; x <= 400; x += 10) stroke.poll(hearing(5, 200), { x, y: 100 })
  const reached = Math.max(...paper.marks.map(mark => mark.path[1][1]))
  assert.ok(reached < 110, String(reached))
})

test('Hands-free waits in the middle, flies about with a sound and stops painting without one', () => {
  const paper = surface()
  const flight = startHandsFree(1, paper, 0)
  let now = 0
  for (let i = 0; i < 30; i++) assert.equal(flight.poll(SILENCE, now += 17, Infinity), false)
  for (let i = 0; i < 20; i++) flight.poll(hearing(9, 60), now += 17, Infinity)
  assert.ok(paper.marks.length > 20)
  for (const { path: [[, x, y]] } of paper.marks) assert.ok(x > -60 && x < 780 && y > -60 && y < 602, `${x},${y}`)
  const loud = paper.marks.length
  for (let i = 0; i < 600; i++) flight.poll(SILENCE, now += 17, Infinity)
  assert.equal(paper.marks.length, loud, 'this brush paints nothing in silence')
})
