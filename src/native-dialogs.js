// The original's own dialogs, drawn from their control archives in the same
// 1024 by 768 space as the studio. Each resolves to its result, or to null
// when it is cancelled.
import './native-dialogs.css';
import { frameElement } from './framed-art.js';
import { original, originalCssUrl } from './library.js';
import { createActor, createPackButton, loadPack, rectStyle } from './native-pack.js';
import { soundEngine } from './sound-engine.js';

const CANCEL = 1395, OK = 1396, APPLY_ALL = 1462;
const make = (tag, className = '', text = '') => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
};

let letters;
function loadLetters() {
  letters ??= Promise.all([
    fetch(original('ui/packs/letters.json')).then(response => { if (!response.ok) throw new Error('Letters unavailable'); return response.json(); }),
    (async () => { const image = new Image(); image.src = original('ui/packs/letters.webp'); await image.decode(); return image; })(),
  ]).catch(error => { letters = undefined; throw error; });
  return letters;
}

const tight = new Set(['AV', 'VA', 'AT', 'TA', 'AY', 'YA', 'WA', 'AW', 'LT', 'LY', 'TO', 'YO', 'OA', 'PA']);
export function layoutLetters(text, glyphs) {
  const places = [];
  let x = 0, last = '';
  for (const letter of text.toUpperCase()) {
    if (letter === ' ') { x += 8; last = ''; continue; }
    if (!glyphs[letter]) return null;
    if (tight.has(last + letter)) x -= 2;
    places.push([letter, x]);
    x += glyphs[letter][2] + 1;
    last = letter;
  }
  return { width: Math.max(1, x), places };
}

// A heading in the original's lettering, or in a plain face for the few
// letters the original never drew.
export function createHeading(text) {
  const heading = make('h2', 'pack-heading', text);
  loadLetters().then(([glyphs, sheet]) => {
    const line = layoutLetters(text, glyphs);
    if (!line) return;
    const canvas = make('canvas');
    canvas.width = line.width; canvas.height = 17;
    canvas.setAttribute('aria-hidden', 'true');
    const context = canvas.getContext('2d');
    for (const [letter, x] of line.places) {
      const [sx, sy, w, h] = glyphs[letter];
      context.drawImage(sheet, sx, sy, w, h, x, 0, w, h);
    }
    heading.replaceChildren(make('span', 'visually-hidden', text), canvas);
  }).catch(() => {});
  return heading;
}

function openShell({ rect, label, build }) {
  return new Promise(resolve => {
    const dialog = make('dialog', 'pack-dialog');
    dialog.setAttribute('aria-label', label);
    dialog.style.width = `${rect[2]}px`;
    dialog.style.height = `${rect[3]}px`;
    const stage = make('div', 'pack-stage');
    stage.style.transform = `translate(${-rect[0]}px,${-rect[1]}px)`;
    dialog.append(stage);
    const cleanup = [];
    let result = null;
    const close = value => { result = value ?? null; if (dialog.open) dialog.close(); };
    dialog.addEventListener('close', () => {
      for (const task of cleanup.splice(0)) task();
      dialog.remove();
      resolve(result);
    });
    const ui = { dialog, stage, close, cleanup };
    ui.submit = build(ui) ?? (() => close(true));
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.target.closest('button, textarea')) { event.preventDefault(); ui.submit(); }
      event.stopPropagation();
    });
    document.body.append(dialog);
    // Lets go of any button still held down behind the dialog.
    document.dispatchEvent(new Event('dialogopening'));
    dialog.showModal();
    (dialog.querySelector('[autofocus]') ?? stage.querySelector('[data-command="1396"]') ?? dialog).focus?.({ preventScroll: true });
    dialog.querySelector('input[autofocus]')?.select();
  });
}

