// The row arrows at the end of every tray. With more than one row both stay
// lit and wrap around; with one row they go dark, exactly as drawn.
import { createPackButton, loadPack } from './native-pack.js';

export function createTrayArrows({ layer, quiet }) {
  let arrows = null, current = { action: 'page', rows: 1 };
  function update(next = current) {
    current = next;
    if (!arrows) return;
    const library = current.action === 'lib-page';
    for (const [arrow, step, name] of arrows) {
      arrow.element.dataset.action = `${current.action}:${step}`;
      const label = `${name} ${library ? 'library row' : 'row'}`;
      if (arrow.element.title !== label) { arrow.element.title = label; arrow.element.setAttribute('aria-label', label); }
      arrow.disabled = current.rows < 2;
    }
  }
  loadPack('tray').then(pack => {
    const add = (states, hover) => createPackButton(pack, { states, hover }, { layer, label: 'Row', quiet });
    arrows = [[add([18028, 18029, 0, 18275], 18030), -1, 'Previous'], [add([18031, 18032, 0, 18276], 18033), 1, 'Next']];
    update();
  }).catch(() => {});
  return { update };
}

export const wrapRow = (row, by, rows) => rows > 0 ? ((row + by) % rows + rows) % rows : 0;
