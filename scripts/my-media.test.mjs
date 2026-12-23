import test from 'node:test'
import assert from 'node:assert/strict'
import { createMyMedia } from '../src/my-media.js'
import { recorderControls, timeLeft } from '../src/sound-recorder.js'

const shelf = (kept = new Map()) => ({ kept, read: async key => kept.get(key), write: async (key, value) => { kept.set(key, structuredClone(value)) }, remove: async key => { kept.delete(key) } })
const item = (id, group = 'sounds') => ({ id, group, name: id, src: `data:${id}` })

test('recordings and imports come back in order, and deleting one forgets its data', async () => {
  const documents = shelf(), first = createMyMedia({ documents })
  await first.ready
  first.add(item('a')); first.add(item('b', 'movies')); first.add(item('c'))
  assert.deepEqual(first.remove(first.get('sounds')[0]).map(entry => entry.id), ['c'])
  await first.settled()
  assert.equal(documents.kept.has('media:a'), false)
  const again = createMyMedia({ documents })
  again.add(item('early'))
  await again.ready
  assert.deepEqual(again.get('sounds').map(entry => entry.id), ['c', 'early'])
  assert.deepEqual(again.get('movies').map(entry => entry.id), ['b'])
  again.remove(again.get('movies')[0])
  assert.equal(again.get('movies'), undefined)
})

test('a full browser is reported and later additions still work', async () => {
  const documents = shelf(), errors = []
  const { write } = documents
  documents.write = async () => { throw new Error('full') }
  const media = createMyMedia({ documents, onError: error => errors.push(error.message) })
  media.add(item('a')); await media.settled()
  documents.write = write
  media.add(item('b')); await media.settled()
  assert.deepEqual(errors, ['full'])
  assert.equal(media.get('sounds').length, 2)
  assert.ok(documents.kept.has('media:b'))
})

test('the recorder offers what the original did at each step', () => {
  const on = state => Object.entries(recorderControls(state)).filter(([, enabled]) => enabled).map(([name]) => name).join(' ')
  assert.equal(on({ doing: null, clip: null, fresh: false }), 'record close')
  assert.equal(on({ doing: 'recording', clip: null, fresh: false }), 'record stop')
  assert.equal(on({ doing: null, clip: {}, fresh: true }), 'record stop play save close')
  assert.equal(on({ doing: 'playing', clip: {}, fresh: true }), 'stop play save')
  assert.equal(timeLeft(300), '5:00 min left')
  assert.equal(timeLeft(9), '0:09 min left')
})