async function openArt(name, face, label, build) {
  const pack = await loadPack(name);
  return openShell({
    rect: pack.bounds([face]), label,
    build(ui) {
      const actors = [createActor(pack, [face], { layer: ui.stage })];
      actors[0].show(face);
      Object.assign(ui, {
        pack,
        button(command, text, onPress) {
          const record = pack.buttons.find(entry => entry.command === command);
          const control = createPackButton(pack, record, { layer: ui.stage, label: text, onPress });
          control.element.dataset.command = command;
          ui.cleanup.push(control.dispose);
          return control;
        },
        actor(ids) {
          const actor = createActor(pack, ids, { layer: ui.stage });
          ui.cleanup.push(actor.dispose);
          return actor;
        },
        // Arrow buttons the archive draws but leaves out of its button table.
        arrow(states, text, onPress) {
          const control = createPackButton(pack, { states: [states[0], states[1], 0, 0], hover: states[2] }, { layer: ui.stage, label: text, onPress });
          ui.cleanup.push(control.dispose);
          return control;
        },
        toggle(command, text, value) {
          const control = ui.button(command, text, () => { control.on = !control.on; });
          control.element.setAttribute('role', 'checkbox');
          control.on = value;
          return control;
        },
        input(rect, properties) {
          const field = make('input', 'pack-input');
          Object.assign(field, { type: 'text', spellcheck: false, autocomplete: 'off' }, properties);
          field.style.cssText = rectStyle(rect);
          ui.stage.append(field);
          return field;
        },
        text(rect, value, className = '') {
          const element = make('div', `pack-text ${className}`, value);
          element.style.cssText = rectStyle(rect);
          ui.stage.append(element);
          return element;
        },
      });
      return build(ui);
    },
  });
}

const withButtons = (ui, submit) => {
  ui.button(CANCEL, 'Cancel', () => ui.close(null));
  ui.button(OK, 'OK', submit);
  return submit;
};

export function askAdvance(current) {
  return openArt('timer', 17000, 'Advance to Next Slide', ui => {
    const choices = [['seconds', 1407, 'After a number of seconds'], ['click', 1408, 'On Mouse Click'], ['key', 1409, 'On Pressing Any Key'],
      ['text', 1411, 'When Text Reading Finishes'], ['sound', 1470, 'When Narration Ends']];
    let advance = current.advance;
    const radios = choices.map(([id, command, label]) => {
      const radio = ui.button(command, label, () => choose(id));
      radio.element.setAttribute('role', 'radio');
      return [id, radio];
    });
    function choose(id) {
      advance = id;
      for (const [name, radio] of radios) {
        radio.on = name === id;
        radio.element.setAttribute('aria-checked', String(name === id));
      }
    }
    const seconds = ui.input([369, 168, 49, 36], { value: Number(current.seconds).toFixed(1), inputMode: 'decimal', ariaLabel: 'Seconds' });
    const read = () => { const value = Number.parseFloat(seconds.value); return Number.isFinite(value) ? Math.max(.1, Math.min(999, value)) : current.seconds; };
    seconds.addEventListener('focus', () => choose('seconds'));
    const nudge = by => { choose('seconds'); seconds.value = Math.max(.1, Math.min(999, by < 0 && read() <= 1 || by > 0 && read() < 1 ? read() + by / 10 : read() + by)).toFixed(1); };
    ui.button(1410, 'More seconds', () => nudge(1));
    ui.button(1412, 'Fewer seconds', () => nudge(-1));
    const all = ui.toggle(APPLY_ALL, 'Apply to all slides in this slide show', false);
    choose(advance);
    return withButtons(ui, () => ui.close({ settings: { advance, seconds: read() }, all: all.on }));
  });
}

export function askAudio(current) {
  return openArt('audio-options', 7000, 'Audio Options', ui => {
    const sound = ui.toggle(1415, 'Play Sound', current.playSound);
    const text = ui.toggle(1416, 'Play Text', current.playText);
    const all = ui.toggle(APPLY_ALL, 'Apply to all slides in this slide show', false);
    return withButtons(ui, () => ui.close({ settings: { playSound: sound.on, playText: text.on }, all: all.on }));
  });
}

