// Keeps the open picture and slide show on this device, so a reload or a tab
// that iPadOS discards comes back as it was. Nothing leaves the browser.
const store = 'documents';

export function openDocuments(indexedDB = globalThis.indexedDB) {
  let database;
  function connect() {
    database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open('kidpix', 1);
      request.onupgradeneeded = () => request.result.createObjectStore(store);
      request.onsuccess = () => {
        // Safari can close an idle connection; reconnect on the next use.
        request.result.onclose = () => { database = undefined; };
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Storage is busy'));
    });
    database.catch(() => { database = undefined; });
    return database;
  }
  async function run(mode, work) {
    const transaction = (await connect()).transaction(store, mode);
    const request = work(transaction.objectStore(store));
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  }
  return {
    read: key => run('readonly', documents => documents.get(key)),
    write: (key, value) => run('readwrite', documents => documents.put(value, key)),
    remove: key => run('readwrite', documents => documents.delete(key)),
  };
}

export function createAutosave({ documents, capture, busy = () => false, delay = 800, onError = () => {} }) {
  let timer = null, writing = null;
  const dirty = new Set();

  function schedule(ms = delay) {
    clearTimeout(timer);
    timer = setTimeout(flush, ms);
  }
  function flush({ force = false } = {}) {
    clearTimeout(timer);
    timer = null;
    if (!dirty.size) return writing ?? Promise.resolve();
    // Never serialize in the middle of a stroke; the page is about to change.
    if (busy() && !force) { schedule(250); return writing ?? Promise.resolve(); }
    const work = [...dirty].map(key => [key, capture[key]()]);
    dirty.clear();
    const previous = writing;
    const current = (async () => {
      await previous?.catch(() => {});
      for (const [key, value] of work) await documents.write(key, value);
    })().catch(onError).finally(() => { if (writing === current) writing = null; });
    writing = current;
    return current;
  }
  return {
    touch(key) { dirty.add(key); schedule(); },
    flush,
    read: key => documents.read(key).catch(() => null),
  };
}
