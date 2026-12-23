import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutRuns, replaceText, restyle, runsBetween, styleAt, styleRuns, textChange } from '../../src/text-runs.js';

const box = (text, extra = {}) => ({ kind: 'text', text, font: 'Arial', size: 10, color: '#000', bold: false, italic: false, underline: false, width: 100, ...extra });
const shape = object => styleRuns(object).map(run => [object.text.slice(run.start, run.end), run.bold ? 'bold' : '', run.size]);

test('a style goes on the chosen letters only, and a box of one style keeps no runs', () => {
  const object = box('red blue');
  restyle(object, { bold: true }, 4, 8);
  assert.deepEqual(shape(object), [['red ', '', 10], ['blue', 'bold', 10]]);
  restyle(object, { size: 20 }, 2, 6);
  assert.deepEqual(shape(object), [['re', '', 10], ['d ', '', 20], ['bl', 'bold', 20], ['ue', 'bold', 10]]);
  restyle(object, { size: 10, bold: true });
  assert.equal('runs' in object, false);
  assert.equal(object.bold, true);
});

test('letters typed take after the one before; pasted ones keep their own style', () => {
  const object = box('abcd');
  restyle(object, { bold: true }, 2, 4);
  replaceText(object, 2, 2, 'X');
  assert.deepEqual(shape(object), [['abX', '', 10], ['cd', 'bold', 10]]);
  replaceText(object, 5, 5, 'Y');
  assert.deepEqual(shape(object), [['abX', '', 10], ['cdY', 'bold', 10]]);
  const copied = runsBetween(object, 2, 4);
  assert.deepEqual(copied.map(run => [run.length, run.bold]), [[1, false], [1, true]]);
  replaceText(object, 0, 0, 'Xc', copied);
  assert.deepEqual(shape(object), [['X', '', 10], ['c', 'bold', 10], ['abX', '', 10], ['cdY', 'bold', 10]]);
  replaceText(object, 0, object.text.length, '');
  assert.equal('runs' in object, false);
  assert.equal(styleAt(object, 0).size, 10);
});

test('a change is found from the text and the caret, even among repeated letters', () => {
  assert.deepEqual(textChange('aaa', 'aaaa', 2), { start: 1, end: 1, inserted: 'a' });
  assert.deepEqual(textChange('hello', 'heo', 2), { start: 2, end: 4, inserted: '' });
  assert.deepEqual(textChange('one two', 'one three', 9), { start: 5, end: 7, inserted: 'hree' });
  assert.deepEqual(textChange('teh cat', 'the cat', 7), { start: 1, end: 3, inserted: 'he' });
});

test('lines break at spaces, then inside words, and are as tall as their tallest letters', () => {
  const measure = (style, text) => ({ width: text.length * style.size, above: style.size, below: style.size / 4 });
  const object = box('aaa bbb cccccccccccc\n\nd');
  restyle(object, { size: 20 }, 4, 7);
  const lines = layoutRuns(object, measure);
  assert.deepEqual(lines.map(line => line.parts.map(part => part.text).join('|')), ['aaa |bbb', 'cccccccccc', 'cc', '', 'd']);
  assert.deepEqual(lines.map(line => line.height), [25, 12.5, 12.5, 12.5, 12.5]);
});
