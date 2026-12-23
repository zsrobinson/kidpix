import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createSpeller, LEARNED_KEY, wordsIn } from '../src/spelling.js';

const file = name => readFile(new URL(`../node_modules/dictionary-en/index.${name}`, import.meta.url), 'utf8');
const [aff, dic] = await Promise.all([file('aff'), file('dic')]);
const store = () => { const kept = new Map(); return { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) }; };

test('words part at everything but letters, digits, _ and apostrophes', () => {
  assert.deepEqual(wordsIn("My 'dog' don’t-go, 42 a cat_1!"), [
    { start: 0, end: 2, word: 'My' }, { start: 4, end: 7, word: 'dog' }, { start: 9, end: 14, word: 'don’t' }, { start: 15, end: 17, word: 'go' }, { start: 24, end: 29, word: 'cat_1' },
  ]);
});
test("a child's spelling finds the word that was meant", async () => {
  const speller = await createSpeller({ aff, dic, storage: store });
  for (const [typed, meant] of Object.entries({ hte: 'the', wuz: 'was', becuase: 'because', frend: 'friend', elefant: 'elephant', dinosor: 'dinosaur', pikture: 'picture',
    rainbo: 'rainbow', beutiful: 'beautiful', dont: "don't", Hapy: 'Happy', BIRTHDY: 'BIRTHDAY', skool: 'school', thay: 'they', sed: 'said', favrit: 'favorite', munky: 'monkey', horce: 'horse' })) {
    assert.equal(speller.correct(typed), false, typed);
    assert.ok(speller.suggest(typed).slice(0, 5).includes(meant), `${typed}: ${speller.suggest(typed)}`);
  }
  for (const word of ['Hello', 'don’t', 'KidPix']) assert.equal(speller.correct(word), true, word);
});
test('rude words are never offered', async () => {
  const speller = await createSpeller({ aff, dic, storage: store });
  for (const typed of ['shti', 'fuk', 'bich', 'asss', 'cok', 'sexx', 'nakd', 'damm'])
    for (const word of speller.suggest(typed)) assert.doesNotMatch(word, /^(shit|fuck|bitch|ass(es)?$|cocks?$|sex|naked|damn)/i, typed);
});
test('learned words stay learned', async () => {
  const storage = store();
  const first = await createSpeller({ aff, dic, storage: () => storage });
  assert.equal(first.correct('Zorbly'), false);
  first.learn('Zorbly');
  assert.equal(first.correct('Zorbly'), true);
  assert.deepEqual(JSON.parse(storage.getItem(LEARNED_KEY)), ['Zorbly']);
  assert.equal((await createSpeller({ aff, dic, storage: () => storage })).correct('Zorbly'), true);
});
