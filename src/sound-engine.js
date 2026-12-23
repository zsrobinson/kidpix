// Short effects on Web Audio. Media elements cost a player each, and seeking or
// restarting one mid-stroke stalls the page on iPad; decoded buffers do neither.
const unlockEvents = ['pointerdown', 'pointerup', 'touchend', 'keydown'];

export function createSoundEngine({ Context, load, target } = {}) {
  const buffers = new Map();
  let context = null;

  function wake() {
    if (!context) {
      try { context = new Context(); } catch { return; }
    }
    // Safari also reports "interrupted" after a call, Siri or a locked screen.
    if (context.state !== 'running') context.resume?.()?.catch?.(() => {});
  }
  if (Context) for (const type of unlockEvents) target?.addEventListener(type, wake, { capture: true, passive: true });

  function bytes(url) {
    if (!buffers.has(url)) {
      const entry = { data: null, buffer: null, ready: null };
      entry.data = load(url);
      entry.data.catch(() => buffers.delete(url));
      buffers.set(url, entry);
    }
    return buffers.get(url);
  }

  function decoded(url) {
    const entry = bytes(url);
    entry.ready ??= entry.data.then(data => context.decodeAudioData(data)).then(buffer => { entry.buffer = buffer; return buffer; });
    entry.ready.catch(() => buffers.delete(url));
    return entry;
  }

  return {
    get state() { return context?.state ?? 'closed'; },
    // Fetch before a stroke needs it. Decoding waits for the first gesture.
    prepare(url) {
      if (!Context) return;
      if (context) decoded(url); else bytes(url);
    },
    muted: false,
    play(url, { loop = false, volume = 1, always = false } = {}) {
      if (this.muted && !always) volume = 0;
      let source = null, gain = null, stopped = false, ended = false;
      const handle = {
        url, loop,
        get playing() { return !stopped && !ended; },
        stop() {
          if (stopped) return;
          stopped = true;
          if (!source) return;
          // A few milliseconds of fade avoids the click of a cut waveform.
          const now = context.currentTime;
          gain.gain.setValueAtTime(volume, now);
          gain.gain.linearRampToValueAtTime(0, now + 0.012);
          source.stop(now + 0.015);
        },
      };
      if (!Context) return handle;
      if (!context) wake();
      if (!context) return handle;
      const asked = performance.now();
      function start(buffer) {
        // A one-shot that arrives late would sound detached from its gesture.
        if (stopped || !loop && performance.now() - asked > 250) { ended = true; return; }
        gain = context.createGain();
        gain.gain.value = volume;
        source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = loop;
        source.connect(gain).connect(context.destination);
        source.onended = () => { ended = true; source.disconnect(); gain.disconnect(); };
        source.start();
      }
      const entry = decoded(url);
      if (entry.buffer) start(entry.buffer); else entry.ready.then(start, () => { ended = true; });
      return handle;
    },
  };
}

let shared;
export function soundEngine() {
  if (!shared) {
    // Media elements already play through the iPad's silent mode; keep brushes
    // consistent with the button sounds beside them.
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* Optional API. */ }
    shared = createSoundEngine({
      Context: globalThis.AudioContext ?? globalThis.webkitAudioContext,
      target: globalThis.window,
      load: url => fetch(url).then(response => {
        if (!response.ok) throw new Error(`Sound unavailable: ${response.status}`);
        return response.arrayBuffer();
      }),
    });
  }
  return shared;
}
