// Plays a Slide Show over the whole window, on the show's background color.
// Two complete picture views take turns, so a transition moves the live old
// picture and the new one instead of flattened copies.
import { createActor, createPackButton, loadPack } from './native-pack.js';
import { soundEngine } from './sound-engine.js';
import { applyTransition, chosen, transitionStep, TRANSITION_MS } from './slide-transitions.js';
import { optionsOf } from './slide-show.js';

const WIDTH = 720, HEIGHT = 542;

export function createSlidePlayer({ root, createScene, prepare, speech, playTracks, stopTracks, background, wave, preferences, onStop, onError }) {
  root.innerHTML = `<div id="playback-picture">${['', ''].map(() => `<div class="slide-view">
      <img class="slide-base" alt=""><img class="slide-ink" alt=""><div class="slide-objects"></div><img class="slide-front" alt="">
    </div>`).join('')}</div>
    <div id="playback-controls" class="hidden"></div>`;
  const stage = root.querySelector('#playback-picture');
  const views = [...root.querySelectorAll('.slide-view')].map(element => ({
    element, scene: createScene(element.querySelector('.slide-objects'), element, () => {}),
    image(name, source) {
      const image = element.querySelector(`.slide-${name}`);
      image.hidden = !source;
      if (source) image.src = source; else image.removeAttribute('src');
      return source ? image.decode().catch(() => {}) : null;
    },
  }));
  const bar = root.querySelector('#playback-controls');
  let run = 0, deck = [], show = null, index = -1, front = 0;
  let timer = null, frame = null, tracks = [], cue = null, soundtrack = null;
  let waiting = null, hideTimer = null, moving = false, opener = null;

  function fit() {
    const scale = Math.min(root.clientWidth / WIDTH, root.clientHeight / HEIGHT);
    stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
    bar.style.scale = Math.min(root.clientWidth / 1024, root.clientHeight / 768);
  }
  new ResizeObserver(fit).observe(root);

  function hush(view) {
    clearTimeout(timer);
    for (const track of tracks) track.onended = null;
    stopTracks(tracks);
    tracks = [];
    speech.retire('SlideSpeech');
    view?.scene.setPlaying(false);
  }
  function clearView(view) {
    view.element.style.visibility = 'hidden';
    view.scene.setPlaying(false);
    view.scene.restore([]);
    for (const name of ['base', 'ink', 'front']) view.image(name, null);
  }
  function stop() {
    if (root.hidden) return;
    run++;
    cancelAnimationFrame(frame);
    clearTimeout(hideTimer);
    cue?.stop();
    soundtrack?.pause();
    soundtrack = null;
    hush();
    views.forEach(clearView);
    for (const view of views) applyTransition({}, view.element, view.element);
    waiting = null; index = -1; moving = false;
    root.hidden = true;
    opener?.focus?.({ preventScroll: true });
    onStop?.();
  }

  async function fill(view, slot) {
    const ink = slot.picture.paint, mine = run;
    await prepare(slot.picture);
    if (mine !== run) return;
    await Promise.all([view.image('base', ink?.background || (!ink ? slot.preview : null)), view.image('ink', ink?.art), view.image('front', ink?.foreground)]);
    if (mine !== run) return;
    view.scene.restore(slot.picture.objects ?? []);
  }

  function transition(slot, to, from) {
    const { transition: effect, transitionSound } = optionsOf(slot);
    const sound = wave?.(chosen(transitionSound));
    cue?.stop();
    cue = sound ? soundEngine().play(sound, { volume: .65, always: true }) : null;
    const id = chosen(effect);
    to.element.style.visibility = '';
    if (id === 30 || matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
    const mine = run;
    moving = true;
    return new Promise(resolve => {
      let start = null;
      const draw = now => {
        if (mine !== run) return resolve();
        start ??= now;
        const progress = (now - start) / TRANSITION_MS;
        applyTransition(transitionStep(id, progress, WIDTH, HEIGHT), from.element, to.element);
        if (progress < 1) frame = requestAnimationFrame(draw); else resolve();
      };
      // The first step is in place before the new picture can be seen.
      applyTransition(transitionStep(id, 0, WIDTH, HEIGHT), from.element, to.element);
      frame = requestAnimationFrame(draw);
    });
  }

  async function showSlide(next) {
    const mine = run;
    const slot = deck[next];
    const from = views[front], to = views[1 - front];
    waiting = null;
    hush(from);
    to.element.style.visibility = 'hidden';
    try { await fill(to, slot); }
    catch (error) { if (mine === run) { stop(); onError?.(error); } return; }
    if (mine !== run) return;
    from.element.classList.remove('current');
    to.element.classList.add('current');
    front = 1 - front;
    index = next;
    await transition(slot, to, from);
    if (mine !== run) return;
    moving = false;
    applyTransition({}, from.element, to.element);
    clearView(from);
    begin(slot, to);
  }

  function begin(slot, view) {
    const options = optionsOf(slot);
    const settings = preferences();
    view.scene.setPlaying(true);
    let speaking = false;
    const after = seconds => { timer = setTimeout(() => step(1), seconds * 1000); };
    if (options.playSound && settings.slideSounds) tracks = playTracks(slot.picture.sound, slot.picture.narration);
    if (options.playText && settings.slideText) {
      speaking = speech.submit('SlideSpeech', view.scene.speechPayloads(), () => { if (!show.manual && options.advance === 'text') step(1); });
    }
    if (show.manual) { waiting = 'any'; return; }
    if (options.advance === 'seconds') after(options.seconds);
    else if (options.advance === 'click' || options.advance === 'key') waiting = options.advance;
    // Without anything to wait for, the picture still gets its usual time.
    else if (options.advance === 'text') { if (!speaking) after(settings.interval); }
    else if (!tracks.length) after(settings.interval);
    else {
      let left = tracks.length;
      for (const track of tracks) track.onended = track.onerror = () => { if (!--left) step(1); };
    }
  }

  function step(by) {
    if (root.hidden || moving) return;
    let next = index + by;
    if (next >= deck.length) { if (!show.loop) { stop(); return; } next = 0; }
    showSlide(Math.max(0, next));
  }

  function play(nextShow, { from = 0, preview = false } = {}) {
    stop();
    opener = document.activeElement;
    show = preview ? { ...nextShow, loop: false, manual: false, sound: null } : nextShow;
    deck = show.slides.filter(slot => slot?.picture);
    if (!deck.length) return false;
    run++;
    root.style.background = background(show);
    root.hidden = false;
    fit();
    views.forEach(clearView);
    front = 0; index = -1;
    if (show.sound?.src && preferences().slideSounds) {
      soundtrack = new Audio(show.sound.src);
      soundtrack.loop = true;
      soundtrack.play().catch(() => {});
    }
    root.focus({ preventScroll: true });
    showSlide(from);
    return true;
  }

  function reveal() {
    bar.classList.remove('hidden');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => bar.classList.add('hidden'), 2500);
  }
  loadPack('slide-controls').then(pack => {
    const layer = document.createElement('div');
    layer.className = 'playback-art';
    bar.append(layer);
    createActor(pack, [7000], { layer }).show(7000);
    const control = (command, label, action, onPress) => {
      const record = pack.buttons.find(entry => entry.command === command);
      createPackButton(pack, record, { layer, label, action, onPress });
    };
    control(3582, 'Previous Slide', 'playback-previous', () => step(-1));
    control(3578, 'Stop Slide Show', 'stop-slides', stop);
    control(3581, 'Next Slide', 'playback-next', () => step(1));
  }).catch(() => {
    bar.innerHTML = '<button type="button" class="pill" data-action="stop-slides">Stop</button>';
    bar.firstElementChild.addEventListener('click', stop);
  });

  let lastTap = { time: 0, x: 0, y: 0 };
  root.addEventListener('pointermove', event => { if (event.pointerType !== 'touch') reveal(); });
  root.addEventListener('click', event => {
    if (event.target.closest('button')) { reveal(); return; }
    const now = event.timeStamp;
    if (now - lastTap.time < 400 && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 30) { stop(); return; }
    lastTap = { time: now, x: event.clientX, y: event.clientY };
    if (event.pointerType !== 'mouse') reveal();
    if (waiting === 'click' || waiting === 'any' && event.pointerType !== 'mouse') step(1);
  });
  root.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); stop(); return; }
    if (['Shift', 'Control', 'Alt', 'Meta'].includes(event.key) || event.metaKey || event.ctrlKey) return;
    if (event.target.closest('button') && [' ', 'Enter'].includes(event.key)) return;
    event.preventDefault();
    if (waiting === 'key' || waiting === 'any') step(event.key === 'ArrowLeft' ? -1 : 1);
    else if (event.key === 'ArrowRight') step(1);
    else if (event.key === 'ArrowLeft') step(-1);
  });
  return { play, stop, step, get playing() { return !root.hidden; }, get index() { return index; } };
}
