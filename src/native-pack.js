// Draws the control archives exported by scripts/native-pack.py: registered
// sprites, timed scripts and the button tables that choose between them.
import { original } from './library.js';
import { soundEngine } from './sound-engine.js';

const loading = new Map();

export function loadPack(name, { url = original, fetcher = globalThis.fetch } = {}) {
  if (!loading.has(name)) {
    const pack = (async () => {
      const response = await fetcher(url(`ui/packs/${name}.json`));
      if (!response.ok) throw new Error(`Art unavailable: ${name}`);
      const manifest = await response.json();
      const sheets = manifest.sheets.map(file => {
        const image = new Image();
        image.src = url(`ui/packs/${file}`);
        return image;
      });
      // Everything but the animated cast is needed before the first draw.
      await sheets[0].decode();
      return createPack(manifest, sheets, url);
    })();
    pack.catch(() => loading.delete(name));
    loading.set(name, pack);
  }
  return loading.get(name);
}

export function createPack(manifest, sheets, url = original) {
  const parts = (id, step = -1) => manifest.scripts[id]?.frames.at(step)?.[1] ?? [];
  const bounds = ids => {
    const all = ids.flatMap(id => manifest.scripts[id]?.frames.flatMap(frame => frame[1]) ?? []);
    if (!all.length) return null;
    const left = Math.min(...all.map(part => part[1])), top = Math.min(...all.map(part => part[2]));
    return [left, top,
      Math.max(...all.map(([id, x]) => x + manifest.sprites[id][3])) - left,
      Math.max(...all.map(([id, , y]) => y + manifest.sprites[id][4])) - top];
  };
  return {
    ...manifest, parts, bounds,
    draw(context, list, dx = 0, dy = 0) {
      for (const [id, x, y] of list) {
        const [sheet, sx, sy, w, h] = manifest.sprites[id];
        const image = sheets[sheet];
        if (image.complete && image.naturalWidth) context.drawImage(image, sx, sy, w, h, x + dx, y + dy, w, h);
      }
    },
    ready: async () => { await Promise.all(sheets.map(sheet => sheet.decode())); },
    sound: id => manifest.sounds[id] && url(`ui/packs/${manifest.sounds[id]}`),
  };
}

export const rectStyle = ([x, y, w, h]) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;

// Which frame a script shows after some ticks. Past the end it holds the last
// pose, or starts over when the script repeats.
export function frameAt(script, tick, loop = false) {
  const total = script.frames.reduce((sum, frame) => sum + frame[0], 0);
  if (!total) return { index: script.frames.length - 1, done: true };
  if (tick >= total) {
    if (!loop) return { index: script.frames.length - 1, done: true };
    tick %= total;
  }
  let end = 0;
  const index = script.frames.findIndex(frame => tick < (end += frame[0]));
  return { index, done: false };
}

// One canvas showing one script at a time.
export function createActor(pack, ids, { layer, quiet = () => false, className = '' } = {}) {
  const rect = pack.bounds(ids);
  const element = document.createElement('canvas');
  element.className = `pack-actor ${className}`;
  element.setAttribute('aria-hidden', 'true');
  [element.width, element.height] = rect.slice(2);
  element.style.cssText = rectStyle(rect);
  layer?.append(element);
  const context = element.getContext('2d');
  let timer = null, current = null, shown = null;

  function paint(list, dx, dy) {
    context.clearRect(0, 0, element.width, element.height);
    pack.draw(context, list, dx - rect[0], dy - rect[1]);
  }
  function stop() { clearTimeout(timer); timer = null; current = null; }
  const actor = {
    element, rect,
    get script() { return shown; },
    get playing() { return current !== null; },
    stop,
    clear() { stop(); shown = null; context.clearRect(0, 0, element.width, element.height); },
    // Hold one pose without its sound; the end of a script is its settled state.
    show(id, { step = -1, dx = 0, dy = 0 } = {}) {
      stop();
      shown = id;
      element.dataset.script = id;
      paint(pack.parts(id, step), dx, dy);
    },
    play(id, { loop = false, onEnd, dx = 0, dy = 0, silent = false } = {}) {
      stop();
      const script = pack.scripts[id];
      if (!script) { onEnd?.(); return; }
      shown = current = id;
      element.dataset.script = id;
      let tick = 0, last = -1, cue = 0;
      const step = () => {
        const { index, done } = frameAt(script, tick, loop);
        while (cue < script.sounds.length && script.sounds[cue][0] <= tick) {
          const source = pack.sound(script.sounds[cue++][1]);
          if (source && !silent && !quiet()) soundEngine().play(source, { volume: .65 });
        }
        if (index !== last) { last = index; paint(script.frames[index][1], dx, dy); }
        if (done) { stop(); onEnd?.(); return; }
        tick++;
        timer = setTimeout(step, script.ms);
      };
      step();
    },
    dispose() { stop(); element.remove(); },
  };
  return actor;
}

