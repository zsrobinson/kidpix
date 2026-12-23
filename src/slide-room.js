// Everything the Slide Show does: the open show, its screen and player, and
// the commands and dialogs that connect them to saved work.
import { rebaseProject } from './library.js';
import { createSlideShow, optionsOf, showDefaults } from './slide-show.js';
import { chosen } from './slide-transitions.js';
import { createSlideZone } from './slide-zone.js';
import { createSlidePlayer } from './slide-player.js';
import { paginate, printLayouts, printPages } from './print-slides.js';
import { askAdvance, askAudio, askBackground, askDocument, askFromList, askName, askTransition, backgroundColors, loadEffects, openPanel } from './native-dialogs.js';
import { soundEngine } from './sound-engine.js';

const fileFormat = 'kidpix-web-slides';

export async function thumbnailOf(source, width = 216) {
  const image = new Image();
  image.src = source;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.round(width * 542 / 720);
  const context = canvas.getContext('2d');
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', .82);
}

export function createSlideRoom({ root, playback, library, toStudio, activate, showStatus, touch, enter, editPicture, pickFile, download, sounds,
  createScene, drawLayers, prepare, speech, playTracks, stopTracks, onChange, preferences }) {
  let effects = null, busy = false;
  loadEffects().then(ready => { effects = ready; }).catch(() => {});
  const model = createSlideShow({ defaults: () => {
    const { transition, transitionSound, seconds } = preferences();
    return { transition, transitionSound, seconds };
  }, onChange(changed) { if (changed) touch(); zone.render(); onChange?.(); } });
  let editing = null;
  const player = createSlidePlayer({
    root: playback, createScene, prepare, speech, playTracks, stopTracks,
    background: show => backgroundColors[show.background] ?? '#000000',
    wave: id => effects?.wave(id),
    preferences: () => ({ ...preferences(), interval: preferences().seconds }),
    onError: error => showStatus(`Slide font unavailable: ${error.message}. Retry playback.`),
  });
  const zone = createSlideZone({ root, model, activate, toStudio, listShows: () => library.list('show'), openShow: entry => open(entry), removeShow: entry => ask(() => removeShow(entry)) });

  // One dialog at a time, whatever a double tap or a second key press asks for.
  async function ask(work) {
    if (busy) return null;
    busy = true;
    try { return await work(); }
    catch (error) { showStatus(error?.message || 'That is unavailable right now.'); return null; }
    finally { busy = false; }
  }
  const sentence = 'Do you want to save your Slide Show before closing it?';
  async function mayClose() {
    if (model.saved || !model.slides.length) return true;
    const answer = await openPanel({ heading: 'Slide Show', message: sentence, width: 560, actions: [['Cancel', null, { cancel: true }], ["Don't Save", 'discard', { cancel: true }], ['Save', 'save', { focus: true }]] });
    if (answer === 'save') return save();
    return answer === 'discard';
  }
  async function save({ as = false } = {}) {
    let { id, title } = model.show;
    if (as || !id) {
      title = await askName('Name', title);
      if (!title) return false;
      if (as) id = null;
    }
    const first = model.slides.find(slot => slot?.picture);
    const data = { ...model.serialize(), title };
    try {
      id = await library.save({ id, kind: 'show', title, preview: first ? await thumbnailOf(first.preview) : null, data });
    } catch { showStatus(`Cannot save the Slide Show "${title}". Free some space and try again.`, 5000); return false; }
    model.markSaved(id, title);
    await zone.refreshShows();
    return true;
  }
  async function open(entry) {
    if (entry.id === model.show.id || busy) return;
    await ask(async () => {
      if (!await mayClose()) return;
      const data = await library.read(entry.id);
      if (!data) throw new Error(`Cannot find the Slide Show "${entry.title}".`);
      load(data, entry.id);
    });
  }
  function load(data, id = data.id ?? null) {
    editing = null;
    zone.editingSlide = null;
    model.open({ ...rebaseProject(data), id });
    zone.refreshShows();
  }
  async function removeShow(entry) {
    const sure = await openPanel({ heading: 'Slide Show', message: 'Are you sure you want to delete the specified Slide Show?\n\nThis operation cannot be undone.', actions: [['Cancel', null, { cancel: true }], ['Delete', true]] });
    if (!sure) return;
    await library.remove(entry.id);
    if (entry.id === model.show.id) model.markSaved(null);
    zone.refreshShows();
  }
  async function loadPicture(index) {
    const answer = await askDocument({ heading: 'Load Picture', entries: await library.list('picture'), empty: 'Pictures you save in the Paint Zone appear here.', action: 'Load', other: 'From a File' });
    if (!answer) return;
    if (answer.other) { pickFile(data => addPicture(index, data)); return; }
    const picture = await library.read(answer.entry.id);
    if (!picture) throw new Error(`Cannot find "${answer.entry.title}".`);
    await addPicture(index, picture);
  }
  async function addPicture(index, data) {
    const picture = rebaseProject(data.picture ?? data);
    model.load(index, { preview: data.preview ?? picture.preview ?? await flatten(picture), picture });
  }
  async function flatten(picture) { return (await drawPicture(picture)).toDataURL(); }
  // Older files have no preview of their own; draw one from their layers. The
  // right eye sees the backdrop's, stickers' and animations' second pictures.
  async function drawPicture(picture, { rightEye = false } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = 720; canvas.height = 542;
    const context = canvas.getContext('2d');
    context.fillStyle = 'white';
    context.fillRect(0, 0, 720, 542);
    await prepare(picture);
    const holder = document.createElement('div');
    const scene = createScene(holder, holder, () => {});
    scene.restore(picture.objects ?? []);
    for (const layer of ['background', 'art', null, 'foreground']) {
      if (layer === null) { await scene.mediaReady(); scene.draw(context, rightEye ? await scene.rightEyeImages() : undefined); continue; }
      if (rightEye && layer === 'foreground' && picture.backdrop?.layers?.length) { await drawLayers(context, picture.backdrop.layers, true); continue; }
      const source = rightEye && layer === 'background' && picture.backdrop?.rightSrc || picture.paint?.[layer];
      if (typeof source !== 'string') continue;
      const image = new Image();
      image.src = source;
      await image.decode();
      context.drawImage(image, 0, 0, 720, 542);
    }
    scene.restore([]);
    return canvas;
  }

  // What the show is as a movie: every page turns by itself, once through.
  function reels() {
    const { show } = model, { seconds, slideSounds } = preferences();
    return { background: backgroundColors[show.background] ?? '#000000', soundtrack: slideSounds ? show.sound?.src : null,
      reels: model.slides.filter(slot => slot?.picture).map(slot => {
        const options = optionsOf(slot);
        return { picture: { ...slot.picture, preview: slot.preview }, transition: options.transition, wave: () => effects?.wave(chosen(options.transitionSound)),
          sounds: options.playSound && slideSounds, seconds: options.advance === 'seconds' && !show.manual ? options.seconds : null, least: seconds };
      }) };
  }

  async function printShow() {
    const total = model.slides.length;
    let layout = 'page', orientation = 'landscape';
    const answer = await openPanel({
      heading: 'Print', width: 560, height: 420,
      content(ui) {
        const form = document.createElement('div');
        form.className = 'print-form';
        const radio = (name, value, label, checked) => `<label><input type="radio" name="${name}" value="${value}"${checked ? ' checked' : ''}><span>${label}</span></label>`;
        form.innerHTML = `<fieldset><legend>Print Mode</legend>${printLayouts.map(([id, label]) => radio('layout', id, label, id === layout)).join('')}</fieldset>
          <div><fieldset><legend>Orientation</legend>${radio('orientation', 'landscape', 'Landscape', true)}${radio('orientation', 'portrait', 'Portrait', false)}</fieldset>
          <fieldset><legend>Slides</legend><label>Starting Slide <input type="number" name="from" min="1" max="${total}" value="1"></label><label>Ending Slide <input type="number" name="to" min="1" max="${total}" value="${total}"></label></fieldset></div>`;
        const turn = [...form.querySelectorAll('[name="orientation"]')];
        const sync = () => {
          layout = form.querySelector('[name="layout"]:checked').value;
          // Only these three can be turned.
          for (const input of turn) input.disabled = !['storybook', 'card', 'comic'].includes(layout);
        };
        form.addEventListener('change', sync);
        sync();
        ui.form = form;
        ui.dialog.printForm = form;
        return form;
      },
      actions: [['Cancel', null, { cancel: true }], ['Print', () => {
        const form = document.querySelector('.print-form');
        const number = (name, fallback) => Math.max(1, Math.min(total, Math.round(Number(form.querySelector(`[name="${name}"]`).value)) || fallback));
        orientation = ['storybook', 'card', 'comic'].includes(layout) ? form.querySelector('[name="orientation"]:checked').value : 'landscape';
        const from = number('from', 1), to = number('to', total);
        return { layout, orientation, from: Math.min(from, to), to: Math.max(from, to) };
      }]],
    });
    if (!answer) return;
    const pages = paginate(model.slides, answer.layout, answer.orientation, answer.from, answer.to);
    if (!pages.length) { showStatus('Those slides are empty.'); return; }
    await printPages(pages, answer.orientation);
  }

  // Shows this slide's effect over the slide before it, as it will play.
  function preview(index, settings) {
    const slot = model.slot(index);
    const blank = { id: 'blank', picture: { objects: [] }, preview: null };
    const before = model.slides.slice(0, index).findLast(entry => entry?.picture) ?? blank;
    player.play({ ...model.show, slides: [{ ...before, transition: 30, transitionSound: 30, advance: 'seconds', seconds: .7, playSound: false, playText: false },
      { ...slot?.picture ? slot : { ...blank, id: 'next' }, ...settings, advance: 'seconds', seconds: 1.2, playSound: false, playText: false }] }, { preview: true });
  }
  const options = (index, work) => ask(async () => {
    const answer = await work(model.optionsAt(index));
    if (answer) model.setOptions(index, answer.settings, answer.all);
  });
  const settle = () => { zone.laugh(); };
  const move = (by, end) => {
    const last = Math.max(0, model.slides.length - 1);
    const row = Math.floor(model.selected / 4) * 4;
    model.select(end === 'first' ? 0 : end === 'last' ? last : end === 'left' ? row : end === 'right' ? row + 3 : model.selected + by);
  };

  const commands = {
    'slide-play': () => {
      if (!model.count) { showStatus('Add a picture with the Flipbook button first.'); return; }
      player.play(model.show);
    },
    'stop-slides': () => player.stop(),
    slide: value => model.select(Number(value)),
    'slide-load': value => ask(() => loadPicture(value === undefined ? model.selected : Number(value))),
    'slide-open': () => {
      const slot = model.slot();
      if (slot?.picture) editPicture(slot.picture).then(() => { editing = slot.id; zone.editingSlide = slot.id; onChange?.(); enter(false); }).catch(error => showStatus(error.message));
    },
    'slide-up': () => model.scroll(-1),
    'slide-down': () => model.scroll(1),
    'slide-tray': value => zone.scrollTray(Number(value)),
    'slide-options': value => { zone.editing = value ? value === 'on' : !zone.editing; onChange?.(); },
    'slide-effect': (value = model.selected) => options(Number(value), async current => askTransition(current, settings => preview(Number(value), settings))),
    'slide-advance': (value = model.selected) => options(Number(value), askAdvance),
    'slide-audio': (value = model.selected) => options(Number(value), askAudio),
    'slide-sound': () => ask(async () => {
      let playing = null;
      const answer = await askFromList({
        heading: 'Slide Show Sound', items: sounds(), action: 'Import', other: 'From a File',
        onTry(item) { playing?.pause(); playing = new Audio(item.src); playing.play().catch(() => {}); return () => playing?.pause(); },
      });
      if (answer?.item) model.set({ sound: { name: answer.item.name, src: answer.item.src } });
      else if (answer?.other) pickFile(sound => model.set({ sound }), 'audio/*');
    }),
    'slide-sound-off': () => { if (model.show.sound) model.set({ sound: null }); },
    'slide-background': () => ask(async () => {
      const background = await askBackground(model.show.background);
      if (background !== null && background !== model.show.background) model.set({ background });
    }),
    'slide-loop': () => model.set({ loop: !model.show.loop }),
    'slide-manual': () => model.set({ manual: !model.show.manual }),
    'slide-blanks': () => { if (!model.deleteBlanks()) showStatus('There are no blank slides.'); },
    'slide-delete': () => model.remove(),
    'slide-undo': () => { if (model.undo()) settle(); },
    'slide-redo': () => { if (model.redo()) settle(); },
    'slide-face': () => { if (model.undo() || model.redo()) settle(); },
    'slide-cut': () => { if (model.cut()) showStatus('Slide cut.'); },
    'slide-copy': () => { if (model.copy()) showStatus('Slide copied.'); },
    'slide-paste': () => model.paste(),
    'slide-new': () => ask(async () => { if (await mayClose()) load({ ...showDefaults, background: preferences().background, slides: [] }, null); }),
    'slide-save': () => ask(() => save()),
    'slide-save-as': () => ask(() => save({ as: Boolean(model.show.id) })),
    'slide-find': () => ask(async () => {
      const answer = await askDocument({ heading: 'Open Slide Show', entries: await library.list('show'), empty: 'Slide Shows you save appear here.', action: 'Open', other: 'From a File', remove: true });
      if (!answer) return;
      if (answer.remove) { await removeShow(answer.entry); return; }
      if (answer.other) { pickFile(data => load(data, null)); return; }
      if (answer.entry.id === model.show.id || !await mayClose()) return;
      load(await library.read(answer.entry.id), answer.entry.id);
    }),
    'slide-file': () => download(`${model.show.title || 'Slide Show'}.kidpix-web`, new Blob([JSON.stringify({ ...model.serialize(), id: null })], { type: 'application/json' })),
    'slide-print': () => ask(async () => { if (model.count) await printShow(); else showStatus('Add a picture to a slide first.'); }),
  };

  return {
    commands, model, player, zone, load, drawPicture, reels, removeShow, isShow: data => data?.format === fileFormat && data.version === 1 && Array.isArray(data.slides),
    get busy() { return busy; },
    set open(value) {
      if (!value) player.stop();
      zone.open = value;
    },
    get open() { return zone.open; },
    // The Paint Zone's Flipbook and Save buttons.
    append(content) { model.append(content); },
    get editing() { return editing; },
    get position() { return model.filled().findIndex(index => model.slot(index).id === editing) + 1; },
    resume(id) { if (model.slides.some(slot => slot?.id === id)) { editing = id; zone.editingSlide = id; onChange?.(); } },
    forget() { editing = null; zone.editingSlide = null; onChange?.(); },
    update(content) { return editing !== null && model.replace(editing, content); },
    keydown(event) {
      if (busy || player.playing || !zone.open) return false;
      const command = event.metaKey || event.ctrlKey;
      const arrows = { ArrowLeft: [-1, 'left'], ArrowRight: [1, 'right'], ArrowUp: [-4, 'first'], ArrowDown: [4, 'last'] };
      if (arrows[event.key]) { const [by, end] = arrows[event.key]; move(by, command ? end : null); }
      else if (!command && ['Delete', 'Backspace'].includes(event.key)) model.remove();
      else return false;
      event.preventDefault();
      soundEngine();
      return true;
    },
  };
}
