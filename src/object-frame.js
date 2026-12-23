// The original's edit frame: scale handles outside each corner of a dashed box,
// path and loop above, flips and playback below, drawn with its own buttons.
import { originalCssUrl } from './library.js';

const cell = 30, size = 28, box = { width: 720, height: 542 };
// Sprite numbers in the archive; each control's second is its pressed look.
export const frameControls = {
  'corner:nw': { art: [5, 6], label: 'Scale' }, 'corner:ne': { art: [7, 8], label: 'Scale' },
  'corner:sw': { art: [9, 10], label: 'Scale' }, 'corner:se': { art: [11, 12], label: 'Scale' },
  path: { art: [29, 29], label: 'Path Animation' }, loop: { art: [30, 32], on: 31, label: 'Loop Path' },
  delete: { art: [1, 1], label: 'Delete' },
  'flip:y': { art: [27, 28], label: 'Flip Vertical' }, 'flip:x': { art: [25, 26], label: 'Flip Horizontal' },
  back: { art: [21, 22], label: 'One Frame Backward' }, play: { art: [13, 13], label: 'Play' }, pause: { art: [14, 14], label: 'Pause' },
  forward: { art: [23, 24], label: 'One Frame Forward' },
};

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

// Which controls a kind of object has, and where each one goes.
export function frameLayout(target, { trash = false } = {}) {
  const { x, y, width, height, kind, animated, playing, mode } = target;
  const typing = mode === 'text';
  const top = [...trash ? ['delete'] : [], ...typing || kind === 'video' ? [] : ['path', 'loop']];
  const bottom = typing || kind === 'text' ? [] : [...kind === 'video' ? [] : ['flip:y', 'flip:x'],
    ...animated ? ['back', playing ? 'pause' : 'play', 'forward'] : []];
  const gap = animated && kind !== 'video' ? 10 : 0;
  const rowWidth = row => row.length * cell + (row === bottom ? gap : 0);
  // The corner handles make room for a row wider than a small object.
  const spread = row => row.length ? Math.max(0, rowWidth(row) - width) / 2 : 0;
  const upper = spread(top), lower = spread(bottom);
  const place = (left, up) => [clamp(left, 0, box.width - cell), clamp(up, 0, box.height - size)];
  const parts = {
    'corner:nw': place(x - size - upper, y - size), 'corner:ne': place(x + width + upper, y - size),
    'corner:sw': place(x - size - lower, y + height), 'corner:se': place(x + width + lower, y + height),
  };
  for (const [row, up, side] of [[top, y - size, upper], [bottom, y + height, lower]]) {
    const start = clamp(x + width / 2 - rowWidth(row) / 2, side || row.length ? size : 0, box.width - rowWidth(row) - size);
    row.forEach((name, index) => {
      parts[name] = place(start + index * cell + (row === bottom && index > 1 ? gap : 0), up);
    });
  }
  return parts;
}

export function createObjectFrame({ layer, scene, onAction }) {
  const controls = new Map();
  const outline = document.createElement('div');
  outline.className = 'frame-outline';
  const strip = document.createElement('div');
  strip.className = 'frame-strip';
  strip.title = 'Drag to move the text box';
  const track = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  track.setAttribute('class', 'frame-path');
  track.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
  track.innerHTML = '<polyline class="edge"/><polyline class="line"/><circle r="6"/>';
  layer.append(track, outline, strip);
  layer.style.setProperty('--frame-art', originalCssUrl('ui/packs/object-frame.webp'));
  const coarse = matchMedia('(any-pointer: coarse)');

  function control(name) {
    if (controls.has(name)) return controls.get(name);
    const { art, label } = frameControls[name], corner = name.startsWith('corner:');
    const element = document.createElement(corner ? 'div' : 'button');
    if (!corner) { element.type = 'button'; element.tabIndex = -1; element.setAttribute('aria-label', label); }
    element.title = label;
    element.className = `frame-control${corner ? ` corner ${name.slice(7)}` : ''}`;
    element.dataset.objectControl = name;
    element.style.setProperty('--rest', `${(1 - art[0]) * cell}px`);
    element.style.setProperty('--pressed', `${(1 - art[1]) * cell}px`);
    controls.set(name, element);
    layer.append(element);
    return element;
  }
  layer.addEventListener('pointerdown', event => {
    const name = event.target.closest('[data-object-control]')?.dataset.objectControl;
    // Keep the caret where it is while the box moves or changes shape.
    event.preventDefault();
    if (event.target === strip) scene.startDrag(event);
    else if (name?.startsWith('corner:')) scene.startDrag(event, name.slice(7));
  });
  layer.addEventListener('click', event => {
    const name = event.target.closest('button')?.dataset.objectControl;
    if (name) { event.stopPropagation(); onAction(name); }
  });

  function sync() {
    const target = scene.frameTarget;
    layer.hidden = !target;
    if (!target) return;
    const parts = target.recording ? {} : frameLayout(target, { trash: coarse.matches });
    for (const [name, element] of controls) if (!parts[name]) element.hidden = true;
    for (const [name, [x, y]] of Object.entries(parts)) {
      const element = control(name);
      element.hidden = false;
      element.style.translate = `${x}px ${y}px`;
    }
    controls.get('path')?.setAttribute('aria-pressed', String(target.mode === 'path'));
    const loop = controls.get('loop');
    if (loop) {
      loop.style.setProperty('--rest', `${(1 - (target.loop ? 31 : 30)) * cell}px`);
      loop.setAttribute('aria-pressed', String(Boolean(target.loop)));
      loop.disabled = !target.path;
    }
    Object.assign(outline.style, { translate: `${target.x}px ${target.y}px`, width: `${target.width}px`, height: `${target.height}px` });
    outline.hidden = target.recording;
    strip.hidden = target.mode !== 'text';
    Object.assign(strip.style, { translate: `${target.x}px ${Math.max(0, target.y - 12)}px`, width: `${target.width}px` });
    track.style.display = target.path ? '' : 'none';
    if (target.path) {
      const points = target.path.map(point => `${point.x},${point.y}`).join(' ');
      for (const line of track.querySelectorAll('polyline')) line.setAttribute('points', points);
      const end = target.path.at(-1), dot = track.querySelector('circle');
      dot.setAttribute('cx', end.x); dot.setAttribute('cy', end.y);
    }
  }
  scene.onFrame = sync;
  coarse.addEventListener('change', sync);
  sync();
  return { sync };
}
