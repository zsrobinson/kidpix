// Keep the browser play result with the Audio without changing caller APIs.
// paused is initially true even while play() is pending: only terminal events
// or a rejected play request release an owned source completion gate.
const playback = new WeakMap();
const terminalEvents = ['ended', 'error', 'pause', 'abort', 'emptied'];

// With tool sounds off a cue still runs, silently, so whatever waits for it goes on.
let silent = false;
export const setToolSounds = on => { silent = !on; };
export const toolSoundsOff = () => silent;

export function playUiAudio(audio, { always = false } = {}) {
  if (silent && !always) audio.muted = true;
  let result;
  try { result = audio.play(); } catch (error) { result = Promise.reject(error); }
  const promise = Promise.resolve(result);
  playback.set(audio, promise);
  // Every cue owns a media player until it is collected. Hand it back once the
  // cue is over, so an app left open all day does not run the browser out.
  const over = () => {
    for (const event of terminalEvents) audio.removeEventListener?.(event, over);
    setTimeout(() => {
      if (!audio.ended && !audio.paused) return;
      audio.removeAttribute?.('src');
      audio.load?.();
    }, 1000);
  };
  for (const event of terminalEvents) audio.addEventListener?.(event, over);
  // Fire-and-forget callers are permitted; observers still see the rejection.
  promise.catch(over);
  return audio;
}

export function observeUiAudio(audio, onComplete) {
  let active = true;
  let watch = null;
  const cleanup = () => {
    active = false;
    clearTimeout(watch);
    for (const event of terminalEvents) audio.removeEventListener?.(event, finish);
  };
  function finish() {
    if (!active) return;
    cleanup();
    onComplete();
  }
  for (const event of terminalEvents) audio.addEventListener?.(event, finish);
  playback.get(audio)?.catch(finish);
  if (audio.ended || audio.error) finish();
  // An interrupted player can stall without any terminal event. A cue whose
  // clock has stopped must not hold its animation, so check that it advances.
  if (active && typeof audio.currentTime === 'number') {
    let last = audio.currentTime;
    const check = () => {
      if (!active) return;
      if (audio.currentTime === last) { finish(); return; }
      last = audio.currentTime;
      watch = setTimeout(check, 5000);
    };
    watch = setTimeout(check, 5000);
  }
  return cleanup;
}
