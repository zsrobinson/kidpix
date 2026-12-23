// Import > Background, Graphic and Sound: how a picture fills the page, and
// whether the library keeps it. The original asked this in its file window.
import { openPanel } from './native-dialogs.js';

const pageWidth = 720;
const pageHeight = 542;
export const placements = [
  ['stretch', 'Shrink/stretch to fill canvas'],
  ['fill', 'Fill canvas without shrinking/stretching'],
  ['center', 'Center at original size'],
  ['repeat', 'Repeat many times'],
];

// Where one copy goes, on a page of 720 by 542.
export function placedBox({ width, height }, how) {
  const scale = how === 'fill' ? Math.min(pageWidth / width, pageHeight / height) : 1;
  if (how === 'stretch' || how === 'repeat') return { x: 0, y: 0, width: pageWidth, height: pageHeight };
  return { x: (pageWidth - width * scale) / 2, y: (pageHeight - height * scale) / 2, width: width * scale, height: height * scale };
}

export function drawPlaced(context, image, how) {
  const size = { width: image.naturalWidth, height: image.naturalHeight };
  if (how !== 'repeat') {
    const { x, y, width, height } = placedBox(size, how);
    context.drawImage(image, x, y, width, height);
    return;
  }
  // A quarter of its size, over and over.
  const width = Math.max(4, size.width / 4), height = Math.max(4, size.height / 4);
  for (let y = 0; y < pageHeight; y += height) for (let x = 0; x < pageWidth; x += width) context.drawImage(image, x, y, width, height);
}

function drawing(width, height, scale, type, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.scale(canvas.width / width, canvas.height / height);
  draw(context);
  return canvas.toDataURL(type === 'image/jpeg' ? type : 'image/png', .92);
}

// The whole page as one picture. JPEGs have no clear parts to show the page.
export const placedPage = (image, how) => drawing(pageWidth, pageHeight, 1, 'image/png', context => drawPlaced(context, image, how));

// A graphic to lay on the page as an object, no finer than it can be shown.
export function placedGraphic(image, how, type) {
  const box = placedBox({ width: image.naturalWidth, height: image.naturalHeight }, how);
  const scale = how === 'repeat' ? 2 : Math.min(2, Math.max(image.naturalWidth / box.width, image.naturalHeight / box.height));
  return { box, src: drawing(box.width, box.height, scale, how === 'repeat' ? 'image/png' : type, context => {
    if (how === 'repeat') drawPlaced(context, image, how); else context.drawImage(image, 0, 0, box.width, box.height);
  }) };
}

const libraries = { background: 'My Backgrounds', sound: 'My Sounds' };

export function askImport({ kind, name, src, image }) {
  let how = 'stretch', keep = true;
  return openPanel({
    heading: { background: 'Import Background', image: 'Import Graphic', sound: 'Import Sound' }[kind],
    width: kind === 'sound' ? 496 : 640, height: kind === 'sound' ? 326 : kind === 'image' ? 400 : 446,
    content(ui) {
      const form = document.createElement('div');
      form.className = 'import-content';
      if (image) {
        const preview = document.createElement('canvas');
        preview.width = pageWidth; preview.height = pageHeight;
        preview.setAttribute('role', 'img');
        preview.setAttribute('aria-label', 'Preview');
        const context = preview.getContext('2d');
        const show = () => { context.clearRect(0, 0, pageWidth, pageHeight); drawPlaced(context, image, how); };
        const choices = document.createElement('fieldset');
        choices.innerHTML = `<legend class="visually-hidden">Fill the page</legend>${placements.map(([id, label]) =>
          `<label><input type="radio" name="placement" value="${id}"${id === how ? ' checked autofocus' : ''}><span>${label}</span></label>`).join('')}`;
        choices.addEventListener('change', event => { how = event.target.value; show(); });
        show();
        form.append(preview, choices);
      } else {
        const player = document.createElement('audio');
        Object.assign(player, { controls: true, src });
        const label = document.createElement('p');
        label.textContent = name;
        form.classList.add('for-sound');
        form.append(label, player);
        ui.cleanup.push(() => player.pause());
      }
      if (libraries[kind]) {
        const row = document.createElement('label');
        row.className = 'import-keep';
        row.innerHTML = `<input type="checkbox" checked><span>Add to ${libraries[kind]} library when importing</span>`;
        row.addEventListener('change', event => { keep = event.target.checked; });
        form.append(row);
      }
      return form;
    },
    actions: [['Cancel', null, { cancel: true }], ['Import', () => ({ how, keep })]],
  });
}
