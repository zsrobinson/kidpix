import { createNativeHelp } from './native-help.js';
import { helpTopic } from './help-topics.js';
import { createPreferences } from './preferences.js';
import { askPreferences } from './preferences-dialog.js';
import { soundEngine } from './sound-engine.js';
import { ensureFace, resolveBundledFace, ensureTextFonts, assertTextFontsReady, bundledFaceStatus } from './bundled-fonts.js';
import { playUiAudio, setToolSounds } from './ui-audio.js';
import { createSpeechCoordinator } from './speech-coordinator.js';
import { VOICE_STEPPERS, voiceStep, voiceOptions, createVoiceCatalog } from './text-voices.js';
import { createFirehoseOperation } from './firehose-operation.js';
import { guardStepperInput } from './stepper-input.js';
import { createStudioColorPicker } from './studio-color-picker.js';
import { createTextRangeKeeper } from './text-range.js';
import { TEXT_FONTS, TEXT_STEPPERS, editedSize, textStep } from './text-values.js';
import { interactionOwner, onInteractionInactive } from './interaction-owner.js';
import './style.css';
import { createPaint } from './paint.js';
import { createPencilPreviewPreference } from './pencil-preview-preference.js';
import { createScene, placedSize } from './scene.js';
import { createObjectFrame } from './object-frame.js';
import { attachLibraryDrag } from './library-drag.js';
import { createAutosave, openDocuments } from './autosave.js';
import { createPronunciations } from './pronunciations.js';
import { loadSpeller, wordsIn } from './spelling.js';
import { createDocumentLibrary, keepStorage } from './my-documents.js';
import { askDocument, askExport, askFlatten, askFrame, askLetters, askName, askPrint, askPronunciation, askSoundName, createHeading, framePanel, framePill, openPanel, openSpelling, showProgress, typesFirst } from './native-dialogs.js';
import { printPicture } from './print-slides.js';
import { encodePicture, pictureFormats } from './picture-files.js';
import { makeMovie, movieType } from './movie-maker.js';
import { createMyMedia } from './my-media.js';
import { askImport, placedGraphic, placedPage } from './import-picture.js';
import { createSoundRecorder } from './sound-recorder.js';
import { createClipboard, createLetters, leavesMenu, letterName, letterSize, letterTray, shutToKids } from './small-kids.js';
import { createTrayArrows, wrapRow } from './tray-arrows.js';
import { createSlideRoom, thumbnailOf } from './slide-room.js';
import { makeId } from './id.js';
import { posterOf, readData } from './recording.js';
import { askVideo } from './record-video.js';
import { editStamp, cancelStampEditor } from './native-stamp-editor.js';
import { loadCatalog, original, originalCssUrl, rebaseProject } from './library.js';
import { highlightLibraryItem, libraryCategories, showOriginalLibrary, trayKey } from './library-tray.js';
import { loadNativeUi, nativeButtonParts, nativeCursor, renderNativeDrawing, renderNativeSizes, setSprite } from './native-ui.js';
import { commandButtons, libraryGroups, optionTitle, place, toolGroups, trayState } from './trays.js';
import { createNativeAnimation } from './native-animation.js';
import { attachToolTabMotion } from './native-tool-tab-motion.js';
import { attachCommandMotion } from './native-command-motion.js';
import { attachLibraryMotion } from './native-library-motion.js';
import { attachNativeRollovers } from './native-rollovers.js';
import { applyNativeControlRegions } from './native-control-regions.js';
import { createNativePaperPicker } from './native-paper.js';
import { createNativeToolMotion } from './native-tool-motion.js';
import { createNativeActionMotion, actionTarget } from './native-action-motion.js';
import { createNativeCategoryMotion, createCategoryIdentity } from './native-category-motion.js';
import { createNativeStampMotion } from './native-stamp-motion.js';
import { createNativeSecondaryMotion } from './native-secondary-motion.js';
import { HEARING_MS, latestWindow, measureSound } from './sound-art.js';

// Install before any application or popup capture handler.
interactionOwner(document);
const app = document.querySelector('#app');
const pencilPreview = createPencilPreviewPreference();
const state = {
  tray: 'draw', tools: { draw: 'pencil', paint: 'brush', bucket: 'bucket', mixer: 'mega', grab: 'grab', eraser: 'round' },
  sizes: { draw: 8, paint: 8, mixer: 8, stamp: 8, eraser: 16 },
  drawStyle: 'freehand', selectionStyle: 'freehand', cookie: null, eraserShape: 'round', alt: false, page: 0, effect: 0,
  color: '#000000', category: 0, libraryPage: 0, media: 'sounds', stamp: null, letter: 0, libraryTab: null, selectedAsset: null,
  font: 'Arial, Helvetica, sans-serif', textSize: 48, bold: false, italic: false, underline: false, align: 'left', voice: '', playing: false,
  pickColor: false, backdrop: null, sound: null, narration: null,
};
let groups = {};
let catalogStatus = 'Loading the original libraries…';
let soundPreview;
let picturePlayers = [];
let soundInput;
let micRequest = 0;
let notice;
let loadingProject = false;
let objectPlacement = null;
let pathPointer = null;
let nativeUi;
let nativeSprites;
let nativeRollovers;
document.addEventListener('dialogopening', () => nativeRollovers?.cancel());
let nativeTrays = {};
let disconnectTraySprites;
let libraryManifest;
let importKind = 'image';
let paperPage = 0;
let paperOpen = false;
let selectedPaper = 12300;
let nativePaperPicker;
let studioColorPicker;
let gradientDefinitions = [];
let pictureGeneration = 0;
let firehose;
let backgroundRequest = 0;
const undoStack = [];
const redoStack = [];
let undoFaceRedo = false;
let toolRequest = 0;

const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const button = (action, label, x, y, w, h, extra = '') =>
  `<button type="button" class="hit ${extra}" data-action="${action}" title="${label}" aria-label="${label}" style="${place(x, y, w, h)}"></button>`;
// Menus belong to the program, or to only one of its two zones.
const applePlatform = /Mac|iP(ad|hone|od)/.test(navigator.platform);
const menuKeys = {
  new: 'N', open: 'O', save: 'S', 'save-as': '⇧S', print: 'P', undo: 'Z', redo: '⇧Z', 'edit:cut': 'X', 'edit:copy': 'C', 'edit:paste': 'V',
  'select-text': 'A', enlarge: 'L', preferences: ',', 'help-tags': '/', flipbook: '⇧A', 'save-template': '⇧⌥S', 'slide-load': '⇧O', 'slide-new': 'N', 'slide-find': 'O', 'slide-save': 'S', 'slide-save-as': '⇧S', 'slide-print': 'P',
};
const menuKey = action => {
  const key = menuKeys[action];
  if (!key) return '';
  const [, shift, option, letter] = key.match(/(⇧?)(⌥?)(.)/);
  return ` data-key="${applePlatform ? `${option}${shift}⌘${letter}` : `${shift && 'Shift+'}Ctrl+${option && 'Alt+'}${letter}`}"`;
};
const menu = (label, commands, zone) => `<details${zone ? ` data-zone="${zone}"` : ''}><summary>${label}</summary><div>${commands.map(([action, title, only]) => {
  if (action === '-') return `<hr${title ? ` data-zone="${title}"` : ''}>`;
  if (action === 'recent') return `<button type="button" data-action="recent" data-zone="${only}" aria-expanded="false" aria-controls="recent-pictures">${title}</button><div id="recent-pictures" data-zone="${only}" hidden></div>`;
  const preview = action === 'pencil-preview';
  return `<button type="button" data-action="${action}"${menuKey(action)}${only ? ` data-zone="${only}"` : ''}${preview ? ` role="switch" aria-checked="${pencilPreview.enabled}" aria-describedby="pencil-preview-help"` : ''}>${preview ? `<span aria-hidden="true" id="pencil-preview-check">${pencilPreview.enabled ? '✓' : '○'}</span> ` : ''}${title}</button>${preview ? '<p id="pencil-preview-help" class="visually-hidden">Temporary browser estimates for supported pen/freehand Pencil only. May shift or do nothing without estimates.</p>' : ''}`;
}).join('')}</div></details>`;

app.innerHTML = `
  <div id="viewport">
    <div id="studio">
      <section id="paint-zone" aria-label="Paint Zone">
        <div class="chrome" id="paint-chrome"></div>
        <div id="native-buttons" class="chrome"></div>
        <div id="native-draw" class="chrome"></div>
        <div id="surface">
          <canvas id="paper-canvas" width="720" height="542" tabindex="0" aria-label="Drawing area"></canvas>
          <div id="objects"></div>
          <canvas id="foreground" width="720" height="542" aria-hidden="true"></canvas>
          <div id="object-frame" hidden></div>
        </div>
        <output id="slide-count" aria-label="Current slide and number of slides"></output>
        <input id="picture-title" aria-label="Picture title" value="KidPix1" maxlength="55" spellcheck="false" readonly title="Double-click to save under another name">
        <div id="hit-layer">
          ${toolGroups.map(([id, label, ...rect]) => button(`tray:${id}`, label, ...rect, 'side')).join('')}
          ${libraryGroups.map(([id, label, ...rect]) => button(`tray:${id}`, label, ...rect, 'side')).join('')}
          ${commandButtons.map(([id, label, ...rect]) => button(id, label, ...rect)).join('')}
          <button id="color-button" class="hit" type="button" data-action="palette" title="Color Swatch" aria-label="Color Swatch" aria-expanded="false"><canvas width="68" height="65" id="color-chip" aria-hidden="true"></canvas></button>
        </div>
        <div id="tray-bed" hidden></div>
        <img id="tray-art" alt="" draggable="false">
        <div id="native-tool-motion" class="chrome" hidden></div>
        <div id="tray-buttons"></div>
        <div id="library-tray" hidden></div>
        <div id="tray-arrows"></div>
        <div id="sound-recorder" hidden></div>
        <div id="clipboard" role="group" aria-label="Colors" hidden></div>
        <div id="palette" hidden></div>
        <div id="paper-picker" hidden></div>
      </section>
      <section id="slides" aria-label="Slide Show" hidden></section>
      <nav id="menu" aria-label="Kid Pix menus">
        <button id="menu-trigger" type="button" aria-label="Show menus" aria-expanded="false" data-action="menu">▼</button>
        <div id="menu-items" hidden>
          ${menu('File', [
            ['new', 'New', 'paint'], ['open', 'Open…', 'paint'], ['slide-new', 'New', 'slides'], ['slide-find', 'Open…', 'slides'],
            ['recent', 'Open Recent', 'paint'], ['ideas', 'Idea Machine…', 'paint'], ['-'],
            ['save', 'Save', 'paint'], ['save-as', 'Save As…', 'paint'], ['save-template', 'Save As Template…', 'paint'], ['slide-save', 'Save', 'slides'], ['slide-save-as', 'Save As…', 'slides'],
            ['-', 'paint'], ['export', 'Export…', 'paint'], ['stereo', 'Export to 3D…', 'paint'], ['slide-file', 'Save to a File…', 'slides'], ['slide-movie', 'Export…', 'slides'], ['slide-export', 'Export to 3D…', 'slides'], ['-'],
            ['print', 'Print…', 'paint'], ['slide-print', 'Print…', 'slides'],
          ])}
          ${menu('Edit', [
            ['undo', 'Undo'], ['redo', 'Redo'], ['-'], ['edit:cut', 'Cut'], ['edit:copy', 'Copy'], ['edit:paste', 'Paste'], ['select-text', 'Select All Text', 'paint'],
            ['-', 'paint'], ['check-spelling', 'Check Spelling…', 'paint'], ['spelling', 'Check Spelling As You Type', 'paint'], ['-', 'paint'], ['enlarge', 'Enlarge to Fill Canvas', 'paint'],
            ['-', 'slides'], ['slide-delete', 'Delete Slide', 'slides'], ['-'], ['preferences', 'Kid Pix Preferences…'],
          ])}
          ${menu('Import', [
            ['import-background', 'Background…'], ['import-image', 'Graphic…'], ['import-movie', 'Movie File…'], ['record-video', 'Video Narration…'],
            ['-'], ['import-sound', 'Sound…'],
          ], 'paint')}
          ${menu('Paint Zone', [
            ['letters', 'Alphabet Text…'], ['pronounce', 'Say It This Way…'], ['-'],
            ['flatten:text', 'Flatten Text…'], ['flatten:stickers', 'Flatten Stickers &amp; Animations…'], ['flatten:movies', 'Flatten Movies…'], ['-'],
            ['make-sticker', 'Make Sticker'], ['-'], ['flipbook', 'Add to Slide Show'],
            ['-'], ['pencil-preview', 'Pencil preview (experimental)'],
          ], 'paint')}
          ${menu('Slide Show', [
            ['slide-play', 'Play Slide Show'], ['slide-loop', 'Loop (Play Continuously)'], ['slide-manual', 'Turn Manual Advance On'], ['-'],
            ['slide-background', 'Change Background Color…'], ['slide-sound', 'Change Background Sound…'], ['slide-effect', 'Change Transition Effects…'], ['slide-advance', 'Page Advance Options…'], ['slide-audio', 'Audio Options…'], ['-'],
            ['slide-load', 'Load Picture…'], ['slide-open', 'Edit Picture'], ['slide-blanks', 'Delete Blank Slides'],
          ], 'slides')}
          ${menu('Go', [['slideshow', 'Go to Slide Show', 'paint'], ['paint-zone', 'Go to Paint Zone', 'slides'], ['-', 'paint'], ['small-kids', 'Turn Small Kids Mode On', 'paint']])}
          ${menu('Help', [['help', 'Extended Help'], ['help-tags', 'Turn Help Tags Off'], ['-'], ['about', 'About Kid Pix 3D']])}
          <button type="button" data-action="menu-close" aria-label="Close menus">Close</button>
        </div>
      </nav>
      <output id="status" role="status" hidden></output>
    </div>
  </div>
  <div id="playback" tabindex="-1" aria-label="Slide Show" hidden></div>
  <dialog id="dialog" class="kid-panel"><div id="dialog-body"></div><div id="dialog-actions" class="dialog-actions"></div></dialog>
  <input type="file" id="picture-file" accept=".kidpix-web,.json,application/json" hidden>
  <input type="file" id="image-file" accept="image/*" hidden>
`;

const $ = selector => app.querySelector(selector);
const studio = $('#studio');
const canvas = $('#paper-canvas');
const surface = $('#surface');
const foreground = $('#foreground').getContext('2d');
const status = $('#status');
const title = $('#picture-title');
const dialog = framePanel($('#dialog'));
const menuItems = $('#menu-items');
if (typeof menuItems.showPopover === 'function') {
  menuItems.setAttribute('popover', 'manual');
  menuItems.classList.add('unscaled-menu');
}

// The original's menu bar runs across the top once the triangle is clicked.
// A narrow window has no room for that, so there the menus fold out downwards.
const menuBarWidth = 700;
let menuPress = null;
let slidOpen = null;
const menuGroups = [...menuItems.querySelectorAll('details')];

function positionMenu() {
  if (menuItems.hidden || !menuItems.classList.contains('unscaled-menu')) return;
  const view = window.visualViewport;
  const left = view?.offsetLeft ?? 0, top = view?.offsetTop ?? 0;
  const width = view?.width ?? innerWidth, height = view?.height ?? innerHeight;
  const anchor = $('#menu-trigger').getBoundingClientRect();
  const zone = studio.getBoundingClientRect();
  const bar = width >= menuBarWidth && zone.width >= menuBarWidth - 16;
  if (menuItems.classList.toggle('menu-bar', bar)) {
    const barLeft = Math.max(left, zone.left);
    menuItems.style.maxWidth = '';
    menuItems.style.maxHeight = '';
    menuItems.style.left = `${barLeft}px`;
    menuItems.style.top = `${anchor.bottom}px`;
    menuItems.style.width = `${Math.min(left + width, zone.right) - barLeft}px`;
    menuItems.style.setProperty('--menu-height', `${Math.floor(top + height - 8 - menuItems.getBoundingClientRect().bottom)}px`);
    return;
  }
  menuItems.style.width = '';
  menuItems.style.maxWidth = `${Math.max(0, width - 16)}px`;
  const belowTop = Math.max(Math.ceil(top + 8), Math.ceil(anchor.bottom + 8));
  const aboveBottom = Math.min(Math.floor(top + height - 8), Math.floor(anchor.top - 8));
  const belowSpace = Math.max(0, Math.floor(top + height - 8) - belowTop);
  const aboveSpace = Math.max(0, aboveBottom - Math.ceil(top + 8));
  const below = belowSpace >= aboveSpace;
  menuItems.style.maxHeight = `${below ? belowSpace : aboveSpace}px`;
  const box = menuItems.getBoundingClientRect();
  menuItems.style.left = `${Math.round(Math.max(left + 8, Math.min(anchor.left, left + width - box.width - 8)))}px`;
  menuItems.style.top = `${below ? belowTop : Math.floor(aboveBottom - box.height)}px`;
}

// The pictures saved most lately, folded out under their own menu item.
async function toggleRecent(open = $('#recent-pictures').hidden) {
  const list = $('#recent-pictures');
  list.previousElementSibling.setAttribute('aria-expanded', String(open));
  list.hidden = !open;
  if (!open) return;
  const recent = await savedWork.list('picture').catch(() => []);
  list.replaceChildren(...recent.slice(0, 8).map(entry => {
    const item = document.createElement('button');
    item.type = 'button';
    item.dataset.action = `recent:${entry.id}`;
    item.textContent = entry.title;
    return item;
  }));
  if (!recent.length) list.textContent = 'No saved pictures yet';
  positionMenu();
}

