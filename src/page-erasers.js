// The Big Eraser's effects. The program plays them with the slide show's own
// QuickTime transitions, from the picture to a blank page: 120 frames, a
// sixtieth of a second each (0x175e2, 0x13d1a8). Vanish just clears.
import { applyTransition, transitionStep, TRANSITION_MS } from './slide-transitions.js'

const effects = [
  ['Clock Face', 1, 7227], ['Iris Heart', 7, 7234], ['Iris Star', 9, 7218], ['Windmill', 23, 7244],
  ['Page Tear', 14, 7243], ['Spiral', 20, 7224], ['Implode', 5, 7232], ['Engulf', 2, 7228],
  ['Fade', 4, 7230], ['Explode', 3, 7229], ['Kaleidoscope', 11, 7237], ['Waterfall', 22, 7226],
  ['Wipe Right', 27, 7247], ['Vanish', null, null],
]
export const pageEraserNames = effects.map(([name]) => name)
export const pageEraserSound = index => effects[index]?.[2]

export function createPageEraser({ index, picture, blank, playSound, onCommit, onCancel, now = () => performance.now(),
  schedule = requestAnimationFrame, unschedule = cancelAnimationFrame }) {
  const [, transition, soundId] = effects[index] ?? effects.at(-1)
  let frame = null
  let sound = null
  let done = false

  function end(callback, ...details) {
    if (done) return
    done = true
    unschedule(frame)
    callback(...details)
  }
  return {
    play({ calm = false } = {}) {
      const context = blank.getContext('2d')
      context.fillStyle = '#fff'
      context.fillRect(0, 0, blank.width, blank.height)
      if (soundId) sound = playSound(soundId)
      if (transition === null || calm) { end(onCommit); return true }
      const start = now()
      const step = () => {
        const progress = (now() - start) / TRANSITION_MS
        const pose = transitionStep(transition, progress, blank.width, blank.height)
        applyTransition(pose, picture, blank)
        if (pose.under) picture.style.zIndex = 7 // Shrinking away in front of the blank page.
        if (progress >= 1) end(onCommit)
        else frame = schedule(step)
      }
      step()
      return true
    },
    cancel(reason) { sound?.stop?.(); end(onCancel, reason) },
  }
}
