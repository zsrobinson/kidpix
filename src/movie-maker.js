// Films a picture or a Slide Show as it plays, with its sounds. Pictures are
// drawn on a canvas the browser records, so a movie takes as long to make as
// to watch. Speech stays out of it: browsers do not hand over their voices.
import { chosen, transitionStep, TRANSITION_MS } from './slide-transitions.js';

const WIDTH = 720, HEIGHT = 542;
const types = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export const movieType = () => globalThis.MediaRecorder && HTMLCanvasElement.prototype.captureStream
  ? types.find(type => MediaRecorder.isTypeSupported(type)) ?? null : null;
const page = (width = WIDTH, height = HEIGHT) => Object.assign(document.createElement('canvas'), { width, height });

// The same step the player gives its two picture elements, on a canvas.
export function drawTransition(context, step, from, to, spare = page()) {
  const move = (style = '') => {
    context.translate(WIDTH / 2, HEIGHT / 2);
    for (const [, name, values] of style.matchAll(/(translateX|translate|scale)\(([^)]*)\)/g)) {
      const [x, y = 0] = values.split(',').map(parseFloat);
      if (name === 'scale') context.scale(x, x); else context.translate(x / 100 * WIDTH, y / 100 * HEIGHT);
    }
    context.translate(-WIDTH / 2, -HEIGHT / 2);
  };
  const old = () => { if (!from) return; context.save(); move(step.from); context.drawImage(from, 0, 0); context.restore(); };
  if (!step.under) old();
  context.save();
  if (step.clip) context.clip(new Path2D(step.clip));
  if (step.opacity !== undefined) context.globalAlpha = step.opacity;
  move(step.to);
  let picture = to;
  if (step.mask) {
    const [full, none] = [...step.mask.matchAll(/(-?[\d.]+)%/g)].map(match => parseFloat(match[1]) / 100);
    const soft = spare.getContext('2d'), edge = soft.createLinearGradient(0, HEIGHT * (1 - full), 0, HEIGHT * (1 - none));
    edge.addColorStop(0, '#000'); edge.addColorStop(1, 'transparent');
    soft.globalCompositeOperation = 'copy'; soft.drawImage(to, 0, 0);
    soft.globalCompositeOperation = 'destination-in'; soft.fillStyle = edge; soft.fillRect(0, 0, WIDTH, HEIGHT);
    picture = spare;
  }
  context.drawImage(picture, 0, 0);
  context.restore();
  if (step.under) old();
}

// Red from the left eye, green and blue from the right.
export function mergeEyes(context, left, right, spare) {
  const { width, height } = context.canvas, tint = spare.getContext('2d');
  context.globalCompositeOperation = 'copy';
  for (const [eye, color] of [[left, '#f00'], [right, '#0ff']]) {
    tint.globalCompositeOperation = 'copy'; tint.drawImage(eye, 0, 0);
    tint.globalCompositeOperation = 'multiply'; tint.fillStyle = color; tint.fillRect(0, 0, spare.width, spare.height);
    context.drawImage(spare, 0, 0, width, height);
    context.globalCompositeOperation = 'lighter';
  }
  context.globalCompositeOperation = 'source-over';
}