function setMenuOpen(open) {
  if (!open) toggleRecent(false);
  if (open) {
    menuItems.hidden = false;
    if (menuItems.classList.contains('unscaled-menu')) menuItems.showPopover();
    positionMenu();
  } else {
    if (menuItems.classList.contains('unscaled-menu') && menuItems.matches(':popover-open')) menuItems.hidePopover();
    menuItems.hidden = true;
    for (const group of menuGroups) group.open = false;
  }
  $('#menu-trigger').setAttribute('aria-expanded', String(open));
}

// A mouse gets rows the height of the original's; a finger or pen needs more.
$('#menu-trigger').addEventListener('pointerdown', event => menuItems.classList.toggle('for-mouse', event.pointerType === 'mouse'));

function openMenuGroup(chosen) {
  for (const group of menuGroups) group.open = group === chosen;
}

menuItems.addEventListener('toggle', event => {
  if (event.target.open) for (const group of menuGroups) if (group !== event.target) group.open = false;
  positionMenu();
}, true);
menuItems.addEventListener('pointerover', event => {
  const group = event.target.closest('summary')?.parentElement;
  if (event.pointerType !== 'mouse' || !group || group.open || !menuItems.classList.contains('menu-bar')) return;
  if (!menuGroups.some(item => item.open)) return;
  openMenuGroup(group);
  slidOpen = { group, at: event.timeStamp };
});
// Sliding onto a title opens it, so the click that follows must not close it.
menuItems.addEventListener('click', event => {
  const group = event.target.closest('summary')?.parentElement;
  if (group && group === slidOpen?.group && event.timeStamp - slidOpen.at < 500) event.preventDefault();
  if (group) slidOpen = null;
});
menuItems.addEventListener('keydown', event => {
  const shown = menuGroups.filter(group => group.getClientRects().length);
  const group = event.target.closest('details');
  if (!group) return;
  const entries = [...group.querySelectorAll('button:not(:disabled)')].filter(item => item.getClientRects().length);
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    const next = shown.at((shown.indexOf(group) + (event.key === 'ArrowRight' ? 1 : -1)) % shown.length);
    if (group.open) openMenuGroup(next);
    next.querySelector('summary').focus();
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    openMenuGroup(group);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const list = [...group.querySelectorAll('button:not(:disabled)')].filter(item => item.getClientRects().length);
    const index = entries.indexOf(event.target);
    list.at(index < 0 ? (step > 0 ? 0 : -1) : (index + step) % list.length)?.focus();
  } else return;
  event.preventDefault();
  event.stopPropagation();
});
// A press anywhere else puts the menu bar away, and does nothing more.
document.addEventListener('pointerdown', event => {
  if (menuItems.hidden || event.target.closest?.('#menu')) return;
  setMenuOpen(false);
  event.preventDefault();
  event.stopImmediatePropagation();
  menuPress = event.pointerId;
}, { capture: true });
for (const type of ['pointermove', 'pointerup', 'pointercancel', 'click']) window.addEventListener(type, event => {
  if (menuPress === null) return;
  if (type === 'click') menuPress = null;
  else if (event.pointerId !== menuPress) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  // A drag ends without a click.
  if (type === 'pointerup' || type === 'pointercancel') setTimeout(() => { menuPress = null; });
}, { capture: true });
new ResizeObserver(positionMenu).observe(menuItems);
window.visualViewport?.addEventListener('resize', positionMenu);
window.visualViewport?.addEventListener('scroll', positionMenu);

function showStatus(message, ms = 2200) {
  clearTimeout(notice);
  status.textContent = message;
  status.hidden = !message;
  if (ms && message) notice = setTimeout(() => { status.hidden = true; }, ms);
}

// With a name, every answer but Cancel is handed what was typed for it.
function showDialog(heading, message, actions, { name } = {}) {
  const words = document.createElement('p');
  words.textContent = message;
  $('#dialog-body').replaceChildren(createHeading(heading), words);
  const field = name === undefined ? null : Object.assign(document.createElement('input'), { value: name, maxLength: 55, spellcheck: false, className: 'dialog-name' });
  if (field) { field.setAttribute('aria-label', 'Name'); $('#dialog-body').append(field); }
  const area = $('#dialog-actions');
  area.replaceChildren();
  for (const [label, run] of actions) {
    const control = document.createElement('button');
    control.className = `pack-pill${label === 'Cancel' ? ' cancel' : ''}`;
    control.textContent = label;
    if (field && label === 'Save Picture') control.dataset.main = '';
    framePill(control);
    control.addEventListener('click', () => {
      // Safari can leave the keyboard in a field that has gone, away from Undo.
      field?.blur();
      dialog.close();
      run?.(field?.value.trim());
    });
    area.append(control);
  }
  if (field) field.onkeydown = event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    area.querySelector('[data-main]').click();
  };
  if (!dialog.open) { nativeRollovers?.cancel(); dialog.showModal(); }
  if (field && !typesFirst()) { dialog.tabIndex = -1; dialog.focus({ preventScroll: true }); } else field?.select();
}

function showPicker(heading, items, onChoose) {
  const body = $('#dialog-body');
  body.innerHTML = '<div class="dialog-library"></div>';
  body.prepend(createHeading(heading));
  const area = $('#dialog-actions');
  area.innerHTML = '<button type="button" class="pack-pill cancel">Cancel</button>';
  framePill(area.firstElementChild).onclick = () => dialog.close();
  for (const item of items) {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'asset-tile';
    if (item.thumbnail) {
      const image = document.createElement('img');
      image.src = item.thumbnail;
      image.loading = 'lazy';
      image.alt = '';
      control.append(image);
    }
    const caption = document.createElement('span');
    caption.textContent = item.name;
    control.title = item.name;
    control.append(caption);
    control.onclick = () => { dialog.close(); Promise.resolve(onChoose(item)).catch(() => showStatus('Could not open that item.')); };
    if (!item.onRemove) { body.lastElementChild.append(control); continue; }
    const tile = document.createElement('div');
    tile.className = 'removable-tile';
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.title = `Delete ${item.name}`;
    remove.setAttribute('aria-label', remove.title);
    remove.onclick = () => {
      if (remove.dataset.sure) { tile.remove(); item.onRemove(); return; }
      remove.dataset.sure = 'true';
      remove.textContent = 'Delete?';
      remove.addEventListener('blur', () => { delete remove.dataset.sure; remove.textContent = '×'; }, { once: true });
    };
    tile.append(control, remove);
    body.lastElementChild.append(tile);
  }
  if (!dialog.open) { nativeRollovers?.cancel(); dialog.showModal(); }
}

function scaleStudio() {
  const scale = Math.min(app.clientWidth / 1024, app.clientHeight / 768);
  const viewport = $('#viewport');
  viewport.style.width = `${1024 * scale}px`;
  viewport.style.height = `${768 * scale}px`;
  studio.style.transform = `scale(${scale})`;
  document.documentElement.style.setProperty('--studio-scale', scale);
  positionMenu();
}

new ResizeObserver(scaleStudio).observe(app);
scaleStudio();

const documents = openDocuments();
const savedWork = createDocumentLibrary({ documents });
const myMedia = createMyMedia({ documents, onError: () => showStatus('This browser has no room left to keep that for next time.', 5000) });
myMedia.ready.then(() => { if (libKeys.has(state.tray)) showLibrary(); });
// Which saved picture the canvas came from; Save writes over it.
let pictureId = null;
// Changes since the picture was last saved, opened or begun.
let unsaved = false;
function pictureChanged() {
  unsaved = true;
  autosave.touch('picture');
}
const preferences = createPreferences({ onChange: () => syncPreferences() });
Object.assign(state, { font: preferences.values.font, textSize: preferences.values.textSize });
const autosave = createAutosave({
  documents,
  capture: {
    picture: () => ({ ...project({ raw: true }), documentId: pictureId, slideId: slideRoom.editing, unsaved }),
    slides: () => ({ ...slideRoom.model.serialize(), saved: slideRoom.model.saved }),
  },
  busy: () => interactionOwner(document).busy() || Boolean(firehose?.busy) || loadingProject,
});

function remember(entry) {
  if (loadingProject) return;
  pictureChanged();
  undoFaceRedo = false;
  undoStack.push(entry);
  if (undoStack.length > 32) undoStack.shift();
  redoStack.length = 0;
  syncHistory();
}

function syncHistory() {
  if (!undoStack.length && !redoStack.length) undoFaceRedo = false;
  const kids = preferences?.values.smallKids;
  // Words being typed can be undone before they join the history.
  const undoable = Boolean(undoStack.length || scene?.typing);
  for (const control of app.querySelectorAll('[data-action="undo"]')) control.setAttribute('aria-disabled', String(kids || !undoable));
  for (const control of app.querySelectorAll('[data-action="redo"]')) control.setAttribute('aria-disabled', String(kids || !redoStack.length));
  app.querySelector('[data-action="undo-face"]').setAttribute('aria-disabled', String(!(undoFaceRedo ? redoStack.length : undoable)));
}

function drawForeground() {
  foreground.clearRect(0, 0, canvas.width, canvas.height);
  paint.renderForegroundTo(foreground);
}

const scene = createScene($('#objects'), surface, (before, after, ranges) => remember({ before, after, ranges, kind: 'scene' }));
const paint = createPaint(canvas, {
  includeForeground: false,
  get pencilPredictionPreview() { return pencilPreview.enabled; },
  onBigErase: ({ effectIndex }) => firehose.play(effectIndex),
  listen,
  ensureFont: name => ensureFace(resolveBundledFace(name)),
  onSelectionChange: () => queueMicrotask(() => {
    if (stickerRequest && stickerRequest.identity !== paint.stickerIdentity) retireSticker();
    updateActionMotion();
  }),
  onChange({ kind, paperSource }) {
    syncPaperSelection(paperSource);
    if (!['undo', 'redo', 'reset', 'restore', 'flatten'].includes(kind)) remember({ kind: 'paint' });
    drawForeground();
  },
  onSample(color) {
    chooseColor(color);
    state.pickColor = false;
    syncTool();
  },
  onSamplePreview(color) { drawSwatch(color); },
  sampleColor: point => samplePictureColor(point),
  cursorFor(options) {
    // These roles are identified from the recovered glyphs. The exporter keeps
    // that evidence separate from bindings recovered from the executable.
    const ids = { eyedropper: 10006, bucket: 10007, select: 10008, scissors: 10013, brush: 10015, spray: 10017, text: 10019 };
    const id = options.tool === 'mixer' ? options.mode === 'wand' ? 10011 : 10010 : ids[options.tool] ?? 10029;
    return nativeCursor(nativeUi, id, options.tool === 'text' ? 'text' : 'crosshair');
  },
  onText(point) {
    if (state.tray === 'text') scene.addText(point, textStyle());
  },
  onError(error) { showStatus(error?.message || 'Could not use that image.'); },
});

createObjectFrame({ layer: $('#object-frame'), scene, onAction(name) {
  const [control, axis] = name.split(':');
  if (control === 'flip') scene.flip(axis);
  else if (control === 'back' || control === 'forward') scene.stepFrame(control === 'back' ? -1 : 1);
  else if (control === 'delete') doEdit('delete');
  else commands[{ path: 'path', loop: 'loop-path', play: 'preview-object', pause: 'preview-object' }[control]]();
} });

function history(direction, fromFace = false) {
  cancelRecordedPathInput();
  if (!fromFace) undoFaceRedo = false;
  // A held moving-paint stroke becomes a history entry during cleanup. Finish
  // it before selecting the unified entry so the two history stacks agree.
  paint.cancel();
  scene.flushText();
  const source = direction === 'undo' ? undoStack : redoStack;
  const target = direction === 'undo' ? redoStack : undoStack;
  const entry = source.pop();
  if (!entry) return;
  if (entry.kind === 'sticker') {
    const undo = direction === 'undo';
    scene.restore(entry[undo ? 'before' : 'after'], { history: true });
    state.tray = 'grab'; state.tools.grab = undo ? 'scissors' : 'grab';
    state.selectionStyle = entry.style; state.cookie = null; state.page = entry.page ?? 0;
    showTray();
    if (undo) paint.restoreStickerSelection(entry.capture);
    else paint.clearStickerSelection();
    scene.selectSticker(entry[undo ? 'beforeSelected' : 'afterSelected']);
  } else if (entry.kind === 'scene') scene.restore(entry[direction === 'undo' ? 'before' : 'after'], { textTarget: scene.actionState.target, history: true, textSelection: entry.ranges?.[direction === 'undo' ? 'before' : 'after'] });
  else if (entry.kind === 'sound') state[entry.track] = entry[direction === 'undo' ? 'before' : 'after'];
  else if (entry.kind === 'clear') {
    if (entry.paint) paint[direction]();
    scene.restore(direction === 'undo' ? entry.before : [], { history: true });
    state.sound = direction === 'undo' ? entry.sound : null;
    state.narration = direction === 'undo' ? entry.narration : null;
    state.backdrop = direction === 'undo' ? entry.backdrop : null;
  } else if (entry.kind === 'flatten') {
    paint[direction]();
    scene.restore(entry[direction === 'undo' ? 'before' : 'after'], { history: true });
  } else if (entry.kind === 'background') {
    paint[direction]();
    state.backdrop = entry[direction === 'undo' ? 'before' : 'after'];
  } else paint[direction]();
  target.push(entry);
  pictureChanged();
  if (fromFace) undoFaceRedo = direction === 'undo';
  syncHistory();
  if (state.tray === 'text') updateActionMotion();
}

const paperTextures = ['Smooth', 'Leaf', 'Stones', 'Fern', 'Swirl', 'Mosaic', 'Woodgrain', 'Woven'];
let uiSound;
let faceAnimation;
let undoAnimation;
const clipboard = createClipboard({ layer: $('#clipboard'), onChoose(color) {
  if (color === state.color) return;
  playUiAudio(new Audio(original('ui/color-picker-motion/misc-31504.wav')));
  chooseColor(color);
} });
const swatch = new Image();
swatch.onload = () => drawSwatch(state.color);
swatch.src = original('ui/swatch-0.png');

function drawSwatch(color) {
  clipboard.show(color);
  if (!swatch.naturalWidth) return;
  const chip = $('#color-chip');
  const context = chip.getContext('2d');
  context.clearRect(0, 0, chip.width, chip.height);
  context.drawImage(swatch, 0, 0);
  const rgb = color.match(/[a-f\d]{2}/gi)?.map(value => parseInt(value, 16));
  if (!rgb || rgb.length !== 3 || color === '#000000') return;
  const image = context.getImageData(0, 0, chip.width, chip.height);
  for (let i = 0; i < image.data.length; i += 4) {
    if (!image.data[i + 3]) continue;
    const light = image.data[i] / 255;
    const highlight = light ** 2;
    for (let c = 0; c < 3; c++) image.data[i + c] = rgb[c] * (.64 + .36 * light) + (255 - rgb[c]) * highlight;
  }
  context.putImageData(image, 0, 0);
}

function playUiSound(id) {
  if (!nativeUi) return;
  uiSound?.pause();
  uiSound = new Audio(original(`ui/easel-${id}.wav`));
  uiSound.volume = .65;
  playUiAudio(uiSound);
}

function playAnimationSound(id) {
  const audio = new Audio(original(`ui/easel-${id}.wav`));
  audio.volume = .65;
  return playUiAudio(audio);
}

function animateUndoGuy() {
  if (!nativeUi || !nativeSprites) return;
  if (undoAnimation && nativeUi.undoAnimations?.clips.length) {
    const { clips } = nativeUi.undoAnimations;
    const index = Math.trunc(Math.fround(Math.fround(Math.fround(Math.random()) * (clips.length - 1)) + .5));
    const clip = clips[index];
    undoAnimation.play(clip, clip.tickMs);
    return;
  }
  playUiSound(1008 + Math.floor(Math.random() * 20));
  const image = nativeSprites.get('undo-face');
  const start = performance.now();
  cancelAnimationFrame(faceAnimation);
  function step(now) {
    const frame = Math.floor((now - start) / 35);
    if (frame >= 53) {
      setSprite(image, nativeUi.buttons['undo-face'], 0);
      return;
    }
    image.src = original(`ui/undo-face-frame-${String(frame).padStart(2, '0')}.png`);
    faceAnimation = requestAnimationFrame(step);
  }
  faceAnimation = requestAnimationFrame(step);
}

function textStyle() {
  return {
    color: state.color, size: state.textSize, font: state.font, bold: state.bold,
    italic: state.italic, underline: state.underline, align: state.align, voice: state.voice,
  };
}

// The chosen option, counted across the tray's rows.
function effectNumber() {
  return state.effect + state.page * (state.tray === 'bucket' ? 7 : state.tray === 'mixer' ? 6 : 5);
}

