import { ensureFace, resolveBundledFace, assertTextFontsReady, applyCanvasFont } from './bundled-fonts.js';
import { stickerRaster } from './sticker-raster.js';
import { createTextClipboard } from './text-clipboard.js';
import { editorText } from './editor-text.js';
import { interactionOwner, onInteractionInactive } from './interaction-owner.js';
import { makeId } from './id.js';
import { frameAtTime, loadFilm } from './film.js';
import { characterKeys, fontOf, layoutRuns, lineHeight, replaceText, restyle, runsBetween, styleAt, styleCss, styleRuns, textChange, textStylesOf } from './text-runs.js';

const sceneWidth = 720;
const sceneHeight = 542;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function frameOpening(object) {
  const frame = object.frame;
  if (!frame?.opening) return null;
  const { x, y, width, height } = frame.opening;
  return {
    x: x * object.width / frame.width, y: y * object.height / frame.height,
    width: width * object.width / frame.width, height: height * object.height / frame.height,
  };
}

// The original counts a path as closed when it ends this near its start.
const closedPath = 10;
const videoStep = 1 / 30;
const stickerStep = 20;

function pathPosition(object, elapsed) {
  const path = object.path;
  if (!path?.length) return null;
  const duration = object.pathDuration || 3300;
  const segment = Math.floor(elapsed / duration);
  const closed = Math.hypot(path[0].x - path.at(-1).x, path[0].y - path.at(-1).y) < closedPath;
  const progress = !object.pathLoop ? Math.min(1, elapsed / duration)
    : !closed && segment % 2 ? 1 - elapsed % duration / duration : elapsed % duration / duration;
  // A path keeps the speed it was drawn at; older pictures have even steps.
  const end = path.at(-1).t;
  let index = progress * (path.length - 1);
  if (end) {
    const time = progress * end;
    const next = path.findIndex(point => point.t > time);
    index = next < 0 ? path.length - 1 : next - 1 + (time - path[next - 1].t) / (path[next].t - path[next - 1].t);
  }
  const left = path[Math.floor(index)];
  const right = path[Math.ceil(index)];
  const ratio = index % 1;
  return { x: left.x + (right.x - left.x) * ratio, y: left.y + (right.y - left.y) * ratio };
}

// A path runs through the object's centre, so it goes wherever the object goes.
function place(object, box) {
  const dx = box.x + box.width / 2 - object.x - object.width / 2;
  const dy = box.y + box.height / 2 - object.y - object.height / 2;
  Object.assign(object, box);
  if (object.path && (dx || dy)) object.path = object.path.map(point => ({ ...point, x: point.x + dx, y: point.y + dy }));
}

// The size an item takes when it lands on the page. As in the original, that
// is its own size, made smaller only to fit; library movies are 200 by 150.
export function placedSize(asset) {
  if (asset.group === 'backgrounds' || asset.group === 'frames') return { width: sceneWidth, height: sceneHeight };
  const video = asset.mediaType === 'video';
  const width = asset.width || (video ? 200 : 144), height = asset.height || (video ? 150 : 144);
  const scale = Math.min(1, (sceneWidth - (video ? 44 : 0)) / width, (sceneHeight - (video ? 44 : 0)) / height);
  return { width: width * scale, height: height * scale };
}

