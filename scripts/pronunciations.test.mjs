import assert from 'node:assert/strict'
import test from 'node:test'
import { createPronunciations } from '../src/pronunciations.js'

test('taught words are said the new way, whole words only, and remembered', () => {
  const kept = new Map()
  const storage = () => ({ getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) })
  const words = createPronunciations({ storage })
  words.teach('Philip', 'Filip')
  words.teach('St. John', 'Sinjin')
  assert.equal(words.apply('PHILIP met Philippa and St. John.'), 'Filip met Philippa and Sinjin.')
  assert.equal(createPronunciations({ storage }).apply('philip'), 'Filip')
  words.teach('philip', '')
  assert.equal(words.apply('Philip'), 'Philip')
})
