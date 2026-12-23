// The Mega Mixer and the Mixer Wand, from the Mac program's own arithmetic
// (docs/mixers.md lists the addresses). Colours go through whole-number
// HSV, and the warps copy the nearest pixel, so results are as coarse as the
// original's.
const trunc = Math.trunc
const clamp = value => value < 0 ? 0 : value > 255 ? 255 : value

export function toHsv(red, green, blue, out) {
  const value = Math.max(red, green, blue)
  const range = value - Math.min(red, green, blue)
  const saturation = value ? trunc((range * 255 + (value >> 1)) / value) : 0
  let hue = 0
  if (saturation >= 1) {
    const half = range >> 1
    if (red === value) hue = trunc((half + (green - blue) * 60) / range)
    else if (green === value) hue = trunc((half + (blue - red) * 60) / range) + 120
    else hue = trunc((half + (red - green) * 60) / range) + 240
    hue = (hue + 360) % 360
  }
  out[0] = hue; out[1] = saturation; out[2] = value
}

// Values past 255 wrap, as they do in the original's bytes.
export function fromHsv(hue, saturation, value, data, at) {
  const low = trunc(((255 - saturation) * value + 127) / 255)
  const part = hue % 60
  const up = trunc((part * (value - low) + 30) / 60) + low
  const down = trunc(((60 - part) * (value - low) + 30) / 60) + low
  let red, green, blue
  switch (trunc(hue / 60)) {
    case 0: red = value; green = up; blue = low; break
    case 1: red = down; green = value; blue = low; break
    case 2: red = low; green = value; blue = up; break
    case 3: red = low; green = down; blue = value; break
    case 4: red = up; green = low; blue = value; break
    case 5: red = value; green = low; blue = down; break
    default: return
  }
  data[at] = red & 255; data[at + 1] = green & 255; data[at + 2] = blue & 255
}

const hsv = [0, 0, 0]
const turnHue = degrees => (source, data, at) => {
  toHsv(source[at], source[at + 1], source[at + 2], hsv)
  fromHsv((hsv[0] + degrees) % 360, hsv[1], hsv[2], data, at)
}
const invert = (source, data, at) => {
  for (let channel = 0; channel < 3; channel++) data[at + channel] = 255 - source[at + channel]
}
const add = amount => (source, data, at) => {
  for (let channel = 0; channel < 3; channel++) data[at + channel] = clamp(source[at + channel] + amount)
}
const remapValue = change => (source, data, at) => {
  toHsv(source[at], source[at + 1], source[at + 2], hsv)
  fromHsv(hsv[0], hsv[1], change(hsv[2]), data, at)
}
const bright = value => value < 128 ? 2 * value : 2 * (255 - value)
const steps = option => option ? value => Math.min(255, (value + 16) & ~15) : value => Math.min(255, (value + 64) & ~63)

function tint([red, green, blue]) {
  toHsv(red, green, blue, hsv)
  const [hue, saturation] = hsv
  return (source, data, at) => {
    fromHsv(hue, saturation, Math.max(source[at], source[at + 1], source[at + 2]), data, at)
  }
}

// Light from the upper left. The last rows look at whatever pixel they can.
function relief(width, height, finish = value => value) {
  const valueAt = (source, at) => Math.max(source[at], source[at + 1], source[at + 2])
  return (source, data, at) => {
    const pixel = at / 4
    const y = trunc(pixel / width)
    const x = pixel - y * width
    const below = Math.min(2, height - 1 - y)
    const across = below === 2 && y < height - 3 || x < height - 2 ? 2 : 0
    const other = Math.min(width * height - 1, pixel + below * width + across)
    const grey = finish(clamp(valueAt(source, at) - valueAt(source, other * 4) + 127))
    data[at] = data[at + 1] = data[at + 2] = grey
  }
}

function eachPixel(change) {
  return (source, data) => { for (let at = 0; at < source.length; at += 4) change(source, data, at) }
}