export function createScene(root, surface, onChange) {
  const inputOwner = interactionOwner(root.ownerDocument);
  const listeners = new AbortController();
  const inputOptions = { signal: listeners.signal };
  let pathPointer = null;
  let pathTarget = null;
  let objects = [];
  let selected = null;
  let clipboard = null;
  let before = null, typingOwner = null;
  let documentEpoch = 0, textRevision = 0, disposed = false;
  let beforeRange = null;
  let styleRequest = 0, fontRestore = 0;
  const styleIntents = new WeakMap();
  let rangeRevision = 0, lastRange;
  function syncRangeRevision() {
    const selection = root.ownerDocument.getSelection();
    const next = selection && [selection.anchorNode, selection.anchorOffset, selection.focusNode, selection.focusOffset];
    if (!lastRange || next?.some((value, index) => value !== lastRange[index])) { lastRange = next; rangeRevision++; dropNextStyle(); }
  }
  root.ownerDocument.addEventListener('selectionchange', syncRangeRevision, inputOptions);
  let mode = 'paint';
  let playing = false;
  let animation;
  let suspended = false;
  const suspendedVideos = new Set();
  let sceneRevision = 0, navigationRevision = 0, navigationCache;
  const preparedStickers = new WeakMap();
  let drag = null;
  let path = null;
  let pathStarted = 0, pathHold = null;
  const previews = new Map();
  let api = null;
  let readRevision = 0, readIdentity;
  let spelling = true, silent = false;
  let live = null;
  // A style chosen with only a caret waits for the next letters typed there.
  let nextStyle = null;
  const showFrame = () => api?.onFrame?.();
  const notify = () => { sceneRevision++; root.dispatchEvent(new Event('scenechange')); showFrame(); };

  const current = () => objects.find(object => object.id === selected);
  const snapshot = () => structuredClone(objects);
  const changed = (prior, ranges) => {
    navigationRevision++;
    const identity = navigationIdentity();
    onChange(prior, snapshot(), ranges);
    return identity;
  };
  const editorFor = id => [...root.children].find(node => node.dataset.object === id)?.querySelector('.object-text');
  function selectionAt(id, range, focus = true) {
    const editor = editorFor(id);
    if (!editor || !range) return false;
    const epoch = documentEpoch;
    if (focus) editor.focus({ preventScroll: true });
    if (disposed || documentEpoch !== epoch || editorFor(id) !== editor) return false;
    const model = editorText(editor);
    root.ownerDocument.getSelection().setBaseAndExtent(...model.point(range.anchor), ...model.point(range.focus));
    return !disposed && documentEpoch === epoch && editorFor(id) === editor;
  }
  // A box nobody has typed in yet is not part of the picture's history.
  const isFresh = object => Boolean(before && object?.kind === 'text' && !object.text.trim() && !before.some(item => item.id === object.id));
  function dropFresh() {
    const object = objects.find(isFresh);
    if (!object) return;
    objects = objects.filter(item => item !== object);
    if (selected === object.id) selected = null;
    nodeFor(object.id)?.remove();
    before = null; beforeRange = null; typingOwner = null;
    showFrame();
  }
  function flushText() {
    if (!before || isFresh(current())) return;
    const prior = before, range = beforeRange;
    before = null; beforeRange = null; typingOwner = null;
    if (JSON.stringify(prior) !== JSON.stringify(objects)) return changed(prior, {
      before: range, after: textClipboard.target() });
  }
  const textClipboard = createTextClipboard({ epoch: () => documentEpoch,
    current: () => ({ id: current()?.id, editor: editorFor(current()?.id), revision: textRevision,
      editable: !disposed && mode === 'text' && !playing && !suspended && current()?.kind === 'text' }),
    runsFor: (token, start, end) => runsBetween(current(), start, end),
    replace(token, { edit, ...next }) {
      if (JSON.stringify(textClipboard.target()) !== JSON.stringify(token)) return false;
      flushText();
      if (JSON.stringify(textClipboard.target()) !== JSON.stringify(token)) return false;
      const prior = snapshot(), object = current(), editor = editorFor(object.id);
      const nodes = [...editor.childNodes], old = structuredClone(object);
      const ownsEdit = () => !disposed && documentEpoch === token.documentEpoch
        && objects.includes(object) && editorFor(object.id) === editor;
      try {
        replaceText(object, edit.start, edit.end, edit.inserted, edit.runs); fillText(editor, object); textRevision++;
        if (!selectionAt(object.id, next) || !ownsEdit()) return false;
      } catch {
        // Focus/selection callbacks can replace the scene. Leave that document
        // intact rather than restoring or journaling this retired editor.
        if (!ownsEdit()) return false;
        delete object.runs; Object.assign(object, old); fillText(editor, object); editor.replaceChildren(...nodes); textRevision++;
        try { selectionAt(object.id, token); } catch { /* Retain the original editor on selection failure. */ }
        before = null; beforeRange = null; typingOwner = null;
        notify();
        return false;
      }
      // Focus callbacks can establish a new blur baseline; replace it after commit.
      before = null; beforeRange = null; typingOwner = null;
      changed(prior, { before: token, after: { ...next, objectId: object.id } });
      notify();
      return true;
    },
  });
  const coordinates = (event, inside = true) => {
    const bounds = surface.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * sceneWidth / bounds.width;
    const y = (event.clientY - bounds.top) * sceneHeight / bounds.height;
    return inside ? { x: clamp(x, 0, sceneWidth), y: clamp(y, 0, sceneHeight) } : { x, y };
  };

  // Browser navigation follows the current serialized array, not a native
  // bitmap admission filter. Presentation renders never advance this identity.
  const navigationKey = {};
  function navigationIdentity() {
    if (navigationKey.epoch !== documentEpoch || navigationKey.revision !== navigationRevision
      || navigationKey.selected !== selected || navigationKey.mode !== mode || navigationKey.playing !== playing
      || navigationKey.suspended !== suspended || navigationKey.drag !== Boolean(drag) || navigationKey.path !== Boolean(path)) {
      Object.assign(navigationKey, { epoch: documentEpoch, revision: navigationRevision, selected, mode, playing,
        suspended, drag: Boolean(drag), path: Boolean(path),
        identity: `${documentEpoch}:${navigationRevision}:${selected}:${mode}:${playing}:${suspended}:${Boolean(drag)}:${Boolean(path)}` });
    }
    return navigationKey.identity;
  }
  function navigationAvailable() {
    return !disposed && mode === 'grab' && !playing && !suspended && !drag && !path
      && renderable(current());
  }
  function renderable(object) {
    if (!object || typeof object.id !== 'string' || !object.id
      || !Number.isFinite(object.x) || !Number.isFinite(object.y)
      || !Number.isFinite(object.width) || !Number.isFinite(object.height)
      || object.width <= 0 || object.height <= 0
      || !(object.kind === 'text' ? typeof object.text === 'string'
        : (object.kind === 'image' || object.kind === 'video') && typeof object.src === 'string' && object.src)) return false;
    let matches = 0;
    for (const item of objects) if (item.id === object.id) matches++;
    if (matches !== 1) return false;
    for (const node of root.children) if (node.dataset.object === object.id) return true;
    return false;
  }
  function stepSelection(direction, expectedIdentity) {
    if (![1, -1].includes(direction) || !navigationAvailable() || expectedIdentity !== navigationIdentity()) return false;
    const owner = current();
    if (!renderable(owner)) return false;
    if (objects.length < 2) return true;
    const destination = objects[(objects.indexOf(owner) + direction + objects.length) % objects.length];
    if (!renderable(destination)) return false;
    // Only the text owner may publish pending ordinary typing. Its callbacks
    // can replace/reorder the document; never continue into that replacement.
    const ownsTyping = typingOwner?.object === owner && typingOwner.epoch === documentEpoch
      && typingOwner.editor === editorFor(owner.id);
    if (before && (typingOwner ? !ownsTyping : JSON.stringify(before) !== JSON.stringify(objects))) return false;
    const afterTyping = flushText() ?? expectedIdentity;
    if (afterTyping !== navigationIdentity() || !navigationAvailable()
      || current() !== owner || !renderable(destination)) return false;
    selected = destination.id; navigationRevision++;
    textRevision++;
    for (const node of root.children) {
      const active = node.dataset.object === selected;
      node.classList.toggle('is-selected', active);
    }
    notify();
    return true;
  }

  function drawRuns(context, object) {
    const measure = (style, text) => {
      applyCanvasFont(context, fontOf(style), style);
      const box = context.measureText(text), { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = box;
      const lead = (style.size * lineHeight - ascent - descent) / 2;
      return { width: box.width, above: ascent + lead, below: descent + lead };
    };
    context.textBaseline = 'alphabetic';
    let y = object.y;
    for (const line of layoutRuns(object, measure)) {
      const spare = Math.max(0, object.width - line.width);
      let x = object.x + (object.align === 'center' ? spare / 2 : object.align === 'right' ? spare : 0);
      for (const { text, style, width } of line.parts) {
        applyCanvasFont(context, fontOf(style), style);
        context.fillStyle = style.color;
        context.fillText(text, x, y + line.above);
        if (style.underline) context.fillRect(x, y + line.above + style.size * .1, width, Math.max(1, style.size / 18));
        x += width;
      }
      y += line.height;
    }
  }

  const nodeFor = id => [...root.children].find(node => node.dataset.object === id);
  const setBox = (node, { x, y, width, height }) => Object.assign(node.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });

  // A text box grows to hold its words.
  function fitText(object, editor = editorFor(object.id)) {
    const height = editor?.scrollHeight ?? 0;
    if (height <= object.height) return;
    place(object, { x: object.x, y: object.y, width: object.width, height: Math.min(height, sceneHeight * 2) });
    editor.parentNode.style.height = `${object.height}px`;
  }

  // Letters of one style sit in the box itself; mixed ones each in a span.
  function fillText(text, object) {
    const runs = object.runs && styleRuns(object);
    text.classList.toggle('mixed', Boolean(runs));
    text.dataset.run = runs ? '' : styleCss(object);
    // The box's own letter size would otherwise prop up lines of smaller ones.
    const own = runs ? { ...object, size: Math.min(...runs.map(run => run.size)), underline: false } : object;
    text.style.cssText = `${styleCss(own)};text-align:${object.align || 'left'}`;
    if (runs) {
      text.replaceChildren(...runs.map(run => {
        const span = document.createElement('span');
        span.dataset.run = span.style.cssText = styleCss(run);
        span.textContent = object.text.slice(run.start, run.end);
        return span;
      }));
    } else if (text.childNodes.length !== 1 || text.firstChild.data !== object.text) text.textContent = object.text;
  }
  // Moving the caret, or choosing letters, gives up the style waiting there.
  function dropNextStyle() {
    if (!nextStyle) return;
    const editor = editorFor(nextStyle.id), selection = root.ownerDocument.getSelection();
    if (!editor || !selection?.isCollapsed || !editor.contains(selection.anchorNode)
      || editorText(editor).offset(selection.anchorNode, selection.anchorOffset) !== nextStyle.at) nextStyle = null;
  }
  // The same, keeping the caret and whatever has the keys.
  function refillText(object) {
    const text = editorFor(object.id), doc = root.ownerDocument, selection = doc.getSelection(), active = doc.activeElement;
    const inside = selection?.rangeCount && text.contains(selection.anchorNode) && text.contains(selection.focusNode);
    const { offset } = editorText(text);
    const range = inside && { anchor: offset(selection.anchorNode, selection.anchorOffset), focus: offset(selection.focusNode, selection.focusOffset) };
    fillText(text, object);
    if (!range) return;
    selectionAt(object.id, range, false);
    if (doc.activeElement !== active) active?.focus?.({ preventScroll: true });
  }
  // Whether the browser put what was typed in letters of the right style.
  function showsRuns(text, object) {
    const { offset } = editorText(text), shown = [];
    const walk = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const node = walk.currentNode, start = offset(node, 0), style = node.parentElement.closest('[data-run]')?.dataset.run;
      for (let index = 0; index < node.length; index++) shown[start + index] = style;
    }
    return styleRuns(object).every(run => {
      const style = styleCss(run);
      for (let at = run.start; at < run.end; at++) if (shown[at] !== undefined && shown[at] !== style) return false;
      return true;
    });
  }
  function takeTyping(text, object, composing) {
    const model = editorText(text), selection = root.ownerDocument.getSelection();
    const caret = text.contains(selection?.focusNode) ? model.offset(selection.focusNode, selection.focusOffset) : undefined;
    const { start, end, inserted } = textChange(object.text, model.text, caret ?? model.text.length);
    const chosen = nextStyle?.id === object.id && nextStyle.at === start && inserted ? nextStyle.style : null;
    if (inserted || end > start) replaceText(object, start, end, inserted, chosen && [{ length: inserted.length, ...chosen }]);
    // Letters still being composed belong to the keyboard until they settle.
    if (composing) return;
    if (inserted) nextStyle = null;
    if ((object.runs || text.classList.contains('mixed') || chosen) && !showsRuns(text, object)) refillText(object);
  }
  function shownTextStyle(object) {
    const target = mode === 'text' ? textClipboard.target() : null;
    if (target?.objectId !== object.id) return styleAt(object, 0);
    const at = Math.min(target.anchor, target.focus);
    if (target.anchor !== target.focus) return styleAt(object, at + 1);
    return nextStyle?.id === object.id && nextStyle.at === at ? nextStyle.style : styleAt(object, at);
  }
  // Chosen letters take a style at once. With only a caret, the next letters
  // typed there do (0x10bb98, 0x1081f8). An empty or unopened box takes it whole.
  function styleText(object, change) {
    const target = mode === 'text' && object.text ? textClipboard.target() : null;
    const letters = Object.fromEntries(characterKeys.filter(key => key in change).map(key => [key, change[key]]));
    for (const key of ['align', 'voice']) if (key in change) object[key] = change[key];
    if (target?.objectId !== object.id) restyle(object, letters);
    else if (target.anchor !== target.focus) restyle(object, letters, Math.min(target.anchor, target.focus), Math.max(target.anchor, target.focus));
    else if (Object.keys(letters).length) nextStyle = { id: object.id, at: target.focus, style: { ...shownTextStyle(object), ...letters } };
  }

  function textNode(object) {
    const node = document.createElement('div');
    const text = document.createElement('div');
    const editorEpoch = documentEpoch;
    text.className = 'object-text';
    fillText(text, object);
    node.append(text);
    if (mode !== 'text' || playing) return node;
    text.contentEditable = 'plaintext-only';
    text.setAttribute('aria-label', 'Picture text');
    text.spellcheck = spelling;
    text.addEventListener('focus', () => {
      if (!isFresh(object)) dropFresh();
      before ??= snapshot();
      navigationRevision++;
      selected = object.id;
      beforeRange = textClipboard.target();
      for (const other of root.children) other.classList.toggle('is-selected', other === node);
      showFrame();
    });
    text.addEventListener('beforeinput', () => {
      before ??= snapshot();
      if (before.find(item => item.id === object.id)?.text === object.text) beforeRange = textClipboard.target();
    });
    const typed = event => {
      before ??= snapshot();
      takeTyping(text, object, event.isComposing);
      typingOwner = { object, editor: text, epoch: editorEpoch };
      textRevision++; navigationRevision++;
      fitText(object, text);
      notify();
    };
    text.addEventListener('input', typed);
    text.addEventListener('compositionend', typed);
    text.addEventListener('blur', event => {
      if (isFresh(object)) {
        // Choosing its letters or color first leaves an empty box waiting.
        if (!event.relatedTarget?.closest?.('#tray-buttons, #color-button, #palette')) dropFresh();
        return;
      }
      if (before && before.find(item => item.id === object.id)?.text !== object.text) flushText();
      before = null; beforeRange = null; typingOwner = null;
    });
    return node;
  }

  // What each picture, animation or movie node is showing now.
  const views = new WeakMap();
  // Drawing time, which stops while the picture is suspended.
  let clock = 0, clockAt = 0, playedFrom = 0;
  const running = object => playing || previews.has(object.id);
  function seek(media, time) {
    const go = () => { if (Math.abs(media.currentTime - time) > .001) media.currentTime = time; };
    if (media.readyState >= 1) go(); else media.addEventListener('loadedmetadata', go, { once: true });
  }
  function swap(view, media, type) {
    media.style.cssText = view.style;
    view.media.replaceWith(media);
    view.media = media;
    view.type = type;
  }
  function picture(source, object) {
    const media = document.createElement('img');
    media.src = source;
    media.alt = object.name ?? '';
    media.draggable = false;
    return media;
  }

  function mediaNode(object, node) {
    const { kind, src, thumbnail, animation, name, frame } = object;
    const key = JSON.stringify([kind, src, thumbnail, animation, name, frame, frame && [object.width, object.height], frame && running(object)]);
    if (node && views.get(node)?.key === key) return node;
    node = document.createElement('div');
    const media = picture(kind === 'video' ? thumbnail ?? '' : src, object);
    const view = { key, type: 'still', media, style: '' };
    media.style.cssText = view.style;
    views.set(node, view);
    node.append(media);
    const opening = frameOpening(object);
    if (opening) {
      view.style = `position:absolute;left:${opening.x}px;top:${opening.y}px;width:${opening.width}px;height:${opening.height}px;object-fit:cover`;
      media.style.cssText = view.style;
      const around = picture(running(object) && frame.animation ? frame.animation : frame.src, { name: frame.name });
      around.className = 'object-frame';
      node.append(around);
    }
    return node;
  }

  // Films start and stop on the frame that is showing. One that cannot be
  // read as frames still plays, as a picture the browser moves by itself.
  function showFilm(view, object) {
    const moving = running(object), once = previews.get(object.id)?.once && !playing;
    if (view.moving !== moving) {
      view.moving = moving;
      view.from = clock - (view.film?.frames[object.still ?? 0]?.start ?? 0);
      if (!view.film) view.pending = true;
    }
    view.loading ??= loadFilm(object.animation).then(film => { view.film = film; }, () => { view.failed = true; }).then(() => {
      if (view.pending) { view.pending = false; view.from = clock - (view.film?.frames[object.still ?? 0]?.start ?? 0); }
      return stepFilm(view, objects.find(item => item.id === object.id));
    });
    view.once = once;
    if (view.failed || view.film) stepFilm(view, object);
  }
  function stepFilm(view, object) {
    if (!object) return;
    if (view.failed) {
      if (view.type === 'film') swap(view, picture(object.src, object), 'still');
      const source = running(object) ? object.animation : object.src;
      if (view.media.src !== new URL(source, document.baseURI).href) view.media.src = source;
      if (view.once && clock - view.from >= 3300) endPreview(object);
      return;
    }
    if (!view.wants) return;
    const { film } = view;
    if (view.once && running(object) && clock - view.from >= film.duration) { endPreview(object); return; }
    const index = running(object) ? frameAtTime(film, clock - view.from) : Math.min(object.still ?? 0, film.frames.length - 1);
    if (view.painting) return view.painting;
    if (view.index === index) {
      if (view.type !== 'film') swap(view, view.canvas, 'film');
      return;
    }
    const canvas = view.film === view.canvasFilm ? view.canvas : film.canvas();
    Object.assign(view, { canvas, canvasFilm: film });
    view.painting = film.paint(canvas, index).then(() => {
      Object.assign(view, { index, painting: null });
      if (view.type !== 'film' && view.wants) swap(view, canvas, 'film');
      const now = objects.find(item => item.id === object.id);
      if (now && !running(now)) return stepFilm(view, now);
    }, () => { Object.assign(view, { failed: true, painting: null }); return stepFilm(view, object); });
    if (running(object)) film.ahead(index);
    return view.painting;
  }
  function endPreview(object) {
    previews.delete(object.id);
    render();
  }

  function showMedia(node, object) {
    const view = views.get(node), moving = running(object);
    view.media.style.transform = object.flipX || object.flipY ? `scale(${object.flipX ? -1 : 1}, ${object.flipY ? -1 : 1})` : '';
    view.style = view.media.style.cssText;
    if (object.kind === 'video') {
      const type = moving || object.time != null || !object.thumbnail ? 'video' : 'still';
      if (view.type !== type) {
        if (type === 'video') {
          const media = document.createElement('video');
          media.src = object.src;
          media.playsInline = true;
          media.preload = 'auto';
          media.addEventListener('ended', () => { if (!playing && previews.has(object.id)) endPreview(object); });
          swap(view, media, type);
          if (object.time) seek(media, object.time);
        } else {
          view.media.pause();
          swap(view, picture(object.thumbnail, object), type);
        }
      }
      if (type !== 'video') return;
      const { media } = view;
      media.loop = playing || !previews.get(object.id)?.once;
      media.muted = silent;
      if (moving) {
        if (suspended) suspendedVideos.add(media);
        if (!view.moving) media.play().catch(() => {});
      } else if (view.moving || media.readyState >= 1) {
        media.pause();
        seek(media, object.time ?? 0);
      }
      view.moving = moving;
      return;
    }
    if (!object.animation) return;
    view.wants = moving || object.still != null;
    if (view.wants) showFilm(view, object);
    else {
      view.moving = false;
      if (view.type === 'film') swap(view, picture(object.src, object), 'still');
      else if (view.failed) stepFilm(Object.assign(view, { once: false }), object);
    }
  }

  function render() {
    textRevision++;
    // Pictures stay where they are: building them again would load them again.
    const kept = new Map();
    for (const node of [...root.children]) {
      if (suspended || !views.has(node)) node.remove();
      else if (!kept.has(node.dataset.object)) kept.set(node.dataset.object, node);
    }
    let after = null;
    const shown = new Set();
    for (const object of objects) {
      const old = kept.get(object.id);
      kept.delete(object.id);
      const node = object.kind === 'text' ? textNode(object) : mediaNode(object, old);
      shown.add(node);
      node.className = 'scene-object';
      node.dataset.object = object.id;
      if (live?.id === object.id) setBox(node, { ...object, ...live }); else setBox(node, object);
      if (!playing && ['grab', 'text'].includes(mode)) node.classList.add('is-selectable');
      if (!playing && ['grab', 'text', 'path'].includes(mode) && selected === object.id) node.classList.add('is-selected');
      const next = after ? after.nextSibling : root.firstChild;
      if (next !== node) root.insertBefore(node, next);
      if (object.kind !== 'text') showMedia(node, object);
      after = node;
    }
    for (const node of [...root.children]) if (!shown.has(node)) {
      node.querySelector('video')?.pause();
      node.remove();
    }
    keepTime();
    notify();
  }

  // One clock moves paths and animations, and rests when nothing moves.
  const moves = object => object.animation && running(object) || playing && object.path?.length;
  function keepTime() {
    if (animation || disposed || !objects.some(moves)) return;
    clockAt = performance.now();
    animation = requestAnimationFrame(tick);
  }
  function tick(now) {
    animation = null;
    if (disposed) return;
    if (!suspended) clock += Math.max(0, now - clockAt);
    clockAt = now;
    if (!suspended) for (const node of [...root.children]) {
      const object = objects.find(item => item.id === node.dataset.object);
      if (!object) continue;
      const view = views.get(node);
      if (view && object.animation && running(object) && (view.film || view.failed)) stepFilm(view, object);
      const point = playing && pathPosition(object, clock - playedFrom);
      if (point) {
        node.style.left = `${point.x - object.width / 2}px`;
        node.style.top = `${point.y - object.height / 2}px`;
      }
    }
    if (!animation && objects.some(moves)) animation = requestAnimationFrame(tick);
  }

  function add(object) {
    dropFresh();
    flushText();
    const prior = snapshot();
    object.id = makeId();
    objects.push(object); navigationRevision++;
    selected = object.id;
    render();
    return prior;
  }

  function startDrag(event, object, corner = null) {
    if (event.button !== 0 || drag || !object || playing || !inputOwner.claim(event, root)) return;
    event.preventDefault();
    if (mode === 'grab') selected = object.id;
    const fresh = isFresh(object);
    if (!fresh) flushText();
    navigationRevision++;
    const { x, y, width, height } = object;
    drag = { pointer: event.pointerId, origin: coordinates(event, false), object, corner, x, y, width, height, prior: fresh ? null : snapshot() };
    root.setPointerCapture(event.pointerId);
    if (mode === 'grab') render();
  }

  root.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag || event.target.isContentEditable) return;
    const node = event.target.closest('[data-object]');
    if (!node || playing || !['grab', 'text'].includes(mode)) return;
    const object = objects.find(item => item.id === node.dataset.object);
    if (mode === 'grab') { startDrag(event, object); return; }
    if (object?.kind !== 'text') return;
    // Past the last line a press still puts the caret in the box.
    event.preventDefault();
    const { length } = object.text;
    selectionAt(object.id, { anchor: length, focus: length });
  }, inputOptions);

  root.addEventListener('pointermove', event => {
    if (drag?.pointer !== event.pointerId) return;
    if (!(event.buttons & 1)) { finishDrag(event); return; }
    const point = coordinates(event, false);
    const dx = point.x - drag.origin.x;
    const dy = point.y - drag.origin.y;
    const { object, corner } = drag;
    if (corner) {
      const west = corner.includes('w'), north = corner.includes('n');
      const least = object.kind === 'text' ? object.size : 16;
      let width = clamp(drag.width + (west ? -dx : dx), least, sceneWidth * 2);
      let height = clamp(drag.height + (north ? -dy : dy), 16, sceneHeight * 2);
      if (event.shiftKey) {
        const scale = Math.max(width / drag.width, height / drag.height);
        width = drag.width * scale;
        height = drag.height * scale;
      }
      place(object, { x: west ? drag.x + drag.width - width : drag.x, y: north ? drag.y + drag.height - height : drag.y, width, height });
    } else place(object, {
      x: clamp(drag.x + dx, -object.width + 10, sceneWidth - 10),
      y: clamp(drag.y + dy, -object.height + 10, sceneHeight - 10), width: object.width, height: object.height,
    });
    // Rebuilding every object per move reloads its artwork and flickers on iPad.
    const node = nodeFor(object.id);
    if (!node || corner && object.frame) { render(); return; }
    setBox(node, object);
    if (corner && object.kind === 'text') fitText(object);
    textRevision++;
    notify();
  }, inputOptions);

  function finishDrag(event) {
    if (drag?.pointer !== event.pointerId) return;
    const prior = drag.prior;
    drag = null; navigationRevision++;
    inputOwner.release(root, event.pointerId);
    if (prior && JSON.stringify(prior) !== JSON.stringify(objects)) changed(prior);
  }

  root.addEventListener('pointerup', finishDrag, inputOptions);
  root.addEventListener('pointercancel', finishDrag, inputOptions);
  root.addEventListener('lostpointercapture', finishDrag, inputOptions);
  function finishInactive() {
    if (drag) finishDrag({ pointerId: drag.pointer });
    if (pathPointer !== null) cancelPath();
  }
  onInteractionInactive(root, finishInactive, listeners.signal);

  // Resting frames are kept with the picture but are not steps to undo.
  const touched = () => root.dispatchEvent(new Event('input'));

  function cancelPath() {
    const pointer = pathPointer;
    pathPointer = null;
    pathTarget = null;
    path = null;
    live = null;
    if (pointer !== null) inputOwner.release(surface, pointer);
    mode = 'grab';
    render();
  }

  api = {
    // Called whenever what the edit frame shows may have changed.
    onFrame: null,
    get mode() { return mode; },
    // The box, path and controls of the selected object, while it can be edited.
    get frameTarget() {
      const object = current();
      if (!object || playing || disposed || !['grab', 'text', 'path'].includes(mode) || mode === 'text' && object.kind !== 'text') return null;
      const { width, height, kind } = object;
      return { x: object.x, y: object.y, ...live, width, height, kind, mode, recording: Boolean(path),
        animated: Boolean(object.animation) || kind === 'video', playing: previews.has(object.id), loop: Boolean(object.pathLoop),
        path: path ?? (mode !== 'text' && object.path?.length ? object.path : null) };
    },
    // The letters a check has stopped at, and whether a dialog fits below them.
    markLetters(id, start, end) {
      const editor = id && editorFor(id), highlights = globalThis.CSS?.highlights;
      highlights?.delete('kidpix-word');
      if (!editor) return false;
      const range = document.createRange(), walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
      let at = 0, begun = false;
      for (let node; (node = walker.nextNode()); at += node.length) {
        if (!begun && start < at + node.length) { range.setStart(node, start - at); begun = true; }
        if (begun && end <= at + node.length) { range.setEnd(node, end - at); break; }
      }
      if (globalThis.Highlight) highlights?.set('kidpix-word', new Highlight(range));
      const word = range.getBoundingClientRect(), page = surface.getBoundingClientRect();
      return word.top + word.height / 2 < page.top + page.height * .57;
    },
    replaceLetters(id, start, end, letters) {
      flushText();
      const object = objects.find(item => item.id === id);
      if (!object || object.kind !== 'text') return;
      const prior = snapshot();
      replaceText(object, start, end, letters);
      textRevision++;
      render();
      fitText(object);
      changed(prior);
      notify();
    },
    startDrag(event, corner) { startDrag(event, current(), corner); },
    get typing() { return Boolean(before && typingOwner && !isFresh(typingOwner.object)); },
    deselect() {
      if (!selected || mode !== 'grab') return;
      selected = null; navigationRevision++;
      render();
    },
    flip(axis) {
      const object = current();
      if (!object || object.kind !== 'image') return;
      const prior = snapshot();
      navigationRevision++;
      const key = axis === 'x' ? 'flipX' : 'flipY';
      if (object[key]) delete object[key]; else object[key] = true;
      render();
      changed(prior);
    },
    // Stops on the next or previous frame of an animation or movie.
    set spelling(value) {
      spelling = value;
      for (const text of root.querySelectorAll('.object-text')) text.spellcheck = value;
    },
    async stepFrame(direction) {
      const object = current();
      if (!object) return;
      if (previews.has(object.id)) this.togglePreview();
      if (object.kind === 'video') {
        const media = nodeFor(object.id)?.querySelector('video');
        const length = Number.isFinite(media?.duration) ? media.duration : Infinity;
        object.time = clamp((object.time ?? 0) + direction * videoStep, 0, Math.max(0, length - videoStep));
      } else {
        const film = await loadFilm(object.animation).catch(() => null);
        if (!film || !objects.includes(object)) return;
        const count = film.frames.length;
        object.still = ((object.still ?? 0) + direction + count) % count;
      }
      render();
      touched();
    },
    // Resolves when every picture in the scene has the frame it should show.
    async mediaReady() {
      await Promise.all([...root.children].map(async node => {
        const view = views.get(node);
        if (view?.wants) { await view.loading; await view.painting; }
        // A movie has nothing to draw until its first frame is here.
        const media = view?.type === 'video' && view.media;
        if (media && media.readyState < 2 && !media.error) await new Promise(resolve => {
          const done = () => { clearTimeout(limit); resolve(); }, limit = setTimeout(done, 5000);
          for (const type of ['loadeddata', 'error']) media.addEventListener(type, done, { once: true });
        });
      }));
    },
    set silent(value) { silent = value; },
    // Seconds until everything in the picture has moved once.
    async playingTime() {
      const times = await Promise.all(objects.map(async object => {
        const path = object.path?.length ? (object.pathDuration || 3300) / 1000 : 0;
        if (object.kind === 'video') return Math.max(path, await new Promise(resolve => {
          const probe = document.createElement('video');
          const done = () => { clearTimeout(limit); resolve(Number.isFinite(probe.duration) ? probe.duration : 0); probe.removeAttribute('src'); }, limit = setTimeout(done, 5000);
          probe.preload = 'metadata'; probe.muted = true;
          for (const type of ['loadedmetadata', 'error']) probe.addEventListener(type, done, { once: true });
          probe.src = object.src;
        }));
        const film = object.animation && await loadFilm(object.animation).catch(() => null);
        return Math.max(path, (film?.duration ?? 0) / 1000);
      }));
      return Math.max(0, ...times);
    },
    // The right eye's pictures while playing: animations have a second film.
    async rightEye() {
      const fixed = await api.rightEyeImages(), films = new Map();
      for (const object of objects) if (object.rightAnimation) await loadFilm(object.rightAnimation).then(film => films.set(object.id, { film, canvas: film.canvas(), index: -1 }), () => {});
      return { now() {
        const pictures = new Map(fixed);
        for (const node of root.children) {
          const right = films.get(node.dataset.object), view = views.get(node);
          if (!right || view?.type !== 'film') continue;
          const index = Math.min(view.index ?? 0, right.film.frames.length - 1);
          if (right.index < 0 || index !== right.index && !right.painting)
            right.painting = right.film.paint(right.canvas, index).then(() => { right.index = index; }, () => {}).finally(() => { right.painting = null; });
          if (right.index >= 0) pictures.set(node.dataset.object, right.canvas);
        }
        return pictures;
      } };
    },
    textClipboard, flushText, stepSelection,
    get navigation() {
      const identity = navigationIdentity();
      if (navigationCache?.identity !== identity) {
        const available = navigationAvailable();
        navigationCache = Object.freeze({ available, identity, canStep: available && objects.length >= 2 });
      }
      return navigationCache;
    },
    settle() {
      root.ownerDocument.activeElement?.blur();
      finishInactive();
    },
    suspend() {
      const prior = { objects: objects.slice(), selected, mode, sceneRevision, readRevision, previews: [...previews], nodes: [...root.childNodes] };
      suspended = true; navigationRevision++;
      const videos = [...root.querySelectorAll('video')].filter(video => !video.paused);
      const paused = [];
      function release() {
        suspended = false; navigationRevision++;
        for (const video of suspendedVideos) if (!video.isConnected) video.pause();
        suspendedVideos.clear();
        let failure;
        for (const video of paused.splice(0)) {
          try { if (video.isConnected) video.play().catch(() => {}); }
          catch (error) { failure ??= error; }
        }
        if (failure) throw failure;
      }
      try {
        for (const video of videos) { paused.push(video); video.pause(); }
      } catch (error) {
        try { release(); } catch { /* Preserve the original pause error. */ }
        throw error;
      }
      return {
        // Retain media nodes and the existing playback clock across a failed
        // document commit, rather than rebuilding/restarting their players.
        rollback() {
          for (const video of suspendedVideos) video.pause();
          objects = prior.objects;
          mode = prior.mode;
          sceneRevision = prior.sceneRevision; readRevision = prior.readRevision;
          selected = prior.selected;
          previews.clear();
          prior.previews.forEach(([id, preview]) => previews.set(id, preview));
          root.replaceChildren(...prior.nodes);
        },
        release,
      };
    },
    get stickerIdentity() { return `${documentEpoch}:${sceneRevision}:${selected}:${mode}:${playing}`; },
    async prepareSticker(payload, owner) {
      const raster = stickerRaster(payload);
      if (!raster || raster.owner !== owner || owner.width !== sceneWidth || owner.height !== sceneHeight
        || raster.x + raster.width > sceneWidth || raster.y + raster.height > sceneHeight
        || disposed || suspended || playing || drag || path || before) return null;
      const identity = this.stickerIdentity;
      const image = new Image();
      image.src = raster.src;
      await image.decode();
      if (image.naturalWidth !== raster.width || image.naturalHeight !== raster.height
        || identity !== this.stickerIdentity) return null;
      const token = Object.freeze({});
      preparedStickers.set(token, { raster, identity });
      return token;
    },
    insertPreparedSticker(token) {
      const prepared = preparedStickers.get(token);
      if (!prepared || prepared.identity !== this.stickerIdentity || disposed || playing || drag || path || before) return null;
      preparedStickers.delete(token);
      const { raster } = prepared;
      const prior = snapshot(), priorSelected = selected;
      add({ kind: 'image', src: raster.src, name: 'Sticker', x: raster.x, y: raster.y,
        width: raster.width, height: raster.height });
      return { before: prior, after: snapshot(), beforeSelected: priorSelected, afterSelected: selected };
    },
    // Text, movies and whatever has more than one frame can be made into
    // stickers; a sticker already is one (0x32858).
    get stickerObject() {
      const object = current();
      return object && !disposed && !playing
        && (object.kind === 'text' ? Boolean(object.text.trim()) : object.kind === 'video' || Boolean(object.animation)) ? object.id : null;
    },
    // The frame that is showing, as a sticker a little down and right of it.
    async makeSticker(shown) {
      const source = objects.find(object => object.id === this.stickerObject);
      if (!source || suspended || drag || path) return false;
      const media = nodeFor(source.id)?.firstChild;
      const natural = source.kind === 'image' ? (media instanceof HTMLCanvasElement ? media.width : media?.naturalWidth) || 0 : 0;
      const scale = Math.max(1, natural / source.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(source.width * scale); canvas.height = Math.round(source.height * scale);
      const context = canvas.getContext('2d');
      context.scale(canvas.width / source.width, canvas.height / source.height);
      context.translate(-parseFloat(nodeFor(source.id).style.left), -parseFloat(nodeFor(source.id).style.top));
      this.draw(context, null, [source.id]);
      const image = new Image(), epoch = documentEpoch;
      image.src = canvas.toDataURL('image/png');
      await image.decode();
      if (epoch !== documentEpoch || this.stickerObject !== source.id) return false;
      const inside = (at, size, page) => { const moved = at + stickerStep; return moved + Math.min(0, page - moved - size) + Math.max(0, -moved); };
      const prior = add({ kind: 'image', src: image.src, name: 'Sticker', width: source.width, height: source.height,
        x: inside(source.x, source.width, sceneWidth), y: inside(source.y, source.height, sceneHeight) });
      shown?.();
      changed(prior);
      return true;
    },
    selectSticker(id) {
      navigationRevision++;
      selected = objects.some(object => object.id === id) ? id : null;
      render();
    },
    addAsset(asset, point = { x: 360, y: 271 }) {
      const full = asset.group === 'frames';
      const { width, height } = placedSize(asset);
      const prior = add({
        kind: asset.mediaType === 'video' || /\.(mp4|webm|mov)$/i.test(asset.src) ? 'video' : 'image',
        src: asset.src, thumbnail: asset.thumbnail, animation: asset.animation, rightSrc: asset.rightSrc, name: asset.name,
        ...asset.rightAnimation && { rightAnimation: asset.rightAnimation },
        ...asset.box ?? { x: full ? 0 : point.x - width / 2, y: full ? 0 : point.y - height / 2, width, height },
      });
      changed(prior);
      // A new animation or movie shows itself once.
      if (asset.animation || current()?.kind === 'video') {
        previews.set(current().id, { once: true });
        render();
      }
    },
    addText(point, style) {
      const prior = add({ ...style, kind: 'text', x: point.x, y: point.y, width: 235, height: 100, text: '' });
      const editor = root.querySelector(`[data-object="${selected}"] .object-text`);
      if (editor) {
        editor.focus();
        before = prior; typingOwner = null;
      }
    },
    cancelTextStyleIntent() { styleRequest++; },
    captureTextStyleTarget(style) {
      const object = current(), epoch = documentEpoch, ownerMode = mode, identity = JSON.stringify(objects), request = styleRequest;
      const afterTyping = flushText() ?? navigationIdentity();
      syncRangeRevision();
      const token = Object.freeze({ request: ++styleRequest });
      if (request !== styleRequest - 1 || afterTyping !== navigationIdentity() || object !== current()
        || epoch !== documentEpoch || ownerMode !== mode || identity !== JSON.stringify(objects)) return token;
      styleIntents.set(token, { style: Object.freeze(structuredClone(style)), object, editor: editorFor(object?.id), epoch: documentEpoch,
        revision: navigationRevision, range: rangeRevision, scene: sceneRevision, mode, selected, playing, suspended,
        text: object && JSON.stringify(object) });
      return token;
    },
    validTextStyleTarget(token) {
      syncRangeRevision();
      const intent = styleIntents.get(token);
      return Boolean(intent && token.request === styleRequest && !disposed && !playing && !suspended
        && intent.range === rangeRevision && intent.epoch === documentEpoch && intent.revision === navigationRevision && intent.scene === sceneRevision
        && intent.mode === mode && intent.selected === selected && intent.playing === playing && intent.suspended === suspended
        && intent.object === current() && intent.editor === editorFor(current()?.id)
        && intent.text === (current() && JSON.stringify(current())));
    },
    commitTextStyle(token) {
      if (!this.validTextStyleTarget(token)) return false;
      // No focus, flush, render or user callbacks between validation and journal.
      const { object, style } = styleIntents.get(token);
      if (object?.kind === 'text') {
        const prior = snapshot(), range = textClipboard.target();
        styleText(object, style);
        styleRequest++;
        if (JSON.stringify(prior) !== JSON.stringify(objects)) {
          refillText(object);
          fitText(object);
          if (!isFresh(object)) changed(prior, range ? { before: range, after: range } : undefined);
        }
        notify();
      } else styleRequest++;
      return true;
    },
    // Every style a change would leave in the chosen box, for its fonts.
    textStylesWith: change => current()?.kind === 'text' ? textStylesOf(current()).map(style => ({ ...style, ...change })) : [],
    setTextStyle(style) {
      flushText();
      const object = current();
      if (object?.kind !== 'text') return;
      const prior = snapshot();
      navigationRevision++;
      styleText(object, style);
      if (JSON.stringify(prior) !== JSON.stringify(objects)) {
        if (editorFor(object.id)?.isContentEditable) refillText(object); else render();
        fitText(object);
        showFrame();
        if (!isFresh(object)) changed(prior);
      }
      notify();
    },
    edit(command) {
      flushText();
      const object = current();
      const prior = snapshot();
      navigationRevision++;
      if (command === 'paste' && clipboard) {
        const copy = structuredClone(clipboard);
        place(copy, { x: copy.x + 12, y: copy.y + 12, width: copy.width, height: copy.height });
        add(copy);
      } else if (object) {
        const index = objects.indexOf(object);
        // A cut movie is only removed; the Clipboard keeps what it had.
        if (command === 'copy' || command === 'cut' && object.kind !== 'video') clipboard = structuredClone(object);
        if (command === 'delete' || command === 'cut') {
          objects.splice(index, 1);
          selected = null;
        }
        const destination = { front: objects.length - 1, forward: index + 1, backward: index - 1, back: 0 }[command];
        if (destination !== undefined) {
          objects.splice(index, 1);
          objects.splice(clamp(destination, 0, objects.length), 0, object);
        }
      }
      if (JSON.stringify(prior) !== JSON.stringify(objects)) changed(prior);
      render();
    },
    nudge(x, y) {
      const object = current();
      if (!object) return;
      const prior = snapshot();
      navigationRevision++;
      place(object, { x: object.x + x, y: object.y + y, width: object.width, height: object.height });
      render();
      changed(prior);
    },
    chooseMode(next) {
      if (mode !== next) {
        dropFresh();
        flushText();
        mode = next; navigationRevision++;
        render();
      }
    },
    hasSelection: () => Boolean(current()),
    hasMovie: () => objects.some(object => object.kind === 'video'),
    selectedKind: () => current()?.kind ?? null,
    togglePreview() {
      const object = current();
      if (!object || (!object.animation && object.kind !== 'video')) return null;
      if (previews.has(object.id)) {
        const view = views.get(nodeFor(object.id));
        if (object.kind === 'video') object.time = view?.type === 'video' ? view.media.currentTime : object.time;
        else if (view?.film) object.still = frameAtTime(view.film, clock - view.from);
        previews.delete(object.id);
        touched();
      } else previews.set(object.id, {});
      render();
      return previews.has(object.id);
    },
    toggleLoop() {
      const object = current();
      if (!object?.path?.length) return null;
      const prior = snapshot();
      object.pathLoop = !object.pathLoop;
      changed(prior);
      showFrame();
      return object.pathLoop;
    },
    frameMovie(asset) {
      if (!asset.opening) return false;
      const movie = current()?.kind === 'video' ? current() : objects.findLast(object => object.kind === 'video');
      if (!movie) return false;
      const prior = snapshot();
      navigationRevision++;
      const width = asset.width || sceneWidth, height = asset.height || sceneHeight;
      const inside = frameOpening(movie) ?? { x: 0, y: 0, width: movie.width, height: movie.height };
      movie.frame = { src: asset.src, rightSrc: asset.rightSrc, animation: asset.animation, name: asset.name, width, height, opening: asset.opening };
      // The frame goes around the movie at its own size, wholly on the page.
      const { opening } = asset;
      place(movie, {
        x: clamp(movie.x + inside.x + inside.width / 2 - opening.x - opening.width / 2, 0, sceneWidth - width),
        y: clamp(movie.y + inside.y + inside.height / 2 - opening.y - opening.height / 2, 0, sceneHeight - height), width, height,
      });
      selected = movie.id;
      render();
      changed(prior);
      return true;
    },
    enlargeSelected() {
      const object = current();
      if (object?.kind !== 'video') return false;
      const prior = snapshot();
      navigationRevision++;
      place(object, { x: 0, y: 0, width: sceneWidth, height: sceneHeight });
      objects.splice(objects.indexOf(object), 1);
      objects.unshift(object);
      render();
      changed(prior);
      return true;
    },
    beginPath() {
      if (!current() || playing) return false;
      mode = 'path'; navigationRevision++;
      render();
      return true;
    },
    removePath() {
      const object = current();
      if (!object?.path) return false;
      const prior = snapshot();
      navigationRevision++;
      delete object.path; delete object.pathDuration; delete object.pathLoop;
      render();
      changed(prior);
      return true;
    },
    // The path is drawn by carrying the object along it, held where it was taken.
    pathStart(event) {
      const object = current(), point = coordinates(event, false);
      const slack = event.pointerType === 'mouse' ? 0 : 12;
      if (event.button !== 0 || path || mode !== 'path' || !object
        || point.x < object.x - slack || point.x > object.x + object.width + slack
        || point.y < object.y - slack || point.y > object.y + object.height + slack
        || !inputOwner.claim(event, surface)) return false;
      pathPointer = event.pointerId;
      pathTarget = object;
      pathStarted = event.timeStamp;
      const x = object.x + object.width / 2, y = object.y + object.height / 2;
      pathHold = { x: x - point.x, y: y - point.y };
      path = [{ x, y, t: 0 }];
      showFrame();
      return true;
    },
    pathMove(event) {
      if (!path || event.pointerId !== pathPointer) return false;
      if (current() !== pathTarget) { cancelPath(); return false; }
      const at = coordinates(event, false), last = path.at(-1), t = Math.max(last.t, event.timeStamp - pathStarted);
      const point = { x: clamp(at.x + pathHold.x, 0, sceneWidth), y: clamp(at.y + pathHold.y, 0, sceneHeight), t };
      if (Math.hypot(last.x - point.x, last.y - point.y) > 2) {
        // Resting on the way is part of the path too.
        if (t - last.t > 80) path.push({ ...last, t: t - 16 });
        path.push(point);
      }
      const { id, width, height } = pathTarget;
      live = { id, x: point.x - width / 2, y: point.y - height / 2 };
      const node = nodeFor(id);
      if (node) setBox(node, { ...live, width, height });
      showFrame();
      return true;
    },
    pathEnd(event) {
      if (!path || event.pointerId !== pathPointer) return false;
      const object = current();
      if (object !== pathTarget) { cancelPath(); return false; }
      const drawn = path;
      this.pathMove(event);
      const moved = drawn.some(point => Math.hypot(point.x - drawn[0].x, point.y - drawn[0].y) > 5);
      if (!moved) { cancelPath(); return false; }
      const prior = snapshot();
      object.path = drawn;
      object.pathDuration = clamp(drawn.at(-1).t, 650, 60000);
      cancelPath();
      changed(prior);
      return true;
    },
    cancelPath,
    setPlaying(next) {
      playing = next; navigationRevision++;
      previews.clear();
      cancelAnimationFrame(animation);
      animation = null;
      playedFrom = clock;
      render();
    },
    speechPayloads() {
      return objects.filter(item => item.kind === 'text' && item.text.trim())
        .sort((a, b) => a.y - b.y || a.x - b.x).map(object => ({ text: object.text, voiceURI: object.voice || '' }));
    },
    get textReadTarget() {
      const object = current();
      const identity = JSON.stringify(object?.kind === 'text' ? [object.id, object.text, object.voice || ''] : null);
      if (identity !== readIdentity) { readIdentity = identity; readRevision++; }
      return object?.kind === 'text' ? Object.freeze({ id: object.id, revision: readRevision, voiceURI: object.voice || '' }) : null;
    },
    async rightEyeImages() {
      const sources = objects.flatMap(object => [
        [object.id, object.rightSrc, object], [`frame:${object.id}`, object.frame?.rightSrc],
      ]).filter(([, url]) => url);
      const entries = await Promise.all(sources.map(async ([id, url, object]) => {
        if (object?.still && object.rightAnimation) {
          const film = await loadFilm(object.rightAnimation), still = film.canvas();
          await film.paint(still, Math.min(object.still, film.frames.length - 1));
          return [id, still];
        }
        const image = new Image();
        image.src = url;
        await image.decode();
        return [id, image];
      }));
      return new Map(entries);
    },
    assertFontsReady() { assertTextFontsReady(objects); },
    // Text; stickers and animations; or movies: the selected one, or them all.
    flattenable(group, which) {
      const kind = { text: 'text', stickers: 'image', movies: 'video' }[group];
      return objects.filter(object => object.kind === kind && (which === 'all' || object.id === selected)).map(object => object.id);
    },
    // Draws those objects and lets go of them. Returns the page as it was.
    flatten(ids, context) {
      flushText();
      const prior = snapshot();
      api.draw(context, null, ids);
      objects = objects.filter(object => !ids.includes(object.id));
      if (ids.includes(selected)) selected = null;
      navigationRevision++;
      render();
      return prior;
    },
    selectAllText() {
      const object = current();
      if (object?.kind !== 'text' || mode !== 'text') return false;
      return selectionAt(object.id, { anchor: 0, focus: object.text.length });
    },
    draw(context, rightEye = null, only = null) {
      assertTextFontsReady(objects);
      for (const node of root.children) {
        const saved = objects.find(item => item.id === node.dataset.object);
        if (only && !only.includes(saved?.id)) continue;
        const object = { ...saved, x: parseFloat(node.style.left), y: parseFloat(node.style.top) };
        if (object.kind === 'text') {
          context.save();
          if (object.runs) {
            drawRuns(context, object);
            context.restore();
            continue;
          }
          context.fillStyle = object.color;
          applyCanvasFont(context, `${object.italic ? 'italic' : 'normal'} ${object.bold ? 'bold' : 'normal'} ${object.size}px ${object.font}`, object);
          context.textBaseline = 'top';
          let y = object.y;
          for (const paragraph of object.text.split('\n')) {
            const lines = [''];
            for (const word of paragraph.split(' ')) {
              const last = lines.at(-1);
              const candidate = last ? `${last} ${word}` : word;
              if (last && context.measureText(candidate).width > object.width) lines.push(word);
              else lines[lines.length - 1] = candidate;
            }
            for (const line of lines) {
              const lineWidth = Math.min(context.measureText(line).width, object.width);
              const x = object.align === 'center' ? object.x + (object.width - lineWidth) / 2
                : object.align === 'right' ? object.x + object.width - lineWidth : object.x;
              context.fillText(line, x, y, object.width);
              if (object.underline) context.fillRect(x, y + object.size * 1.02, lineWidth, Math.max(1, object.size / 18));
              y += object.size * 1.16;
            }
          }
          context.restore();
          continue;
        }
        const media = rightEye?.get(object.id) ?? node.firstChild;
        const canvas = media instanceof HTMLCanvasElement;
        const width = canvas ? media.width : media.naturalWidth || media.videoWidth;
        const height = canvas ? media.height : media.naturalHeight || media.videoHeight;
        const opening = frameOpening(object);
        const box = opening ?? { x: 0, y: 0, width: object.width, height: object.height };
        if (width && height && (!(media instanceof HTMLVideoElement) || media.readyState >= 2)) {
          // Pictures and movies stretch with their box; one in a video frame fills its opening.
          const scale = Math.max(box.width / width, box.height / height);
          const w = opening ? width * scale : box.width;
          const h = opening ? height * scale : box.height;
          const x = object.x + box.x;
          const y = object.y + box.y;
          context.save();
          if (opening) {
            context.beginPath();
            context.rect(x, y, box.width, box.height);
            context.clip();
          }
          if (object.flipX || object.flipY) {
            context.translate(x + box.width / 2, y + box.height / 2);
            context.scale(object.flipX ? -1 : 1, object.flipY ? -1 : 1);
            context.translate(-x - box.width / 2, -y - box.height / 2);
          }
          context.drawImage(media, x + (box.width - w) / 2, y + (box.height - h) / 2, w, h);
          context.restore();
        }
        if (opening) {
          const frame = rightEye?.get(`frame:${object.id}`) || node.querySelector('.object-frame');
          if (frame?.naturalWidth) context.drawImage(frame, object.x, object.y, object.width, object.height);
        }
      }
    },
    get actionState() {
      const object = current();
      return { target: object?.id ?? null, cut: Boolean(object), copy: Boolean(object),
        paste: Boolean(clipboard), front: Boolean(object), back: Boolean(object),
        forward: Boolean(object), backward: Boolean(object),
        textStyle: object?.kind === 'text' ? (({ color, ...letters }) => ({ ...letters, align: object.align, voice: object.voice || '' }))(shownTextStyle(object)) : null };
    },
    destroy() {
      disposed = true; documentEpoch++; textClipboard.clear();
      finishInactive();
      listeners.abort();
      cancelAnimationFrame(animation);
    },
    snapshot,
    restore(state, { textTarget = null, textSelection = null, history = false } = {}) {
      before = null; beforeRange = null; typingOwner = null; nextStyle = null;
      if (!history) { documentEpoch++; textClipboard.clear(); }
      readRevision++;
      objects = structuredClone(state); navigationRevision++;
      styleRequest++;
      const generation = ++fontRestore;
      const faces = new Set(objects.filter(object => object.kind === 'text').flatMap(textStylesOf).map(style => resolveBundledFace(style)).filter(Boolean));
      for (const face of faces) ensureFace(face).catch(error => {
        // A restored face can be replaced without restoring the whole document.
        // Check each failed face against live references; retiring one must not
        // silence a different face, or another object still using the same face.
        if (!disposed && generation === fontRestore && objects.some(object => object.kind === 'text'
          && textStylesOf(object).some(style => resolveBundledFace(style)?.key === face.key))) {
          root.dispatchEvent(new CustomEvent('fontfailure', { detail: error.message }));
        }
      });
      previews.clear();
      const kept = selected;
      selected = objects.find(object => object.id === (textSelection?.objectId ?? textTarget) && object.kind === 'text')?.id
        // What was being moved or resized is still in hand after Undo.
        ?? (history && mode === 'grab' && objects.some(object => object.id === kept) ? kept : null);
      render();
      selectionAt(selected, textSelection);
      before = null; beforeRange = null; typingOwner = null;
    },
  };
  return api;
}
