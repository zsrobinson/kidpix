import test from 'node:test';
import assert from 'node:assert/strict';
import { createSoundEngine } from '../src/sound-engine.js';

function setup({ decode = async () => ({}) } = {}) {
  const voices = [], loads = [];
  class Context {
    constructor() { this.state = 'suspended'; this.currentTime = 0; this.destination = {}; }
    resume() { this.state = 'running'; return Promise.resolve(); }
    decodeAudioData() { return decode(); }
    createGain() { return { gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect: next => next, disconnect() {} }; }
    createBufferSource() {
      const voice = { started: false, stopped: false, connect: next => next, disconnect() {}, start() { this.started = true; }, stop() { this.stopped = true; } };
      voices.push(voice);
      return voice;
    }
  }
  const target = new EventTarget();
  const engine = createSoundEngine({ Context, target, load: async url => { loads.push(url); return new ArrayBuffer(1); } });
  return { engine, target, voices, loads };
}
const settle = () => new Promise(resolve => setTimeout(resolve, 5));

test('a gesture unlocks sound and each file loads once', async () => {
  const { engine, target, voices, loads } = setup();
  engine.prepare('a.mp3');
  assert.equal(engine.state, 'closed');
  target.dispatchEvent(new Event('pointerdown'));
  assert.equal(engine.state, 'running');
  engine.play('a.mp3'); await settle();
  engine.play('a.mp3'); await settle();
  assert.deepEqual(loads, ['a.mp3']);
  assert.equal(voices.filter(voice => voice.started).length, 2);
});

test('stopping before the sound decodes keeps it silent', async () => {
  const { engine, voices } = setup();
  engine.play('a.mp3', { loop: true }).stop(); await settle();
  assert.equal(voices.length, 0);
});

test('a late one-shot is dropped but a held loop still starts', async () => {
  const { engine, voices } = setup({ decode: () => new Promise(resolve => setTimeout(resolve, 300, {})) });
  engine.play('once.mp3');
  const loop = engine.play('held.mp3', { loop: true });
  await new Promise(resolve => setTimeout(resolve, 350));
  assert.deepEqual(voices.map(voice => voice.loop), [true]);
  loop.stop();
  assert.equal(voices[0].stopped, true);
});

test('a missing file stays silent and is retried', async () => {
  let calls = 0;
  const engine = createSoundEngine({ Context: class { state = 'running'; }, load: async () => { calls++; throw new Error('404'); } });
  engine.play('x.mp3'); await settle();
  engine.play('x.mp3'); await settle();
  assert.equal(calls, 2);
});
