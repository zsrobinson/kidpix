import assert from 'node:assert/strict';
import test from 'node:test';
import { helpTopic, splatFor, splatPlace, tagPlace } from '../src/help-topics.js';

test('controls find their message, by tray and tool where one button has several', () => {
  assert.deepEqual(helpTopic('tray:paint'), { message: 5, tag: 5 });
  assert.equal(helpTopic('size:8', { tray: 'draw' }).message, 53);
  assert.equal(helpTopic('size:8', { tray: 'eraser' }).message, 101);
  assert.equal(helpTopic('effect:3', { tray: 'bucket' }).message, 73);
  assert.equal(helpTopic('mode:true', { tray: 'paint', tool: 'spray' }).message, 139);
  assert.equal(helpTopic('style:rectangle', { tray: 'draw' }).message, 57);
  assert.equal(helpTopic('style:rectangle', { tray: 'grab', selection: true }).message, 98);
  assert.equal(helpTopic('import-sound', { tray: 'media', tab: 'movies' }).message, 219);
  assert.deepEqual(helpTopic('import-background', { tray: 'backgrounds' }), { message: 203, tag: 204 });
  assert.equal(helpTopic('menu-close'), null);
  assert.equal(helpTopic(undefined), null);
});

test('a splat grows with its message and opens where it fits, keeping its side', () => {
  assert.deepEqual([10, 44, 45, 84, 85, 144, 145, 214, 215].map(splatFor), [14, 14, 15, 15, 16, 16, 17, 17, 18]);
  const size = [300, 200];
  assert.deepEqual(splatPlace([0, 0, 40, 40], size), { drip: 10, x: 20, y: 20 });
  assert.deepEqual(splatPlace([0, 700, 40, 740], size), { drip: 11, x: 20, y: 520 });
  assert.deepEqual(splatPlace([980, 0, 1020, 40], size), { drip: 12, x: 700, y: 20 });
  assert.deepEqual(splatPlace([980, 700, 1020, 740], size), { drip: 13, x: 700, y: 520 });
  assert.equal(splatPlace([480, 300, 520, 340], size, 13).drip, 13);
});

test('a tag points at the pointer from the open side of the screen', () => {
  assert.deepEqual(tagPlace(4, [900, 150, 950, 200], [920, 170]), { image: 103, x: 815, y: 170, words: [829, 201, 95, 27] });
  assert.equal(tagPlace(20, [0, 600, 40, 640], [20, 620]).image, 106);
  assert.equal(tagPlace(80, [0, 0, 40, 40], [20, 20]).image, 117);
});
