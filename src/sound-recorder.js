// The Sound Recording tray: the yellow panel that opens over the Sounds tray
// (scripts and rules from Tp.MHK table 678 and the sound tray's own code).
import { createActor, createPackButton, loadPack } from './native-pack.js';
import { readData } from './recording.js';

export const LONGEST = 300;
const PANEL = 18043, WIGGLE = 18376;
// Of the script that redraws the whole tray, the parts that differ.
const panelParts = new Set([738, 618, 442]);

export const timeLeft = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} min left`;

// Which buttons answer: Stop and Play once there is a sound, Save while it is
// new, and the tray cannot close in the middle of either.
export const recorderControls = ({ doing, clip, fresh }) => ({
  record: doing !== 'playing', stop: doing === 'recording' || Boolean(clip), play: doing !== 'recording' && Boolean(clip),
  save: doing !== 'recording' && fresh, close: !doing,
});

export function createSoundRecorder({ layer, askName, askKeep, onSave, onChange, onError, media = globalThis.navigator?.mediaDevices, clock = () => performance.now() }) {
  let doing = null, clip = null, fresh = false, open = false, view = null;
  let stream = null, tape = null, stopping = null, timer = null, player = null, take = 0;

  async function build() {
    const pack = await loadPack('recorder');
    const back = createActor(pack, [PANEL], { layer });
    const parts = pack.parts(PANEL).filter(([id]) => panelParts.has(id));
    pack.draw(back.element.getContext('2d'), parts, -back.rect[0], -back.rect[1]);
    const wiggle = createActor(pack, [WIGGLE], { layer });
    const time = document.createElement('output');
    time.className = 'recorder-time';
    time.setAttribute('aria-label', 'Recording time remaining');
    layer.append(time);
    const add = (label, states, hover, action) => createPackButton(pack, { states, hover }, { layer, label, action });
    return { wiggle, time, buttons: {
      record: add('Record', [18265, 18266, 18266, 0], 18267, 'recorder:record'),
      stop: add('Stop', [18262, 18263, 18263, 0], 18264, 'recorder:stop'),
      play: add('Play', [18268, 18269, 18269, 0], 18270, 'recorder:play'),
      save: add('Save', [18271, 18272, 0, 0], 18273, 'recorder:save'),
      close: add('Close Sound Recording tray', [18251, 18252, 0, 0], 18253, 'recorder:close'),
    } };
  }
  function show() {
    layer.hidden = !open;
    if (!view) return;
    const can = recorderControls({ doing, clip, fresh });
    for (const [name, button] of Object.entries(view.buttons)) button.disabled = !can[name];
    view.buttons.record.on = doing === 'recording';
    view.buttons.play.on = doing === 'playing';
    if (doing && !view.wiggle.playing) view.wiggle.play(WIGGLE, { loop: true });
    else if (!doing) view.wiggle.clear();
    if (doing !== 'recording') view.time.textContent = '';
  }
  function hush() {
    clearInterval(timer);
    timer = null;
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
  }
  async function record() {
    if (doing) return;
    const mine = ++take;
    doing = 'recording';
    show();
    try {
      if (!media?.getUserMedia || !globalThis.MediaRecorder) throw new Error('unsupported');
      const heard = await media.getUserMedia({ audio: true });
      if (mine !== take) { heard.getTracks().forEach(track => track.stop()); return; }
      stream = heard;
      const chunks = [];
      const machine = new MediaRecorder(stream);
      machine.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      const done = new Promise(resolve => { machine.onstop = machine.onerror = resolve; }).then(async () => {
        const type = (machine.mimeType || chunks[0]?.type || '').split(';')[0];
        const blob = new Blob(chunks, { type });
        return blob.size ? readData(blob) : null;
      });
      machine.start(500);
      tape = { machine, done };
      const began = clock();
      const count = () => {
        const left = Math.max(0, LONGEST - Math.floor((clock() - began) / 1000));
        if (view) view.time.textContent = timeLeft(left);
        if (!left) stop();
      };
      count();
      timer = setInterval(count, 200);
    } catch {
      if (mine !== take) return;
      take++;
      hush();
      doing = null;
      show();
      onError();
    }
  }
  async function stop() {
    if (doing === 'playing') {
      player.pause();
      player = null;
      doing = null;
      show();
      return;
    }
    if (doing !== 'recording') return;
    // A second Stop waits for the first one's sound.
    stopping ??= (async () => {
      take++;
      if (tape) {
        if (tape.machine.state !== 'inactive') tape.machine.stop();
        const src = await tape.done.catch(() => null);
        if (src) { clip = { src }; fresh = true; }
      }
      tape = null;
      hush();
      doing = null;
      show();
    })().finally(() => { stopping = null; });
    await stopping;
  }
  function play() {
    if (!clip || doing) return;
    const audio = player = new Audio(clip.src);
    const ended = () => { if (player === audio) { player = null; doing = null; show(); } };
    audio.onended = audio.onerror = ended;
    audio.play().catch(ended);
    doing = 'playing';
    show();
  }
  function shut() {
    open = false;
    clip = null;
    fresh = false;
    show();
    onChange();
  }
  async function save() {
    if (!fresh) return false;
    if (doing) await stop();
    const name = await askName();
    if (!name) return false;
    const { src } = clip;
    fresh = false;
    shut();
    onSave({ name, src });
    return true;
  }
  // Leaves the tray, asking first about a sound that would be lost.
  async function close() {
    if (!open) return true;
    if (doing) await stop();
    if (fresh) {
      const answer = await askKeep();
      if (answer === 'save') return save();
      if (answer !== 'discard') return false;
    }
    if (open) shut();
    return true;
  }
  return {
    get open() { return open; },
    get busy() { return open && (Boolean(doing) || fresh); },
    async start() {
      if (open) return;
      open = true;
      show();
      onChange();
      try { view ??= await build(); } catch { shut(); return; }
      show();
    },
    close,
    press: name => ({ record, stop, play, save, close })[name]?.(),
  };
}
