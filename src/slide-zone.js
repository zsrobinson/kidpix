// The Slide Show screen: the original's controls, slots, saved-show tray and
// cast, drawn from its control archive over the empty frame.
import { original } from './library.js';
import { createActor, createPackButton, loadPack, rectStyle } from './native-pack.js';
import { soundEngine } from './sound-engine.js';
import { advanceLabel, optionsOf, MAX_SLIDES, ROWS_SHOWN, SLIDES_ACROSS } from './slide-show.js';
import { loadEffects } from './native-dialogs.js';

const COLUMN = 120, LEFT = 157, ROW_TOPS = [218, 346, 475];
const SLOT = [107, 114];
const shown = SLIDES_ACROSS * ROWS_SHOWN;
const place = index => [LEFT + index % SLIDES_ACROSS * COLUMN, ROW_TOPS[Math.floor(index / SLIDES_ACROSS)]];
const TRAY = { left: 297, step: 102, top: 663, across: 4 };
const TRASH = [800, 610, 123, 132];

const make = (tag, className = '', text = '') => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
};
const inside = ([x, y, w, h], point) => point.x >= x && point.y >= y && point.x < x + w && point.y < y + h;

// The original shortens long names in the middle.
export function shorten(text, fits) {
  if (fits(text)) return text;
  for (let keep = text.length - 1; keep > 1; keep--) {
    const tail = Math.floor(keep / 2);
    const short = `${text.slice(0, keep - tail).trimEnd()}...${text.slice(text.length - tail).trimStart()}`;
    if (fits(short)) return short;
  }
  return '...';
}
let ruler;
const fitting = (font, width) => text => {
  ruler ??= document.createElement('canvas').getContext('2d');
  ruler.font = font;
  return ruler.measureText(text).width <= width;
};
// The fine blue check behind every empty slide.
let check;
function weave(context) {
  if (!check) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 4;
    const paint = tile.getContext('2d');
    paint.fillStyle = '#2e3c5f'; paint.fillRect(0, 0, 4, 4);
    paint.fillStyle = '#384669'; paint.fillRect(0, 0, 2, 2); paint.fillRect(2, 2, 2, 2);
    check = context.createPattern(tile, 'repeat');
  }
  return check;
}
const slotFont = "10.5px 'Lucida Grande', 'Lucida Sans Unicode', 'Lucida Sans', Verdana, 'DejaVu Sans', sans-serif";
const trayFont = `bold ${slotFont}`;

