// "My Sounds", "My Movies" and "My Backgrounds": recordings and imported files
// stay in this browser, each under its own key beside a short list of them.
const listKey = 'my-media';

export function createMyMedia({ documents, onError = () => {} }) {
  const groups = new Map();
  let queue = Promise.resolve();
  const inOrder = work => { queue = queue.then(work).catch(onError); return queue; };
  const list = () => documents.write(listKey, [...groups.values()].flat().map(item => item.id));
  const put = (group, item) => groups.set(group, [...groups.get(group) ?? [], item]);
  // Everything waits for the saved ones, or a quick addition would forget them.
  const ready = inOrder(async () => {
    const saved = [];
    for (const id of (await documents.read(listKey)) ?? []) {
      const item = await documents.read(`media:${id}`);
      if (item) saved.push(item);
    }
    const early = [...groups.values()].flat();
    groups.clear();
    for (const item of [...saved, ...early]) put(item.group, item);
  });
  return {
    ready,
    get: group => groups.get(group),
    add(item) {
      put(item.group, item);
      void inOrder(async () => { await documents.write(`media:${item.id}`, item); await list(); });
      return groups.get(item.group);
    },
    remove(item) {
      const left = (groups.get(item.group) ?? []).filter(entry => entry.id !== item.id);
      if (left.length) groups.set(item.group, left); else groups.delete(item.group);
      void inOrder(async () => { await list(); await documents.remove(`media:${item.id}`); });
      return left;
    },
    settled: () => queue,
  };
}
