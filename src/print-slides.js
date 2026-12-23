// The five ways the original prints a Slide Show.
const layouts = {
  page: { label: 'Full Page', each: 1, landscape: [1, 1], portrait: [1, 1] },
  storybook: { label: 'Storybook', each: 2, landscape: [2, 1], portrait: [1, 2] },
  comic: { label: 'Comic Book', each: 6, landscape: [3, 2], portrait: [2, 3] },
  card: { label: 'Card / Booklet', each: 4, landscape: [2, 2], portrait: [2, 2] },
  thumbnail: { label: 'Thumbnail', each: 24, landscape: [6, 4], portrait: [4, 6] },
};
export const printLayouts = Object.entries(layouts).map(([id, { label }]) => [id, label]);

export function paginate(slides, layout, orientation, from, to) {
  const { each } = layouts[layout], [columns, rows] = layouts[layout][orientation];
  const chosen = slides.slice(from - 1, to).filter(slot => slot?.picture);
  const pages = [];
  for (let start = 0; start < chosen.length; start += each) {
    pages.push({ columns, rows, slides: chosen.slice(start, start + each).map((slot, place) => ({
      slot,
      // Folding the sheet in four turns its top row the right way up.
      flipped: layout === 'card' && place < 2,
    })) });
  }
  return pages;
}

export async function printPages(pages, orientation, { print = () => window.print() } = {}) {
  const sheet = document.createElement('div');
  sheet.id = 'print-slides';
  const page = document.createElement('style');
  page.textContent = `@page { size: ${orientation}; margin: 10mm; }`;
  sheet.append(page);
  for (const { columns, rows, slides } of pages) {
    const element = document.createElement('div');
    element.className = 'print-page';
    element.style.cssText = `grid-template: repeat(${rows}, minmax(0, 1fr)) / repeat(${columns}, minmax(0, 1fr))`;
    for (const { slot, flipped } of slides) {
      const image = document.createElement('img');
      image.alt = '';
      image.src = slot.preview;
      image.classList.toggle('flipped', flipped);
      element.append(image);
    }
    sheet.append(element);
  }
  document.body.append(sheet);
  try {
    await Promise.all([...sheet.querySelectorAll('img')].map(image => image.decode().catch(() => {})));
    print();
  } finally {
    // Safari returns before its print sheet has read the page.
    const remove = () => sheet.remove();
    if (matchMedia('(pointer: coarse)').matches) { window.addEventListener('afterprint', remove, { once: true }); setTimeout(remove, 60000); }
    else remove();
  }
}