export function createSlideZone({ root, model, activate, toStudio, listShows, openShow, removeShow, quiet = () => false }) {
  root.innerHTML = `<div class="chrome" id="slide-chrome"></div>
    <div id="slide-art"></div>
    <button type="button" id="slide-title" title="Double-click to save under another name"></button>
    <output id="slide-sound-title"></output>
    <div id="slide-grid" role="listbox" aria-label="Slides" tabindex="0"></div>
    <div id="slide-tray" role="group" aria-label="Saved Slide Shows"></div>
    <div id="slide-drag" hidden></div>`;
  const $ = selector => root.querySelector(selector);
  const layer = $('#slide-art'), grid = $('#slide-grid'), tray = $('#slide-tray');
  $('#slide-chrome').style.backgroundImage = `url("${original('ui/packs/slide-show/back.webp')}")`;

  let pack = null, effects = null, editing = false, open = false, editingSlide = null;
  let controls = {}, cast = [], undoGuy = null, trash = null, line = null;
  let shows = [], trayTop = 0, drag = null, face = null, blink = null, dogTimer = null;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const cue = id => { const source = pack?.sound(id); if (source && !quiet()) soundEngine().play(source, { volume: .65 }); };

  // ---- Slots ---------------------------------------------------------------
  const slots = Array.from({ length: shown }, (_, position) => {
    const [x, y] = place(position);
    const element = make('div', 'slide-slot');
    element.style.cssText = `left:${x}px;top:${y}px`;
    const frame = make('canvas', 'slot-frame');
    [frame.width, frame.height] = SLOT;
    frame.setAttribute('aria-hidden', 'true');
    const card = make('button', 'slide-card');
    card.type = 'button';
    card.setAttribute('role', 'option');
    card.tabIndex = -1;
    const number = make('b'), picture = make('img'), name = make('small');
    picture.alt = ''; picture.draggable = false;
    card.append(number, name);
    const pencil = sprite(34, 29, 75, 0, 'slot-pencil');
    const load = sprite(60, 75, -15, 50, 'slot-load');
    const loadHit = hit([-12, 81, 34, 34], 'Load Picture');
    const arrow = sprite(55, 52, -17, 27, 'slot-arrow');
    const arrowHit = hit([-17, 27, 48, 52], 'Transition Effect Options');
    const icon = make('span', 'slot-effect');
    const bar = sprite(80, 22, 0, 102, 'slot-bar');
    const barHit = hit([0, 102, 80, 22], 'Page Advance Options');
    const time = make('span', 'slot-time');
    const speaker = sprite(27, 22, 80, 102, 'slot-speaker');
    const speakerHit = hit([80, 102, 27, 22], 'Audio Options');
    // What Extended Help calls the parts that have no command of their own.
    arrowHit.dataset.help = 'slide-effect'; barHit.dataset.help = 'slide-advance'; speakerHit.dataset.help = 'slide-audio';
    element.append(frame, card, pencil, load, loadHit, arrow, icon, arrowHit, bar, time, barHit, speaker, speakerHit);
    grid.append(element);
    const slot = { element, frame, card, number, picture, name, pencil, load, loadHit, arrow, arrowHit, icon, bar, barHit, time, speaker, speakerHit, over: false, position };
    card.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch' && !drag) { slot.over = true; drawFrame(slot); } });
    card.addEventListener('pointerleave', () => { slot.over = false; drawFrame(slot); });
    card.addEventListener('pointerdown', event => begin(event, slot));
    card.addEventListener('dblclick', () => { if (model.slot(index(slot))?.picture) activate('slide-open'); });
    rollover(loadHit, over => paint(load, over ? 136 : 135));
    rollover(arrowHit, (over, held) => { paint(arrow, held ? 107 : over ? 106 : 105, 0, over && !held ? -4 : 0); icon.style.translate = over && !held ? '0 -4px' : ''; });
    rollover(barHit, over => paint(bar, over ? 13 : 12));
    rollover(speakerHit, over => paint(speaker, over ? 16 : 15));
    arrowHit.addEventListener('pointerdown', () => cue(5002));
    return slot;
  });
  const index = slot => model.top * SLIDES_ACROSS + slot.position;
  function sprite(width, height, x, y, className) {
    const canvas = make('canvas', className);
    canvas.width = width; canvas.height = height + 4;
    canvas.style.cssText = `left:${x}px;top:${y - 4}px`;
    canvas.setAttribute('aria-hidden', 'true');
    return canvas;
  }
  function hit(rect, label) {
    const button = make('button', 'pack-hit');
    button.type = 'button';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.style.cssText = rectStyle(rect);
    return button;
  }
  function rollover(button, draw) {
    let over = false, held = false;
    const update = () => draw(over, held);
    button.addEventListener('pointerenter', event => { over = event.pointerType !== 'touch'; update(); });
    button.addEventListener('pointerleave', () => { over = held = false; update(); });
    button.addEventListener('pointerdown', () => { held = true; update(); });
    for (const type of ['pointerup', 'pointercancel']) button.addEventListener(type, () => { held = false; update(); });
    button.refresh = update;
  }
  function paint(canvas, id, x = 0, y = 0) {
    if (!pack) return;
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, canvas.width, canvas.height);
    pack.draw(context, [[id, x, y + 4]]);
  }
  function drawFrame(slot) {
    if (!pack) return;
    const context = slot.frame.getContext('2d');
    context.clearRect(0, 0, ...SLOT);
if (!model.slot(index(slot))?.picture) { context.fillStyle = weave(context); context.fillRect(12, 20, 83, 62); }
    pack.draw(context, [[index(slot) === model.selected ? 3 : slot.over ? 2 : 1, 0, 0]]);
  }

  function renderSlots() {
    for (const slot of slots) {
      const number = index(slot), value = model.slot(number), selected = number === model.selected;
      const beyond = number >= MAX_SLIDES;
      slot.element.hidden = beyond;
      slot.card.dataset.action = `slide:${number}`;
      slot.card.setAttribute('aria-selected', String(selected));
      slot.card.setAttribute('aria-label', `Slide ${number + 1}, ${value?.picture ? value.picture.title || 'KidPix1' : 'empty'}`);
      slot.number.textContent = String(number + 1).padStart(2, '0');
      const title = value?.picture ? value.picture.title || 'KidPix1' : 'Empty Slide';
      if (slot.title !== title) { slot.title = title; slot.name.textContent = shorten(title, fitting(slotFont, 84)); }
      if (value?.picture) {
        if (slot.preview !== value.preview) slot.picture.src = slot.preview = value.preview;
        if (!slot.picture.isConnected) slot.card.insertBefore(slot.picture, slot.name);
      } else { slot.picture.remove(); slot.preview = null; }
      drawFrame(slot);
      slot.element.classList.toggle('dragging', drag?.moving === true && drag.index === number);
      slot.pencil.hidden = !value || value.id !== editingSlide;
      paint(slot.pencil, 125);
      const loadable = selected && !editing;
      slot.load.hidden = slot.loadHit.hidden = !loadable;
      slot.loadHit.dataset.action = `slide-load:${number}`;
      if (loadable) slot.loadHit.refresh();
      for (const part of ['arrow', 'arrowHit', 'icon', 'bar', 'barHit', 'time', 'speaker', 'speakerHit']) slot[part].hidden = !editing;
      if (!editing) continue;
      const options = value ? optionsOf(value) : model.optionsAt(number);
      slot.arrowHit.dataset.action = `slide-effect:${number}`;
      slot.barHit.dataset.action = `slide-advance:${number}`;
      slot.speakerHit.dataset.action = `slide-audio:${number}`;
      slot.arrowHit.refresh(); slot.barHit.refresh(); slot.speakerHit.refresh();
      slot.time.textContent = advanceLabel(options);
      if (effects && slot.effect !== options.transition) { slot.effect = options.transition; slot.icon.replaceChildren(effects.icon(options.transition)); }
    }
  }

  // ---- Dragging a slide ----------------------------------------------------
  function begin(event, slot) {
    if (event.button || drag) return;
    const number = index(slot);
    const start = toStudio(event);
    drag = { index: number, start, id: event.pointerId, moving: false, slot, before: null, over: null };
    if (model.selected !== number) { cue(5003); model.select(number); }
    slot.card.setPointerCapture?.(event.pointerId);
  }
  grid.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const point = toStudio(event);
    if (!drag.moving) {
      if (Math.hypot(point.x - drag.start.x, point.y - drag.start.y) < 6 || !model.slot(drag.index)?.picture) return;
      drag.moving = true;
      const ghost = $('#slide-drag');
      const frame = make('canvas');
      [frame.width, frame.height] = SLOT;
      pack?.draw(frame.getContext('2d'), [[14, 0, 0]]);
      const card = drag.slot.card.cloneNode(true);
      delete card.dataset.action;
      ghost.replaceChildren(frame, card);
      ghost.hidden = false;
      const [x, y] = place(drag.slot.position);
      drag.offset = { x: drag.start.x - x, y: drag.start.y - y };
      renderSlots();
    }
    const ghost = $('#slide-drag');
    ghost.style.transform = `translate(${point.x - drag.offset.x}px,${point.y - drag.offset.y}px)`;
    const overTrash = inside(TRASH, point);
    drag.trash = overTrash;
    hoverTrash(overTrash);
    const row = ROW_TOPS.findIndex(top => point.y >= top - 14 && point.y < top + SLOT[1] + 14);
    const column = Math.floor((point.x - LEFT + COLUMN / 2 + 6) / COLUMN);
    drag.before = !overTrash && row >= 0 && column >= 0 && column <= SLIDES_ACROSS
      ? (model.top + row) * SLIDES_ACROSS + column : null;
    line.hidden = drag.before === null;
    if (drag.before !== null) line.style.cssText = `left:${142 + column * COLUMN}px;top:${ROW_TOPS[row] + 7}px`;
    // Holding at the edge brings more rows into view.
    const edge = point.y < ROW_TOPS[0] - 20 && point.y > 150 ? -1 : point.y > ROW_TOPS[2] + SLOT[1] && point.y < 612 ? 1 : 0;
    if (edge !== drag.edge) {
      clearInterval(drag.scroll);
      drag.edge = edge;
      if (edge) drag.scroll = setInterval(() => model.scroll(edge), 450);
    }
  });
  function finish(event, cancelled) {
    if (!drag || drag.id !== event.pointerId) return;
    const { moving, before, trash: thrown, index: from, scroll } = drag;
    clearInterval(scroll);
    drag = null;
    if (!moving) return;
    $('#slide-drag').hidden = true;
    $('#slide-drag').replaceChildren();
    line.hidden = true;
    hoverTrash(false);
    swallowClick();
    if (!cancelled && thrown) { cue(5004); model.remove(from); }
    else if (cancelled || before === null || !model.move(from, before)) render();
  }
  const stopClick = event => { event.stopPropagation(); event.preventDefault(); };
  // The click that ends a drag is not a choice.
  function swallowClick() {
    root.addEventListener('click', stopClick, { capture: true, once: true });
    setTimeout(() => root.removeEventListener('click', stopClick, true), 0);
  }
  let overBin = false;
  function hoverTrash(over) {
    if (over === overBin) return;
    overBin = over;
    if (over) trash?.play(5004, { loop: true }); else trash?.show(5005);
  }
  grid.addEventListener('pointerup', event => finish(event, false));
  grid.addEventListener('pointercancel', event => finish(event, true));
  grid.addEventListener('wheel', event => { event.preventDefault(); if (Math.abs(event.deltaY) > 3) wheel(Math.sign(event.deltaY)); }, { passive: false });
  let wheeled = 0;
  function wheel(rows) {
    if (performance.now() - wheeled < 90) return;
    wheeled = performance.now();
    if (rows < 0 || canScrollDown()) model.scroll(rows);
  }
  // Empty rows go on, but there's no reason to run far past the last picture.
  const lastRow = () => Math.min(MAX_SLIDES / SLIDES_ACROSS - ROWS_SHOWN, Math.max(0, Math.floor(Math.max(model.slides.length, model.selected) / SLIDES_ACROSS) - ROWS_SHOWN + 2));
  const canScrollDown = () => model.top < lastRow();

  // ---- Saved shows ---------------------------------------------------------
  const suitcases = Array.from({ length: TRAY.across }, (_, position) => {
    const canvas = make('canvas', 'suitcase');
    canvas.width = 97; canvas.height = 72;
    canvas.style.cssText = `left:${TRAY.left - 14 + position * TRAY.step}px;top:${TRAY.top}px`;
    const button = make('button', 'pack-hit suitcase-hit');
    button.type = 'button';
    button.dataset.help = 'slide-shows';
    button.style.cssText = rectStyle([TRAY.left - 14 + position * TRAY.step, TRAY.top, 97, 72]);
    const label = make('span', 'suitcase-label');
    label.style.cssText = `left:${TRAY.left - 9 + position * TRAY.step}px;top:${TRAY.top + 49}px`;
    tray.append(canvas, label, button);
    let over = false;
    const draw = () => {
      const show = shows[trayTop + position];
      canvas.hidden = label.hidden = button.hidden = !show;
      if (!show || !pack) return;
      const chosen = show.id === model.show.id;
      const context = canvas.getContext('2d');
      context.clearRect(0, 0, 97, 72);
      pack.draw(context, [[chosen ? 38 : over ? 40 : 39, 14, 0], [chosen ? 120 : over ? 118 : 119, 0, 49]]);
      label.textContent = shorten(show.title, fitting(trayFont, 84));
      button.title = show.title;
      button.setAttribute('aria-label', `Open ${show.title}`);
      button.setAttribute('aria-pressed', String(chosen));
    };
    button.addEventListener('pointerenter', event => { over = event.pointerType !== 'touch'; draw(); });
    button.addEventListener('pointerleave', () => { over = false; draw(); });
// A tap opens the show; dragging its suitcase to the trash throws it away.
    let carry = null;
    button.addEventListener('pointerdown', event => {
      if (event.button || !shows[trayTop + position]) return;
      carry = { start: toStudio(event), moving: false, show: shows[trayTop + position] };
      button.setPointerCapture?.(event.pointerId);
    });
    button.addEventListener('pointermove', event => {
      if (!carry) return;
      const point = toStudio(event), dx = point.x - carry.start.x, dy = point.y - carry.start.y;
      if (!carry.moving && Math.hypot(dx, dy) < 8) return;
      carry.moving = true;
      canvas.style.translate = label.style.translate = `${dx}px ${dy}px`;
      canvas.style.zIndex = label.style.zIndex = 5;
      hoverTrash(inside(TRASH, point));
    });
    const drop = event => {
      if (!carry) return;
      const { moving, show } = carry;
      carry = null;
      canvas.style.translate = label.style.translate = canvas.style.zIndex = label.style.zIndex = '';
      if (!moving) return;
      hoverTrash(false);
      swallowClick();
      if (event.type === 'pointerup' && inside(TRASH, toStudio(event))) removeShow(show);
    };
    button.addEventListener('pointerup', drop);
    button.addEventListener('pointercancel', drop);
    button.addEventListener('click', () => { cue(5003); const show = shows[trayTop + position]; if (show) openShow(show); });
    return draw;
  });
  function renderTray() {
    trayTop = Math.max(0, Math.min(trayTop, shows.length - TRAY.across));
    suitcases.forEach(draw => draw());
    if (controls.earlier) {
      controls.earlier.disabled = trayTop === 0;
      controls.later.disabled = trayTop + TRAY.across >= shows.length;
    }
  }
  async function refreshShows() {
    shows = (await listShows().catch(() => [])).sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }));
    // The open show's suitcase stays in view.
    const chosen = shows.findIndex(show => show.id === model.show.id);
    if (chosen >= 0 && (chosen < trayTop || chosen >= trayTop + TRAY.across)) trayTop = chosen;
    renderTray();
  }

  // ---- Everything else -----------------------------------------------------
  function render() {
    renderSlots();
    renderTray();
    $('#slide-title').textContent = model.show.title;
    $('#slide-sound-title').textContent = model.show.sound?.name || 'No Sound';
    if (!pack) return;
    controls.play.disabled = !model.count;
    controls.up.disabled = model.top === 0;
    controls.down.disabled = model.top >= MAX_SLIDES / SLIDES_ACROSS - ROWS_SHOWN;
    controls.undo.disabled = !model.canUndo;
    controls.redo.disabled = !model.canRedo;
    controls.on.on = editing;
    controls.off.on = !editing;
    controls.lever.on = editing;
    controls.unsound.disabled = !model.show.sound;
  }

  loadPack('slide-show').then(async ready => {
    pack = ready;
    const at = command => pack.buttons.find(record => record.command === command);
    const add = (record, label, action, className) => createPackButton(pack, typeof record === 'number' ? at(record) : record, { layer, label, action, quiet, className });
    controls = {
      play: add(1370, 'Play Slide Show', 'slide-play'),
      save: add(1373, 'Save Slide Show', 'slide-save'),
      export: add(300, 'Export to 3D', 'slide-export'),
      print: add(1372, 'Print Slide Show', 'slide-print'),
      help: add(1374, 'Extended Help', 'slide-help'),
      new: add(1365, 'Create New Slide Show', 'slide-new'),
      paint: add(5567, 'Go to Paint Zone', 'paint-zone'),
      sound: add(1521, 'Import Soundtrack', 'slide-sound'),
      unsound: add(1522, 'Remove Soundtrack', 'slide-sound-off'),
      up: add({ states: [5060, 5061, 0, 5067], hover: 5062 }, 'Earlier Slides', 'slide-up'),
      down: add({ states: [5063, 5064, 0, 5066], hover: 5065 }, 'Later Slides', 'slide-down'),
      undo: add(302, 'Undo', 'slide-undo'),
      redo: add(303, 'Redo', 'slide-redo'),
      trash: add(1363, 'Trash Can', 'slide-delete'),
      lever: add(1371, 'Edit Transitions', 'slide-options'),
      on: add(1530, 'Edit Transitions On', 'slide-options:on'),
      off: add(1531, 'Edit Transitions Off', 'slide-options:off'),
      earlier: add({ states: [5217, 5218, 0, 5224], hover: 5219 }, 'Earlier Slide Shows', 'slide-tray:-1'),
      later: add({ states: [5220, 5221, 0, 5223], hover: 5222 }, 'Later Slide Shows', 'slide-tray:1'),
    };
    trash = controls.trash.actor;
    line = make('canvas', 'slide-line');
    line.width = 17; line.height = 116; line.hidden = true;
    pack.draw(line.getContext('2d'), [[17, 0, 0]]);
    root.append(line);
    render();
    pack.ready().then(() => {
      cast = [[5248], [5257], [5245, 5246]].map(ids => {
        const actor = createActor(pack, ids, { layer, className: 'slide-cast' });
        actor.show(ids[0], { step: 0 });
        return actor;
      });
      if (open) perform(true);
    }).catch(() => {});
    face = await loadPack('slide-undo').catch(() => null);
    if (face) {
      const faces = Object.keys(face.scripts).map(Number);
      undoGuy = createActor(face, faces, { layer, quiet });
      undoGuy.show(5300);
      const button = make('button', 'pack-hit');
      button.type = 'button';
      button.title = 'Undo Guy';
      button.setAttribute('aria-label', 'Undo Guy');
      button.dataset.action = 'slide-face';
      button.style.cssText = rectStyle([48, 262, 46, 52]);
      layer.append(button);
      if (open) idle();
    }
  }).catch(() => {});
  loadEffects().then(ready => { effects = ready; render(); }).catch(() => {});

  // The children read, the dog looks round and the face blinks now and then.
  function perform(on) {
    clearTimeout(dogTimer);
    const [girl, boy, dog] = cast;
    if (!girl) return;
    if (!on || calm.matches) { for (const actor of cast) actor.stop(); return; }
    girl.play(5248, { loop: true });
    boy.play(5257, { loop: true });
    const wait = () => { dogTimer = setTimeout(() => dog.play(Math.random() < .5 ? 5245 : 5246, { onEnd: wait }), 6000 + Math.random() * 9000); };
    wait();
  }
  function idle() {
    clearTimeout(blink);
    if (!open || !undoGuy || calm.matches) return;
    blink = setTimeout(() => { if (!undoGuy.playing) undoGuy.play(Math.random() < .5 ? 5321 : 5322, { onEnd: () => undoGuy.show(5300) }); idle(); }, 5000 + Math.random() * 9000);
  }

  $('#slide-title').addEventListener('click', event => {
    // A mouse takes two clicks, as before; touch and keyboards take one.
    if (event.detail === 0 || matchMedia('(pointer: coarse)').matches) activate('slide-save-as');
  });
  $('#slide-title').addEventListener('dblclick', () => { if (!matchMedia('(pointer: coarse)').matches) activate('slide-save-as'); });

  return {
    render, refreshShows,
    set helping(value) { if (controls) controls.help.on = value; },
    get editing() { return editing; },
    set editing(value) { editing = value; render(); },
    // The slide now open in the Paint Zone wears the pencil.
    set editingSlide(id) { editingSlide = id; if (open) renderSlots(); },
    scrollTray(by) { trayTop += by; renderTray(); },
    laugh() {
      if (!undoGuy) return;
      undoGuy.play(5301 + Math.floor(Math.random() * 20), { onEnd: () => undoGuy.show(5300) });
    },
    set open(value) {
      open = value;
      perform(value);
      if (value) { render(); idle(); refreshShows(); } else { clearTimeout(blink); undoGuy?.show(5300); }
    },
    get open() { return open; },
  };
}