// `reels` say what to film: a picture, how long (or null for as long as it
// lasts), its transition and which sounds. Call it from the click itself, so
// the browser lets its sound start.
export function makeMovie({ reels, soundtrack = null, background = '#000', stereo = false, small = false, createScene, prepare, drawLayers, load, onProgress = () => {}, signal }) {
  const type = movieType(), Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  const audio = new Context(), mixed = audio.createMediaStreamDestination();
  audio.resume?.().catch(() => {});
  // Without a source of its own, a quiet movie would have no sound track at all.
  const quiet = audio.createConstantSource();
  quiet.offset.value = 0; quiet.connect(mixed); quiet.start();
  const screen = small ? page(320, 240) : page(), context = screen.getContext('2d');
  const eyes = stereo ? [page(), page()] : [page()], spare = page(), tint = page();
  const holder = document.createElement('div');
  holder.className = 'movie-reels';
  document.body.append(holder);

  const decoded = new Map();
  // A file whose sound cannot be read is filmed without it.
  const listen = src => {
    if (!decoded.has(src)) decoded.set(src, load(src).then(bytes => audio.decodeAudioData(bytes)).catch(() => null));
    return decoded.get(src);
  };
  const imageOf = async source => {
    if (typeof source !== 'string') return null;
    const image = new Image();
    image.src = source;
    await image.decode();
    return image;
  };
  function start(buffer, { gain = 1, loop = false, offset = 0 } = {}) {
    if (!buffer) return null;
    const source = audio.createBufferSource(), level = audio.createGain();
    level.gain.value = gain;
    source.buffer = buffer; source.loop = loop;
    source.connect(level).connect(mixed);
    source.start(0, offset);
    return source;
  }

  async function open(reel) {
    const { picture } = reel, { paint, backdrop } = picture;
    await prepare(picture);
    const root = document.createElement('div');
    holder.append(root);
    const scene = createScene(root, root, () => {});
    scene.silent = true;
    scene.restore(picture.objects ?? []);
    const layers = await Promise.all(eyes.map(async (_, right) => {
      const under = page(), over = page(), draw = under.getContext('2d');
      draw.fillStyle = 'white'; draw.fillRect(0, 0, WIDTH, HEIGHT);
      for (const source of [right && backdrop?.rightSrc || paint?.background || (!paint ? picture.preview : null), paint?.art]) {
        const image = await imageOf(source);
        if (image) draw.drawImage(image, 0, 0, WIDTH, HEIGHT);
      }
      if (right && backdrop?.layers?.length) await drawLayers(over.getContext('2d'), backdrop.layers, true);
      else { const image = await imageOf(paint?.foreground); if (image) over.getContext('2d').drawImage(image, 0, 0, WIDTH, HEIGHT); }
      return { under, over };
    }));
    await Promise.all([...root.querySelectorAll('img')].map(image => image.decode().catch(() => {})));
    const tracks = await Promise.all((reel.sounds ? [picture.sound?.src, picture.narration?.src] : []).map(src => src ? listen(src) : null));
    const movies = await Promise.all((picture.objects ?? []).filter(object => object.kind === 'video').map(async object => ({ buffer: await listen(object.src), offset: object.time ?? 0 })));
    const natural = Math.max(await scene.playingTime(), ...tracks.map(track => track?.duration ?? 0));
    const right = stereo ? await scene.rightEye() : null;
    return { reel, scene, root, layers, tracks, movies, right, seconds: reel.seconds ?? Math.max(reel.least ?? 3, natural), sources: [] };
  }
  function close(open) {
    if (!open) return;
    for (const source of open.sources) source?.stop();
    open.scene.setPlaying(false);
    open.scene.restore([]);
    open.root.remove();
  }
  const views = eyes.map(() => page());
  // Each eye's view of one picture as it is now.
  function show(open, into) {
    open.layers.forEach(({ under, over }, eye) => {
      const draw = into[eye].getContext('2d');
      draw.drawImage(under, 0, 0);
      open.scene.draw(draw, eye ? open.right.now() : null);
      draw.drawImage(over, 0, 0);
    });
  }
  function print() {
    if (stereo) mergeEyes(context, eyes[0], eyes[1], tint);
    else context.drawImage(eyes[0], 0, 0, screen.width, screen.height);
  }

  const stopped = () => new DOMException('Stopped', 'AbortError');
  // Calls back with the seconds filmed so far, leaving out time on hold.
  function film(seconds, draw) {
    return new Promise((resolve, reject) => {
      let done = 0, last = null;
      const step = now => {
        if (signal?.aborted) { reject(stopped()); return; }
        if (last !== null && !document.hidden) done += Math.min(.25, (now - last) / 1000);
        last = now;
        try { draw(Math.min(done, seconds)); } catch (error) { reject(error); return; }
        if (done < seconds) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  return (async () => {
    let recorder = null, current = null, next = null, old = null;
    const chunks = [];
    const hold = () => { if (recorder?.state === 'recording') recorder.pause(); return audio.suspend(); };
    const go = async () => { await audio.resume(); if (recorder?.state === 'paused') recorder.resume(); };
    const seen = () => { if (document.hidden) hold(); else go(); };
    try {
      const song = soundtrack && await listen(soundtrack);
      context.fillStyle = background; context.fillRect(0, 0, screen.width, screen.height);
      next = open(reels[0]);
      for (const [index, reel] of reels.entries()) {
        current = await next;
        next = reels[index + 1] ? open(reels[index + 1]) : null;
        next?.catch(() => {});
        if (signal?.aborted) throw stopped();
        const share = (index + 1) / reels.length, total = current.seconds + (reel.transition === undefined ? 0 : TRANSITION_MS / 1000);
        const report = seconds => onProgress(Math.min(1, share - (1 - seconds / total) / reels.length));
        const effect = reel.transition === undefined ? null : chosen(reel.transition);
        if (!recorder) {
          // A movie that starts without a transition starts on its picture, however slow the first frames are.
          if (effect === null || effect === 30) { show(current, eyes); print(); }
          const stream = new MediaStream([...screen.captureStream(30).getVideoTracks(), ...mixed.stream.getAudioTracks()]);
          recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: small ? 1e6 : 8e6, audioBitsPerSecond: 128000 });
          recorder.addEventListener('dataavailable', event => { if (event.data.size) chunks.push(event.data); });
          recorder.start(1000);
          document.addEventListener('visibilitychange', seen);
          if (song) start(song, { loop: true });
        } else await go();
        let spent = 0;
        const wave = reel.wave?.();
        if (wave) start(await listen(wave), { gain: .65 });
        if (effect !== null && effect !== 30) {
          const seconds = spent = TRANSITION_MS / 1000;
          show(current, views);
          await film(seconds, at => {
            const step = transitionStep(effect, at / seconds, WIDTH, HEIGHT);
            eyes.forEach((canvas, eye) => {
              const draw = canvas.getContext('2d');
              draw.fillStyle = background; draw.fillRect(0, 0, WIDTH, HEIGHT);
              drawTransition(draw, step, old?.[eye], views[eye], spare);
            });
            print(); report(at);
          });
        }
        await hold();
        current.scene.setPlaying(true);
        await current.scene.mediaReady();
        await go();
        const { narration } = reel.picture;
        current.sources = [...current.tracks.map((track, i) => start(track, { gain: i === 0 && narration ? .42 : 1 })),
          ...current.movies.map(({ buffer, offset }) => start(buffer, { loop: true, offset: buffer && offset < buffer.duration ? offset : 0 }))];
        await film(current.seconds, at => { show(current, eyes); print(); report(spent + at); });
        old = eyes.map(canvas => { const kept = page(); kept.getContext('2d').drawImage(canvas, 0, 0); return kept; });
        if (next) await hold();
        close(current);
        current = null;
      }
      await new Promise(resolve => { recorder.addEventListener('stop', resolve, { once: true }); recorder.stop(); });
      return new Blob(chunks, { type: type.split(';')[0] });
    } finally {
      document.removeEventListener('visibilitychange', seen);
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      close(current);
      next?.then(close, () => {});
      holder.remove();
      audio.close().catch(() => {});
    }
  })();
}