const colorEffects = {
  invert: ({ option }) => option ? then(turnHue(180), invert) : invert,
  nuclear: ({ option }) => option ? then(turnHue(180), invert) : turnHue(180),
  emboss: ({ width, height }) => relief(width, height),
  lighten: ({ option }) => add(option ? -8 : 8),
  sepia: () => (source, data, at) => {
    const value = Math.max(source[at], source[at + 1], source[at + 2])
    fromHsv(27, 127, value < 240 ? value + 16 : value, data, at)
  },
  colorize: ({ color }) => tint(color),
  'color-cycle': ({ option }) => turnHue(option ? 330 : 30),
  greyscale: ({ option }) => (source, data, at) => {
    toHsv(source[at], source[at + 1], source[at + 2], hsv)
    fromHsv(hsv[0], option ? Math.max(0, hsv[1] - 1) : 0, hsv[2], data, at)
  },
  pixellate: ({ option, random }) => (source, data, at) => {
    toHsv(source[at], source[at + 1], source[at + 2], hsv)
    const [hues, values] = option ? [60, 255] : [120, 127]
    const hue = hsv[0] + Math.round(random() * hues) - hues / 2
    fromHsv((hue + 360) % 360, hsv[1], hsv[2] + Math.round(random() * values), data, at)
  },
  posterize: ({ option }) => remapValue(steps(option)),
  solarize: () => remapValue(bright),
}

function then(first, second) {
  return (source, data, at) => { first(source, data, at); second(data, data, at) }
}

// Each warp says where a pixel's colour comes from, relative to the press.
const { PI, cos, sin, sqrt, hypot, atan2 } = Math
const at = (angle, radius, out) => { out[0] = cos(angle) * radius; out[1] = sin(angle) * radius }
const warps = {
  pinch: ({ reach }) => (dx, dy, out) => {
    const radius = sqrt(hypot(dx, dy) * reach)
    if (radius >= reach) return false
    at(atan2(dy, dx), radius, out)
  },
  spherize: ({ reach }) => (dx, dy, out) => {
    const radius = hypot(dx, dy)
    if (radius >= reach) return false
    at(atan2(dy, dx), radius * radius / reach, out)
  },
  weave: ({ size, option }) => {
    if (option) {
      const wave = 5 * size
      const both = value => cos(value) + sin(value)
      return (dx, dy, out) => {
        out[0] = dx + wave * (both(dx / wave) + both(dy / wave))
        out[1] = dy + wave * (both(out[0] / wave) + both(dy / wave))
      }
    }
    const wave = 8 * PI / size
    return (dx, dy, out) => {
      out[0] = dx + PI * cos(dy / wave)
      out[1] = dy + PI * sin(out[0] / wave)
    }
  },
  bubble: ({ size, option }) => {
    const wave = option ? 4 * size : size
    return (dx, dy, out) => {
      out[0] = dx
      out[1] = dy + 4 * wave * sin(dy / wave) * cos(dx / wave)
    }
  },
  burlap: ({ size, option }) => {
    const cell = (option ? 24 : 6) * size
    return (dx, dy, out) => {
      const across = trunc(dx) % cell
      const down = trunc(dy) % cell
      out[0] = dx + across * cos(across)
      out[1] = dy + down * sin(down) + size / 2
    }
  },
  spin: ({ size, option, reach }) => (dx, dy, out) => {
    const radius = hypot(dx, dy)
    const turn = sqrt(reach * radius) / radius * PI * size / 6
    at(atan2(dy, dx) + (option ? -turn : turn), radius, out)
  },
  shatter: ({ size, option }) => {
    const shards = (option ? 100 : 10) * size
    return (dx, dy, out) => {
      if (!dx) return false
      out[0] = dx + (PI * cos(dy * shards / (dx * PI)) || 0)
      out[1] = dy + (PI * sin(out[0] * shards / (dy * PI)) || 0)
    }
  },
  swirl: ({ size, option, reach }) => (dx, dy, out) => {
    const radius = hypot(dx, dy)
    if (radius >= reach) return false
    const turn = size * sin(2 * PI * radius / reach) / (2 * PI)
    at(atan2(dy, dx) + (option ? -turn : turn), radius, out)
  },
  mosaic: ({ size, option }) => (dx, dy, out) => {
    const angle = 2 * size * atan2(dy, dx)
    const radius = hypot(dx, dy) / (size * PI / (option ? 3 : 2))
    const across = cos(angle)
    const down = sin(angle)
    out[0] = (option ? across - down : across + down) * radius
    out[1] = (option ? down + across : down - across) * radius
  },
}

