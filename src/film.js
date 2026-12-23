// Still frames out of the animated WebPs the library stores. A browser plays
// those files but cannot stop on a frame, step through them or say which one
// is showing, and the original's animations do all three.
const films = new Map();
const kept = 4;

export function webpFrames(buffer) {
  const data = new Uint8Array(buffer), view = new DataView(buffer);
  const tag = at => String.fromCharCode(...data.subarray(at, at + 4));
  const int24 = at => data[at] | data[at + 1] << 8 | data[at + 2] << 16;
  if (tag(0) !== 'RIFF' || tag(8) !== 'WEBP') throw new Error('Not a WebP picture');
  const film = { width: 0, height: 0, frames: [] };
  let time = 0;
  for (let at = 12; at + 8 <= data.length;) {
    const type = tag(at), size = view.getUint32(at + 4, true), body = at + 8;
    if (type === 'VP8X') { film.width = int24(body + 4) + 1; film.height = int24(body + 7) + 1; }
    if (type === 'ANMF') {
      const flags = data[body + 15], width = int24(body + 6) + 1, height = int24(body + 9) + 1, ms = int24(body + 12);
      film.frames.push({ x: int24(body) * 2, y: int24(body + 3) * 2, width, height, start: time, ms,
        blend: !(flags & 2), clear: Boolean(flags & 1), data: still(data.subarray(body + 16, body + size), width, height) });
      time += ms;
    }
    at = body + size + (size & 1);
  }
  film.duration = time;
  return film;
}

// One frame's chunks as a picture file of their own.
function still(chunks, width, height) {
  const lossy = String.fromCharCode(...chunks.subarray(0, 4)) === 'ALPH';
  const head = lossy ? 30 : 12;
  const file = new Uint8Array(head + chunks.length), view = new DataView(file.buffer);
  const text = (at, value) => { for (let i = 0; i < 4; i++) file[at + i] = value.charCodeAt(i); };
  text(0, 'RIFF'); view.setUint32(4, file.length - 8, true); text(8, 'WEBP');
  if (lossy) {
    text(12, 'VP8X'); view.setUint32(16, 10, true);
    file[20] = 16;
    for (const [at, value] of [[24, width - 1], [27, height - 1]]) { file[at] = value; file[at + 1] = value >> 8; file[at + 2] = value >> 16; }
  }
  file.set(chunks, head);
  return file;
}

export function frameAtTime(film, ms) {
  if (!film.duration) return 0;
  const time = ((ms % film.duration) + film.duration) % film.duration;
  const index = film.frames.findIndex(frame => time < frame.start + frame.ms);
  return index < 0 ? film.frames.length - 1 : index;
}

export function loadFilm(url) {
  if (films.has(url)) {
    const film = films.get(url);
    films.delete(url); films.set(url, film);
    return film;
  }
  const loading = (async () => {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Animation unavailable');
    return createFilm(webpFrames(await response.arrayBuffer()));
  })();
  loading.catch(() => films.delete(url));
  films.set(url, loading);
  while (films.size > kept) films.delete(films.keys().next().value);
  return loading;
}

// Bitmaps kept decoded for one film; a frame only covers what changed.
const decodedBytes = 48e6;

function createFilm(film) {
  const pictures = new Map(), shown = new WeakMap();
  let held = 0, queue = Promise.resolve();
  const bytes = index => film.frames[index].width * film.frames[index].height * 4;
  function picture(index) {
    let bitmap = pictures.get(index);
    if (bitmap) pictures.delete(index);
    else {
      bitmap = createImageBitmap(new Blob([film.frames[index].data], { type: 'image/webp' }));
      bitmap.catch(() => {});
      held += bytes(index);
    }
    pictures.set(index, bitmap);
    return bitmap;
  }
  function trim() {
    for (const [index, bitmap] of pictures) {
      if (held <= decodedBytes) return;
      pictures.delete(index);
      held -= bytes(index);
      bitmap.then(item => item.close(), () => {});
    }
  }
  const whole = frame => !frame.blend && frame.width === film.width && frame.height === film.height;
  function lay(context, bitmap, index) {
    const prior = film.frames[index - 1], frame = film.frames[index];
    if (!prior) context.clearRect(0, 0, film.width, film.height);
    else if (prior.clear) context.clearRect(prior.x, prior.y, prior.width, prior.height);
    if (!frame.blend) context.clearRect(frame.x, frame.y, frame.width, frame.height);
    context.drawImage(bitmap, frame.x, frame.y);
  }
  async function paint(target, index) {
    const showing = shown.get(target) ?? -1;
    if (index === showing) return;
    let from = index > showing ? showing + 1 : 0;
    for (let at = index; at > from; at--) if (whole(film.frames[at])) from = at;
    const context = target.getContext('2d');
    if (index - from < 4) {
      const bitmaps = await Promise.all(film.frames.slice(from, index + 1).map((_, offset) => picture(from + offset)));
      bitmaps.forEach((bitmap, offset) => lay(context, bitmap, from + offset));
    } else {
      // A long way to go is built out of sight, so it never flashes past.
      const build = document.createElement('canvas');
      build.width = film.width; build.height = film.height;
      const hidden = build.getContext('2d');
      if (from) hidden.drawImage(target, 0, 0);
      for (let at = from; at <= index; at++) { lay(hidden, await picture(at), at); trim(); }
      context.clearRect(0, 0, film.width, film.height);
      context.drawImage(build, 0, 0);
    }
    shown.set(target, index);
    trim();
  }
  return {
    ...film,
    canvas() {
      const canvas = document.createElement('canvas');
      canvas.width = film.width; canvas.height = film.height;
      return canvas;
    },
    ahead(index) { picture((index + 1) % film.frames.length); },
    // Frames build on each other, so drawing takes turns.
    paint(target, index) {
      const work = queue.then(() => paint(target, index));
      queue = work.catch(() => { shown.delete(target); });
      return work;
    },
  };
}
