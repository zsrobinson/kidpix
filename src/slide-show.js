// The open Slide Show: numbered slots, any of which may be empty, with their
// own transition, page advance and audio options. Slots are never mutated, so
// undo keeps whole earlier versions without copying pictures.
import { makeId } from './id.js';

export const SLIDES_ACROSS = 4;
export const ROWS_SHOWN = 3;
export const MAX_SLIDES = 400;
export const NO_TRANSITION = 30;
export const RANDOM = 31;

// What the original starts with: Fade, no sound, seven seconds, on black.
export const slideDefaults = {
  transition: 4, transitionSound: NO_TRANSITION, advance: 'seconds', seconds: 7, playSound: true, playText: true,
};
export const showDefaults = { title: 'My Slide Show', sound: null, background: 14, loop: false, manual: false };

const options = Object.keys(slideDefaults);
export const optionsOf = slot => Object.fromEntries(options.map(key => [key, slot?.[key] ?? slideDefaults[key]]));

export function readSlideShow(data) {
  // Shows made before page advance existed ran at three seconds with one
  // switch for every transition.
  const early = data.background === undefined;
  const slides = (data.slides ?? []).slice(0, MAX_SLIDES).map(slot => slot && {
    ...slideDefaults,
    ...early ? { seconds: 3, transition: data.transitions ? 4 : NO_TRANSITION } : {},
    ...slot, id: slot.id ?? makeId(),
  });
  return { ...showDefaults, ...Object.fromEntries(Object.keys(showDefaults).filter(key => data[key] !== undefined).map(key => [key, data[key]])),
    id: data.id ?? null, slides: trim(slides) };
}

function trim(slides) {
  let end = slides.length;
  while (end && !slides[end - 1]) end--;
  return slides.slice(0, end);
}

export function createSlideShow({ onChange = () => {}, defaults = () => ({}) } = {}) {
  let show = readSlideShow({ background: showDefaults.background });
  let selected = 0, top = 0, saved = true;
  const undoStack = [], redoStack = [];
  let clipboard = null;

  const fresh = (settings = {}) => ({ ...slideDefaults, ...defaults(), ...settings, id: makeId() });
  function reveal() {
    const row = Math.floor(selected / SLIDES_ACROSS);
    top = Math.max(Math.min(top, row), row - ROWS_SHOWN + 1);
  }
  function put(change) {
    show = { ...show, ...change, slides: trim(change.slides ?? show.slides) };
  }
  function edit(change) {
    undoStack.push({ show, selected });
    if (undoStack.length > 64) undoStack.shift();
    redoStack.length = 0;
    put(change);
    saved = false;
    reveal();
    onChange(true);
  }
  function step(from, to) {
    const entry = from.pop();
    if (!entry) return false;
    to.push({ show, selected });
    // Undo restores slides, not whether or where the show was saved.
    show = { ...entry.show, id: show.id };
    selected = entry.selected;
    saved = false;
    reveal();
    onChange(true);
    return true;
  }
  const withSlot = (index, slot) => {
    const slides = show.slides.slice();
    while (slides.length <= index) slides.push(null);
    slides[index] = slot;
    return slides;
  };
  const api = {
    get show() { return show; },
    get slides() { return show.slides; },
    get selected() { return selected; },
    get top() { return top; },
    get saved() { return saved; },
    get canUndo() { return undoStack.length > 0; },
    get canRedo() { return redoStack.length > 0; },
    get canPaste() { return clipboard !== null; },
    get count() { return show.slides.filter(slot => slot?.picture).length; },
    slot: (index = selected) => show.slides[index] ?? null,
    filled: () => show.slides.flatMap((slot, index) => slot?.picture ? [index] : []),
    open(data) {
      show = readSlideShow(data);
      selected = 0; top = 0; saved = data.saved !== false;
      undoStack.length = redoStack.length = 0;
      onChange(true);
    },
    markSaved(id, title = show.title) { show = { ...show, id, title }; saved = true; onChange(true); },
    select(index) {
      selected = Math.max(0, Math.min(MAX_SLIDES - 1, index));
      reveal();
      onChange(false);
    },
    scroll(rows) {
      top = Math.max(0, Math.min(MAX_SLIDES / SLIDES_ACROSS - ROWS_SHOWN, top + rows));
      onChange(false);
    },
    load(index, content) {
      if (index >= MAX_SLIDES) return false;
      const slot = show.slides[index];
      selected = index;
      edit({ slides: withSlot(index, { ...slot ?? fresh(), id: makeId(), ...content }) });
      return true;
    },
    // The Flipbook button always adds after the last picture.
    append(content) { return api.load((api.filled().at(-1) ?? -1) + 1, content); },
    // Editing a slide in the Paint Zone keeps its place, options and identity.
    replace(id, content) {
      const index = show.slides.findIndex(slot => slot?.id === id);
      if (index < 0) return false;
      edit({ slides: withSlot(index, { ...show.slides[index], ...content }) });
      return true;
    },
    remove(index = selected) {
      const slot = show.slides[index];
      if (slot?.picture) edit({ slides: withSlot(index, null) });
      else if (index < show.slides.length) edit({ slides: show.slides.toSpliced(index, 1) });
      else return false;
      return true;
    },
    // `before` is the gap the insertion line marks, counted in the old order.
    move(from, before) {
      if (!show.slides[from] || before === from || before === from + 1) return false;
      const slides = show.slides.slice();
      while (slides.length < before) slides.push(null);
      const [slot] = slides.splice(from, 1);
      const to = before > from ? before - 1 : before;
      slides.splice(to, 0, slot);
      selected = to;
      edit({ slides });
      return true;
    },
    copy() {
      const slot = api.slot();
      if (!slot?.picture) return false;
      clipboard = slot;
      return true;
    },
    cut() { return api.copy() && api.remove(); },
    paste() {
      if (!clipboard) return false;
      edit({ slides: withSlot(selected, { ...clipboard, id: makeId() }) });
      return true;
    },
    deleteBlanks() {
      const slides = show.slides.filter(slot => slot?.picture);
      if (slides.length === show.slides.length) return false;
      const id = api.slot()?.id;
      selected = Math.max(0, slides.findIndex(slot => slot.id === id));
      edit({ slides });
      return true;
    },
    setOptions(index, settings, everywhere = false) {
      const slides = everywhere
        ? show.slides.map((slot, place) => place === index || slot?.picture ? { ...slot ?? fresh(), ...settings } : slot)
        : withSlot(index, { ...show.slides[index] ?? fresh(), ...settings });
      if (everywhere && !slides[index]) slides[index] = fresh(settings);
      edit({ slides: Array.from(slides, slot => slot ?? null) });
    },
    set(change) { edit(change); },
    optionsAt: index => show.slides[index] ? optionsOf(show.slides[index]) : { ...slideDefaults, ...defaults() },
    undo: () => step(undoStack, redoStack),
    redo: () => step(redoStack, undoStack),
    serialize: () => ({ version: 1, format: 'kidpix-web-slides', ...show }),
  };
  return api;
}

const names = { click: 'Mouse Click', key: 'Key Down', text: 'Text Done', sound: 'Narration End' };
export const advanceLabel = slot => slot.advance === 'seconds' ? `${Number(slot.seconds).toFixed(1)} Seconds` : names[slot.advance];