function warp(make) {
  return (source, data, { width, height, point, paper, ...settings }) => {
    const from = make({ ...settings, reach: Math.max(width, height) >> 1 })
    const spot = [0, 0]
    for (let y = 0, target = 0; y < height; y++) {
      for (let x = 0; x < width; x++, target += 4) {
        const dx = x - point.x
        const dy = y - point.y
        if (!dx && !dy || from(dx, dy, spot) === false) continue
        const sx = trunc(spot[0]) + point.x
        const sy = trunc(spot[1]) + point.y
        const inside = sx > 0 && sx < width && sy > 0 && sy < height
        const origin = (sy * width + sx) * 4
        for (let channel = 0; channel < 3; channel++) data[target + channel] = inside ? source[origin + channel] : paper[channel]
      }
    }
  }
}

// Every line slides sideways by a different amount.
function noise(source, data, { width, height, size, option, random }) {
  const reach = (option ? 12 : 3) * size
  for (let y = 0; y < height; y++) {
    const shift = Math.round(random() * 2 * reach) - reach
    const row = y * width * 4
    const start = Math.max(0, -shift)
    const end = Math.min(width, width - shift)
    data.set(source.subarray(row + start * 4, row + end * 4), row + (start + shift) * 4)
  }
}

function flip(source, data, { width, height, option }) {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = ((option ? height - 1 - y : y) * width + (option ? x : width - 1 - x)) * 4
      const to = (y * width + x) * 4
      for (let channel = 0; channel < 3; channel++) data[to + channel] = source[from + channel]
    }
  }
}

const pageEffects = { noise, flip }
for (const [name, make] of Object.entries(colorEffects)) {
  pageEffects[name] = (source, data, settings) => eachPixel(make(settings))(source, data)
}
for (const [name, make] of Object.entries(warps)) pageEffects[name] = warp(make)

export const mixerName = variant => String(variant || '').toLowerCase().replaceAll(' ', '-')

/** One press of the Mega Mixer: changes the whole picture in place. */
export function mixPage(image, variant, { point, size = 2, color = [0, 0, 0], option = false, random = Math.random, paper = [255, 255, 255] }) {
  const effect = pageEffects[mixerName(variant)] ?? pageEffects.invert
  const source = new Uint8ClampedArray(image.data)
  effect(source, image.data, { width: image.width, height: image.height, point, size, color, option, random, paper })
  return image
}

const steppedEffects = {
  inverter: colorEffects.invert,
  embosser: colorEffects.emboss,
  'edge-detector': ({ width, height }) => relief(width, height, bright),
  nuclear: () => turnHue(180),
  solarizer: colorEffects.solarize,
  'color-shifter': colorEffects['color-cycle'],
  posterizer: colorEffects.posterize,
}
const WAND_MASK = 1001
const wandSpacing = { smear: 2, smooth: 0, 'color-remover': 0 }

export function mixerWandDab(variant, sizeIndex = 1) {
  const tier = Math.max(0, Math.min(2, sizeIndex))
  return { id: WAND_MASK + tier, spacing: wandSpacing[mixerName(variant)] ?? 1, sizeOrdinal: tier + 1, jitter: 0 }
}

/**
 * One drag of the Mixer Wand. `image` is the picture before the drag; changed
 * pixels go to `overlay`. Smear, Smooth, Color Remover, Colorizer and Mosaic
 * work as the brush passes. The others show where it went in negative and
 * change the picture when it's let go.
 */