function syncTool() {
  const group = state.tray;
  const tool = state.tools[group];
  const view = trayState(state);
  const { art } = view;
  const effectIndex = effectNumber();
  const effect = nativeTrays[art] ? optionTitle(art, effectIndex) : view.effect;
  const next = {
    gradient: null,
    tool: 'none', variant: 'freehand', size: state.sizes[group] || 8, sizeIndex: [4, 8, 16].indexOf(state.sizes[group]),
    color: state.color, asset: null, mode: null, effectIndex, fill: false,
  };
  if (group === 'draw') Object.assign(next, { tool, variant: state.drawStyle });
  if (group === 'paint') Object.assign(next, {
    tool, variant: effect?.toLowerCase() || 'realistic', brushText: state.letters,
    mode: tool === 'brush' ? state.alt ? 'wacky' : 'realistic'
      : tool === 'spray' ? state.alt ? 'moving' : 'shapes' : state.alt ? 'hands-free' : 'mouse',
  });
  if (group === 'bucket') Object.assign(next, {
    tool: 'bucket', mode: tool === 'gradient' ? 'blend' : tool === 'pattern' ? 'pattern' : 'single',
    variant: tool === 'gradient' ? 'gradient' : tool === 'pattern' ? 'multicolor' : effectIndex ? 'pattern' : 'solid',
    gradient: tool === 'gradient' ? gradientDefinitions[effectIndex] : null,
    asset: tool === 'pattern' ? original(`tools/patterns/${20400 + effectIndex}.png`)
      : tool === 'bucket' && effectIndex > 0 ? original(`tools/mono-patterns/${20500 + effectIndex}.png`) : null,
  });
  if (group === 'mixer') Object.assign(next, { tool: 'mixer', mode: tool, variant: effect });
  if (group === 'stamp') Object.assign(next, { tool: 'stamp', asset: state.stamp?.src, size: state.sizes.stamp * 3 });
  if (group === 'letters') Object.assign(next, { tool: 'stamp', asset: letters(state.color)[state.letter].canvas, size: letterSize });
  if (group === 'eraser') Object.assign(next, { tool: 'eraser', variant: tool === 'big' ? 'big' : state.eraserShape, mode: effect, size: state.sizes.eraser * 2 });
  if (group === 'eraser' && tool === 'big') firehose?.prepareEffect(effectIndex);
  if (group === 'text') Object.assign(next, { tool: 'text', size: state.textSize });
  if (group === 'grab' && tool === 'scissors') Object.assign(next, {
    tool, variant: state.selectionStyle, asset: state.cookie ? original(`tools/cutouts/${state.cookie}.png`) : null,
  });
  if (state.pickColor) next.tool = 'eyedropper';
  if (state.playing || objectPlacement || pathPointer !== null) next.tool = 'none';
  const pending = paint.setOptions(next);
  const request = ++toolRequest;
  canvas.dataset.paintReady = pending ? 'loading' : 'ready';
  canvas.setAttribute('aria-busy', String(Boolean(pending)));
  if (pending) {
    const cursor = canvas.style.cursor;
    canvas.style.cursor = 'progress';
    pending.then(() => {
      if (request !== toolRequest) return;
      canvas.dataset.paintReady = 'ready';
      canvas.setAttribute('aria-busy', 'false');
      canvas.style.cursor = cursor;
    }).catch(() => {
      if (request !== toolRequest) return;
      canvas.dataset.paintReady = 'error';
      canvas.setAttribute('aria-busy', 'false');
      canvas.style.cursor = cursor;
      showStatus('Could not load the selected tool. Select it again to retry.');
    });
  }
  if (pathPointer === null) scene.chooseMode(state.pickColor ? 'paint' : group === 'text' ? 'text' : holdsObjects(group, tool) ? 'grab' : 'paint');
  canvas.dataset.tool = next.tool;
  canvas.dataset.paintStyle = art;
}

const libKeys = new Set(['backgrounds', 'stickers', 'toons', 'media', 'stamp', 'letters']);
// Clicking the page stamps with these instead of picking things up.
const stamps = group => group === 'stamp' || group === 'letters';
const letters = createLetters({ ready: () => ensureFace(resolveBundledFace('KPX Native Vogel')),
  onReady: () => { if (state.tray === 'letters') showTray(); } });
let pressType = 'mouse';
// The libraries leave the Grab Hand on, so what they add can be moved at once.
const holdsObjects = (group, tool) => group === 'grab' ? tool === 'grab' : libKeys.has(group) && !stamps(group);
const trayArt = $('#tray-art');
const library = $('#library-tray');
const nativeToolMotion = createNativeToolMotion({
  stage: studio, layer: $('#native-tool-motion'), controls: $('#tray-buttons'),
  resolve: path => original(`ui/${path}`),
  onReady: () => refreshTrayMotion(), onActivate: action => activate(action),
});

const nativeSecondaryMotion = createNativeSecondaryMotion({
  stage: studio, controls: $('#tray-buttons'), resolve: path => original(`ui/${path}`),
  onReady: () => refreshTrayMotion(), onActivate: action => activate(action),
});

// Formatting chrome keeps the editor's caret/range during pointer activation.
$('#tray-buttons').addEventListener('pointerdown', event => {
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (state.tray === 'text' && (['bold', 'italic', 'underline', 'speak'].includes(action) || action?.startsWith('text-clipboard:') || action?.startsWith('align:') || action?.startsWith('font-step:') || action?.startsWith('font-size-step:') || action?.startsWith('voice-step:'))
    && document.activeElement?.matches('.object-text')) event.preventDefault();
}, { capture: true });
// So does the color swatch, whose colors go to the chosen letters.
app.addEventListener('pointerdown', event => {
  if (state.tray === 'text' && event.target.closest('#color-button, #palette') && !event.target.closest('input')
    && document.activeElement?.matches('.object-text')) event.preventDefault();
}, { capture: true });
const textFallbackActions = new Set([...TEXT_STEPPERS, ...VOICE_STEPPERS].map(stepper => stepper.action)
  .concat('bold', 'italic', 'underline', 'align:left', 'align:center', 'align:right', 'speak', 'text-clipboard:cut', 'text-clipboard:copy', 'text-clipboard:paste'));
const traySelectorActions = new Set(['tool', 'style', 'size', 'mode', 'effect', 'page', 'cookie', 'eraser-shape']);
guardStepperInput($('#tray-buttons'), {
  actions: action => textFallbackActions.has(action) || traySelectorActions.has(action.split(':')[0])
    || state.tray === 'grab' && (action.startsWith('edit:') || action.startsWith('navigate:') || action === 'make-sticker'),
  getTarget: action => traySelectorActions.has(action.split(':')[0])
    ? JSON.stringify([state.tray, trayState(state).art, state.page]) : actionTarget(actionMotionState(), action),
  activate: action => activate(action),
});
const textRange = createTextRangeKeeper($('#objects'));
let syncingRead = false;
const pronunciations = createPronunciations();
const speech = createSpeechCoordinator(window.speechSynthesis, window.SpeechSynthesisUtterance, () => {
  if (!syncingRead) updateActionMotion();
}, text => pronunciations.apply(text));
function readPayload() { return textRange.payload(scene.textReadTarget); }
function readState() {
  const payload = readPayload();
  const signature = JSON.stringify(payload);
  const running = speech.current?.owner === 'TextRead';
  const catalog = voiceCatalog.voices;
  const validVoice = catalog.length > 0 && (!payload?.voiceURI || catalog.filter(v => v.voiceURI === payload.voiceURI).length === 1);
  if (running && (state.tray !== 'text' || signature !== speech.current.payloads[0].signature || !validVoice)) {
    syncingRead = true;
    try { speech.retire('TextRead'); } finally { syncingRead = false; }
  }
  const active = speech.current?.owner === 'TextRead';
  const disabled = !active && (state.playing || !$('#playback').hidden || !payload?.text.trim() || !validVoice || !window.SpeechSynthesisUtterance
    || !window.speechSynthesis || window.speechSynthesis.paused || window.speechSynthesis.speaking || window.speechSynthesis.pending || Boolean(speech.current));
  const control = $('#tray-buttons').querySelector('[data-action="speak"]');
  if (control) { control.disabled = disabled; control.setAttribute('aria-pressed', String(active)); }
  return { readActive: active, readDisabled: disabled, readIdentity: JSON.stringify([signature, speech.generation, speech.current?.owner]) };
}
function readText() {
  const current = readState();
  if (current.readActive) { speech.retire('TextRead'); return; }
  if (current.readDisabled || state.tray !== 'text') return;
  const payload = readPayload();
  speech.submit('TextRead', [{ ...payload, signature: JSON.stringify(payload) }]);
}
$('#objects').addEventListener('input', pictureChanged);
// A double click on the title saves the picture under another name; touch and
// the keyboard take one press, as the slide show's title does.
const oneTap = matchMedia('(pointer: coarse)');
title.addEventListener('mousedown', event => event.preventDefault());
title.addEventListener('click', () => { if (oneTap.matches) activate('save-as'); });
title.addEventListener('dblclick', () => { if (!oneTap.matches) activate('save-as'); });
title.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); activate('save-as'); } });
function rename(name) {
  if (!name || name === title.value) return;
  title.value = name;
  title.dispatchEvent(new Event('input'));
}
title.addEventListener('input', pictureChanged);
$('#objects').addEventListener('scenechange', () => { syncHistory(); if (['text', 'grab'].includes(state.tray)) updateActionMotion(); else syncSticker(); });
document.addEventListener('selectionchange', () => { if (state.tray === 'text') updateActionMotion(); });
for (const type of ['pagehide', 'blur']) window.addEventListener(type, () => speech.retire('TextRead'));
document.addEventListener('visibilitychange', () => { if (document.hidden) speech.retire('TextRead'); });
$('#tray-buttons').addEventListener('pointerdown', event => {
  if (event.target.matches('#font, #font-size, #text-voice')) textRange.capture();
}, { capture: true });
$('#objects').addEventListener('focusin', event => {
  if (event.target.matches('.object-text')) {
    if (!event.target.matches(':active')) textRange.restore(event.target);
    if (state.tray === 'text') updateActionMotion();
  }
});
let fontChoice = 0;
function retireFontChoice() { fontChoice++; scene.cancelTextStyleIntent(); }
for (const type of ['blur', 'pagehide']) window.addEventListener(type, retireFontChoice);
document.addEventListener('visibilitychange', () => { if (document.hidden) retireFontChoice(); });
document.addEventListener('keydown', retireFontChoice, true);
document.addEventListener('pointerdown', retireFontChoice, true);
document.addEventListener('input', retireFontChoice, true);
document.addEventListener('focusin', () => { retireFontChoice(); }, true);
$('#objects').addEventListener('fontfailure', event => showStatus(`Font unavailable: ${event.detail}. Retry the font choice or output command.`));
function chooseTextStyle(change) {
  const request = ++fontChoice;
  const defaults = JSON.stringify(textStyle()), tray = state.tray;
  const style = { ...change };
  if ('textSize' in change) { style.size = change.textSize; delete style.textSize; }
  const styles = [{ ...textStyle(), ...style }, ...scene.textStylesWith(style)];
  const token = scene.captureTextStyleTarget(style);
  const focus = document.activeElement;
  const commit = () => {
    if (request !== fontChoice || tray !== state.tray || defaults !== JSON.stringify(textStyle())
      || document.activeElement !== focus || document.hidden || !scene.validTextStyleTarget(token)) return false;
    if (!scene.commitTextStyle(token)) return false;
    Object.assign(state, change);
    if (change.size !== undefined) state.textSize = change.size;
    showStatus(''); syncTextValues(); updateActionMotion(); syncTool();
    return true;
  };
  const waiting = styles.filter(item => !['legacy', 'loaded'].includes(bundledFaceStatus(item)));
  if (!waiting.length) { commit(); return; }
  // Keep controls and defaults committed while a separate request is pending.
  const select = $('#font');
  if (select) select.value = state.font;
  showStatus('Loading font…');
  Promise.all(waiting.map(item => ensureFace(item))).then(() => {
    if (!commit() && request === fontChoice) showStatus('Font choice cancelled. Choose again to retry.');
  }).catch(error => {
    if (request === fontChoice) { showStatus(`Font unavailable: ${error.message}. Choose again to retry.`); syncTextValues(); }
  });
}
function applyTextStyle(change) { textRange.apply(() => scene.setTextStyle(change)); }
function syncTextValues() {
  if (state.tray !== 'text') return;
  for (const { action } of [...TEXT_STEPPERS, ...VOICE_STEPPERS]) {
    const control = $('#tray-buttons').querySelector(`[data-action="${action}"]`);
    if (control) control.disabled = (action.startsWith('voice-step:') ? voiceStep(state.voice, Number(action.split(':')[1]), voiceCatalog.voices) : textStep(state, action)) === null;
  }
  for (const action of ['bold', 'italic', 'underline', 'align:left', 'align:right', 'align:center']) {
    const control = $('#tray-buttons').querySelector(`[data-action="${action}"]`);
    control?.setAttribute('aria-pressed', String(action.startsWith('align:') ? state.align === action.slice(6) : Boolean(state[action])));
  }
  syncVoiceSelect();
  const font = $('#font'), size = $('#font-size');
  if (font && document.activeElement !== font) {
    if (![...font.options].some(option => option.value === state.font)) font.add(new Option(state.font, state.font));
    font.value = state.font;
  }
  if (size && document.activeElement !== size) size.value = state.textSize;
}
function navigationState() {
  const navigation = scene.navigation;
  return { navigationIdentity: navigation.identity,
    navigationAvailable: navigation.available && state.tray === 'grab' && state.tools.grab === 'grab'
      && !state.playing && !loadingProject && !firehose?.busy && !stickerRequest
      && !document.querySelector('dialog[open]') && $('#playback').hidden };
}
// A fresh cutout is what Make Sticker takes; otherwise it is the chosen object.
const cutoutReady = () => state.tray === 'grab' && state.tools.grab === 'scissors' && Boolean(paint.stickerIdentity);
function syncSticker() {
  const stickerIdentity = cutoutReady() ? paint.stickerIdentity : scene.stickerObject;
  const stickerAvailable = !state.playing && !loadingProject && !firehose?.busy && Boolean(stickerIdentity);
  for (const control of app.querySelectorAll('[data-action="make-sticker"]')) {
    control.disabled = !stickerAvailable || preferences.values.smallKids && Boolean(control.closest('#menu-items'));
  }
  return { stickerIdentity, stickerAvailable };
}
function actionMotionState() {
  const navigation = navigationState();
  for (const control of $('#tray-buttons').querySelectorAll('[data-action^="navigate:"]')) control.disabled = !navigation.navigationAvailable;
  const { stickerIdentity, stickerAvailable } = syncSticker();
  const capabilities = state.tray === 'grab' && state.tools.grab === 'scissors' ? paint.actionState : scene.actionState;
  if (state.tray === 'text') {
    if (capabilities.textStyle) {
      const { size, ...style } = capabilities.textStyle;
      Object.assign(state, style, { textSize: size });
    }
    syncTextValues();
  }
  const textTarget = scene.textClipboard.target();
  const textCapabilities = scene.textClipboard.capabilities(textTarget);
  for (const action of ['cut', 'copy', 'paste']) {
    const control = $('#tray-buttons').querySelector(`[data-action="text-clipboard:${action}"]`);
    if (control) control.disabled = state.tray !== 'text' || !textCapabilities[action];
  }
  return { ...navigation, textCapabilities, textIdentity: JSON.stringify(textTarget), textClipboardGeneration: scene.textClipboard.generation, ...readState(), voice: state.voice, voiceCatalog: voiceCatalog.voices, voiceGeneration: voiceCatalog.generation, font: state.font, textSize: state.textSize, bold: state.bold, italic: state.italic, underline: state.underline, align: state.align, capabilities, stickerAvailable, stickerIdentity, target: capabilities.target };
}
const nativeActionMotion = createNativeActionMotion({
  stage: studio, controls: $('#tray-buttons'), resolve: path => original(`ui/${path}`),
  onReady: () => refreshTrayMotion(),
  onActivate: action => activate(action), refreshCurrent: actionMotionState,
});
function updateActionMotion() {
  const view = trayState(state);
  return nativeActionMotion.update({ ...actionMotionState(), tray: state.tray, art: view.art, page: state.page,
    selected: state.tools[state.tray], color: state.color, nativeUi });
}

function syncVoiceSelect() {
  const select = $('#text-voice');
  if (!select || document.activeElement === select) return;
  const options = voiceOptions(state.voice, voiceCatalog.voices);
  const signature = JSON.stringify(options);
  if (select.dataset.voiceOptions !== signature) {
    select.replaceChildren(...options.map(option => new Option(option.label, option.value)));
    select.dataset.voiceOptions = signature;
  }
  select.value = state.voice;
}
const voiceCatalog = createVoiceCatalog(window.speechSynthesis, () => {
  queueMicrotask(() => { if (state.tray === 'text') updateActionMotion(); });
});
let voiceSelectSession;
function beginVoiceSelect(control) {
  const current = scene.actionState;
  voiceSelectSession = { control, target: current.target, voice: current.textStyle?.voice ?? state.voice };
}
$('#tray-buttons').addEventListener('focusin', event => {
  if (event.target.id === 'text-voice') beginVoiceSelect(event.target);
});
$('#tray-buttons').addEventListener('pointerdown', event => {
  if (event.target.id === 'text-voice') beginVoiceSelect(event.target);
}, { capture: true });
$('#tray-buttons').addEventListener('keydown', event => {
  if (event.target.id !== 'text-voice') return;
  if (event.key === 'Escape') {
    if (voiceSelectSession?.control === event.target) voiceSelectSession.cancelled = true;
  } else if (!['Tab', 'Shift', 'Control', 'Meta', 'Alt'].includes(event.key)) beginVoiceSelect(event.target);
}, { capture: true });
$('#tray-buttons').addEventListener('focusout', event => {
  if (event.target.id === 'text-voice') queueMicrotask(syncVoiceSelect);
});

