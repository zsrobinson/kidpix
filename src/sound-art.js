// Sound Art: ten brushes that follow the pointer and ten Hands-free ones that
// fly about the page, both driven by the microphone. Rebuilt from the Mac
// program's own routines; docs/sound-art.md lists the addresses.
import { fromHsv, toHsv } from './mixer-effects.js'
import { nativeBrushLine } from './native-brush-tracking.js'

const trunc = Math.trunc
const short = value => value << 16 >> 16
export const SOUND_RATE = 22050
// The program hears in buffers of 4096 samples and looks at the last 1024.
export const HEARING_MS = 4096 / SOUND_RATE * 1000
const WINDOW = 1024
const BINS = WINDOW / 2
export const SILENCE = { values: new Uint16Array(BINS), peak: 0, bin: 0 }

const cos = Float64Array.from({ length: BINS }, (_, i) => Math.cos(2 * Math.PI * i / WINDOW))
const sin = Float64Array.from({ length: BINS }, (_, i) => Math.sin(2 * Math.PI * i / WINDOW))

// The strength of each pitch in 1024 samples (-1 to 1), with no window.
export function measureSound(samples) {
  const real = new Float64Array(WINDOW)
  const imaginary = new Float64Array(WINDOW)
  for (let i = 0; i < WINDOW; i++) {
    let to = 0
    for (let bit = 1, from = i; bit < WINDOW; bit <<= 1, from >>= 1) to = to << 1 | from & 1
    real[to] = trunc(Math.max(-32768, Math.min(32767, samples[i] * 32768)))
  }
  for (let half = 1; half < WINDOW; half <<= 1) {
    const turn = BINS / half
    for (let start = 0; start < WINDOW; start += half * 2) {
      for (let k = 0; k < half; k++) {
        const a = start + k, b = a + half, c = cos[k * turn], s = -sin[k * turn]
        const r = real[b] * c - imaginary[b] * s, i = real[b] * s + imaginary[b] * c
        real[b] = real[a] - r; imaginary[b] = imaginary[a] - i
        real[a] += r; imaginary[a] += i
      }
    }
  }
  const values = new Uint16Array(BINS)
  let peak = 0, bin = 0
  for (let i = 0; i < BINS; i++) {
    values[i] = Math.hypot(real[i], imaginary[i]) / 32 / 256
    if (values[i] > peak) { peak = values[i]; bin = i }
  }
  return { values, peak, bin }
}

// The last 1024 samples at the program's rate, out of a buffer at any rate.
export function latestWindow(buffer, rate) {
  const step = rate / SOUND_RATE
  const samples = new Float32Array(WINDOW)
  const first = buffer.length - WINDOW * step
  for (let i = 0; i < WINDOW; i++) {
    const from = Math.max(0, Math.floor(first + i * step))
    const to = Math.max(from + 1, Math.floor(first + (i + 1) * step))
    let total = 0
    for (let at = from; at < to; at++) total += buffer[at] ?? 0
    samples[i] = total / (to - from)
  }
  return samples
}

// A brush's marks are drawn around a five-pixel square that follows the point.
const SQUARE = 5
const grow = (rect, x, y = x) => ({ left: rect.left - x, top: rect.top - y, right: rect.right + x, bottom: rect.bottom + y })
const shift = (rect, x, y) => ({ left: rect.left + x, top: rect.top + y, right: rect.right + x, bottom: rect.bottom + y })
const css = ([red, green, blue]) => `rgb(${red} ${green} ${blue})`

