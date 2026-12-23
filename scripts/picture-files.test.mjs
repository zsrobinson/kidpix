import test from 'node:test';
import assert from 'node:assert/strict';
import { bmpBytes, pdfBytes, tiffBytes } from '../src/picture-files.js';

// Two rows of three: red green blue, then white black grey.
const pixels = Uint8ClampedArray.from([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255, 0, 0, 0, 255, 128, 128, 128, 255]);
test('a BMP keeps its rows from the bottom up, padded to four bytes', () => {
  const bytes = bmpBytes(pixels, 3, 2);
  assert.equal(bytes.length, 54 + 24);
  assert.deepEqual([...bytes.subarray(54, 66)], [255, 255, 255, 0, 0, 0, 128, 128, 128, 0, 0, 0]);
  assert.deepEqual([...bytes.subarray(66, 78)], [0, 0, 255, 0, 255, 0, 255, 0, 0, 0, 0, 0]);
});
test('a TIFF points at plain rows of color', () => {
  const bytes = tiffBytes(pixels, 3, 2), view = new DataView(bytes.buffer), tags = new Map();
  for (let i = 0, at = view.getUint32(4, true) + 2; i < 11; i++, at += 12) tags.set(view.getUint16(at, true), view.getUint32(at + 8, true));
  assert.deepEqual([tags.get(256), tags.get(257), tags.get(279)], [3, 2, 18]);
  assert.deepEqual([...bytes.subarray(tags.get(273), tags.get(273) + 9)], [255, 0, 0, 0, 255, 0, 0, 0, 255]);
  assert.equal(view.getUint16(tags.get(258), true), 8);
});
test("a PDF's table finds each of its parts", () => {
  const text = Buffer.from(pdfBytes(Uint8Array.from([255, 216, 255, 217]), 720, 542)).toString('latin1');
  const table = Number(text.match(/startxref\n(\d+)/)[1]);
  assert.equal(text.slice(table, table + 4), 'xref');
  const places = [...text.slice(table).matchAll(/^(\d{10}) 00000 n /gm)].map(match => Number(match[1]));
  places.forEach((place, index) => assert.ok(text.slice(place).startsWith(`${index + 1} 0 obj`)));
  assert.equal(places.length, 5);
});
