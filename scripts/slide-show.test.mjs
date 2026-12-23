import assert from 'node:assert/strict';
import test from 'node:test';
import { createSlideShow, readSlideShow, advanceLabel, slideDefaults } from '../src/slide-show.js';
import { transitionStep, transitionCount } from '../src/slide-transitions.js';

const picture = title => ({ preview: title, picture: { title } });
const titles = show => show.slides.map(slot => slot?.picture?.title ?? null);

test('slides keep their gaps, options and order through moves and undo', () => {
  const show = createSlideShow();
  show.append(picture('a')); show.append(picture('b')); show.load(5, picture('f'));
  assert.deepEqual(titles(show), ['a', 'b', null, null, null, 'f']);
  show.append(picture('g'));
  assert.equal(show.selected, 6);
  show.setOptions(1, { advance: 'click' });
  show.move(1, 0);
  assert.deepEqual(titles(show).slice(0, 2), ['b', 'a']);
  assert.equal(show.slot(0).advance, 'click');
  assert.equal(show.selected, 0);
  assert.equal(show.move(0, 1), false);
  show.undo();
  assert.deepEqual(titles(show).slice(0, 2), ['a', 'b']);
  show.redo();
  assert.deepEqual(titles(show).slice(0, 2), ['b', 'a']);
  show.deleteBlanks();
  assert.deepEqual(titles(show), ['b', 'a', 'f', 'g']);
});

test('trash empties a slide first, then closes the gap', () => {
  const show = createSlideShow();
  for (const title of 'abc') show.append(picture(title));
  show.select(1); show.remove();
  assert.deepEqual(titles(show), ['a', null, 'c']);
  show.remove();
  assert.deepEqual(titles(show), ['a', 'c']);
  show.select(9);
  assert.equal(show.remove(), false);
});

test('cut and paste replaces, and copies do not share an identity', () => {
  const show = createSlideShow();
  for (const title of 'ab') show.append(picture(title));
  show.select(0); show.copy(); show.select(1); show.paste();
  assert.deepEqual(titles(show), ['a', 'a']);
  assert.notEqual(show.slot(0).id, show.slot(1).id);
  show.cut();
  assert.deepEqual(titles(show), ['a']);
});

test('options can apply to one slide or every loaded slide', () => {
  const show = createSlideShow();
  for (const title of 'ab') show.append(picture(title));
  show.setOptions(3, { seconds: 2 });
  assert.deepEqual(show.slides.map(slot => slot?.seconds), [7, 7, undefined, 2]);
  show.setOptions(0, { seconds: 1.5 }, true);
  assert.deepEqual(show.slides.map(slot => slot?.seconds), [1.5, 1.5, undefined, 2]);
  assert.equal(advanceLabel(show.slot(0)), '1.5 Seconds');
  assert.equal(advanceLabel({ advance: 'click' }), 'Mouse Click');
});

test('older shows open with their own timing', () => {
  const show = readSlideShow({ slides: [picture('a')], transitions: true });
  assert.deepEqual([show.slides[0].seconds, show.slides[0].transition], [3, 4]);
  assert.equal(readSlideShow({ slides: [picture('a')] }).slides[0].transition, 30);
  assert.equal(readSlideShow({ slides: [{ ...slideDefaults, ...picture('a') }], background: 2 }).slides[0].seconds, 7);
});

test('scrolling and selection stay in range', () => {
  const show = createSlideShow();
  show.scroll(-1); assert.equal(show.top, 0);
  show.select(17); assert.equal(show.top, 2);
  show.scroll(1000); assert.equal(show.top, 97);
  show.select(-4); assert.deepEqual([show.selected, show.top], [0, 0]);
});

test('every transition starts hidden and finishes on the new picture', () => {
  for (let id = 0; id < transitionCount; id++) {
    const start = transitionStep(id, 0, 720, 542), middle = transitionStep(id, .5, 720, 542);
    assert.ok(Object.keys(start).length, `transition ${id} has a start`);
    assert.notDeepEqual(start, middle, `transition ${id} moves`);
    assert.doesNotMatch(JSON.stringify(middle), /NaN|undefined/);
    assert.deepEqual(transitionStep(id, 1, 720, 542), {});
  }
});