function fillOval(ink, rect, color) {
  if (rect.right <= rect.left || rect.bottom <= rect.top) return
  ink.fillStyle = css(color)
  ink.beginPath()
  ink.ellipse((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2, (rect.right - rect.left) / 2, (rect.bottom - rect.top) / 2, 0, 0, Math.PI * 2)
  ink.fill()
}

// The pen stays inside the oval's box.
function frameOval(ink, rect, color, pen = 1) {
  const width = rect.right - rect.left, height = rect.bottom - rect.top
  if (width <= 0 || height <= 0) return
  if (pen * 2 >= Math.min(width, height)) return fillOval(ink, rect, color)
  ink.strokeStyle = css(color)
  ink.lineWidth = pen
  ink.beginPath()
  ink.ellipse((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2, (width - pen) / 2, (height - pen) / 2, 0, 0, Math.PI * 2)
  ink.stroke()
}

// Whole pixels, so that turning the same spot over twice puts it back.
function ovalRows(target, rect) {
  const width = rect.right - rect.left, height = rect.bottom - rect.top
  if (width <= 0 || height <= 0) return
  target.beginPath()
  for (let row = 0; row < height; row++) {
    const y = (row + .5) / height * 2 - 1
    const reach = Math.round(width / 2 * Math.sqrt(1 - y * y))
    const middle = (rect.left + rect.right) / 2
    const from = Math.ceil(middle - reach), to = Math.floor(middle + reach)
    if (to > from) target.rect(from, rect.top + row, to - from, 1)
  }
  target.fill()
}

const settings = (oscillation, amplitude, frequency, draw, rest) =>
  ({ oscillation, amplitude: amplitude / 100, frequency: frequency / 100, draw, ...rest })

// How far a value swells a mark: a random step up to value / unit, or up to cap.
const swell = (brush, value, unit, cap) =>
  Math.min(cap, brush.pick(trunc((value + unit) / unit) & 0xffff) + 1)

const swollenDot = brush => {
  if (!brush.volume) return false
  const by = brush.offset()
  fillOval(brush.ink, grow(shift(brush.square, -by.x, -by.y), swell(brush, brush.pitch, 100, 4 * brush.size)), brush.color)
}
const swollenRing = (value, unit, cap) => brush => {
  if (!brush[value]) return false
  const by = brush.offset()
  frameOval(brush.ink, grow(shift(brush.square, -by.x, -by.y), swell(brush, brush[value], unit, cap * brush.size)), brush.color)
}
const thickRing = always => brush => {
  if (!always && !brush.pitch) return false
  const by = brush.offset()
  const pen = Math.min(2 * brush.size, brush.pick(trunc((brush.pitch + 10) / 10) & 0xffff) + 1)
  frameOval(brush.ink, shift(grow(brush.square, trunc(brush.volume)), by.x, by.y), brush.color, pen)
}
const wildRing = brush => {
  const by = brush.offset(), loud = trunc(brush.volume)
  const x = by.x ? -loud % by.x : 0, y = by.y ? -loud % by.y : 0
  frameOval(brush.ink, shift(grow(brush.square, -x, -y), by.x * brush.size, by.y * brush.size), brush.color)
}
const scatter = brush => {
  let middle = false
  for (let bin = 0; bin <= brush.highest; bin++) {
    if (brush.values[bin]) {
      const by = brush.offset()
      fillOval(brush.ink, shift(brush.square, by.x * brush.size, by.y * brush.size), brush.color)
    } else if (!middle) {
      middle = true
      fillOval(brush.ink, brush.square, brush.color)
    }
  }
}
const spectrum = quiet => brush => {
  let color = brush.color, plain = false
  for (let bin = 0; bin <= brush.highest; bin++) {
    const value = brush.values[bin]
    if (value > quiet) {
      const by = brush.offset()
      color = brush.hue(value)
      plain = false
      frameOval(brush.ink, shift(grow(brush.square, (trunc(value / 100) + 1) * brush.size), by.x, by.y), color)
    } else if (!plain) {
      // Pitches with nothing in them all ring the same spot.
      plain = true
      frameOval(brush.ink, brush.square, color)
    }
  }
}
const threadTo = brush => {
  const by = brush.offset()
  const to = { x: brush.square.left + brush.step.x + by.x, y: brush.square.top + brush.step.y + by.y }
  brush.ink.strokeStyle = css(brush.color)
  brush.ink.lineWidth = 1
  brush.ink.beginPath()
  brush.ink.moveTo(brush.thread.x + .5, brush.thread.y + .5)
  brush.ink.lineTo(to.x + .5, to.y + .5)
  brush.ink.stroke()
  brush.thread = to
}

const followers = [
  settings(100, 144, 1256, swollenDot),
  settings(72, 100, 1256, swollenRing('volume', 100, 12)),
  settings(48, 100, 1256, swollenRing('pitch', 10, 12)),
  settings(48, 100, 1256, brush => {
    if (!brush.volume || !brush.pitch) return false
    const by = brush.offset()
    brush.invert(grow(shift(brush.square, -by.x, -by.y), Math.min(12 * brush.size, trunc((brush.pitch + 10) / 10) + 1)))
  }, { inverts: true }),
  settings(48, 1000, 1000, scatter),
  settings(48, 100, 1256, wildRing),
  settings(48, 100, 1000, spectrum(0)),
  settings(48, 12, 1256, thickRing(true)),
  settings(120, 25, 1256, brush => {
    const by = brush.offset()
    const rect = shift(grow(brush.square, trunc(brush.volume / trunc(6 / brush.size))), by.x, by.y)
    brush.invert(rect)
    frameOval(brush.ink, rect, brush.color)
  }, { inverts: true }),
  // Its square stays where the press began, so it scribbles around that spot.
  settings(100, 144, 1256, threadTo, { planted: true }),
]

const flight = (gravity, patience, thrust, drag, rest) => ({ gravity, patience, range: 1, thrust, drag, spacing: 0, ...rest })
const flyers = [
  settings(100, 144, 1256, swollenDot, flight(30, 80, 10, 1)),
  settings(100, 144, 1256, swollenRing('volume', 100, 4), flight(30, 80, 10, 1)),
  settings(48, 12, 1256, thickRing(false), flight(30, 80, 10, 1)),
  settings(50, 10, 1024, brush => {
    if (!brush.volume || !brush.pitch) return false
    const by = brush.offset()
    brush.invert(grow(shift(brush.square, -by.x, -by.y), brush.size * by.x, brush.size * by.y))
  }, { inverts: true, ...flight(30, 10, 10, 1) }),
  settings(100, 50, 1024, scatter, flight(30, 10, 1, 1)),
  settings(50, 10, 1024, wildRing, flight(50, 10, 1, 3)),
  settings(100, 10, 1024, spectrum(10), flight(10, 10, 1, 3, { spacing: 3 })),
  settings(50, 10, 1024, brush => {
    const by = brush.offset()
    frameOval(brush.ink, shift(grow(brush.square, trunc(brush.volume)), by.x * brush.size, by.y * brush.size), brush.color)
  }, flight(10, 10, 1, 3)),
  settings(50, 10, 100, brush => {
    const by = brush.offset()
    const rect = shift(grow(brush.square, trunc(brush.volume / 10)), by.x * brush.size, by.y * brush.size)
    brush.invert(rect)
    frameOval(brush.ink, rect, brush.color)
  }, { inverts: true, ...flight(50, 10, 1, 3) }),
  settings(100, 50, 1024, threadTo, { single: true, ...flight(50, 10, 1, 3) }),
]
export const SOUND_BRUSHES = followers.length

// `ink` is a clear layer above the picture and `under()` the picture below it.
function createBrush(kind, { ink, under, make, page, color, size, random = Math.random }, point) {
  let mask = null
  const tint = [0, 0, 0]
  const brush = {
    kind, ink, base: color, size, color, point: { ...point }, thread: { ...point }, step: { x: 0, y: 0 },
    square: { left: point.x - 2, top: point.y - 2, right: point.x - 2 + SQUARE, bottom: point.y - 2 + SQUARE },
    values: SILENCE.values, highest: 0, volume: 0, pitch: 0,
    pick: limit => limit > 0 ? trunc(random() * limit) : 0,
    offset() {
      const reach = brush.pick(Math.min(kind.oscillation, trunc(brush.volume) * brush.size))
      const angle = brush.pick(360) * Math.PI / 180
      return { x: trunc(Math.cos(angle) * reach), y: trunc(Math.sin(angle) * reach) }
    },
    hue(degrees) {
      toHsv(...brush.base, tint)
      const color = [...brush.base]
      fromHsv(((tint[0] + degrees) % 360 + 360) % 360, tint[1], tint[2], color, 0)
      return color
    },
    // Turning colours over needs the picture itself, so the ink layer holds a
    // copy and the mask remembers which of it was touched.
    prepare() {
      if (!kind.inverts) return
      ink.drawImage(under().canvas, 0, 0)
      mask ??= make(page.width, page.height)
      mask.clearRect(0, 0, page.width, page.height)
      mask.fillStyle = '#000'
    },
    invert(rect) {
      ink.save()
      ink.globalCompositeOperation = 'difference'
      ink.fillStyle = '#fff'
      ovalRows(ink, rect)
      ink.restore()
      ovalRows(mask, rect)
    },
    settle() {
      if (!kind.inverts) return
      ink.save()
      ink.globalCompositeOperation = 'destination-in'
      ink.drawImage(mask.canvas, 0, 0)
      ink.restore()
    },
    // False when this sound leaves no mark.
    draw(dx, dy) {
      brush.step = { x: dx, y: dy }
      return kind.draw(brush) !== false
    },
  }
  brush.prepare()
  return brush
}

/**
 * A Sound Art stroke: call `poll` about every 5 ms while the button is down.
 * It returns whether anything was drawn.
 */
export function startSoundStroke(index, surface, point) {
  const kind = followers[index]
  const brush = createBrush(kind, surface, point)
  return {
    poll(sound, to) {
      brush.values = sound.values
      brush.volume = brush.pitch = 0
      brush.color = brush.base
      if (sound.bin && sound.peak) {
        brush.highest = Math.max(brush.highest, sound.bin)
        const volume = sound.peak * kind.amplitude, pitch = sound.bin * 10 * kind.frequency
        if (volume >= 5) {
          brush.volume = volume
          brush.pitch = pitch
          if (pitch > 10) brush.color = brush.hue(short(trunc(pitch)))
        }
      }
      const line = nativeBrushLine(brush.point, to, 3)
      let drew = false
      for (const step of line.length ? line : [{ dx: 0, dy: 0 }]) {
        if (!kind.planted) brush.square = shift(brush.square, step.dx, step.dy)
        drew = brush.draw(step.dx, step.dy) || drew
      }
      brush.point = { ...to }
      return drew
    },
    settle: brush.settle,
  }
}

/**
 * A Hands-free brush, from the middle of the page. Sound pushes it (the pitch
 * is the direction and the loudness the force) and the middle pulls it back.
 */
export function startHandsFree(index, surface, now) {
  const kind = flyers[index]
  const { width, height } = surface.page
  const home = { x: trunc(width / 2), y: trunc(height / 2) }
  const brush = createBrush(kind, surface, home)
  const at = { ...home }
  const speed = { x: 0, y: 0 }
  let since = now

  // Meeting an edge moves the point back by as much as the square was out.
  function keepInside(axis, low, high, limit) {
    const { square } = brush
    const out = square[low] < 0 ? -square[low] : square[high] > limit ? limit - square[high] : 0
    square[low] += out; square[high] += out
    brush.point[axis] += out
  }

  function step({ dx, dy }, quiet) {
    // The original moves its square a second time after steering the point, so
    // marks swing twice as far from the middle as the point does.
    brush.square = shift(brush.square, dx, dy)
    brush.point.x += dx; brush.point.y += dy
    keepInside('x', 'left', 'right', width)
    keepInside('y', 'top', 'bottom', height)
    at.x = brush.point.x; at.y = brush.point.y
    if (!kind.single) brush.square = shift(brush.square, dx, dy)
    return !quiet && brush.draw(dx, dy)
  }

  const slow = value => {
    const drag = kind.drag * .01
    const held = Math.max(-50, Math.min(50, value))
    return held > drag ? held - drag : held < -drag ? held + drag : held
  }

  return {
    recolor(color, size) { brush.base = color; brush.size = size },
    prepare: brush.prepare,
    settle: brush.settle,
    /** Returns whether anything was drawn. */
    poll(sound, now, budget = 10) {
      const waited = now - since
      since = waited
      const silent = !sound.bin || !sound.peak
      if (silent && waited <= kind.patience) { brush.volume = brush.pitch = 0; return false }
      since = now
      brush.values = sound.values
      brush.highest = Math.max(brush.highest, sound.bin)
      brush.volume = sound.peak * kind.amplitude
      brush.pitch = (sound.bin * 10 & 0xffff) * kind.frequency
      brush.color = brush.pitch > 1 ? brush.hue(short(trunc(brush.pitch))) : brush.base

      // The program hands these degrees to a function that wants radians.
      const angle = trunc(brush.pitch) % 360, push = trunc(brush.volume)
      const pull = { x: home.x - at.x, y: home.y - at.y }
      const away = Math.hypot(pull.x, pull.y)
      const strength = away > kind.range ? kind.gravity * .001 * away * kind.thrust * .1 : 0
      speed.x = slow(speed.x + short(trunc(push * Math.cos(angle))) + pull.x * strength)
      speed.y = slow(speed.y + short(trunc(push * Math.sin(angle))) + pull.y * strength)
      at.x += speed.x; at.y += speed.y
      const path = nativeBrushLine(brush.point, { x: trunc(at.x), y: trunc(at.y) }, kind.spacing || 1)
      const began = performance.now()
      let drew = false
      for (const move of path) drew = step(move, performance.now() - began > budget) || drew
      return drew
    },
  }
}