function stampMotionState() {
  return { active: state.tray === 'stamp', nativeUi: Boolean(nativeUi && libraryManifest?.trays.stamps),
    categoryIndex: state.category, categoryCount: library.categories?.length ?? 0,
    stampSize: state.sizes.stamp, selectedAssetId: state.selectedAsset?.id ?? null };
}
const nativeStampMotion = createNativeStampMotion({
  stage: studio, controls: library, resolve: path => original(`ui/${path}`),
  onReady: () => nativeStampMotion.update(stampMotionState()),
  onActivate: action => activate(action), readState: stampMotionState,
});

const categoryIdentity = createCategoryIdentity();
function categoryMotionState() {
  const key = libraryKey(), tab = state.libraryTab;
  const categories = libraryCategories(groups, key, tab);
  const imported = !tab ? myMedia.get(key) : null;
  return { active: libKeys.has(state.tray) && !stamps(state.tray),
    nativeUi: Boolean(nativeUi && libraryManifest?.trays[trayKey(key, tab)]),
    categoryIndex: state.category, categoryCount: categories.length + (imported?.length ? 1 : 0),
    identity: categoryIdentity({key,tab,source:groups[key],categories,imported,categoryIndex:state.category}) };
}
const nativeCategoryMotion = createNativeCategoryMotion({
  stage: studio, controls: library, resolve: path => original(`ui/${path}`),
  readState: categoryMotionState, onActivate: action => activate(action),
});

const trayArrows = createTrayArrows({ layer: $('#tray-arrows') });

const recorder = createSoundRecorder({
  layer: $('#sound-recorder'),
  askName: () => askSoundName(`My Sound ${(myMedia.get('sounds')?.length ?? 0) + 1}`),
  askKeep: () => openPanel({ heading: 'Sounds', width: 560,
    message: 'Do you want to save your sound?\n\nIf you do not save it, your changes will be lost.',
    actions: [['Cancel', null, { cancel: true }], ["Don't Save", 'discard', { cancel: true }], ['Save', 'save', { focus: true }]] }),
  onChange: () => { if (state.tray === 'media') showLibrary(); },
  onSave(media) {
    const item = { ...media, id: makeId(), group: 'sounds', mediaType: 'audio', personal: true, thumbnail: original('ui/packs/recorded-sound.webp') };
    myMedia.add(item);
    if (state.tray === 'media' && state.media === 'sounds') showMine(item);
  },
  onError: () => showDialog('Cannot Record Sound', 'Kid Pix cannot use a microphone. Make sure your computer has one and that this page is allowed to use it, and then try again.', [['OK']]),
});
// These go somewhere the recording tray is not.
const leavesRecorder = action => /^(tray|library-tab|category-step|import-\w+|slideshow|quit)(:|$)/.test(action) || action === 'edit:paste';

// Opens "My Sounds" and the like at something just added.
function showMine(item) {
  const entries = myMedia.get(item.group);
  state.libraryTab = null;
  state.category = libraryCategories(groups, item.group, null).length;
  state.libraryPage = Math.floor(entries.indexOf(item) / (libraryManifest?.trays[item.group]?.slots.length || 6));
  state.selectedAsset = item;
  showLibrary();
}

function libraryKey() {
  if (state.tray === 'stamp') return 'stamps';
  if (state.tray === 'media') return state.media;
  return state.tray;
}

function showLibrary() {
  nativeStampMotion.beforeRender();
  nativeCategoryMotion.beforeRender();
  const key = libraryKey();
  const categories = key === 'letters' ? [{ name: 'Letters', items: letters(state.color) }] : [...libraryCategories(groups, key, state.libraryTab)];
  if (key === 'letters') state.selectedAsset = categories[0].items[state.letter];
  const added = myMedia.get(key);
  if (added?.length && !state.libraryTab) categories.push({ name: 'My ' + key[0].toUpperCase() + key.slice(1), items: added });
  const category = categories[state.category] ?? categories[0];
  const items = category?.items ?? [];
  const nativeTray = key === 'letters' ? libraryManifest && letterTray : libraryManifest?.trays[trayKey(key, state.libraryTab)];
  const count = nativeTray?.slots.length || 6;
  const pages = Math.max(1, Math.ceil(items.length / count));
  state.libraryPage = Math.min(state.libraryPage, pages - 1);
  const row = recorder.open ? [] : items.slice(state.libraryPage * count, state.libraryPage * count + count);
  library.visibleItems = row;
  library.categories = categories;
  library.pages = pages;
  // Something is always chosen, starting with the first picture.
  if (!state.selectedAsset && row.length) {
    [state.selectedAsset] = row;
    setAssetPicked(false);
    if (key === 'stamps') [state.stamp] = row;
  }
  trayArrows.update({ action: 'lib-page', rows: nativeTray && !recorder.open ? pages : 1 });
  if (nativeTray) {
    showOriginalLibrary(library, libraryManifest, recorder.open ? { ...nativeTray, controls: {}, selectedName: null } : nativeTray, {
      categories, key, categoryIndex: state.category, page: state.libraryPage, pages, row,
      selected: state.selectedAsset, stampSize: state.sizes.stamp, color: state.color, tab: state.libraryTab, status: recorder.open ? '' : catalogStatus,
    });
    if (preferences.values.smallKids) for (const control of library.querySelectorAll('[data-action]')) control.disabled = shutToKids(control.dataset.action);
    nativeStampMotion.update(stampMotionState());
    nativeCategoryMotion.update(categoryMotionState());
    return;
  }
  nativeStampMotion.update({ ...stampMotionState(), nativeUi: false });
  nativeCategoryMotion.update({ ...categoryMotionState(), nativeUi: false });
  library.classList.remove('original-library');
  library.innerHTML = `
    <div class="tray-categories">
      ${state.tray === 'media' ? '<select id="media-category" aria-label="Library type"><option value="sounds">Sounds</option><option value="movies">Movies</option><option value="frames">Frames</option></select>' : ''}
      <label for="category">${escape(key === 'toons' ? 'Animations' : key[0].toUpperCase() + key.slice(1))}</label>
      <select id="category" aria-label="Library category" ${categories.length ? '' : 'disabled'}>
        ${categories.map((group, index) => `<option value="${index}" ${group === category ? 'selected' : ''}>${escape(group.name)}</option>`).join('')}
      </select>
      ${state.tray === 'media' && key !== 'frames' ? `<button class="pill media-record" data-action="record-${key === 'movies' ? 'video' : 'sound'}">${key === 'movies' ? 'Video Narration' : 'Record Sound'}</button>` : ''}
      ${key === 'stamps' ? '<div class="stamp-sizes"><button data-action="size:4">Small</button> <button data-action="size:8">Medium</button> <button data-action="size:16">Large</button> <button data-action="stamp-edit" aria-label="Stamp Editor">Edit</button></div>' : ''}
    </div>
    <div id="library-items">
      ${row.length ? row.map((item, index) => `
        <button type="button" class="asset-tile" data-asset="${index}" title="${escape(item.name)}" aria-label="${escape(item.name)}" data-item="${escape(item.id)}" aria-pressed="${item.id === state.selectedAsset?.id}" draggable="${Boolean(item.src)}">
          ${item.thumbnail ? `<img src="${escape(item.thumbnail)}" alt="" draggable="false">` : '<span aria-hidden="true">♫</span>'}
          <span>${escape(item.name)}</span>
        </button>`).join('') : `<span class="library-note">${escape(catalogStatus)}</span>`}
    </div>
    <div class="tray-pager">
      <button type="button" data-action="lib-page:-1" aria-label="Previous library row" ${state.libraryPage ? '' : 'disabled'}>▲</button>
      <span>${state.libraryPage + 1} / ${pages}</span>
      <button type="button" data-action="lib-page:1" aria-label="Next library row" ${state.libraryPage < pages - 1 ? '' : 'disabled'}>▼</button>
    </div>`;
  if ($('#media-category')) $('#media-category').value = state.media;
}

function showTray() {
  if (state.tray !== 'text') speech.retire('TextRead');
  nativeToolMotion.beforeRender();
  nativeSecondaryMotion.beforeRender();
  nativeActionMotion.beforeRender();
  disconnectTraySprites?.();
  const lib = libKeys.has(state.tray);
  const nativeDraw = state.tray === 'draw' && nativeUi;
  trayArt.hidden = lib || nativeDraw;
  $('#native-draw').hidden = !nativeDraw;
  studio.classList.toggle('native-draw', Boolean(nativeDraw));
  library.hidden = !lib;
  if (state.tray !== 'stamp') nativeStampMotion.update({ active: false });
  if (!lib) nativeCategoryMotion.update({ active: false });
  $('#tray-bed').hidden = true;
  const layer = $('#tray-buttons');
  layer.replaceChildren();
  if (lib) {
    showLibrary();
  } else {
    const view = trayState(state);
    const nativeTray = nativeTrays[view.art];
    state.page = Math.min(state.page, Math.max(0, (nativeTray?.pages.length ?? 1) - 1));
    const page = nativeTray?.pages[state.page];
    if (!nativeDraw && page) trayArt.src = original(`ui/trays/${page.image}`);
    else if (!nativeDraw) {
      const fallback = { 'hands-free': 'sound', 'mixer-wand': 'mixer' }[view.art] || view.art;
      trayArt.src = original(`guide/${fallback}.png`);
    }
    trayArt.classList.remove('paper-tray');
    trayArrows.update({ action: 'page', rows: nativeTray?.pages.length ?? 1 });
    const controls = view.controls.filter(({ action }) => !nativeTray || !['effect', 'page'].includes(action) && !(view.art === 'scissors' && action === 'style') && !(nativeTray.sizeEnabled === false && action === 'size'));
    layer.innerHTML = controls.map(({ action, value, label, x, y, w, h, selected }) =>
      button(`${action}:${value}`, label, 113 + x / 2, 608 + y / 2, w / 2, h / 2, 'tray-hit')
        .replace('title=', `aria-pressed="${selected}" title=`),
    ).join('');
    if (page) {
      for (const control of layer.querySelectorAll('.tray-hit')) control.classList.add('native-control');
      const rowWidth = nativeTray.options.length;
      for (const [index, option] of page.options.entries()) {
        const rect = nativeTray.options[index];
        const key = state.page * rowWidth + index;
        const scissors = view.art === 'scissors';
        const styles = ['freehand', 'polygon', 'ellipse', 'rectangle'];
        const selected = scissors ? state.cookie ? state.cookie === option.id : styles[key] === state.selectionStyle : index === state.effect;
        const action = scissors ? key < 4 ? `style:${styles[key]}` : `cookie:${option.id}` : `effect:${index}`;
        layer.insertAdjacentHTML('beforeend', button(action, optionTitle(view.art, key), ...rect, 'tray-option').replace('title=', `aria-pressed="${selected}" title=`));
      }
      if (nativeTray.dynamicOptionFrames) {
        for (const control of layer.querySelectorAll('.tray-option')) {
          control.classList.add('native-option');
          control.style.setProperty('--option-hover', originalCssUrl('ui/trays/icons/option-frame-739.png'));
          control.style.setProperty('--option-selected', originalCssUrl('ui/trays/icons/option-frame-740.png'));
        }
      }
    }
    if (state.tray === 'text') {
      layer.innerHTML += `
        <select class="text-value" id="font" aria-label="Font" style="${place(152, 658, 103, 27)}">${TEXT_FONTS.map(font => `<option value="${escape(font.value)}">${escape(font.label)}</option>`).join('')}</select>
        <input class="text-value" id="font-size" aria-label="Font size" style="${place(300, 660, 34, 28)}" type="number" min="7" max="336" value="${state.textSize}">
        <select class="text-value" id="text-voice" aria-label="Voice" style="${place(626, 676, 97, 28)}"><option value="">Default Voice</option></select>
        ${TEXT_STEPPERS.map(({ action, label, x, y, symbol }) => button(action, label, x, y, 43, 31)
          .replace('class="', 'class="text-step ').replace('</button>', `${symbol}</button>`)
          .replace('title=', `${textStep(state, action) === null ? 'disabled' : ''} title=`)).join('')}
        ${VOICE_STEPPERS.map(({ action, label, x, y, symbol }) => button(action, label, x, y, 43, 31).replace('class="', 'class="text-step ').replace('</button>', `${symbol}</button>`)).join('')}
        ${button('bold', 'Bold', 153, 716, 30, 32).replace('title=', `aria-pressed="${state.bold}" title=`)}
        ${button('italic', 'Italic', 183, 716, 30, 32).replace('title=', `aria-pressed="${state.italic}" title=`)}
        ${button('underline', 'Underline', 212, 716, 30, 32).replace('title=', `aria-pressed="${state.underline}" title=`)}
        ${['left', 'center', 'right'].map((align, index) => button(`align:${align}`, `Align ${align}`, 252 + index * 38, 715, 33, 35).replace('title=', `aria-pressed="${state.align === align}" title=`)).join('')}
        ${button('text-clipboard:cut', 'Cut Text', 409, 647, 41, 86)}
        ${button('text-clipboard:copy', 'Copy Text', 449, 647, 42, 43)}
        ${button('text-clipboard:paste', 'Paste Text', 449, 690, 42, 43)}
        ${button('speak', 'Read Aloud', 493, 647, 61, 86)}
      `;
      if (!TEXT_FONTS.some(entry => entry.value === state.font)) $('#font').add(new Option(state.font, state.font));
      $('#font').value = state.font;
      syncVoiceSelect();
    }
    if (state.tray === 'grab' && state.tools.grab === 'grab') layer.innerHTML += button('navigate:1', 'Next Object', 491, 648, 40, 41) + button('navigate:-1', 'Previous Object', 491, 690, 40, 41);
    if (state.tray === 'grab' && state.tools.grab === 'scissors') layer.innerHTML += button('make-sticker', 'Make Sticker', 493, 647, 61, 86);
    if (state.tray === 'grab' && state.tools.grab === 'grab' && !(nativeUi && nativeTray)) {
      layer.innerHTML += '<div class="path-controls"><button class="pill" data-action="path">Path</button><button class="pill" data-action="loop-path">Loop Path</button><button class="pill" data-action="preview-object">Play Object</button></div>';
    }
    if (nativeDraw) disconnectTraySprites = renderNativeDrawing($('#native-draw'), nativeUi, state, layer);
    else if (nativeUi && nativeTray && nativeTray.sizeEnabled !== false && ['paint', 'mixer', 'eraser'].includes(state.tray)) {
      disconnectTraySprites = renderNativeSizes(layer, nativeUi, state.tools[state.tray] === 'big' ? null : state.sizes[state.tray]);
    }
  }
  for (const control of app.querySelectorAll('.side')) {
    control.setAttribute('aria-pressed', String(control.dataset.action === `tray:${tabOf(state.tray)}`));
  }
  refreshTrayMotion();
}

// Artwork readiness changes presentation, not semantic controls or their held
// input. Structural renders remain reserved for actual tray/option changes.
function refreshTrayMotion() {
  const nativeDraw = state.tray === 'draw' && nativeUi;
  const motionView = trayState(state);
  const motionReady = nativeToolMotion.update({ tray: state.tray, art: motionView.art, page: state.page,
    selected: state.tray === 'eraser' && state.tools.eraser === 'square' ? 'round' : state.tools[state.tray], color: state.color, nativeUi });
  if (motionReady) {
    $('#native-draw').querySelectorAll('[data-native-drawing-tool]').forEach(image => image.remove());
    if (!nativeDraw) trayArt.src = original(`ui/${nativeToolMotion.backdropPath}`);
  }
  nativeSecondaryMotion.update({ tray: state.tray, art: motionView.art, page: state.page,
    selected: state.tools[state.tray], eraserShape: state.eraserShape, color: state.color, nativeUi });
  updateActionMotion();
  syncTool();
  nativeToolTabMotion?.updateSelection(tabOf(state.tray), { reason: 'liveSelection' });
}

// Small Kids Mode keeps its letters behind the Text Tools button.
const tabOf = tray => tray === 'letters' ? 'text' : tray;

function sayLetter() {
  soundEngine().play(original(`ui/packs/names/${letterName(state.letter)}.mp3`));
}

function selectTray(group) {
  if (group === 'text' && preferences.values.smallKids) group = 'letters';
  openPaper(false);
  objectPlacement = null;
  state.pickColor = false;
  studioColorPicker?.reset();
  state.tray = group;
  state.category = 0;
  state.libraryPage = group === 'letters' ? Math.floor(state.letter / letterTray.slots.length) : 0;
  state.libraryTab = null;
  state.selectedAsset = group === 'stamp' ? state.stamp : null;
  state.page = 0;
  state.effect = 0;
  state.alt = false;
  showTray();
  if (group === 'letters') sayLetter();
}

function chooseColor(color) {
  state.color = color;
  studioColorPicker?.setColor(color);
  if (nativeUi || state.tray === 'letters') showTray();
  drawSwatch(color);
  if (!nativeUi) syncTool();
  if (state.tray === 'text' && scene.selectedKind() === 'text') applyTextStyle({ color });
}

function openPaper(open) {
  const wasOpen = paperOpen;
  paperOpen = open;
  const picker = $('#paper-picker');
  const control = $('#hit-layer [data-action="paper"]');
  control.setAttribute('aria-expanded', String(open));
  control.setAttribute('aria-controls', 'paper-picker');
  if (!open) {
    picker.hidden = true;
    if (wasOpen || nativePaperPicker?.state !== 'closed') nativePaperPicker?.close();
    return;
  }
  if (nativePaperPicker) {
    if (wasOpen && !picker.hidden) {
      renderPaperPicker();
      return;
    }
    paperPage = Math.floor((selectedPaper - 12300) / 7);
    picker.hidden = true;
    void nativePaperPicker.open(selectedPaper, () => { if (paperOpen) renderPaperPicker(); });
  } else renderPaperPicker();
}

