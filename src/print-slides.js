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

export function printPages(pages, orientation, options) {
  return printSheets(pages.map(({ columns, rows, slides }) => {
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
    return element;
  }), orientation, options);
}

// A picture prints on one sheet, or across the sheets of a poster to tape
// together, each as large as the paper allows or at the picture's own size.
export function printPicture(picture, { across = 1, fit = true, reverse = false } = {}, options) {
  const width = picture.width / across, height = picture.height / across, scale = Math.ceil(across);
  const sheets = [];
  for (let row = 0; row < across; row++) for (let column = 0; column < across; column++) {
    const part = document.createElement('canvas');
    part.width = Math.round(width * scale);
    part.height = Math.round(height * scale);
    const context = part.getContext('2d');
    context.imageSmoothingQuality = 'high';
    if (reverse) { context.translate(part.width, 0); context.scale(-1, 1); }
    context.drawImage(picture, (reverse ? across - 1 - column : column) * width, row * height, width, height, 0, 0, part.width, part.height);
    const element = document.createElement('div'), image = document.createElement('img');
    element.className = `print-page${fit ? '' : ' own-size'}`;
    image.alt = '';
    image.src = part.toDataURL();
    element.append(image);
    sheets.push(element);
  }
  return printSheets(sheets, 'landscape', options);
}

async function printSheets(elements, orientation, { print = () => window.print() } = {}) {
  const sheet = document.createElement('div');
  sheet.id = 'print-slides';
  const page = document.createElement('style');
  page.textContent = `@page { size: ${orientation}; margin: 10mm; }`;
  sheet.append(page, ...elements);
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
