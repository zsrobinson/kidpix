import { paintBrushIndex } from './paint-original.js'
import { soundEngine } from './sound-engine.js'

// The *Snd sections of KPD3.cfg, by tool: the sound of the press, the loop
// while painting, the sound of the release, one for each thing a brush leaves,
// and those for turning down, right, up and left. `steady` loops run while the
// button is held; the rest only while the pointer moves.
const strokes = ([begin, loop, end = 0], turns, steady = false) => ({ begin, loop, end, turns, steady })
const each = special => ({ special })

const drawing = {
  pencil: strokes([7286, 7287], [7283, 7285, 7284, 0]),
  chalk: strokes([7259, 7263], [7257, 0, 7258, 7258]),
  crayon: strokes([7269, 7271], [7267, 7267, 7268, 0]),
  marker: strokes([7273, 7274], [7275, 7277, 7276, 7278]),
}
const shaping = {
  line: strokes([0, 7314, 7315], null, true),
  curve: strokes([0, 7316, 7317], null, true),
  rectangle: strokes([0, 7314], null, true),
  'filled-rectangle': strokes([0, 7316, 7317], null, true),
  ellipse: strokes([0, 7314], null, true),
  'filled-ellipse': strokes([0, 7316, 7317], null, true),
  polygon: strokes([0, 7314, 7315], null, true),
  'filled-polygon': strokes([0, 7316, 7317], null, true),
}
const cutting = {
  freehand: strokes([0, 7313]),
  rectangle: strokes([0, 7314], null, true),
  ellipse: strokes([0, 7314], null, true),
  polygon: strokes([0, 7314, 7315], null, true),
}
const realistic = [
  strokes([7289, 0], [7295, 7292, 7296, 7293]),
  strokes([0, 7279, 7325], [0, 0, 7322, 7322], true),
  strokes([7302, 7305], [7299, 7299, 7300, 7300]),
  strokes([7288, 7343, 7359]),
  strokes([0, 7326, 7327], [7322, 0, 0, 7322]),
  strokes([0, 7349, 7348]),
  strokes([0, 7349, 7350]),
  strokes([0, 7281, 7329], [7322, 7322, 0, 0]),
  strokes([0, 7338, 7339]),
  strokes([0, 7332]),
  strokes([0, 7334, 7335], [7322, 0, 7322, 0]),
  strokes([0, 7336, 7337], [7322, 7322, 0, 0]),
  strokes([0, 7338, 7339], [7322, 7322, 0, 0]),
  strokes([0, 7340], [0, 0, 7322, 7322], true),
  strokes([0, 7345, 7346], [0, 0, 7322, 0]),
  strokes([0, 7341, 7342], [7322, 0, 0, 0]),
  strokes([0, 7321, 7323], [7322, 7322, 7322, 7322]),
  strokes([0, 7328, 7329]),
  strokes([0, 7324, 7325]),
  strokes([0, 7332], null, true),
]
const wacky = {
  pyramid: strokes([0, 7374, 7375], null, true),
  'drippy-paint': { ...strokes([0, 7343]), special: 7380 },
  fracture: strokes([0, 7318], null, true),
  'triangle-swirls': strokes([0, 7369]),
  'green-hoops': strokes([0, 7356]),
  'pixie-dust': strokes([7361, 7362, 7363], null, true),
  kooshie: strokes([0, 7377], null, true),
  'leaky-pen': strokes([0, 7365], null, true),
  'scratchy-pen': strokes([0, 7385], null, true),
  'spiral-pen': strokes([0, 7387, 7388]),
  'zig-zag-pen': strokes([0, 7364]),
  bricks: each(7353),
  logs: each(7371),
  window: strokes([0, 7355]),
  'french-door': strokes([0, 7378]),
  'wood-door': strokes([0, 7357]),
  roof: strokes([0, 7376]),
  'dot-to-dots': each(7384),
  'abc-text': each(7431),
  rainbow: strokes([0, 7432], null, true),
  'color-tiles': strokes([0, 7373]),
  kaleidoscope: strokes([0, 7382]),
  splats: strokes([0, 7386], null, true),
  'fractal-trees': strokes([7379, 0]),
}

