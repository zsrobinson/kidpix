// "My Pictures" and "My Slide Shows": what the original kept in folders stays
// in this browser. A small index lists them without reading whole pictures.
import { makeId } from './id.js';

const indexKey = 'library';

export function createDocumentLibrary({ documents, now = () => Date.now() }) {
  let queue = Promise.resolve();
  const entries = async () => (await documents.read(indexKey)) ?? [];
  const inOrder = work => { const next = queue.then(work); queue = next.catch(() => {}); return next; };
  return {
    list: async kind => (await entries()).filter(entry => entry.kind === kind).sort((a, b) => b.updated - a.updated),
    read: id => documents.read(`document:${id}`),
    save: ({ id = null, kind, title, preview, data }) => inOrder(async () => {
      const key = id ?? makeId();
      await documents.write(`document:${key}`, data);
      const others = (await entries()).filter(entry => entry.id !== key);
      await documents.write(indexKey, [...others, { id: key, kind, title, preview, updated: now() }]);
      return key;
    }),
    remove: id => inOrder(async () => {
      await documents.write(indexKey, (await entries()).filter(entry => entry.id !== id));
      await documents.remove(`document:${id}`);
    }),
  };
}

// Browsers may clear a site's storage when space runs low; ask to be kept.
export function keepStorage(storage = globalThis.navigator?.storage) {
  storage?.persist?.().catch(() => {});
}