const overlapping = regions => {
  const left = Math.min(...regions.map(r => r[0])), top = Math.min(...regions.map(r => r[1]));
  const right = Math.max(...regions.map(r => r[2])), bottom = Math.max(...regions.map(r => r[3]));
  return { rect: [left, top, right - left, bottom - top],
    clip: regions.length < 2 ? '' : `path("${regions.map(r => `M${r[0] - left} ${r[1] - top}H${r[2] - left}V${r[3] - top}H${r[0] - left}Z`).join('')}")` };
};

// A real <button> over the art, so keyboards and screen readers work, with the
// original's press, release, rollover, selected and disabled scripts behind it.
export function createPackButton(pack, record, { layer, label, action, onPress, quiet, className = '' }) {
  const [rest, pressed, chosen, disabled] = record.states;
  // Radio buttons can't be pressed again, so the art calls their chosen look disabled.
  const selected = chosen || (record.group ? disabled : 0);
  const used = [...new Set([rest, pressed, selected, disabled, record.hover].filter(id => pack.scripts[id]))];
  const actor = createActor(pack, used, { layer, quiet });
  const region = overlapping(record.region ?? (() => {
    const [x, y, w, h] = pack.bounds([record.hover && pack.scripts[record.hover] ? record.hover : rest]);
    return [[x, y, x + w, y + h]];
  })());
  const element = document.createElement('button');
  element.type = 'button';
  element.className = `pack-hit ${className}`;
  element.title = label;
  element.setAttribute('aria-label', label);
  if (action) element.dataset.action = action;
  element.style.cssText = rectStyle(region.rect);
  if (region.clip) element.style.clipPath = region.clip;
  layer.append(element);

  let on = false, over = false, held = false;
  const settled = () => element.disabled && disabled ? disabled : on && selected ? selected : rest;
  const settle = () => { held = false; actor.show(settled()); };
  const release = () => {
    if (!held) return;
    held = false;
    if (on && selected) actor.show(selected);
    else actor.play(rest);
  };
  element.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch' || element.disabled || held) return;
    over = true;
    if (!on && record.hover) actor.play(record.hover, { loop: record.loops });
  });
  element.addEventListener('pointerleave', () => {
    over = false;
    if (held) release(); else if (!element.disabled) settle();
  });
  element.addEventListener('pointerdown', event => {
    if (event.button || element.disabled) return;
    held = true;
    actor.play(pressed);
  });
  element.addEventListener('pointercancel', settle);
  element.addEventListener('pointerup', release);
  element.addEventListener('click', event => {
    // Keyboards and assistive clicks skip the pointer states; play them here.
    if (event.detail === 0 && !element.disabled) actor.play(pressed, { onEnd: settle });
    onPress?.(event);
  });
  settle();
  return {
    element, actor,
    get on() { return on; },
    set on(value) {
      if (value === on) return;
      on = value;
      element.setAttribute('aria-pressed', String(value));
      if (!held) settle();
    },
    get disabled() { return element.disabled; },
    set disabled(value) {
      if (value === element.disabled) return;
      element.disabled = value;
      over = false;
      settle();
    },
    get over() { return over; },
    settle,
    dispose() { actor.dispose(); element.remove(); },
  };
}
