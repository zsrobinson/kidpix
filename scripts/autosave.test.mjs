import test from 'node:test';
import assert from 'node:assert/strict';
import { createAutosave } from '../src/autosave.js';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function setup(options = {}) {
  const writes = [];
  let value = 0;
  const autosave = createAutosave({
    delay: 10, capture: { picture: () => ++value, slides: () => 'slides' },
    documents: { write: async (key, saved) => { writes.push([key, saved]); }, read: async () => { throw new Error('closed'); } }, ...options,
  });
  return { autosave, writes };
}

test('several changes make one save', async () => {
  const { autosave, writes } = setup();
  autosave.touch('picture'); autosave.touch('picture'); await wait(40);
  assert.deepEqual(writes, [['picture', 1]]);
});

test('nothing is captured during a stroke unless the page is going away', async () => {
  const { autosave, writes } = setup({ busy: () => true });
  autosave.touch('picture'); await wait(40);
  assert.deepEqual(writes, []);
  await autosave.flush({ force: true });
  assert.deepEqual(writes, [['picture', 1]]);
});

test('a failed write is reported and later saves still work', async () => {
  const errors = [], writes = [];
  let fail = true;
  const { autosave } = setup({ onError: error => errors.push(error.message), documents: { write: async key => { if (fail) throw new Error('full'); writes.push(key); } } });
  autosave.touch('picture'); await autosave.flush(); fail = false;
  autosave.touch('slides'); await autosave.flush();
  assert.deepEqual([errors, writes], [['full'], ['slides']]);
});

test('unreadable storage opens as nothing saved', async () => {
  assert.equal(await setup().autosave.read('picture'), null);
});