// One press of the Mega Mixer, one sound.
const mega = {
  invert: 7411, nuclear: 7398, emboss: 7391, lighten: 7413, sepia: 7404, colorize: 7401, 'color-cycle': 7394,
  greyscale: 7414, pixellate: 7417, posterize: 7408, solarize: 7402, pinch: 7422, spherize: 7399, weave: 7405,
  bubble: 7400, burlap: 7419, spin: 7403, shatter: 7410, swirl: 7426, noise: 7392, flip: 7425, mosaic: 7406,
}
const passing = strokes([7255, 7256], [0, 0, 7251, 7252])
const effect = strokes([7255, 7256, 7317], [0, 0, 7251, 7252])
const wand = {
  smear: strokes([7295, 0], [7297, 7296, 7295, 7298]),
  smooth: strokes([7255, 7256], [7252, 7251, 0, 0]),
  'color-remover': passing,
  colorizer: passing,
  inverter: passing,
}

function soundsFor({ tool, variant = '', mode, fill, ...options }) {
  const name = variant.toLowerCase().replaceAll(' ', '-')
  if (Object.hasOwn(drawing, tool)) return shaping[fill && shaping[`filled-${name}`] ? `filled-${name}` : name] ?? drawing[tool]
  if (tool === 'bucket') return { begin: mode === 'blend' ? 7215 : name === 'solid' ? 7217 : 7216, lingers: true }
  if (tool === 'mixer') return mode === 'wand' ? wand[name] ?? effect : { begin: mega[name], lingers: true }
  if (tool === 'scissors') return cutting[name]
  if (!['brush', 'paint', 'paintbrush'].includes(tool)) return null
  return mode === 'wacky' ? wacky[name] : realistic[paintBrushIndex({ variant, ...options })]
}

const rest = 50
const interval = 10

export function createPaintAudio(base, engine = base ? soundEngine() : null, now = () => performance.now()) {
  const voices = new Map()
  let held = null

  const url = id => `${base}wacky-sounds/${id}.mp3`

  // Each sound has one voice: asking for it again restarts it.
  function play(id, loop = false) {
    voices.get(id)?.stop()
    const voice = engine.play(url(id), { loop, volume: 0.42 })
    voices.set(id, voice)
  }
  const quiet = id => { if (id) voices.get(id)?.stop() }
  const playing = id => Boolean(id && voices.get(id)?.playing)

  function turn({ sounds, heading }, dx, dy) {
    if (!sounds.turns) return
    const across = Math.abs(dx) > Math.abs(dy)
    const by = across ? dx : dy
    const side = by > 0 ? across ? 1 : 0 : by < 0 ? across ? 3 : 2 : -1
    const axis = across ? 'x' : 'y'
    const id = sounds.turns[side]
    if (!id || heading[axis] === side) return
    for (const other of sounds.turns) quiet(other)
    play(id)
    heading[axis] = side
  }

  // The program does this each time it looks at the pointer (0x136e22).
  function poll() {
    if (!held) return
    const { sounds, last, at } = held
    const moved = at.x !== last.x || at.y !== last.y
    held.last = at
    quiet(sounds.end)
    if (playing(sounds.begin)) return
    if (sounds.loop) {
      const running = playing(sounds.loop)
      if (sounds.steady) {
        if (!running) play(sounds.loop, true)
      } else if (moved) {
        if (!running) play(sounds.loop, true)
        held.movedAt = now()
      } else if (running && now() - held.movedAt > rest) quiet(sounds.loop)
    }
    if (moved) turn(held, at.x - last.x, at.y - last.y)
  }

  function stop(complete = false) {
    if (!held) return
    const { sounds, timer } = held
    clearInterval(timer)
    held = null
    if (sounds.lingers) return
    for (const id of [sounds.begin, sounds.loop, sounds.special, ...sounds.turns ?? []]) quiet(id)
    if (complete && sounds.end) play(sounds.end)
  }

  return {
    prepare(options) {
      const sounds = base && soundsFor(options)
      if (!sounds) return
      const { begin, loop, end, special, turns = [] } = sounds
      for (const id of new Set([begin, loop, end, special, ...turns ?? []])) if (id) engine.prepare(url(id))
    },
    start(options, point) {
      stop()
      const sounds = base && soundsFor(options)
      if (!sounds) return
      if (sounds.begin) play(sounds.begin)
      held = { sounds, last: point, at: point, movedAt: now(), heading: {}, timer: sounds.loop || sounds.turns ? setInterval(poll, interval) : null }
    },
    move(point) { if (held) held.at = point },
    // A brush left something on the page. Paint already dripping isn't cut short.
    mark(patient = false) {
      const id = held?.sounds.special
      if (id && !(patient && playing(id))) play(id)
    },
    stop,
    destroy() {
      if (held) clearInterval(held.timer)
      held = null
      for (const voice of voices.values()) voice.stop()
      voices.clear()
    },
  }
}
