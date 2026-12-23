import test from 'node:test';
import assert from 'node:assert/strict';
import { hosePose } from '../src/firehose-hose.js';

test('each pose lasts one source tick and the last one holds', () => {
  const actor = { tickMs: 100, frames: Array(11).fill({}) };
  assert.deepEqual([-5, 0, 99, 100, 950, 1000, 5000].map(elapsed => hosePose(elapsed, actor)), [0, 0, 0, 1, 9, 10, 10]);
});
