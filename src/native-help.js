// Extended Help and help tags, with the original's balloons, words and recorded
// voice. Placement and timing follow the program: a message is spoken a second
// after its splat appears and repeats while the pointer stays; a tag needs
// three seconds of rest the first time and a third of a second after that.
import { loadPack, rectStyle } from './native-pack.js';
import { playUiAudio } from './ui-audio.js';
import { original } from './library.js';
import { splatFor, splatPlace, tagPlace } from './help-topics.js';

const TAG_DELAY = 3000, WARM_DELAY = 300, SPEECH_DELAY = 1000;

export function createNativeHelp({ studio, topicOf, onMode, loadFont = async () => {}, tagsOn = () => true, speakTagsAfter = () => 0,
  coachAfter = () => 0, coachTray = () => null,
  window = globalThis.window } = {}) {
  const document = studio.ownerDocument;
  const layer = document.createElement('div');
  layer.id = 'help-layer';
  layer.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  const words = document.createElement('p');
  layer.append(canvas, words);
  layer.hidden = true;
  studio.append(layer);
  const spoken = document.createElement('p');
  spoken.className = 'visually-hidden';
  spoken.setAttribute('role', 'status');
  studio.append(spoken);

  let active = false, pack = null, item = null, shown = null, direction = 10;
  let timer = null, warm = false, voice = null, pointer = [0, 0], swallow = null;

  const load = () => loadPack('help').then(ready => { pack = ready; Promise.resolve(loadFont()).catch(() => {}); return ready; });

  function point(event) {
    const box = studio.getBoundingClientRect();
    return [(event.clientX - box.left) * 1024 / box.width, (event.clientY - box.top) * 768 / box.height].map(Math.round);
  }
  function rectOf(element) {
    const box = studio.getBoundingClientRect(), own = element.getBoundingClientRect(), scale = 1024 / box.width;
    return [(own.left - box.left) * scale, (own.top - box.top) * scale, (own.right - box.left) * scale, (own.bottom - box.top) * scale];
  }
  function hush() {
    voice?.pause();
    voice = null;
  }
  function hide() {
    clearTimeout(timer);
    hush();
    shown = null;
    layer.hidden = true;
    spoken.textContent = '';
  }
  // The browser's own tooltip would sit on top of the original's.
  function label(element) {
    if (element.title) {
      if (!element.getAttribute('aria-label')) element.setAttribute('aria-label', element.title);
      element.dataset.tag = element.title;
      element.removeAttribute('title');
    }
    return element.dataset.tag ?? '';
  }
  function describe(element) {
    const topic = topicOf(element), named = label(element);
    return { message: topic && pack?.help[topic.message] || named, tag: topic && pack?.hints[topic.tag] || named,
      cue: topic ? pack?.speech[topic.message] : undefined };
  }
  function draw(parts, [x, y, w, h], text, box, kind) {
    canvas.width = w;
    canvas.height = h;
    canvas.style.cssText = rectStyle([x, y, w, h]);
    pack.draw(canvas.getContext('2d'), parts, -x, -y);
    words.textContent = text;
    words.className = kind;
    words.style.cssText = rectStyle(box);
    layer.hidden = false;
  }
  function say(cue, onEnd) {
    const audio = voice = new Audio(original(`ui/packs/help/${cue}.mp3`));
    audio.addEventListener('ended', () => { if (voice === audio) onEnd?.(); });
    playUiAudio(audio, { always: true });
  }
  function speak(cue) {
    if (cue !== undefined) timer = setTimeout(() => say(cue, () => { if (shown) speak(cue); }), SPEECH_DELAY);
  }
  function explain(element) {
    if (element === shown || !pack) return;
    hide();
    const { message, cue } = describe(element);
    if (!message) return;
    shown = element;
    const image = splatFor(message.length), plate = image + 10;
    const [, , , w, h] = pack.sprites[image], [, , , pw, ph] = pack.sprites[plate];
    const at = splatPlace(rectOf(element), [w, h], direction);
    direction = at.drip;
    const [, , , dw, dh] = pack.sprites[at.drip];
    const drip = [at.drip === 12 || at.drip === 13 ? at.x + w - dw : at.x, at.drip === 11 || at.drip === 13 ? at.y + h - dh : at.y];
    const px = at.x + Math.trunc((w - pw) / 2), py = at.y + Math.trunc((h - ph) / 2) - 5;
    draw([[at.drip, ...drip], [image, at.x, at.y], [plate, px, py]], [at.x, at.y, w, h], message, [px, py - 12, pw, ph + 12], 'message');
    spoken.textContent = message;
    speak(cue);
  }
  function tag(element) {
    if (active || !element.isConnected || !pack) return;
    const { tag: text, cue } = describe(element);
    if (!text) return;
    const { image, x, y, words: box } = tagPlace(text.length, rectOf(element), pointer);
    const [, , , w, h] = pack.sprites[image];
    shown = element;
    warm = true;
    draw([[image, x, y]], [x, y, w, h], text, box, 'tag');
    if (speakTagsAfter() && cue !== undefined) timer = setTimeout(say, speakTagsAfter() * 1000, cue);
  }
  function helpItem(target) {
    const element = target?.closest?.('button, select, input, [data-help]');
    return element && studio.contains(element) && !element.closest('#menu') ? element : null;
  }
  function rest(element) {
    if (element === item && !active) return;
    item = element;
    if (active) { if (element) explain(element); else hide(); return; }
    hide();
    if (!element) return;
    label(element);
    if (!tagsOn() || element.disabled) return;
    if (!pack) load().catch(() => {});
    timer = setTimeout(tag, warm ? WARM_DELAY : TAG_DELAY, element);
  }

  studio.addEventListener('pointerover', event => {
    const element = helpItem(event.target);
    if (element) label(element);
    if (event.pointerType === 'touch' || event.buttons && !active) return;
    pointer = point(event);
    rest(element);
  });
  studio.addEventListener('pointermove', event => { if (event.pointerType !== 'touch') pointer = point(event); }, { passive: true });
  studio.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') { item = null; hide(); } });

  // One click anywhere leaves Extended Help without reaching the program. A
  // finger cannot hover, so its first tap on something explains it instead.
  const block = event => { event.preventDefault(); event.stopImmediatePropagation(); };
  function press(event) {
    if (!active) { warm = false; item = null; hide(); return; }
    // A dialog that opened meanwhile takes its own clicks.
    if (event.target.closest?.('dialog')) { help.active = false; return; }
    block(event);
    swallow = event.pointerId;
    const element = event.pointerType === 'touch' ? helpItem(event.target) : null;
    if (element && element !== shown && !/^(slide-)?help$/.test(element.dataset.action ?? '')) explain(element);
    else help.active = false;
  }
  function after(event) {
    if (swallow === null) return;
    block(event);
    if (event.type === 'click') swallow = null;
    // A drag or a cancelled touch has no click to wait for.
    else if (event.type !== 'pointermove') setTimeout(() => { swallow = null; }, 400);
  }
  window.addEventListener('pointerdown', press, { capture: true });
  for (const type of ['pointerup', 'pointercancel', 'click', 'dblclick', 'contextmenu']) window.addEventListener(type, event => {
    if (event.type === 'click' && event.detail === 0) return;
    after(event);
  }, { capture: true });
  window.addEventListener('keydown', () => { if (!active) { warm = false; hide(); } }, { capture: true });

  // Coaching: with nothing touched for a while, ring each part of the tray in
  // turn while the voice explains it.
  let idle = null;
  function coach(step = 0) {
    const steps = pack?.coaching[coachTray()] ?? [];
    if (step >= steps.length || active) { hide(); wait(); return; }
    const [ring, x, y, cue] = steps[step];
    if (ring) {
      const [, , , w, h] = pack.sprites[ring];
      draw([[ring, x, y]], [x, y, w, h], '', [0, 0, 0, 0], 'coach');
    }
    timer = setTimeout(() => say(cue, () => { timer = setTimeout(coach, 700, step + 1); }), 500);
    coaching = true;
  }
  let coaching = false;
  function wait() {
    clearTimeout(idle);
    if (coaching) { coaching = false; hide(); }
    if (coachAfter()) idle = setTimeout(() => load().then(() => { if (!shown && !active) coach(); }).catch(() => {}), coachAfter() * 1000);
  }
  for (const type of ['pointermove', 'pointerdown', 'pointerup', 'keydown', 'wheel']) window.addEventListener(type, () => {
    if (coachAfter() || coaching) wait();
  }, { capture: true, passive: true });

  const help = {
    wait,
    layer, hide,
    get active() { return active; },
    set active(value) {
      if (value === active) return;
      active = value;
      item = null;
      hide();
      studio.classList.toggle('helping', active);
      if (active) load().then(() => { if (active && item) explain(item); }, () => { help.active = false; });
      onMode?.(active);
    },
  };
  return help;
}
