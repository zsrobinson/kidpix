// The Record Video dialog: its layout, countdown, clock and wording follow the
// one built into the Windows program (videocapture/recorddialog).
import { openPanel } from './native-dialogs.js';
import { original } from './library.js';
import { readData } from './recording.js';

const make = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
export const recordingClock = ms => {
  const total = Math.floor(ms / 1000), two = value => String(value).padStart(2, '0');
  return [total / 3600, total / 60 % 60, total % 60].map(value => two(Math.floor(value))).join(':');
};

function circle(label, up, down) {
  const button = make('button', 'video-button');
  button.type = 'button';
  button.title = label;
  button.setAttribute('aria-label', label);
  button.disabled = true;
  for (const [name, art] of [['up', up], ['down', down]]) button.style.setProperty(`--${name}`, `url("${new URL(original(`ui/packs/video-${art}.png`), document.baseURI).href}")`);
  return button;
}

export async function askVideo({ devices = globalThis.navigator?.mediaDevices, second = 1000 } = {}) {
  let stream = null, machine = null, movie = null, address = null, timer = null, state = 'waiting', shut = false, ask = 0;
  const view = make('div', 'video-view'), live = make('video'), film = make('video'), oval = make('span', 'video-guideline'), note = make('p', 'video-note');
  live.muted = live.autoplay = live.playsInline = film.playsInline = true;
  film.hidden = true;
  note.setAttribute('role', 'status');
  view.append(live, film, oval, note);
  const record = circle('Record', 'record', 'recording'), play = circle('Play', 'play', 'stop');
  const time = make('output', 'video-time', '00:00:00'), count = make('span', 'video-count');
  count.hidden = true;
  count.append(...['3', '2', '1'].map(value => make('b', '', value)));
  const bar = make('div', 'video-bar');
  bar.append(count, record, play, time);
  const pick = (label, kind) => {
    const row = make('label', 'video-source', label), select = make('select');
    select.disabled = true;
    select.dataset.kind = kind;
    select.addEventListener('change', () => { void connect(); });
    row.append(select);
    return [row, select];
  };
  const [videoRow, cameras] = pick('Video Source:', 'videoinput'), [audioRow, microphones] = pick('Audio Source:', 'audioinput');
  const guide = make('label', 'video-guide'), check = make('input');
  check.type = 'checkbox';
  check.checked = true;
  guide.append(check, 'Show costume frame guideline');
  check.addEventListener('change', () => sync());
  const words = make('p', 'video-words', 'To stop recording a video, click the Record button again. Your previously recorded video will be lost if you start recording a new one. Clicking the Cancel button will erase your recorded video.');

  let ui;
  function sync() {
    if (shut) return;
    const recording = state === 'recording', busy = state === 'counting' || state === 'waiting' || state === 'finishing';
    record.disabled = busy || state === 'playing';
    record.setAttribute('aria-pressed', String(recording));
    record.title = recording ? 'Stop recording' : 'Record';
    play.disabled = !movie || busy || recording;
    play.setAttribute('aria-pressed', String(state === 'playing'));
    film.hidden = !movie || busy || recording;
    oval.hidden = !check.checked || !stream || !film.hidden;
    count.hidden = state !== 'counting';
    time.hidden = state === 'counting';
    for (const select of [cameras, microphones]) select.disabled = busy || recording || state === 'playing' || select.options.length < 2;
    ui.actions.at(-1).disabled = !movie || busy || recording;
  }
  const release = () => { stream?.getTracks().forEach(track => track.stop()); stream = null; };
  async function connect() {
    const mine = ++ask;
    state = 'waiting';
    note.textContent = 'Waiting for the camera…';
    sync();
    release();
    try {
      const choice = select => select.value ? { deviceId: { exact: select.value } } : {};
      const seen = await devices.getUserMedia({ video: { width: { ideal: 720 }, height: { ideal: 542 }, ...choice(cameras) }, audio: microphones.value ? choice(microphones) : true });
      if (shut || mine !== ask) { seen.getTracks().forEach(track => track.stop()); return; }
      stream = seen;
      live.srcObject = seen;
      note.textContent = '';
      state = 'ready';
      const all = await devices.enumerateDevices?.() ?? [];
      if (shut || mine !== ask) return;
      const used = seen.getTracks().map(track => track.getSettings?.().deviceId);
      for (const select of [cameras, microphones]) {
        const found = all.filter(device => device.kind === select.dataset.kind && device.deviceId);
        select.replaceChildren(...found.map((device, index) => new Option(device.label || `${select === cameras ? 'Camera' : 'Microphone'} ${index + 1}`, device.deviceId, false, used.includes(device.deviceId))));
      }
    } catch {
      if (shut || mine !== ask) return;
      if (state !== 'ready') {
        state = 'none';
        note.textContent = 'Kid Pix cannot use a camera. Make sure your computer has one and that this page is allowed to use it, and then try again.';
      }
    }
    sync();
    if (state === 'none') record.disabled = true;
  }
  function begin() {
    state = 'counting';
    let left = 3;
    const step = () => {
      for (const [index, number] of [...count.children].entries()) number.classList.toggle('now', 3 - index === left);
      if (left-- > 0) { timer = setTimeout(step, second); return; }
      start();
    };
    step();
    sync();
  }
  function forget() {
    film.pause();
    if (address) URL.revokeObjectURL(address);
    address = movie = null;
  }
  function start() {
    const chunks = [];
    let poster = null;
    forget();
    try { machine = new MediaRecorder(stream); machine.start(500); } catch { state = 'ready'; note.textContent = 'This browser could not start recording.'; sync(); return; }
    const own = machine, began = performance.now();
    own.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    own.onstop = own.onerror = async () => {
      clearInterval(timer);
      if (shut) return;
      const type = (own.mimeType || chunks[0]?.type || '').split(';')[0], blob = new Blob(chunks, { type });
      if (blob.size) {
        const fit = Math.min(320 / (live.videoWidth || 320), 240 / (live.videoHeight || 240));
        movie = { blob, thumbnail: poster, width: Math.round((live.videoWidth || 320) * fit), height: Math.round((live.videoHeight || 240) * fit) };
        address = URL.createObjectURL(blob);
        film.src = address;
      }
      state = 'ready';
      sync();
    };
    state = 'recording';
    const tick = () => {
      time.textContent = recordingClock(performance.now() - began);
      if (!poster && live.videoWidth && performance.now() - began > 300) {
        const canvas = make('canvas'), scale = Math.min(1, 240 / live.videoWidth);
        canvas.width = live.videoWidth * scale;
        canvas.height = live.videoHeight * scale;
        canvas.getContext('2d').drawImage(live, 0, 0, canvas.width, canvas.height);
        poster = canvas.toDataURL('image/jpeg', .8);
      }
    };
    tick();
    timer = setInterval(tick, 100);
    sync();
  }
  function stop() {
    if (state !== 'recording') return;
    state = 'finishing';
    machine.stop();
    sync();
  }
  record.addEventListener('click', () => { if (state === 'recording') stop(); else if (state === 'ready') begin(); });
  const ended = () => { if (state === 'playing') { state = 'ready'; sync(); } };
  play.addEventListener('click', () => {
    if (state === 'playing') { film.pause(); film.currentTime = 0; ended(); return; }
    state = 'playing';
    film.currentTime = 0;
    film.play().catch(ended);
    sync();
  });
  film.addEventListener('ended', ended);

  const answer = await openPanel({
    heading: 'Record Video', width: 520, height: 640,
    content(shell) {
      ui = shell;
      const content = make('div', 'video-content');
      content.append(view, bar, videoRow, audioRow, guide, words);
      // Space stops a recording wherever the focus is.
      const space = event => {
        if (event.key !== ' ' || state !== 'recording') return;
        event.preventDefault();
        event.stopPropagation();
        if (event.type === 'keyup') stop();
      };
      for (const type of ['keydown', 'keyup']) {
        window.addEventListener(type, space, { capture: true });
        shell.cleanup.push(() => window.removeEventListener(type, space, { capture: true }));
      }
      shell.onReady = () => { void connect(); };
      return content;
    },
    actions: [['Cancel', null, { cancel: true }], ['Add to Picture', () => movie]],
  });
  shut = true;
  clearTimeout(timer);
  clearInterval(timer);
  if (machine?.state === 'recording') machine.stop();
  release();
  live.srcObject = null;
  forget();
  if (!answer) return null;
  const { blob, ...size } = answer;
  return { name: 'Video Narration', src: await readData(blob), group: 'movies', mediaType: 'video', ...size };
}