function syncPaperSelection(source) {
  const match = /\/paper\/(123\d{2})\.png(?:[?#]|$)/.exec(source ?? '');
  const id = match ? Number(match[1]) : 12300;
  const next = id >= 12300 && id <= 12320 ? id : 12300;
  if (next === selectedPaper) return;
  selectedPaper = next;
  nativePaperPicker?.setSelected(next);
  if (paperOpen) openPaper(false);
}

function renderPaperPicker() {
  const picker = $('#paper-picker');
  picker.hidden = false;
  picker.setAttribute('role', 'group');
  picker.setAttribute('aria-label', 'Paper textures');
  const page = nativeUi?.paperTextures?.[paperPage];
  if (page) {
    picker.innerHTML = `<img alt="" src="${original(`ui/${page.image}`)}" style="${place(...page.rect)}">`
      + page.options.map(({ id, rect }) => button(`texture:${id}`, id === 12300 ? 'Smooth Paper' : `Paper texture ${id - 12300}`, ...rect, 'tray-hit')
        .replace('title=', `aria-pressed="${id === selectedPaper}" title=`)).join('')
      + (paperPage > 0 ? button('paper-page:-1', 'Previous texture row', 860, 542, 32, 36) : '')
      + (paperPage < nativeUi.paperTextures.length - 1 ? button('paper-page:1', 'Next texture row', 860, 579, 32, 36) : '');
  } else {
    picker.innerHTML = `<img alt="" src="${original('guide/paper.png')}" style="${place(394, 540, 503, 92)}">`
      + paperTextures.map((name, index) => button(`texture:${12300 + index}`, name, 401 + index * 60, 545, 58, 63)).join('');
  }
}

function renderPalette() {
  const native = nativeUi?.colorPicker;
  const palette = $('#palette');
  if (native) {
    palette.classList.add('original-palette');
    palette.style.cssText = place(native.x, native.y, native.w, native.h) + `;background-image:url("${original('ui/color-picker.png')}")`;
    palette.innerHTML = native.chips.map(({ x, y, color }) => button(`color:${color}`, color, x - 6, y - 6, 12, 12, 'palette-chip')).join('')
      + button('eyedropper', 'Eye Dropper', 73, 27, 55, 49)
      + '<input id="custom-color" aria-label="Custom color" title="Custom color" type="color" value="' + state.color + '">';
    return;
  }
  const hues = [0, 18, 38, 56, 85, 118, 161, 188, 214, 241, 279, 325];
  const colors = [81, 70, 60, 50, 42, 30, 18].flatMap(light => hues.map(hue => {
    const convert = n => {
      const chroma = .94 * Math.min(light, 100 - light) / 100;
      const k = (n + hue / 30) % 12;
      return Math.round(255 * (light / 100 - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
    };
    return `#${convert(0)}${convert(8)}${convert(4)}`;
  })).concat(['#ffffff', '#ececec', '#d8d8d8', '#c0c0c0', '#a9a9a9', '#919191', '#797979', '#626262', '#494949', '#303030', '#171717', '#000000']);
  $('#palette').innerHTML = `<div class="swatches">${colors.map(color => `<button type="button" data-action="color:${color}" aria-label="${color}" title="${color}" style="--swatch:${color}"></button>`).join('')}</div>
    <div class="palette-actions"><button class="pill" data-action="eyedropper">Eye Dropper</button><label>Custom <input id="custom-color" type="color" value="${state.color}"></label></div>`;
}

function openPalette(open) {
  if (open && preferences.values.smallKids) return;
  studioColorPicker ??= createStudioColorPicker({ studio, palette: $('#palette'), trigger: $('#color-button'),
    original, getColor: () => state.color, renderControls: renderPalette, fallback: renderPalette,
    select: chooseColor, preview: drawSwatch,
    eyedropper: () => { state.pickColor = true; syncTool(); },
  });
  if (open) studioColorPicker.open(); else studioColorPicker.close();
}

function coordinates(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) * canvas.width / bounds.width,
    y: (event.clientY - bounds.top) * canvas.height / bounds.height,
  };
}

// Listens the way the program did: a fresh look about every 186 ms.
function listen() {
  if (!soundInput) return null;
  const now = performance.now();
  if (!soundInput.heard || now - soundInput.heardAt >= HEARING_MS) {
    soundInput.meter.getFloatTimeDomainData(soundInput.buffer);
    soundInput.heard = measureSound(latestWindow(soundInput.buffer, soundInput.context.sampleRate));
    soundInput.heardAt = now;
  }
  return soundInput.heard;
}

async function enableMicrophone() {
  if (soundInput) return;
  const request = ++micRequest;
  let stream, context;
  try {
    // Voice processing would remove the very sounds a brush should follow.
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } });
    if (request === micRequest) {
      context = new AudioContext();
      await context.resume();
    }
  } catch { if (request === micRequest) showStatus('Allow microphone access to paint with sound.'); }
  if (request !== micRequest || !context) {
    stream?.getTracks().forEach(track => track.stop());
    context?.close().catch(() => {});
    return;
  }
  const meter = context.createAnalyser();
  meter.fftSize = 8192;
  context.createMediaStreamSource(stream).connect(meter);
  soundInput = { context, stream, meter, buffer: new Float32Array(meter.fftSize) };
}

function stopMicrophone() {
  micRequest++;
  if (!soundInput) return;
  soundInput.stream.getTracks().forEach(track => track.stop());
  soundInput.context.close().catch(() => {});
  soundInput = null;
}