export function createMixerWand(image, overlay, variant, { size = 2, color = [0, 0, 0], option = false } = {}) {
  const { width, height } = image
  const name = mixerName(variant)
  const before = new Uint8ClampedArray(image.data)
  const now = new Uint8ClampedArray(before)
  const pixels = overlay.createImageData(width, height)
  const shown = pixels.data
  let left = width, top = height, right = 0, bottom = 0
  let used = false
  let held = null

  function touch(x0, y0, x1, y1) {
    left = Math.min(left, Math.max(0, x0)); top = Math.min(top, Math.max(0, y0))
    right = Math.max(right, Math.min(width, x1)); bottom = Math.max(bottom, Math.min(height, y1))
  }
  function put(at) {
    shown[at] = now[at]; shown[at + 1] = now[at + 1]; shown[at + 2] = now[at + 2]; shown[at + 3] = 255
  }
  function flush() {
    if (right <= left || bottom <= top) return
    overlay.putImageData(pixels, 0, 0, left, top, right - left, bottom - top)
    left = width; top = height; right = bottom = 0
  }
  function eachCovered(mask, x0, y0, change) {
    const stride = mask.data.length === mask.width * mask.height ? 1 : 4
    for (let my = 0; my < mask.height; my++) {
      const y = y0 + my
      if (y < 0 || y >= height) continue
      for (let mx = 0; mx < mask.width; mx++) {
        const x = x0 + mx
        const cover = mask.data[(my * mask.width + mx) * stride]
        if (x >= 0 && x < width && cover) change((y * width + x) * 4, cover, mx, my, x, y)
      }
    }
    touch(x0, y0, x0 + mask.width, y0 + mask.height)
  }

  // Smear carries the paint under the brush to the brush's next place.
  function smear(mask, x0, y0) {
    const side = mask.width
    if (held && x0 > 1 && y0 > 1 && x0 < width - side - 1 && y0 < height - side - 1) {
      const from = {
        x: Math.max(0, Math.min(width - side, held.x)),
        y: Math.max(0, Math.min(height - mask.height, held.y)),
      }
      const carried = new Uint8ClampedArray(side * mask.height * 4)
      for (let y = 0; y < mask.height; y++) {
        const start = ((from.y + y) * width + from.x) * 4
        carried.set(now.subarray(start, start + side * 4), y * side * 4)
      }
      eachCovered(mask, x0, y0, (at, cover, mx, my) => {
        const share = cover / 127
        const source = (my * side + mx) * 4
        for (let channel = 0; channel < 3; channel++) {
          now[at + channel] = clamp(trunc(carried[source + channel] * share + now[at + channel] * (1 - share) + .5))
        }
        put(at)
      })
    }
    held = { x: x0, y: y0 }
  }

  function smooth(mask, x0, y0) {
    const side = mask.width
    if (x0 <= 0 || y0 <= 0 || x0 >= width - side || y0 >= height - mask.height) return
    const changes = []
    eachCovered(mask, x0, y0, (at, cover, mx, my) => {
      if (my < 1 || my > mask.height - 2 || mx > side - 3) return
      const share = cover / 255
      for (let channel = 0; channel < 3; channel++) {
        let sum = 0
        for (let row = -1; row <= 1; row++) {
          const middle = at + channel + row * width * 4
          sum += now[middle - 4] + now[middle] + now[middle + 4]
        }
        changes.push(at + channel, trunc(sum * share / 9 + now[at + channel] * (1 - share) + .5))
      }
    })
    for (let index = 0; index < changes.length; index += 2) now[changes[index]] = changes[index + 1]
    for (let index = 0; index < changes.length; index += 6) put(changes[index])
  }

  // Tall blocks, twice as high as they are wide.
  function mosaic(mask, x0, y0) {
    const cell = 1 << size
    const wide = cell / 2
    eachCovered(mask, x0, y0, (at, cover, mx, my, x, y) => {
      const sx = Math.min(width - 1, x - x % wide + (wide >> 1))
      const from = ((y - y % cell) * width + sx) * 4
      for (let channel = 0; channel < 3; channel++) now[at + channel] = now[from + channel]
      put(at)
    })
  }

  const live = {
    smear, smooth, mosaic,
    'color-remover': paintThrough(colorEffects.greyscale({})),
    colorizer: paintThrough(tint(color)),
  }[name]
  function paintThrough(change) {
    return (mask, x0, y0) => eachCovered(mask, x0, y0, at => { change(now, now, at); put(at) })
  }
  function trail(mask, x0, y0) {
    eachCovered(mask, x0, y0, at => {
      if (shown[at + 3]) return
      invert(before, now, at)
      put(at)
    })
  }

  return {
    flush,
    draw(mask, { x, y }) {
      used = true
      ;(live ?? trail)(mask, Math.floor(x), Math.floor(y))
    },
    // With Option held the effect lands everywhere the wand didn't go.
    finish() {
      if (live || !used) return
      const change = (steppedEffects[name] ?? steppedEffects.inverter)({ width, height, option: option && ['color-shifter', 'posterizer'].includes(name), color })
      for (let at = 0; at < before.length; at += 4) {
        if (Boolean(shown[at + 3]) === option) { shown[at + 3] = 0; continue }
        change(before, now, at)
        put(at)
      }
      touch(0, 0, width, height)
    },
    pixelAt(x, y) {
      const at = (y * width + x) * 4
      return [...now.subarray(at, at + 3)]
    },
    get used() { return used },
  }
}