let effects;
export function loadEffects() {
  effects ??= (async () => {
    const response = await fetch(original('ui/packs/effects.json'));
    if (!response.ok) throw new Error('Transitions are unavailable.');
    const manifest = await response.json();
    const sheet = new Image();
    sheet.src = original(`ui/packs/${manifest.sheet}`);
    await sheet.decode();
    return { ...manifest,
      icon(index) {
        const [x, y, w, h] = manifest.icons[index];
        const canvas = make('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(sheet, x, y, w, h, 0, 0, w, h);
        return canvas;
      },
      wave: index => index < 30 ? original(`ui/packs/effects/${manifest.waves[index]}.wav`) : null,
    };
  })();
  effects.catch(() => { effects = undefined; });
  return effects;
}

// Both lists scroll by whole rows and show the name of what is chosen.
function effectList(ui, { rect, cell, columns, rows, order, icon, names, outline, arrows, nameRect, label, onChoose }) {
  const name = ui.text(nameRect, '', 'pack-name');
  const view = make('div', 'pack-list');
  view.style.cssText = rectStyle(rect);
  view.setAttribute('role', 'listbox');
  view.setAttribute('aria-label', label);
  ui.stage.append(view);
  let top = 0, chosen = null;
  const last = Math.max(0, Math.ceil(order.length / columns) - rows);
  const up = ui.arrow(arrows[0], `Earlier ${label}`, () => scroll(-1));
  const down = ui.arrow(arrows[1], `Later ${label}`, () => scroll(1));
  function render() {
    view.replaceChildren(...order.slice(top * columns, (top + rows) * columns).map((index, place) => {
      const option = make('button', 'pack-option');
      option.type = 'button';
      option.title = names[index];
      option.setAttribute('role', 'option');
      option.setAttribute('aria-label', names[index]);
      option.setAttribute('aria-selected', String(index === chosen));
      option.style.cssText = rectStyle([place % columns * cell[0] + outline, Math.floor(place / columns) * cell[1] + outline, cell[2], cell[3]]);
      option.append(icon(index));
      option.addEventListener('click', () => { select(index); onChoose(index); });
      return option;
    }));
    up.element.setAttribute('aria-disabled', String(top === 0));
    down.element.setAttribute('aria-disabled', String(top === last));
  }
  function scroll(by) { top = Math.max(0, Math.min(last, top + by)); render(); }
  view.addEventListener('wheel', event => { event.preventDefault(); if (event.deltaY) scroll(Math.sign(event.deltaY)); }, { passive: false });
  function select(index) {
    chosen = index;
    const row = Math.floor(order.indexOf(index) / columns);
    top = Math.max(0, Math.min(last, row < top ? row : row >= top + rows ? row - rows + 1 : top));
    name.textContent = names[index];
    render();
  }
  return { select, get value() { return chosen; } };
}

export async function askTransition(current, preview) {
  const art = await loadEffects();
  return openArt('transitions', 7000, 'Transitions and Sounds', ui => {
    let playing = null;
    const sample = index => { playing?.stop(); playing = art.wave(index) ? soundEngine().play(art.wave(index), { volume: .65, always: true }) : null; };
    ui.cleanup.push(() => playing?.stop());
    const sound = effectList(ui, {
      rect: [299, 323, 270, 56], cell: [68, 60, 50, 50], columns: 4, rows: 1, outline: 3, label: 'sounds', nameRect: [420, 278, 165, 30],
      order: [30, ...Array.from({ length: 30 }, (_, i) => i), 31], names: art.sounds, icon: index => art.icon(index + 32),
      arrows: [[7014, 7015, 7016], [7017, 7018, 7019]], onChoose: sample,
    });
    const transition = effectList(ui, {
      rect: [297, 200, 274, 64], cell: [40, 31, 25, 23], columns: 7, rows: 2, outline: 2, label: 'transitions', nameRect: [420, 158, 165, 30],
      order: Array.from({ length: 32 }, (_, i) => i), names: art.transitions, icon: index => art.icon(index),
      arrows: [[7004, 7005, 7006], [7007, 7008, 7009]],
      // Every effect brings the sound made for it.
      onChoose(index) { sound.select(index); },
    });
    transition.select(current.transition);
    sound.select(current.transitionSound);
    const all = ui.toggle(APPLY_ALL, 'Apply to all slides in this slide show', false);
    const settings = () => ({ transition: transition.value, transitionSound: sound.value });
    ui.button(1433, 'Preview', () => { playing?.stop(); preview?.(settings(), ui.dialog); });
    return withButtons(ui, () => ui.close({ settings: settings(), all: all.on }));
  });
}

// The swatches as drawn, left to right and down.
export const backgroundColors = [
  '#eeeeee', '#ff9c9c', '#ffcd9c', '#ffff9c', '#9cff9c', '#9cffff', '#cdcdff',
  '#737373', '#ff0000', '#ff6231', '#ffff00', '#00ac00', '#0062ff', '#6200ff',
  '#000000', '#ac0000', '#833100', '#7b8300', '#005200', '#0000ee', '#3100cd',
];
export function askBackground(current) {
  return openArt('background-color', 7700, 'Background Color', ui => {
    let chosen = current;
    const well = ui.actor([7734]);
    well.show(7734);
    const fill = ui.text([134, 245, 32, 32], '', 'pack-well');
    const options = backgroundColors.map((color, index) => {
      const [x, y, w, h] = ui.pack.bounds([7713 + index]);
      const outline = ui.actor([7713 + index]);
      const option = make('button', 'pack-swatch');
      option.type = 'button';
      option.setAttribute('aria-label', `Color ${index + 1}`);
      option.style.cssText = rectStyle([x + 1, y + 1, w - 3, h - 3]);
      option.addEventListener('click', () => pick(index));
      option.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') outline.show(7713 + index); });
      option.addEventListener('pointerleave', () => { if (chosen !== index) outline.clear(); });
      ui.stage.append(option);
      return { option, outline };
    });
    function pick(index) {
      chosen = index;
      fill.style.background = backgroundColors[index];
      for (const [place, { option, outline }] of options.entries()) {
        option.setAttribute('aria-pressed', String(place === index));
        if (place === index) outline.show(7713 + index); else outline.clear();
      }
    }
    pick(chosen);
    return withButtons(ui, () => ui.close(chosen));
  });
}

export async function askName(title, value, { maxLength = 55 } = {}) {
  return openArt('name', 7200, title, ui => {
    const heading = createHeading(title);
    heading.style.cssText = rectStyle([210, 244, 440, 18]);
    ui.stage.append(heading);
    const field = ui.input([310, 285, 242, 26], { value, maxLength, ariaLabel: title, autofocus: true });
    field.setAttribute('autofocus', '');
    field.classList.add('pack-name-field');
    return withButtons(ui, () => { const name = field.value.trim(); if (name) ui.close(name); else field.focus(); });
  });
}

// Text, stickers and animations, or movies become part of the picture itself.
export function askFlatten() {
  return openArt('flatten', 8000, 'What should be flattened?', ui => {
    ui.button(CANCEL, 'Cancel', () => ui.close(null));
    const selected = ui.button(1600, 'Selected', () => ui.close('selected'));
    ui.button(1601, 'All', () => ui.close('all'));
    selected.element.setAttribute('autofocus', '');
    return () => ui.close('selected');
  });
}

export function askLetters(value) {
  return openArt('alphabet-text', 8200, 'Alphabet Text', ui => {
    const field = make('textarea', 'pack-input pack-letters');
    Object.assign(field, { value, maxLength: 255, spellcheck: false, ariaLabel: 'Letters for the Letters brush' });
    field.style.cssText = rectStyle([365, 316, 317, 58]);
    field.setAttribute('autofocus', '');
    ui.stage.append(field);
    return withButtons(ui, () => ui.close({ text: field.value }));
  });
}

// Stays open while words are taught; `say` speaks and `teach` remembers.
export function askPronunciation({ say, teach }) {
  return openArt('pronounce', 6500, 'Say It This Way', ui => {
    const word = ui.input([275, 339, 209, 24], { maxLength: 60, ariaLabel: 'Original word' });
    const sound = ui.input([275, 444, 209, 24], { maxLength: 60, ariaLabel: 'Pronounce as' });
    word.setAttribute('autofocus', '');
    ui.button(1802, 'Original', () => say(word.value));
    ui.button(1803, 'Pronounce', () => say(sound.value));
    const enter = () => {
      if (!word.value.trim()) { word.focus(); return; }
      teach(word.value, sound.value);
      word.value = sound.value = '';
      word.focus();
    };
    ui.button(1801, 'Enter', enter);
    ui.button(CANCEL, 'Done', () => ui.close(null));
    return enter;
  });
}

export function askSoundName(value) {
  return openArt('sound-name', 7200, 'Give your sound a name', ui => {
    ui.actor([7210]).show(7210);
    const field = ui.input([308, 278, 240, 24], { value, maxLength: 55, ariaLabel: 'Sound name' });
    field.setAttribute('autofocus', '');
    return withButtons(ui, () => { const name = field.value.trim(); if (name) ui.close(name); else field.focus(); });
  });
}

const art = name => original(`ui/packs/${name}.webp`);
export const framePanel = element => frameElement(element, art('panel'), 110, 100);
export const framePill = element => frameElement(element, art('pill'), 24);
// A plain url() in a variable would resolve beside the built stylesheet.
for (const name of ['panel', 'pill']) document.documentElement.style.setProperty(`--${name}-art`, originalCssUrl(`ui/packs/${name}.webp`));

// Every other message shares the plain frame. Longer content makes it taller
// by repeating the art's straight middle, never by stretching its corners.
export function openPanel({ heading, message, content, actions, width = 496, height = 272 }) {
  return openShell({
    rect: [0, 0, width, height], label: heading,
    build(ui) {
      const panel = framePanel(make('div', 'pack-panel'));
      panel.append(createHeading(heading));
      if (message) for (const line of message.split('\n\n')) panel.append(make('p', '', line));
      const extra = content?.(ui);
      if (extra) panel.append(extra);
      const row = make('div', 'pack-actions');
      const buttons = actions.map(([label, value, options = {}]) => {
        const button = framePill(make('button', `pack-pill${options.cancel ? ' cancel' : ''}`, label));
        button.type = 'button';
        button.addEventListener('click', () => ui.close(typeof value === 'function' ? value() : value));
        if (options.focus) button.setAttribute('autofocus', '');
        row.append(button);
        return button;
      });
      ui.actions = buttons;
      ui.onReady?.();
      panel.append(row);
      ui.stage.append(panel);
      return ui.enter ?? (() => buttons.at(-1)?.click());
    },
  });
}

// How a picture goes onto paper: one sheet, or a poster of four or nine.
export function askPrint() {
  return openPanel({
    heading: 'Print', width: 500, height: 330,
    content(ui) {
      const form = make('div', 'print-form');
      const radio = (name, value, label, checked) => `<label><input type="radio" name="${name}" value="${value}"${checked ? ' checked' : ''}><span>${label}</span></label>`;
      form.innerHTML = `<fieldset><legend>Print Mode</legend>${radio('mode', 'page', 'Full Page', true)}${radio('mode', 'poster', 'Poster')}
          <div class="print-sizes">${radio('across', '2', '2 x 2 Pages', true)}${radio('across', '3', '3 x 3 Pages')}</div></fieldset>
        <fieldset><legend>Options</legend><label><input type="checkbox" name="fit" checked><span>Fit to page</span></label>
          <label><input type="checkbox" name="reverse"><span>Reverse print</span></label></fieldset>`;
      const sync = () => { for (const input of form.querySelectorAll('[name="across"]')) input.disabled = form.querySelector('[name="mode"]:checked').value !== 'poster'; };
      form.addEventListener('change', sync);
      sync();
      return form;
    },
    actions: [['Cancel', null, { cancel: true }], ['Print', () => {
      const value = name => document.querySelector(`.print-form [name="${name}"]:checked`)?.value;
      return { across: value('mode') === 'poster' ? Number(value('across')) : 1, fit: Boolean(value('fit')), reverse: Boolean(value('reverse')) };
    }, { focus: true }]],
  });
}

// The original's Export dialog: a name, a format, and the two boxes under it.
// Typing is optional here, so a tablet's keyboard waits for a tap on the field.
export const typesFirst = () => !matchMedia('(pointer: coarse)').matches;
function rest(dialog) { dialog.tabIndex = -1; dialog.setAttribute('autofocus', ''); }

export function askExport({ name, formats, format, stereo = false, small = false, movie = 'movie' }) {
  return openPanel({
    heading: 'Export', width: 560, height: 372,
    content(ui) {
      const form = make('div', 'export-form');
      form.innerHTML = `<label class="export-line"><span>Save as:</span><input type="text" name="name" maxlength="80" spellcheck="false" autocomplete="off"></label>
        <label class="export-line"><span>Format:</span><select name="format">${formats.map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}</select></label>
        <label class="export-box"><input type="checkbox" name="stereo"><span><b>Include 3D stereographic effects</b>Creates 3D pictures and movies for viewing with Kid Pix 3D glasses.</span></label>
        <label class="export-box"><input type="checkbox" name="small"><span><b>Reduce the movie size</b>Creates a smaller movie for sharing online or by email.</span></label>`;
      const field = key => form.querySelector(`[name="${key}"]`);
      field('name').value = name;
      field('format').value = format;
      field('stereo').checked = stereo;
      field('small').checked = small;
      const sync = () => { field('small').disabled = field('format').value !== movie; };
      field('format').addEventListener('change', sync);
      sync();
      if (typesFirst()) field('name').setAttribute('autofocus', ''); else rest(ui.dialog);
      ui.answer = () => ({ name: field('name').value.trim() || name, format: field('format').value, stereo: field('stereo').checked, small: !field('small').disabled && field('small').checked });
      ui.enter = () => ui.close(ui.answer());
      ui.dialog.exportAnswer = ui.answer;
      return form;
    },
    actions: [['Cancel', null, { cancel: true }], ['Export', () => document.querySelector('dialog:has(.export-form)').exportAnswer()]],
  });
}

// Shows how far a movie has come until `work` is over. Cancel ends it early.
export async function showProgress(heading, message, work) {
  const stop = new AbortController();
  let close = null, bar = null;
  const panel = openPanel({
    heading, message, width: 480, height: 268,
    content(ui) {
      bar = make('progress', 'export-progress');
      bar.max = 1; bar.value = 0;
      bar.setAttribute('aria-label', heading);
      close = ui.close;
      return bar;
    },
    actions: [['Cancel', 'cancel', { cancel: true }]],
  }).then(answer => { if (answer !== 'done') stop.abort(); });
  try { return await work({ signal: stop.signal, onProgress: value => { bar.value = value; } }); }
  finally { close('done'); await panel; }
}

// Goes through the unknown words one at a time. `next` gives the word and its
// suggestions, or nothing when the check is over.
export function openSpelling({ next, change, learn }) {
  return openPanel({
    heading: 'Check Spelling', width: 580, height: 400, actions: [],
    content(ui) {
      const form = make('div', 'spelling-form'), fields = make('div', 'spelling-fields'), side = make('div', 'spelling-side');
      const unknown = make('output', 'spelling-word'), field = make('input'), list = make('div', 'spelling-list');
      field.type = 'text'; field.spellcheck = false; field.autocomplete = 'off'; field.setAttribute('autocapitalize', 'off'); field.setAttribute('autocorrect', 'off');
      // A plain list: Safari on iPad shows a list box as one collapsed row.
      list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', 'Suggestions:'); list.tabIndex = 0;
      const pick = option => {
        for (const item of list.children) item.setAttribute('aria-selected', String(item === option));
        option.scrollIntoView({ block: 'nearest' });
        field.value = option.textContent;
      };
      for (const [text, control] of [['Unknown word:', unknown], ['Change to:', field], ['Suggestions:', list]]) {
        const label = make(control === list ? 'div' : 'label');
        label.append(make('span', '', text), control);
        fields.append(label);
      }
      const show = () => {
        const found = next();
        if (!found) { ui.close('completed'); return; }
        unknown.textContent = found.word;
        list.replaceChildren(...found.suggestions.map((word, index) => {
          const option = make('div', '', word);
          option.setAttribute('role', 'option');
          option.setAttribute('aria-selected', String(index === 0));
          return option;
        }));
        list.scrollTop = 0;
        field.value = found.suggestions[0] ?? found.word;
        ui.dialog.classList.toggle('below', found.above);
        // Enter changes the word again, whichever button was pressed last.
        if (typesFirst()) field.select(); else { rest(ui.dialog); ui.dialog.focus(); }
      };
      const apply = () => { change(field.value.trim()); show(); };
      const optionAt = event => event.target.closest('[role="option"]');
      list.addEventListener('click', event => { const option = optionAt(event); if (option) pick(option); });
      list.addEventListener('dblclick', event => { if (optionAt(event)) apply(); });
      list.addEventListener('keydown', event => {
        const step = { ArrowDown: 1, ArrowUp: -1 }[event.key], at = [...list.children].findIndex(item => item.getAttribute('aria-selected') === 'true');
        if (!step) return;
        event.preventDefault();
        if (list.children[at + step]) pick(list.children[at + step]);
      });
      for (const [text, run] of [['Change', apply], ['Skip', show], ['Learn', () => { learn(); show(); }], ['Done', () => ui.close(null)]]) {
        const button = framePill(make('button', `pack-pill${text === 'Done' ? ' cancel' : ''}`, text));
        button.type = 'button';
        button.addEventListener('click', run);
        side.append(button);
      }
      if (typesFirst()) field.setAttribute('autofocus', '');
      ui.dialog.classList.add('spelling');
      ui.enter = apply;
      form.append(fields, side);
      show();
      return form;
    },
  });
}

// Saved work on this device, shown as pictures to choose from.
export function askDocument({ heading, entries, empty, action, other, remove }) {
  let chosen = null;
  return openPanel({
    heading, width: 640, height: 500,
    content(ui) {
      const list = make('div', 'document-list');
      list.dataset.empty = empty;
      list.setAttribute('role', 'listbox');
      list.setAttribute('aria-label', heading);
      const sync = () => { for (const button of ui.actions ?? []) if (button.dataset.needs) button.disabled = !chosen; };
      const choose = (entry, tile) => {
        chosen = entry;
        for (const item of list.children) item.setAttribute('aria-selected', String(item === tile));
        sync();
      };
      for (const entry of entries) {
        const tile = make('button', 'document-tile');
        tile.type = 'button';
        tile.title = entry.title;
        tile.setAttribute('role', 'option');
        tile.setAttribute('aria-selected', 'false');
        const picture = make('img');
        picture.alt = '';
        if (entry.preview) picture.src = entry.preview;
        tile.append(picture, make('span', '', entry.title));
        tile.addEventListener('click', () => choose(entry, tile));
        tile.addEventListener('dblclick', () => ui.close({ entry }));
        list.append(tile);
      }
      ui.onReady = () => {
        for (const button of ui.actions) if ([action, 'Delete'].includes(button.textContent)) button.dataset.needs = 'choice';
        sync();
      };
      return list;
    },
    actions: [
      ['Cancel', null, { cancel: true }],
      ...remove && entries.length ? [['Delete', () => ({ entry: chosen, remove: true }), { cancel: true }]] : [],
      ...other ? [[other, () => ({ other: true })]] : [],
      [action, () => chosen && { entry: chosen }],
    ],
  });
}

// Video Frames: tabs of frames, one of which goes around the movie.
export function askFrame(categories) {
  let chosen = null, ui = null;
  const tabs = make('div', 'frame-tabs'), grid = make('div', 'document-list frame-list');
  tabs.setAttribute('role', 'tablist');
  grid.setAttribute('role', 'listbox');
  function open(category) {
    for (const tab of tabs.children) tab.setAttribute('aria-selected', String(tab.textContent === category.name));
    grid.setAttribute('aria-label', category.name);
    choose(null);
    grid.replaceChildren(...category.items.map(item => {
      const tile = make('button', 'document-tile'), picture = make('img');
      tile.type = 'button';
      tile.title = item.name;
      tile.setAttribute('role', 'option');
      tile.setAttribute('aria-selected', 'false');
      picture.alt = '';
      picture.src = item.thumbnail;
      tile.append(picture, make('span', '', item.name));
      tile.addEventListener('click', () => choose(item, tile));
      tile.addEventListener('dblclick', () => ui.close(item));
      return tile;
    }));
    grid.scrollTop = 0;
  }
  function choose(item, tile) {
    chosen = item;
    for (const other of grid.children) other.setAttribute('aria-selected', String(other === tile));
    if (ui?.actions) ui.actions.at(-1).disabled = !item;
  }
  for (const category of categories) {
    const tab = make('button', 'frame-tab', category.name);
    tab.type = 'button';
    tab.setAttribute('role', 'tab');
    tab.addEventListener('click', () => open(category));
    tabs.append(tab);
  }
  const body = make('div', 'frame-choice');
  body.append(tabs, grid);
  return openPanel({
    heading: 'Video Frames', width: 640, height: 500,
    content(shell) { ui = shell; shell.onReady = () => open(categories[0]); return body; },
    actions: [['Cancel', null, { cancel: true }], ['Add', () => chosen]],
  });
}

// A list of named things, such as sounds, each of which can be tried first.
export function askFromList({ heading, items, action, other, onTry }) {
  let chosen = null;
  return openPanel({
    heading, width: 560, height: 460,
    content(ui) {
      const list = make('div', 'name-list');
      list.setAttribute('role', 'listbox');
      list.setAttribute('aria-label', heading);
      for (const item of items) {
        const row = make('button', 'name-row', item.name);
        row.type = 'button';
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', 'false');
        row.addEventListener('click', () => {
          chosen = item;
          for (const other of list.children) other.setAttribute('aria-selected', String(other === row));
          ui.actions.at(-1).disabled = false;
          ui.cleanup.push(onTry?.(item) ?? (() => {}));
        });
        row.addEventListener('dblclick', () => ui.close({ item }));
        list.append(row);
      }
      ui.onReady = () => { ui.actions.at(-1).disabled = true; };
      return list;
    },
    actions: [['Cancel', null, { cancel: true }], ...other ? [[other, () => ({ other: true })]] : [], [action, () => chosen && { item: chosen }]],
  });
}