async function loadedImage(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

async function drawLayers(context, layers, right = false) {
  const media = await Promise.all(layers.map(layer => loadedImage(right ? layer.rightSrc ?? layer.src : layer.src)));
  for (const [index, layer] of layers.entries()) {
    context.drawImage(media[index], layer.x, layer.y, layer.width, layer.height);
  }
}

// An imported movie lands at its own size, which only the file knows.
function movieSize(item) {
  if (item.width || item.recorded) return item;
  const probe = document.createElement('video');
  probe.preload = 'metadata';
  probe.muted = true;
  return new Promise(resolve => {
    const done = () => resolve(probe.videoWidth ? { ...item, width: probe.videoWidth, height: probe.videoHeight } : item);
    probe.addEventListener('loadedmetadata', done, { once: true });
    probe.addEventListener('error', done, { once: true });
    setTimeout(done, 4000);
    probe.src = item.src;
  });
}

// Picked with a finger, a sticker waits for a tap on the page, even over
// something that is already there.
function setAssetPicked(picked) {
  state.assetPicked = picked;
  $('#objects').classList.toggle('placing', picked && pressType !== 'mouse');
}

async function applyAsset(item, point) {
  if (firehose?.busy) return;
  const generation = pictureGeneration;
  if (!item.src) {
    showStatus(`${item.name} has no browser-ready media in this import.`);
    return;
  }
  try {
    if (item.group === 'letters') {
      state.letter = item.index;
      state.selectedAsset = item;
      if (point) await paint.placeAsset(item.src, { ...point, width: letterSize, height: letterSize });
      highlightLibraryItem(library, item);
      syncTool();
      if (!point) sayLetter();
    } else if (item.group === 'stamps') {
      state.stamp = item;
      state.selectedAsset = item;
      if (point) await paint.placeAsset(item.src, { ...point, width: state.sizes.stamp * 3, height: state.sizes.stamp * 3 });
      highlightLibraryItem(library, item);
      syncTool();
    } else if (item.group === 'backgrounds') {
      const request = ++backgroundRequest;
      let front = item.foreground ?? item.foregroundSrc ?? null;
      if (item.layers?.length) {
        const layerCanvas = document.createElement('canvas');
        layerCanvas.width = canvas.width;
        layerCanvas.height = canvas.height;
        await drawLayers(layerCanvas.getContext('2d'), item.layers);
        front = layerCanvas.toDataURL();
      }
      if (request !== backgroundRequest || generation !== pictureGeneration) return;
      const before = state.backdrop;
      const result = await paint.setBackground(item.src, { foreground: front, clearArt: true });
      if (result && generation === pictureGeneration) {
        state.backdrop = item;
        if (undoStack.at(-1)?.kind === 'paint') undoStack[undoStack.length - 1] = { kind: 'background', before, after: item };
      }
    } else if (item.group === 'sounds') {
      const track = item.personal ? 'narration' : 'sound';
      remember({ kind: 'sound', track, before: state[track], after: item });
      state[track] = item;
      soundPreview?.pause();
      soundPreview = new Audio(item.src);
      soundPreview.play().catch(() => showStatus('Use Play Picture to hear the sound.'));
    } else {
      if (!holdsObjects(state.tray, state.tools[state.tray])) selectTray('grab');
      setAssetPicked(false);
      if (item.group !== 'frames' || !scene.frameMovie(item)) scene.addAsset(item.personal && item.mediaType === 'video' ? await movieSize(item) : item, point);
    }
  } catch { showStatus(`Could not load ${item.name}.`); }
}

library.addEventListener('dragstart', event => {
  const control = event.target.closest('[data-asset]');
  const item = library.visibleItems?.[Number(control?.dataset.asset)];
  if (!item?.src) return;
  objectPlacement = item;
  event.dataTransfer.setData('text/plain', item.name);
  event.dataTransfer.effectAllowed = 'copy';
});
library.addEventListener('dragend', () => { objectPlacement = null; syncTool(); });
surface.addEventListener('dragover', event => { if (objectPlacement) event.preventDefault(); });
surface.addEventListener('drop', event => {
  if (!objectPlacement) return;
  event.preventDefault();
  const item = objectPlacement;
  objectPlacement = null;
  state.selectedAsset = item;
  highlightLibraryItem(library, item);
  applyAsset(item, coordinates(event));
});

function placeAt(item, event) {
  objectPlacement = null;
  state.selectedAsset = item;
  highlightLibraryItem(library, item);
  applyAsset(item, coordinates(event));
}

attachLibraryDrag({
  library, surface, owner: interactionOwner(document), sizeFor: item => item.group === 'stamps'
    ? { width: state.sizes.stamp * 3, height: state.sizes.stamp * 3 }
    : item.group === 'letters' ? { width: letterSize, height: letterSize }
    : item.group === 'sounds' ? { width: 72, height: 72 } : placedSize(item),
  itemFor: tile => library.visibleItems?.[Number(tile.dataset.asset)],
  onDrop: placeAt,
});

// With a sticker, animation or movie picked, a tap on the page puts it there.
// Backgrounds replace the drawing, so they still need a drag or double-tap.
let tapPlaces = false;
app.addEventListener('pointerdown', event => {
  pressType = event.pointerType;
  // A press on bare canvas lets go of whatever was selected.
  if (event.target === canvas) scene.deselect();
  tapPlaces = event.target === canvas && !paperOpen && $('#palette').hidden && !state.pickColor && !state.playing && pathPointer === null;
}, { capture: true });
canvas.addEventListener('click', event => {
  const item = state.selectedAsset;
  if (tapPlaces && state.assetPicked && item?.src && ['stickers', 'toons', 'movies'].includes(item.group) && libKeys.has(state.tray)) placeAt(item, event);
});

canvas.addEventListener('pointerdown', event => {
  if (pathPointer !== 'pending') return;
  event.stopImmediatePropagation();
  if (scene.pathStart(event)) {
    pathPointer = event.pointerId;
    canvas.setPointerCapture(event.pointerId);
  // A press anywhere else leaves Path Animation Mode.
  } else if (event.button === 0) cancelRecordedPathInput();
}, { capture: true });
canvas.addEventListener('pointermove', event => {
  if (pathPointer === event.pointerId) scene.pathMove(event);
}, { capture: true });
function endPath(event) {
  if (pathPointer !== event.pointerId) return;
  pathPointer = null;
  if (event.type === 'pointerup') scene.pathEnd(event);
  else scene.cancelPath();
  if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  syncTool();
}
canvas.addEventListener('pointerup', endPath, { capture: true });
canvas.addEventListener('pointercancel', endPath, { capture: true });
canvas.addEventListener('lostpointercapture', endPath, { capture: true });
function cancelRecordedPathInput() {
  if (pathPointer === null) return;
  const pointerId = pathPointer;
  if (pointerId === 'pending') {
    pathPointer = null;
    scene.cancelPath();
    syncTool();
  } else endPath({ type: 'pointercancel', pointerId });
}
onInteractionInactive(canvas, cancelRecordedPathInput);

function importFile(kind) {
  importKind = kind;
  const input = $('#image-file');
  input.accept = kind === 'sound' ? 'audio/*' : kind === 'movie' ? 'video/*' : 'image/*';
  input.click();
}

async function clearBackground() {
  const generation = pictureGeneration;
  const before = state.backdrop;
  if (await paint.setBackground(null, { clearArt: true }) && generation === pictureGeneration) {
    state.backdrop = null;
    if (undoStack.at(-1)?.kind === 'paint') undoStack[undoStack.length - 1] = { kind: 'background', before, after: null };
  }
}

function playTracks(sound, narration) {
  return [sound, narration].flatMap((track, index) => {
    if (!track?.src) return [];
    const player = new Audio(track.src);
    if (index === 0 && narration) player.volume = .42;
    player.play().catch(() => {});
    return [player];
  });
}

function stopTracks(players) {
  for (const player of players) player.pause();
}

function playPicture(next = !state.playing) {
  state.playing = next;
  scene.setPlaying(next);
  syncTool();
  const control = app.querySelector('[data-action="play"]');
  control.setAttribute('aria-pressed', String(next));
  control.setAttribute('aria-label', next ? 'Stop Picture' : 'Play Picture');
  // Stop is a button of its own in the same place (record 16, script 1045).
  control.style.backgroundImage = next ? `url("${original('ui/button-animations/1045-0.png')}")` : '';
  if (next) {
    soundPreview?.pause();
    stopTracks(picturePlayers);
    if (preferences.values.addedSounds) picturePlayers = playTracks(state.sound, state.narration);
    if (preferences.values.readText) speech.submit('PicturePlay', scene.speechPayloads());
    showStatus('');
  } else {
    soundPreview?.pause();
    stopTracks(picturePlayers);
    speech.retire('PicturePlay');
  }
}

function clearPicture(playCue = true, clearPaint = () => paint.clear(), stopPlayback = true) {
  speech.retire('TextRead');
  backgroundRequest++;
  if (playCue) playUiSound(1029);
  const before = scene.snapshot();
  const sound = state.sound;
  const narration = state.narration;
  const backdrop = state.backdrop;
  if (stopPlayback && state.playing) playPicture(false);
  soundPreview?.pause();
  const wasLoading = loadingProject;
  loadingProject = true;
  let cleared;
  try {
    cleared = clearPaint();
    // Clear edits this picture; New and Open replace the document clipboard.
    scene.restore([], { history: true });
    state.sound = null;
    state.narration = null;
    state.backdrop = null;
  } finally { loadingProject = wasLoading; }
  if (cleared || before.length || sound || narration || backdrop) {
    remember({ kind: 'clear', paint: cleared, before, sound, narration, backdrop });
  }
}

function freshPicture() {
  speech.retire('TextRead');
  backgroundRequest++;
  if (state.playing) playPicture(false);
  soundPreview?.pause();
  paint.reset();
  scene.restore([]);
  state.sound = null;
  state.narration = null;
  state.backdrop = null;
  undoStack.length = 0;
  redoStack.length = 0;
  syncHistory();
  title.value = 'KidPix1';
  pictureId = null;
  unsaved = false;
  slideRoom.forget();
  autosave.touch('picture');
  selectTray('draw');
}

// Explicit commands alone pay for pixel serialization. This catches ordinary ink
// mutations as well as scene/document changes, including across later image awaits.
function rasterIdentity() { return JSON.stringify([pictureGeneration, project(), scene.navigation.identity, state.playing, loadingProject]); }
async function prepareRaster() {
  scene.flushText();
  const snapshot = scene.snapshot(), identity = rasterIdentity();
  await ensureTextFonts(snapshot);
  await scene.mediaReady();
  const valid = () => identity === rasterIdentity();
  if (!valid()) throw new Error('Picture changed while preparing fonts. Try again.');
  assertTextFontsReady(snapshot);
  return valid;
}
// Goes through every text box, whichever was made first.
async function checkSpelling() {
  if (!scene.snapshot().some(object => object.kind === 'text')) { showDialog('Check Spelling', 'Spelling check is completed.', [['OK']]); return; }
  let speller;
  showStatus('Opening the dictionary…');
  try { speller = await loadSpeller(); } catch { showStatus('Could not open the dictionary. Try again.'); return; }
  showStatus('');
  if (dialogOpen() || studio.classList.contains('in-slides')) return;
  selectTray('text');
  const boxes = scene.snapshot().filter(object => object.kind === 'text').map(object => object.id);
  let box = 0, at = 0, found = null;
  const next = () => {
    for (; box < boxes.length; box++, at = 0) {
      const object = scene.snapshot().find(item => item.id === boxes[box]);
      found = object && wordsIn(object.text).find(word => word.start >= at && !speller.correct(word.word));
      if (!found) continue;
      at = found.end;
      return { word: found.word, suggestions: speller.suggest(found.word), above: scene.markLetters(object.id, found.start, found.end) };
    }
    return null;
  };
  const outcome = await openSpelling({ next, learn: () => speller.learn(found.word),
    change(letters) {
      if (letters === found.word) return;
      scene.replaceLetters(boxes[box], found.start, found.end, letters);
      at = found.start + letters.length;
    } });
  scene.markLetters();
  if (outcome) showDialog('Check Spelling', 'Spelling check is completed.', [['OK']]);
}

async function rasterCommand(action) {
  try { const valid = await prepareRaster(); if (valid()) action(); }
  catch (error) { showStatus(`Could not render picture: ${error.message}. Retry the command.`); }
}
function createComposite(result = document.createElement('canvas')) {
  scene.assertFontsReady();
  result.width = canvas.width;
  result.height = canvas.height;
  const context = result.getContext('2d');
  paint.renderTo(context, { includeForeground: false });
  scene.draw(context);
  paint.renderForegroundTo(context);
  return result;
}

// This operation owns the whole picture, independently of rollover and panel choices.
firehose = createFirehoseOperation({ surface, canvas, original,
  suspendRollover: () => nativeRollovers?.suspend('firehose'),
  hoseLayer: $('#paint-zone'), restingTank: () => nativeSprites?.get('firehose'),
  settle() {
    speech.retire('TextRead');
    cancelRecordedPathInput();
    paint.cancel();
    scene.settle();
    objectPlacement = null;
    stopMicrophone();
    openPaper(false);
    openPalette(false);
    cancelStampEditor();
    for (const modal of document.querySelectorAll('dialog[open]')) modal.close();
  },
  begin() {
    pictureGeneration++;
    backgroundRequest++;
    loadingProject = false;
    const tracks = { sound: state.sound, narration: state.narration, backdrop: state.backdrop };
    const undo = undoStack.slice(), redo = redoStack.slice();
    const wasFaceRedo = undoFaceRedo;
    const cleanup = [];
    function release(committed) {
      let failure;
      // Stop playback only after the document commit succeeds. A rollback keeps
      // the original players, speech queue and path clock under their owners.
      if (committed && state.playing) {
        try { playPicture(false); } catch (error) { failure = error; }
      }
      for (const dispose of cleanup.splice(0).reverse()) {
        try { dispose(committed); } catch (error) { failure ??= error; }
      }
      if (failure) throw failure;
    }
    try {
      const checkpoint = paint.beginPageOperation();
      cleanup.push(() => checkpoint.release());
      const sceneCheckpoint = scene.suspend();
      cleanup.push(() => sceneCheckpoint.release());
      for (const player of [soundPreview, ...picturePlayers].filter(player => player && !player.paused)) {
        cleanup.push(committed => { if (!committed) player.play().catch(() => {}); });
        player.pause();
      }
      const speech = window.speechSynthesis;
      if (speech && !speech.paused) {
        cleanup.push(() => speech.resume());
        speech.pause();
      }
      return {
        commit() {
          try { clearPicture(false, checkpoint.clear, false); }
          catch (error) {
            loadingProject = true;
            try {
              checkpoint.rollback(); sceneCheckpoint.rollback(); Object.assign(state, tracks);
              undoFaceRedo = wasFaceRedo;
              undoStack.splice(0, undoStack.length, ...undo); redoStack.splice(0, redoStack.length, ...redo);
            } finally { loadingProject = false; syncHistory(); }
            throw error;
          }
        },
        release,
      };
    } catch (error) {
      try { release(false); } catch { /* Preserve the original acquisition error. */ }
      throw error;
    }
  },
  composite: createComposite,
  onError: error => showStatus(error?.message?.startsWith('Bundled font')
    ? 'Fonts are not ready. Retry the font choice or an output command before erasing.'
    : 'Could not erase the picture.'),
});

let colorSample;
function samplePictureColor(point) {
  try { scene.assertFontsReady(); }
  catch { showStatus('Fonts are not ready. Retry the font choice before sampling.'); return null; }
  colorSample ??= document.createElement('canvas');
  const context = createComposite(colorSample).getContext('2d');
  const x = Math.max(0, Math.min(canvas.width - 1, Math.floor(point.x)));
  const y = Math.max(0, Math.min(canvas.height - 1, Math.floor(point.y)));
  return '#' + [...context.getImageData(x, y, 1, 1).data].slice(0, 3).map(c => c.toString(16).padStart(2, '0')).join('');
}

function download(name, content) {
  const link = document.createElement('a');
  const url = content instanceof Blob ? URL.createObjectURL(content) : content;
  link.href = url;
  link.download = name.replace(/[\\/:*?"<>|]/g, '_');
  link.click();
  if (content instanceof Blob) setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// iPad and phones have no useful download folder for a picture; their share
// sheet offers Save Image. Anything else, or a refusal, downloads the file.
const fileName = name => name.replace(/[\\/:*?"<>|]/g, '_');
async function saveFile(name, blob) {
  const filename = fileName(name);
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare) {
    const files = [new File([blob], filename, { type: blob.type })];
    if (navigator.canShare({ files })) {
      try { await navigator.share({ files }); return; }
      catch (error) { if (error?.name === 'AbortError') return; }
    }
  }
  download(filename, blob);
}

function project({ raw = false } = {}) {
  return { version: 1, format: 'kidpix-web', title: title.value, paint: paint.save({ raw }), objects: scene.snapshot(), sound: state.sound, narration: state.narration, backdrop: state.backdrop };
}

async function restoreProject(data) {
  if (firehose?.busy) return;
  retireFontChoice();
  const generation = ++pictureGeneration;
  if (data?.version !== 1 || data?.format !== 'kidpix-web' || !Array.isArray(data.objects)) throw new Error('Choose a Kid Pix web picture.');
  data = rebaseProject(data);
  loadingProject = true;
  try {
    if (state.playing) playPicture(false);
    soundPreview?.pause();
    if (!await paint.restore(data.paint) || generation !== pictureGeneration) return;
    scene.restore(data.objects);
    state.sound = data.sound ?? null;
    state.narration = data.narration ?? null;
    state.backdrop = data.backdrop ?? null;
    title.value = data.title || 'KidPix1';
    pictureId = null;
    unsaved = false;
    slideRoom.forget();
    autosave.touch('picture');
    undoStack.length = 0;
    redoStack.length = 0;
    syncHistory();
  } finally { loadingProject = false; }
}

async function stereoComposite() {
  const valid = await prepareRaster();
  const left = createComposite();
  const stateImage = paint.save();
  const right = document.createElement('canvas');
  right.width = canvas.width;
  right.height = canvas.height;
  const context = right.getContext('2d');
  // Stickers and animations have depth of their own on any background.
  if (state.backdrop?.rightSrc) {
    const background = new Image();
    const ink = new Image();
    background.src = state.backdrop.rightSrc;
    ink.src = stateImage.art;
    await Promise.all([background.decode(), ink.decode()]);
    context.drawImage(background, 0, 0, right.width, right.height);
    context.drawImage(ink, 0, 0, right.width, right.height);
  } else paint.renderTo(context, { includeForeground: false });
  const rightImages = await scene.rightEyeImages();
  if (!valid()) return null;
  scene.draw(context, rightImages);
  if (state.backdrop?.layers?.length) await drawLayers(context, state.backdrop.layers, true);
  else paint.renderForegroundTo(context);
  if (!valid()) return null;
  joinEyes(left, right);
  return left;
}
// Red for the left eye, green and blue for the right.
function joinEyes(left, right) {
  const context = left.getContext('2d');
  const pixels = context.getImageData(0, 0, left.width, left.height);
  const { data } = right.getContext('2d').getImageData(0, 0, right.width, right.height);
  for (let i = 0; i < data.length; i += 4) {
    pixels.data[i + 1] = data[i + 1];
    pixels.data[i + 2] = data[i + 2];
  }
  context.putImageData(pixels, 0, 0);
}
// Export writes a picture in the chosen format, or films it with everything
// in it moving. The 3D button opens the same dialog with its box checked.
const exporting = { picture: 'png', show: 'movie', small: false };
const movieFormat = () => movieType() ? [['movie', 'Movie']] : [];
const extension = blob => blob.type === 'video/mp4' ? 'mp4' : 'webm';
async function exportPicture(stereo) {
  if (state.playing) playPicture(false);
  const answer = await askExport({ name: `${title.value || 'Kid Pix'}${stereo ? ' 3D' : ''}`, formats: [...pictureFormats, ...movieFormat()],
    format: exporting.picture, stereo, small: exporting.small });
  if (!answer) return;
  exporting.picture = answer.format;
  if (answer.format === 'movie') { await exportMovie(answer, { reels: [{ picture: project(), sounds: preferences.values.addedSounds }] }); return; }
  const save = async canvas => { if (canvas) await saveFile(`${answer.name}.${answer.format}`, await encodePicture(canvas, answer.format)); };
  if (answer.stereo) await stereoComposite().then(save).catch(() => showStatus('Could not export the 3D picture.'));
  else await rasterCommand(() => save(createComposite()).catch(() => showStatus('Could not export the picture.')));
}
async function exportShow(stereo) {
  const { model } = slideRoom, picture = model.slot()?.picture;
  if (!model.count) { showStatus('Add a picture with the Flipbook button first.'); return; }
  const formats = [...movieFormat(), ...picture ? pictureFormats.map(([id, label]) => [id, `${label} of This Slide`]) : []];
  if (!formats.length) { showStatus('Choose a slide with a picture to export it.'); return; }
  const format = formats.some(([id]) => id === exporting.show) ? exporting.show : formats[0][0];
  const answer = await askExport({ name: `${model.show.title || 'Slide Show'}${stereo ? ' 3D' : ''}`, formats, format, stereo, small: exporting.small });
  if (!answer) return;
  exporting.show = answer.format;
  if (answer.format === 'movie') { await exportMovie(answer, slideRoom.reels()); return; }
  try {
    const left = await slideRoom.drawPicture(picture);
    if (answer.stereo) joinEyes(left, await slideRoom.drawPicture(picture, { rightEye: true }));
    await saveFile(`${answer.name}.${answer.format}`, await encodePicture(left, answer.format));
  } catch { showStatus(answer.stereo ? 'Could not export the 3D picture.' : 'Could not export the picture.'); }
}
async function exportMovie({ name, stereo, small }, film) {
  exporting.small = small;
  soundPreview?.pause();
  let blob;
  try {
    blob = await showProgress('Exporting', 'Your movie takes as long to make as it does to watch.', control => makeMovie({ ...film, ...control, stereo, small, createScene, drawLayers,
      prepare: picture => ensureTextFonts(picture.objects ?? []),
      load: async src => { const response = await fetch(src); if (!response.ok) throw new Error('Sound unavailable'); return response.arrayBuffer(); } }));
  } catch (error) { if (error?.name !== 'AbortError') showStatus('Could not make the movie.'); return; }
  const file = `${name}.${extension(blob)}`;
  // A share sheet only opens from a tap, and the last one was a movie ago.
  if (!matchMedia('(pointer: coarse)').matches) saveFile(file, blob);
  else showDialog('Export', 'Your movie is ready.', [['Cancel'], ['Save Movie', () => saveFile(file, blob)]]);
}

function toStudio(event) {
  const bounds = studio.getBoundingClientRect(), scale = bounds.width / 1024;
  return { x: (event.clientX - bounds.left) / scale, y: (event.clientY - bounds.top) / scale };
}

// One hidden input serves every "From a File" button in the Slide Show.
function pickFile(use, accept = '.kidpix-web,.json,application/json') {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.hidden = true;
  input.addEventListener('change', async () => {
    const file = input.files[0];
    input.remove();
    if (!file) return;
    try {
      await use(accept === 'audio/*' ? { name: file.name.replace(/\.[^.]+$/, ''), src: await readData(file) } : JSON.parse(await file.text()));
    } catch (error) { showStatus(error?.message || 'Could not open that file.'); }
  });
  input.addEventListener('cancel', () => input.remove());
  document.body.append(input);
  input.click();
}

const slideRoom = createSlideRoom({
  root: $('#slides'), playback: $('#playback'), library: savedWork, toStudio, pickFile, download, showStatus,
  activate: action => activate(action),
  touch: () => autosave.touch('slides'),
  enter: open => openSlides(open),
  editPicture: picture => restoreProject(picture),
  sounds: () => (groups.sounds ?? []).flatMap(group => group.items),
  createScene, drawLayers, prepare: picture => ensureTextFonts(picture.objects ?? []), speech, playTracks, stopTracks,
  onChange: () => { syncSlideMenu(); syncSlideCount(); }, preferences: () => preferences.values,
});

// The Flipbook button's base: the slide being edited, of all in the show.
function syncSlideCount() {
  const { count } = slideRoom.model;
  $('#slide-count').textContent = count ? `${slideRoom.position} of ${count}` : '';
}

function syncSlideMenu() {
  const { model } = slideRoom;
  const loop = $('#menu-items [data-action="slide-loop"]');
  loop.textContent = `${model.show.loop ? '✓ ' : ''}Loop (Play Continuously)`;
  $('#menu-items [data-action="slide-manual"]').textContent = `Turn Manual Advance ${model.show.manual ? 'Off' : 'On'}`;
}

// Extended Help and help tags name every control by its command.
function helpTopicOf(element) {
  const { action, help: named } = element.dataset;
  const view = { tray: state.tray, tool: state.tools[state.tray], tab: state.libraryTab,
    selection: state.tray === 'grab', editing: slideRoom.zone.editing };
  if (named) return helpTopic(named, view);
  if (element.classList.contains('asset-tile')) return helpTopic('tile', view);
  const fields = { font: 'font-step', 'font-size': 'font-size-step', 'text-voice': 'voice-step', category: 'category' };
  if (fields[element.id]) return helpTopic(fields[element.id], view);
  const titles = { 'picture-title': 232, 'slide-title': 149, 'slide-sound-title': 195 };
  if (titles[element.id]) return { message: titles[element.id], tag: titles[element.id] };
  if (action === 'play' && state.playing) return { message: 206, tag: 203 };
  return helpTopic(action, view);
}
const dialogOpen = () => Boolean(document.querySelector('dialog[open]'));
const coachingTrays = { draw: 'Draw', paint: 'Paint', bucket: 'Fill', mixer: 'Mix', stamp: 'Stamp', text: 'Text', letters: 'Text', grab: 'Grab', eraser: 'Eraser',
  backgrounds: 'Backgrounds', stickers: 'Stickers', toons: 'Animations', media: 'Sounds' };
const help = createNativeHelp({
  studio, topicOf: helpTopicOf, tagsOn: () => preferences.values.helpTags,
  speakTagsAfter: () => preferences.values.speakTags ? preferences.values.speakTagsAfter : 0,
  coachAfter: () => preferences.values.coaching ? preferences.values.coachingAfter : 0,
  coachTray: () => slideRoom.open || state.playing || dialogOpen() ? null : coachingTrays[state.tray],
  loadFont: () => ensureFace(resolveBundledFace('KPX Native Jester')),
  onMode: active => { nativeCommandMotion?.updateSelection(active); slideRoom.zone.helping = active; },
});

function syncPreferences() {
  setToolSounds(preferences.values.toolSounds);
  soundEngine().muted = !preferences.values.toolSounds;
  help.wait();
  $('#menu-items [data-action="help-tags"]').textContent = `Turn Help Tags ${preferences.values.helpTags ? 'Off' : 'On'}`;
  const kids = preferences.values.smallKids;
  $('#menu-items [data-action="small-kids"]').textContent = `Turn Small Kids Mode ${kids ? 'Off' : 'On'}`;
  for (const control of menuItems.querySelectorAll('details [data-action]')) control.disabled = kids && leavesMenu(control.dataset.action);
  syncSticker();
  for (const name of ['print', 'slideshow']) $(`#hit-layer [data-action="${name}"]`).disabled = kids;
  // Easel button 1049 rests on its pressed picture while it is shut.
  $('#hit-layer [data-action="print"]').style.backgroundImage = kids ? `url("${original('ui/print-2.png')}")` : '';
  $('#clipboard').hidden = !kids;
  $('#color-button').hidden = kids;
  scene.spelling = preferences.values.spelling;
  const spelling = $('#menu-items [data-action="spelling"]');
  spelling.setAttribute('role', 'menuitemcheckbox');
  spelling.setAttribute('aria-checked', String(preferences.values.spelling));
}
syncPreferences();

function openSlides(open) {
  if (open) speech.retire('TextRead');
  if (open) nativeRollovers?.cancel();
  if (state.playing) playPicture(false);
  help.active = false;
  studio.classList.toggle('in-slides', open);
  $('#slides').hidden = !open;
  $('#paint-zone').hidden = open;
  slideRoom.open = open;
  if (open) showStatus('');
}

async function savePicture({ as = false } = {}) {
  await prepareRaster();
  const picture = project(), preview = createComposite().toDataURL();
  const taken = new Set((await savedWork.list('picture')).filter(entry => as || entry.id !== pictureId).map(entry => entry.title));
  // Pictures nobody named count up, as the original's do.
  let name = picture.title || 'KidPix1';
  if (/^KidPix\d+$/.test(name)) for (let number = 1; taken.has(name); number++) name = `KidPix${number}`;
  picture.title = title.value = name;
  pictureId = await savedWork.save({ id: as ? null : pictureId, kind: 'picture', title: name, preview: await thumbnailOf(preview), data: { preview, picture } });
  keepStorage();
  unsaved = false;
  autosave.touch('picture');
  showStatus(`${name} is saved in My Pictures.`);
}

const flattenNames = { text: 'text box', stickers: 'sticker or animation', movies: 'movie' };
async function flattenObjects(group) {
  scene.flushText();
  if (!scene.flattenable(group, 'all').length) { showStatus(`There is no ${flattenNames[group]} to flatten.`); return; }
  const which = await askFlatten();
  if (!which) return;
  const ids = scene.flattenable(group, which);
  if (!ids.length) { showStatus(`Select a ${flattenNames[group]} first.`); return; }
  const valid = await prepareRaster();
  if (!valid()) return;
  let before;
  paint.flatten(context => { before = scene.flatten(ids, context); });
  remember({ kind: 'flatten', before, after: scene.snapshot() });
  drawForeground();
}

// Templates join the Idea Machine and always open as a new picture.
async function saveTemplate() {
  const name = await askName('Save As Template', title.value || 'My Template');
  if (!name) return;
  const existing = (await savedWork.list('template')).find(entry => entry.title === name);
  const write = () => rasterCommand(async () => {
    const preview = createComposite().toDataURL(), picture = { ...project(), title: name };
    await savedWork.save({ id: existing?.id ?? null, kind: 'template', title: name, preview: await thumbnailOf(preview), data: { preview, picture } });
    keepStorage();
    showStatus(`${name} is in the Idea Machine.`);
  });
  if (existing) showDialog('Replace Template', `You already have a template named "${name}". Do you want to replace it?`, [['Cancel'], ['Replace', write]]);
  else write();
}

async function openSaved(id) {
  const saved = await savedWork.read(id);
  if (!saved) { showStatus('Could not open that picture.'); return; }
  await restoreProject(saved.picture);
  pictureId = id;
}

function puffAway() {
  const target = scene.frameTarget;
  if (!target) return;
  const puff = document.createElement('div');
  puff.className = 'object-puff';
  puff.style.left = `${target.x + target.width / 2}px`;
  puff.style.top = `${target.y + target.height / 2}px`;
  puff.style.backgroundImage = `url("${original('ui/packs/puff.webp')}")`;
  puff.addEventListener('animationend', () => puff.remove());
  surface.append(puff);
}

function doEdit(command) {
  // In Path Animation Mode, Delete takes the path away and leaves the object.
  if (command === 'delete' && scene.mode === 'path') {
    cancelRecordedPathInput();
    scene.removePath();
    return;
  }
  if (['cut', 'delete', 'paste'].includes(command)) cancelRecordedPathInput();
  if (command === 'delete' && !(state.tray === 'grab' && state.tools.grab === 'scissors')) puffAway();
  if (command === 'paste' && scene.actionState.paste && !holdsObjects(state.tray, state.tools[state.tray]) && !(state.tray === 'grab')) selectTray('grab');
  if (state.tray === 'grab' && state.tools.grab === 'scissors') {
    if (['cut', 'copy', 'paste'].includes(command)) paint[command]();
  } else scene.edit(command);
}

const saveFailed = error => showStatus(`Could not save the picture: ${error?.message || 'there is no space left'}.`, 5000);
// Menus and shortcuts mean the zone on screen.
const slideActions = { undo: 'slide-undo', redo: 'slide-redo', new: 'slide-new', open: 'slide-find', save: 'slide-save', 'save-as': 'slide-save-as', print: 'slide-print',
  'edit:cut': 'slide-cut', 'edit:copy': 'slide-copy', 'edit:paste': 'slide-paste' };
// Asks what the original asks before a picture is replaced.
function saveFirst(before, next) {
  if (!unsaved) { next(); return; }
  showDialog('Save Picture', `Do you want to save your picture before ${before}?`, [
    ['Cancel'],
    ["Don't Save", next],
    ['Save', () => (slideRoom.editing ? saveSlide() : savePicture()).then(next, saveFailed)],
  ]);
}

function saveSlide() {
  return new Promise(resolve => rasterCommand(() => {
    slideRoom.update({ preview: createComposite().toDataURL(), picture: project() });
    unsaved = false;
    autosave.touch('picture');
    showStatus('The slide is saved in your Slide Show.');
    resolve();
  }));
}

const commands = {
  undo: () => { animateUndoGuy(); history('undo'); },
  'undo-face': () => { animateUndoGuy(); history(undoFaceRedo ? 'redo' : 'undo', true); },
  redo: () => { animateUndoGuy(); history('redo'); },
  new: () => saveFirst('creating a new one', freshPicture),
  quit: () => saveFirst('quitting Kid Pix', () => { freshPicture(); window.close(); }),
  save: () => {
    if (slideRoom.editing) saveSlide().catch(saveFailed);
    else if (pictureId) savePicture().catch(saveFailed);
    else commands['save-as']();
  },
  'save-as': () => showDialog('Save Picture As', 'Keep the picture on this device, save a file you can move, or export an image.', [
    ['Cancel'],
    ['Export…', name => { rename(name); commands.export(); }],
    ['Save Picture', name => { rename(name); savePicture({ as: true }).catch(saveFailed); }],
    ['Save to a File', name => {
      rename(name);
      download(`${title.value || 'Kid Pix'}.kidpix-web`, new Blob([JSON.stringify(project())], { type: 'application/json' }));
      unsaved = false;
    }],
  ], { name: title.value }),
  open: () => saveFirst('opening another one', async () => {
    const generation = pictureGeneration;
    const answer = await askDocument({ heading: 'Open Picture', entries: await savedWork.list('picture').catch(() => []), empty: 'Pictures you save appear here.', action: 'Open', other: 'From a File', remove: true });
    if (answer?.other) { $('#picture-file').click(); return; }
    if (!answer || generation !== pictureGeneration || firehose.busy) return;
    if (answer.remove) {
      showDialog('Delete Picture', `Are you sure you want to delete "${answer.entry.title}"? This cannot be undone.`, [['Cancel'], ['Delete', async () => {
        await savedWork.remove(answer.entry.id);
        if (pictureId === answer.entry.id) pictureId = null;
      }]]);
      return;
    }
    await openSaved(answer.entry.id);
  }),
  'save-template': () => saveTemplate().catch(saveFailed),
  ideas: () => saveFirst('opening an Idea Machine picture', async () => {
    const generation = pictureGeneration;
    try {
      const response = await fetch(original('ideas/index.json'));
      if (!response.ok) throw new Error();
      const ideas = await response.json();
      const templates = await savedWork.list('template').catch(() => []);
      if (generation !== pictureGeneration || firehose.busy) return;
      showPicker('Idea Machine', [...templates.map(entry => ({
        name: entry.title, thumbnail: entry.preview, template: entry.id, onRemove: () => savedWork.remove(entry.id),
      })), ...ideas.map(idea => ({
        ...idea, image: original(`ideas/${idea.image}`), thumbnail: original(`ideas/${idea.thumbnail}`),
      }))], async idea => {
        if (idea.template) {
          const saved = await savedWork.read(idea.template);
          if (!saved) throw new Error('Missing template');
          await restoreProject(saved.picture);
          unsaved = true;
          return;
        }
        freshPicture();
        title.value = idea.name;
        if (!await paint.setBackground(idea.image) || generation !== pictureGeneration) return;
        if (idea.sound) new Audio(original(`ideas/${idea.sound}`)).play().catch(() => {});
      });
    } catch { showStatus('The Idea Machine library is unavailable.'); }
  }),
  // Its size and place are the original's: small, in the lower left.
  'record-video': async () => {
    soundPreview?.pause();
    const generation = pictureGeneration, movie = await askVideo();
    if (movie && generation === pictureGeneration) await applyAsset({ ...movie, recorded: true }, { x: 230, y: 369 });
  },
  'record-sound': () => {
    soundPreview?.pause();
    recorder.start();
  },
  'import-image': () => importFile('image'),
  'import-background': () => importFile('background'),
  'import-sound': () => importFile('sound'),
  'import-movie': () => importFile('movie'),
  'remove-background': clearBackground,
  'remove-sound': () => {
    const track = state.selectedAsset?.personal ? 'narration' : 'sound';
    if (state[track]) remember({ kind: 'sound', track, before: state[track], after: null });
    state[track] = null;
    soundPreview?.pause();
    stopTracks(picturePlayers);
  },
  'movie-frame': async () => {
    if (!groups.frames?.length) { showStatus('The frames are unavailable.'); return; }
    if (!scene.hasMovie()) { showStatus('Add a movie to your picture first.'); return; }
    const generation = pictureGeneration, frame = await askFrame(groups.frames);
    if (frame && generation === pictureGeneration) await applyAsset(frame);
  },
  // Takes the chosen movie off the page, or one of your own out of the tray.
  'delete-movie': () => {
    if (scene.selectedKind() === 'video') doEdit('delete');
    else commands['delete-imported']();
  },
  'delete-imported': () => {
    const item = myMedia.get(libraryKey())?.find(entry => entry.id === state.selectedAsset?.id);
    if (!item) return;
    const kind = { sounds: 'sound', movies: 'movie' }[item.group] ?? 'picture';
    showDialog(`Delete ${kind[0].toUpperCase()}${kind.slice(1)}`, `Are you sure you want to delete the selected ${kind}? This operation cannot be undone.`, [['Cancel'], ['Delete', () => {
      soundPreview?.pause();
      state.selectedAsset = null;
      if (!myMedia.remove(item).length) state.category = 0;
      showLibrary();
    }]]);
  },
  letters: async () => {
    const answer = await askLetters(state.letters ?? '');
    if (answer) { state.letters = answer.text; syncTool(); }
  },
  pronounce: () => askPronunciation({
    say(text) {
      if (!text.trim()) return;
      speech.retire();
      speech.submit('Pronounce', [{ text, voiceURI: state.voice || '', exact: true }]);
    },
    teach: (word, sound) => pronunciations.teach(word, sound),
  }).then(() => speech.retire('Pronounce')),
  'select-text': () => { scene.selectAllText(); },
  'check-spelling': checkSpelling,
  spelling: () => preferences.set({ spelling: !preferences.values.spelling }),
  export: () => exportPicture(false),
  print: async () => {
    const choice = await askPrint();
    if (choice) rasterCommand(() => { printPicture(createComposite(), choice).catch(() => showStatus('Could not print the picture.')); });
  },
  stereo: () => exportPicture(true),
  clear: clearPicture,
  play: () => { if (!state.playing) playUiSound(1003); playPicture(); },
  speak: readText,
  help: () => { help.active = !help.active; },
  preferences: async () => { const answer = await askPreferences(preferences.values); if (answer) preferences.set(answer); },
  'small-kids': () => {
    preferences.set({ smallKids: !preferences.values.smallKids });
    if (preferences.values.smallKids) { openPalette(false); state.pickColor = false; }
    syncHistory();
    if (tabOf(state.tray) === 'text') selectTray('text'); else showTray();
  },
  'help-tags': () => preferences.set({ helpTags: !preferences.values.helpTags }),
  about: () => showDialog('KID PIX 3D', `Version ${__APP_VERSION__}. Paint Zone and Slide Show with artwork and libraries from the Mac trial.`, [['OK']]),
  palette: () => openPalette(true),
  eyedropper: () => { state.pickColor = true; openPalette(false); syncTool(); },
  paper: () => { if (!nativePaperPicker) playUiSound(1006); openPaper(!paperOpen); },
  'stamp-edit': () => {
    if (!state.stamp) { showStatus('Choose a stamp to edit.'); return; }
    editStamp(state.stamp, state.color, stamp => {
      for (const category of groups.stamps || []) {
        const index = category.items.findIndex(item => item.id === stamp.id);
        if (index >= 0) category.items[index] = stamp;
      }
      state.stamp = stamp;
      state.selectedAsset = stamp;
      showTray();
    }).catch(() => showStatus('Could not open that stamp.'));
  },
  enlarge: () => { if (!scene.enlargeSelected()) showStatus('Select a movie with the Grab Hand first.'); },
  'preview-object': () => {
    const result = scene.togglePreview();
    if (result === null) showStatus('Select an animation or movie first.');
    else for (const control of app.querySelectorAll('[data-action="preview-object"]')) control.textContent = result ? 'Pause Object' : 'Play Object';
  },
  'loop-path': () => {
    const result = scene.toggleLoop();
    showStatus(result === null ? 'Draw an animation path first.' : result ? 'Loop Path on' : 'Loop Path off');
  },
  path: () => {
    if (pathPointer !== null) { cancelRecordedPathInput(); return; }
    if (!scene.beginPath()) { showStatus('Select an object with the Grab Hand first.'); return; }
    pathPointer = 'pending';
    syncTool();
  },
  bold: () => chooseTextStyle({ bold: !state.bold }),
  italic: () => chooseTextStyle({ italic: !state.italic }),
  underline: () => { state.underline = !state.underline; applyTextStyle({ underline: state.underline }); showTray(); },
  'pencil-preview': () => {
    const enabled = pencilPreview.toggle();
    $('[data-action="pencil-preview"]').setAttribute('aria-checked', String(enabled));
    $('#pencil-preview-check').textContent = enabled ? '✓' : '○';
    // The existing empty-options path clears only disposable estimates.
    if (!enabled) paint.setOptions({});
  },
  menu: () => setMenuOpen(menuItems.hidden),
  'menu-close': () => setMenuOpen(false),
  flipbook: () => rasterCommand(() => {
    playUiSound(1032);
    slideRoom.append({ preview: createComposite().toDataURL(), picture: project() });
    showStatus(`Picture added as slide ${slideRoom.model.selected + 1}.`);
  }),
  slideshow: () => { playUiSound(1031); openSlides(true); },
  'paint-zone': () => openSlides(false),
  'slide-export': () => exportShow(true),
  'slide-movie': () => exportShow(false),
  'slide-help': () => commands.help(),
  ...slideRoom.commands,
};

let nativeLibraryMotion;
let nativeToolTabMotion;
let nativeCommandMotion;

// Browser policy, stronger than the recovered native failure path. No mutation
// crosses the async decode boundary. Cancellation retires its identity, not edits.
let stickerRequest = null, stickerEpoch = 0;
function retireSticker() { stickerEpoch++; stickerRequest = null; }
for (const type of ['blur', 'pagehide']) window.addEventListener(type, retireSticker);
document.addEventListener('visibilitychange', () => { if (document.hidden) retireSticker(); });
window.addEventListener('keydown', event => { if (event.key === 'Escape') retireSticker(); });
async function makeObjectSticker() {
  if (state.playing || loadingProject || firehose?.busy) return;
  try {
    await scene.makeSticker(() => {
      state.tools.grab = 'grab';
      if (state.tray === 'grab') showTray(); else selectTray('grab');
    });
  } catch { showStatus('Could not make that sticker.'); }
}
async function makeSticker() {
  if (!stickerRequest && !cutoutReady()) return makeObjectSticker();
  if (stickerRequest || state.tray !== 'grab' || state.tools.grab !== 'scissors' || state.playing || loadingProject || firehose?.busy) return;
  const capture = paint.captureSticker();
  if (!capture) return;
  const request = { identity: capture.identity }; stickerRequest = request;
  const epoch = stickerEpoch, generation = pictureGeneration, sceneIdentity = scene.stickerIdentity;
  const style = state.selectionStyle, page = state.page;
  const valid = () => stickerRequest === request && epoch === stickerEpoch && generation === pictureGeneration
    && state.tray === 'grab' && state.tools.grab === 'scissors' && !state.playing && !loadingProject && !firehose?.busy
    && sceneIdentity === scene.stickerIdentity && paint.validateSticker(capture);
  try {
    const prepared = await scene.prepareSticker(capture.payload, canvas);
    if (!prepared || !valid()) return;
    const undo = undoStack.slice(), redo = redoStack.slice(), face = undoFaceRedo;
    const checkpoint = scene.suspend();
    let committed = false;
    try {
      const entry = scene.insertPreparedSticker(prepared);
      if (generation !== pictureGeneration) return;
      if (!entry || !paint.consumeSticker(capture)) throw new Error('Stale sticker');
      state.tools.grab = 'grab';
      showTray();
      remember({ ...entry, kind: 'sticker', capture, style, page });
      committed = true;
    } catch (error) {
      // Never replay captured state into a reentrant document replacement.
      if (generation !== pictureGeneration) throw error;
      state.tray = 'grab'; state.tools.grab = 'scissors'; state.selectionStyle = style; state.page = page;
      showTray();
      checkpoint.rollback();
      paint.restoreStickerSelection(capture, { rollback: true });
      undoStack.splice(0, undoStack.length, ...undo); redoStack.splice(0, redoStack.length, ...redo);
      undoFaceRedo = face; syncHistory();
      throw error;
    } finally { checkpoint.release(); }
    if (committed) updateActionMotion();
  } catch { showStatus('Could not make that sticker.'); }
  finally { if (stickerRequest === request) stickerRequest = null; }
}

async function activate(action) {
  if (preferences.values.smallKids && shutToKids(action)) return;
  if (slideRoom.open) action = slideActions[action] ?? action;
  if (action.startsWith('navigate:')) {
    const navigation = navigationState();
    if (navigation.navigationAvailable) scene.stepSelection(Number(action.split(':')[1]), navigation.navigationIdentity);
    return;
  }
  if (action === 'make-sticker') return makeSticker();
  retireSticker();
  retireFontChoice();
  if (firehose?.busy) { nativeToolTabMotion?.completeActivation(); nativeCommandMotion?.cancel(); return; }
  if (recorder.open && leavesRecorder(action) && !await recorder.close()) { nativeToolTabMotion?.completeActivation(); nativeCommandMotion?.cancel(); return; }
  const [id, value] = action.split(':');
  const group = state.tray;
  if (id === 'recorder') { recorder.press(value); return; }
  if (id === 'flatten') { flattenObjects(value).catch(error => showStatus(`Could not flatten that: ${error.message}`)); return; }
  if (id === 'recent') { saveFirst('opening another one', () => openSaved(value).catch(() => showStatus('Could not open that picture.'))); return; }
  if (id === 'tray') { if (!nativeLibraryMotion?.ownsCue(action) && !nativeToolTabMotion?.ownsCue(action)) playUiSound(libKeys.has(value) && !stamps(value) ? 1000 : 1002); stopMicrophone(); selectTray(value); if (value === 'paint' && state.tools.paint === 'sound') enableMicrophone(); nativeToolTabMotion?.completeActivation(); }
  else if (id === 'tool') {
    if (value === 'spray') paint.resetNativeSpray();
    state.tools[group] = value;
    state.page = 0; state.effect = 0; state.alt = false;
    if (value === 'sound') enableMicrophone();
    else stopMicrophone();
    showTray();
  } else if (id === 'mode') { state.alt = value === 'true'; state.page = 0; state.effect = 0; showTray(); }
  else if (id === 'size') { state.sizes[group] = Number(value); showTray(); }
  else if (id === 'style') {
    if (group === 'grab') { state.selectionStyle = value; state.cookie = null; }
    else state.drawStyle = value;
    showTray();
  } else if (id === 'text-clipboard') {
    if (state.tray === 'text' && scene.textClipboard.perform(value)) showStatus({cut:'Text cut.',copy:'Text copied.',paste:'Text pasted.'}[value]);
    updateActionMotion();
  } else if (id === 'cookie') { state.selectionStyle = 'cookie-cutter'; state.cookie = Number(value); showTray(); }
  else if (id === 'effect') {
    if (state.tray === 'paint' && state.tools.paint === 'spray' && !state.alt) paint.resetNativeSpray();
    state.effect = Number(value); showTray();
  }
  else if (id === 'page') { state.page = wrapRow(state.page, Number(value), nativeTrays[trayState(state).art]?.pages.length ?? 1); state.effect = 0; showTray(); }
  else if (id === 'lib-page') {
    state.libraryPage = wrapRow(state.libraryPage, Number(value), library.pages ?? 1);
    showLibrary();
  } else if (id === 'category-step') {
    state.category = Math.max(0, Math.min(library.categories.length - 1, state.category + Number(value)));
    state.libraryPage = 0;
    state.selectedAsset = null;
    showLibrary();
  } else if (id === 'library-tab') {
    if (state.tray === 'media') state.media = value;
    else state.libraryTab = value;
    state.category = 0;
    state.libraryPage = 0;
    state.selectedAsset = null;
    showLibrary();
  }
  else if (id === 'eraser-shape') { state.eraserShape = value; state.tools.eraser = value; showTray(); }
  else if (id === 'color') { chooseColor(value); openPalette(false); }
  else if (id === 'paper-page') {
    paperPage = Math.max(0, Math.min((nativeUi?.paperTextures?.length || 1) - 1, paperPage + Number(value)));
    openPaper(true);
  } else if (id === 'texture') {
    try {
      const texture = Number(value);
      const applied = await paint.setPaper(texture === 12300 ? null : original(`tools/paper/${texture}.png`));
      if (applied) openPaper(false);
    } catch { showStatus('Could not load the paper texture.'); }
  } else if (id === 'voice-step') {
    actionMotionState();
    const uri = voiceStep(state.voice, Number(value), voiceCatalog.voices);
    if (uri !== null) { state.voice = uri; applyTextStyle({ voice: uri }); updateActionMotion(); syncTool(); }
  } else if (id === 'font-step' || id === 'font-size-step') {
    const change = textStep(state, `${id}:${value}`);
    if (change) chooseTextStyle(change);
  } else if (id === 'align') { state.align = value; applyTextStyle({ align: value }); showTray(); }
  else if (id === 'edit') doEdit(value);
  else {
    try { nativeCommandMotion?.beforeActivation(id); commands[id]?.(value); }
    finally { nativeCommandMotion?.completeActivation(); }
  }
}

let placementHinted = false;
app.addEventListener('click', event => {
  const assetButton = event.target.closest('[data-asset]');
  if (assetButton) {
    const item = library.visibleItems?.[Number(assetButton.dataset.asset)];
    if (item) {
      state.selectedAsset = item;
      setAssetPicked(true);
      highlightLibraryItem(library, item);
      if (stamps(state.tray) || event.detail === 0) applyAsset(item);
      else if (!placementHinted && pressType !== 'mouse' && ['stickers', 'toons', 'movies'].includes(item.group)) {
        placementHinted = true;
        showStatus('Drag it onto the page, or tap where you want it.', 3500);
      }
    }
    return;
  }
  const control = event.target.closest('[data-action]');
  if (control) {
    if (control.dataset.action === 'recent') { toggleRecent(); return; }
    if (control.closest('#menu-items')) setMenuOpen(false);
    if (control.dataset.action === 'clear' && control.closest('#hit-layer')) firehose.play();
    else activate(control.dataset.action);
  } else if (!event.target.closest('#palette')) openPalette(false);
});

// "Click your picture or double-click the eraser option" (guide, page 28).
document.addEventListener('dblclick', event => {
  if (state.tray !== 'eraser' || state.tools.eraser !== 'big') return;
  // The first click redrew the tray, so look at what's there now.
  const option = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-action^="effect:"]');
  if (option) firehose.play(effectNumber());
});
library.addEventListener('dblclick', event => {
  const control = event.target.closest('[data-asset]');
  const item = library.visibleItems?.[Number(control?.dataset.asset)];
  if (!item) return;
  if (state.tray === 'stamp') commands['stamp-edit']();
  else if (state.tray !== 'letters') applyAsset(item);
});
app.addEventListener('change', async event => {
  const generation = pictureGeneration;
  const target = event.target;
  if (target.id === 'category' || target.id === 'media-category') {
    if (recorder.open && !await recorder.close()) { target.value = String(state.category); return; }
    if (target.id === 'media-category') state.media = target.value;
    state.category = target.id === 'category' ? Number(target.value) : 0;
    state.libraryPage = 0;
    state.selectedAsset = null;
    showLibrary();
  } else if (target.id === 'custom-color') {
    chooseColor(target.value);
  } else if (['font', 'font-size', 'text-voice'].includes(target.id)) {
    if (target.id === 'font') { chooseTextStyle({ font: target.value }); return; }
    else if (target.id === 'text-voice') {
      const session = voiceSelectSession?.control === target ? voiceSelectSession : null;
      const current = scene.actionState;
      voiceSelectSession = null;
      if (session && (session.cancelled || session.target !== current.target || session.voice !== (current.textStyle?.voice ?? state.voice))) {
        syncVoiceSelect();
        return;
      }
      if (target.value && voiceCatalog.voices.filter(voice => voice.voiceURI === target.value).length !== 1) return;
      state.voice = target.value;
    }
    else {
      const size = editedSize(target.value);
      if (size === null) return;
      state.textSize = size; target.value = size;
    }
    applyTextStyle(target.id === 'text-voice' ? { voice: state.voice } : { size: state.textSize });
    syncTextValues();
    syncTool();
  } else if (target.id === 'picture-file') {
    const file = target.files[0];
    target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (generation !== pictureGeneration || firehose.busy) return;
      if (data.format === 'kidpix-web-slides' && data.version === 1 && Array.isArray(data.slides)) {
        slideRoom.load(data, null);
        openSlides(true);
      } else {
        await restoreProject(data);
        openSlides(false);
      }
    } catch (error) { showStatus(error.message || 'Could not open that picture.'); }
  } else if (target.id === 'image-file') {
    const file = target.files[0];
    target.value = '';
    if (!file) return;
    try {
      const kind = importKind, group = `${kind}s`, name = file.name.replace(/\.[^.]+$/, '');
      let src = await readData(file), how, keep = true;
      const stale = () => generation !== pictureGeneration || firehose.busy;
      if (stale()) return;
      const image = kind === 'image' || kind === 'background' ? new Image() : null;
      if (image) { image.src = src; await image.decode(); }
      if (kind !== 'movie') {
        const answer = await askImport({ kind, name, src, image });
        if (!answer || stale()) return;
        ({ how, keep } = answer);
      }
      if (kind === 'image') {
        await applyAsset({ id: makeId(), name, group: 'stickers', ...placedGraphic(image, how, file.type) });
        return;
      }
      if (kind === 'background') src = placedPage(image, how);
      const item = {
        id: makeId(), name, group, src, personal: true,
        thumbnail: kind === 'background' ? src : kind === 'sound' ? original('ui/packs/imported-sound.webp') : await posterOf(src),
        mediaType: { sound: 'audio', movie: 'video', background: 'image' }[kind],
      };
      if (keep) {
        myMedia.add(item);
        state.selectedAsset = item;
        if (libKeys.has(state.tray) && libraryKey() === group) showMine(item);
      }
      await applyAsset(item);
    } catch { showStatus('Could not open that file.'); }
  }
});

$('#color-button').addEventListener('pointerenter', event => { if (event.pointerType === 'mouse' && !help.active) openPalette(true); });
app.addEventListener('pointerdown', event => {
  if (paperOpen && !event.target.closest('#paper-picker, [data-action="paper"]')) openPaper(false);
}, { capture: true });
canvas.addEventListener('pointerleave', () => { if (state.pickColor) drawSwatch(state.color); });
// These still work while a text box or the title has the keys.
const typingShortcuts = new Set(['s', 'o', 'n', 'p', 'l', ',', '/']);
function shortcutFor(event) {
  const key = event.code === 'KeyS' ? 's' : event.key.toLowerCase();
  if (event.shiftKey) return { z: 'redo', s: event.altKey ? 'save-template' : 'save-as', a: 'flipbook', o: slideRoom.open ? 'slide-load' : null }[key];
  return { z: 'undo', y: 'redo', s: 'save', o: 'open', n: 'new', p: 'print', l: 'enlarge', a: 'select-text', ',': 'preferences', '/': 'help-tags',
    c: 'edit:copy', x: 'edit:cut', v: 'edit:paste' }[key];
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    if (state.pickColor) {
      state.pickColor = false;
      drawSwatch(state.color);
      syncTool();
    }
    openPalette(false);
    openPaper(false);
    setMenuOpen(false);
    help.active = false;
    cancelRecordedPathInput();
    slideRoom.player.stop();
    if (state.playing) playPicture(false);
    else paint.cancel();
    showStatus('');
    return;
  }
  if (document.querySelector('dialog[open]')) return;
  const typing = event.target.matches('input,textarea,select') || event.target.isContentEditable;
  if (typing && !((event.metaKey || event.ctrlKey) && typingShortcuts.has(event.key.toLowerCase()))) return;
  if (slideRoom.keydown(event)) return;
  if (['Enter', 'Return'].includes(event.key) && libKeys.has(state.tray) && !stamps(state.tray) && !event.target.closest('button') && state.selectedAsset) {
    event.preventDefault();
    applyAsset(state.selectedAsset);
    return;
  }
  const far = event.shiftKey || event.ctrlKey ? 10 : 1;
  const arrow = { ArrowLeft: [-far, 0], ArrowRight: [far, 0], ArrowUp: [0, -far], ArrowDown: [0, far] }[event.key];
  if (arrow && !event.metaKey && scene.mode === 'grab' && scene.hasSelection()) {
    event.preventDefault();
    scene.nudge(...arrow);
  } else if (event.metaKey || event.ctrlKey) {
    let command = shortcutFor(event);
    if (preferences.values.smallKids) {
      if (['undo', 'redo'].includes(command)) command = 'undo-face';
      else if (command && !['save', 'new'].includes(command) && leavesMenu(command)) command = null;
    }
    if (command) {
      event.preventDefault();
      activate(command);
    }
  } else if (['grab', 'path'].includes(scene.mode) && scene.hasSelection()) {
    if (['Delete', 'Backspace'].includes(event.key)) {
      event.preventDefault();
      doEdit('delete');
    } else if (event.key === 'Tab' && scene.navigation.canStep && !event.target.closest('button')) {
      event.preventDefault();
      scene.stepSelection(event.shiftKey ? -1 : 1, scene.navigation.identity);
    }
  }
});

$('#paint-chrome').style.backgroundImage = `url("${original('guide/paint-zone.png')}")`;
loadNativeUi().then(manifest => {
  if (!manifest) return;
  nativeUi = manifest;
  studio.style.setProperty('--cursor-grab', nativeCursor(manifest, 10008, 'grab'));
  // Extended Help loads this one for itself (0x1743ca).
  studio.style.setProperty('--cursor-help', nativeCursor(manifest, 10023, 'help'));
  studio.style.setProperty('--cursor-text', nativeCursor(manifest, 10019, 'text'));
  $('#paint-chrome').classList.add('native');
  $('#paint-chrome').style.backgroundImage = `url("${original('ui/paint-empty.png')}")`;
  const paperOptions = { excludeNames: manifest.paperAnimations ? ['paper-texture'] : [] };
  nativeSprites = nativeButtonParts(manifest, $('#hit-layer'), paperOptions);
  applyNativeControlRegions(manifest, $('#hit-layer'));
  nativeRollovers?.();
  $('#native-buttons').replaceChildren(...[...nativeSprites].filter(([name]) => name !== 'swatch').map(([, image]) => image));
  if (manifest.undoAnimations) undoAnimation = createNativeAnimation($('#native-buttons'), nativeSprites.get('undo-face'), playAnimationSound);
  nativeLibraryMotion?.dispose();
  nativeToolTabMotion?.dispose();
  nativeCommandMotion?.dispose();
  nativeLibraryMotion = attachLibraryMotion(manifest, $('#hit-layer'), nativeSprites, $('#native-buttons'), { onGroup: (group, name) => nativeRollovers?.cancelGroup(group, name), onReady: name => nativeRollovers?.cancel(name) });
  nativeToolTabMotion = attachToolTabMotion(manifest, $('#hit-layer'), nativeSprites, $('#native-buttons'), { readSelection: () => state.tray, onGroup: (group, name) => nativeRollovers?.cancelGroup(group, name), onReady: name => nativeRollovers?.cancel(name) });
  nativeCommandMotion = attachCommandMotion(manifest, $('#hit-layer'), nativeSprites, $('#native-buttons'), { readSelection: () => help.active, onGroup: (group, name) => nativeRollovers?.cancelGroup(group, name), onReady: name => nativeRollovers?.cancel(name) });
  // Ready before the first press, once the visible controls have loaded.
  setTimeout(() => firehose.prepare(), 1500);
  nativeRollovers = attachNativeRollovers(manifest, $('#hit-layer'), nativeSprites, $('#native-buttons'), { ...paperOptions, fallbackNames: [...nativeLibraryMotion.names, ...nativeToolTabMotion.names, ...nativeCommandMotion.names], enabled: name => !nativeLibraryMotion.ready(name) && !nativeToolTabMotion.ready(name) && !nativeCommandMotion.ready(name) });
  const cancelLibraryRollover = nativeRollovers.cancel;
  const cancelLibraryGroup = nativeRollovers.cancelGroup;
  nativeRollovers.cancel = name => { cancelLibraryRollover(name); nativeLibraryMotion.cancel(name); nativeToolTabMotion.cancel(name); nativeCommandMotion.cancel(name); };
  nativeRollovers.cancelGroup = (group, name) => { cancelLibraryGroup(group, name); nativeLibraryMotion.cancelGroup(group, name); nativeToolTabMotion.cancelGroup(group, name); nativeCommandMotion.cancelGroup(group, name); };
  if (manifest.paperAnimations) {
    nativePaperPicker = createNativePaperPicker({
      manifest: manifest.paperAnimations,
      control: $('#hit-layer [data-action="paper"]'),
      layer: $('#native-buttons'),
      staticSprite: nativeSprites.get('paper-texture'),
      onError() {
        showStatus('Could not load the paper animation.');
        if (paperOpen) renderPaperPicker();
      },
    });
    nativePaperPicker.setSelected(selectedPaper);
  }
  showTray();
}).catch(() => {});
fetch(original('ui/library-trays.json')).then(response => response.ok ? response.json() : null).then(manifest => {
  libraryManifest = manifest;
  if (libKeys.has(state.tray)) showLibrary();
}).catch(() => {});
fetch(original('ui/trays.json')).then(response => response.ok ? response.json() : {}).then(({ trays }) => {
  nativeTrays = trays || {};
  showTray();
}).catch(() => {});
fetch(original('tools/gradients.json')).then(response => response.ok ? response.json() : []).then(items => {
  gradientDefinitions = items;
  syncTool();
}).catch(() => {});
trayArt.addEventListener('error', () => { $('#tray-bed').hidden = false; });
trayArt.addEventListener('load', () => { $('#tray-bed').hidden = true; });
chooseColor(state.color);
showTray();
syncHistory();
loadCatalog().then(catalog => {
  groups = catalog;
  catalogStatus = 'No items in this category.';
  if (libKeys.has(state.tray)) showLibrary();
}).catch(() => {
  catalogStatus = 'Run npm run import:original to load the trial libraries.';
  if (libKeys.has(state.tray)) showLibrary();
});

// iPadOS may discard a hidden tab without another event, so save at once, but
// never while a picture is half loaded.
const saveNow = () => { if (!loadingProject) autosave.flush({ force: true }); };
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
window.addEventListener('pagehide', saveNow);
async function restoreSession() {
  const [picture, slideshow] = await Promise.all([autosave.read('picture'), autosave.read('slides')]);
  if (Array.isArray(slideshow?.slides) && !slideRoom.model.slides.length) slideRoom.load(slideshow);
  // Anything already drawn this visit wins over the saved picture.
  if (!picture || undoStack.length || redoStack.length) return;
  await restoreProject(picture);
  pictureId = picture.documentId ?? null;
  unsaved = picture.unsaved ?? (undoStack.length > 0 || Boolean(picture.objects?.length));
  slideRoom.resume(picture.slideId);
}
restoreSession().catch(() => showStatus('Could not reopen your last picture.'));
