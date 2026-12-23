// Small Kids Mode: letters to stamp instead of text boxes, a clipboard of
// colors instead of the big palette, and fewer commands to get lost in.
import { original, originalCssUrl } from './library.js';
import { place } from './trays.js';

const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!?&+-=,.;';
const lastNames = [22092, 22090, 22091];
export const letterSize = 48;

// Small letters share the capitals' names (AlphabetSounds.strings).
export function letterName(index) {
  if (index >= 68) return lastNames[index - 68];
  return 22000 + (index < 26 ? index : index - 26);
}

// The tray the program assembled for them, in the shape the libraries use.
export const letterTray = {
  image: 'letters.png', tabs: {}, controls: {}, category: null, pageDigits: [[875, 676], [892, 676]], selectedName: null,
  preview: [141, 680, 237, 76], slots: Array.from({ length: 7 }, (_, column) => [434 + 63 * column, 660, 56, 56]),
};

export function drawLetter(canvas, character, color) {
  const context = canvas.getContext('2d');
  canvas.width = canvas.height = letterSize;
  context.font = '36px "KPX Native Vogel"';
  context.fillStyle = color;
  const box = context.measureText(character);
  // Centered by its ink, like the program's own measured text.
  const x = (letterSize - box.actualBoundingBoxRight + box.actualBoundingBoxLeft) / 2;
  const y = (letterSize + box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
  context.fillText(character, Math.round(x), Math.round(y));
  return canvas;
}

export function createLetters({ ready, onReady }) {
  let made = { color: null, items: [] }, asked = false;
  return color => {
    // Their font is fetched the first time the letters are shown.
    if (!asked) {
      asked = true;
      ready().then(() => { made = { color: null, items: [] }; onReady(); }, () => { asked = false; });
    }
    if (made.color !== color) {
      made = { color, items: [...characters].map((name, index) => {
        // Stamped straight from its canvas, so a quick tap never waits on a decode.
        const canvas = drawLetter(document.createElement('canvas'), name, color), src = canvas.toDataURL();
        return { id: `letter-${index}`, index, name, group: 'letters', canvas, src, thumbnail: src };
      }) };
    }
    return made.items;
  };
}

// Names, left to right and top to bottom, of the clipboard's colors.
export const clipboardColors = [
  ['#ffffff', 'White'], ['#717171', 'Gray'], ['#000000', 'Black'],
  ['#ff9d99', 'Pink'], ['#ff2c00', 'Red'], ['#b01a00', 'Dark Red'],
  ['#ffce99', 'Peach'], ['#ff6929', 'Orange'], ['#853300', 'Brown'],
  ['#fffd99', 'Light Yellow'], ['#fffb00', 'Yellow'], ['#7a8000', 'Olive'],
  ['#00f907', 'Light Green'], ['#00a703', 'Green'], ['#004e00', 'Dark Green'],
  ['#90fdff', 'Light Blue'], ['#0068ff', 'Blue'], ['#0029ef', 'Dark Blue'],
  ['#cccfff', 'Lavender'], ['#5a30ff', 'Violet'], ['#2022ce', 'Indigo'],
];

export function createClipboard({ layer, onChoose }) {
  layer.innerHTML = `<img alt="" draggable="false" src="${original('ui/small-palette.png')}"><i></i>`
    + clipboardColors.map(([color, name], index) =>
      `<button type="button" class="hit" data-clip="${color}" title="${name}" aria-label="${name}" style="${place(17 + index % 3 * 26, 37 + Math.floor(index / 3) * 15, 26, 15)}"></button>`).join('');
  layer.style.setProperty('--clipboard-patch', originalCssUrl('ui/packs/clipboard-patch.png'));
  // Picked as it is pressed, the way the palette does it.
  layer.addEventListener('pointerdown', event => {
    const color = event.target.closest('[data-clip]')?.dataset.clip;
    if (color && event.button === 0) onChoose(color);
  });
  layer.addEventListener('click', event => {
    const color = event.target.closest('[data-clip]')?.dataset.clip;
    if (color && event.detail === 0) onChoose(color);
  });
  return {
    show(color) {
      layer.style.setProperty('--paint-color', color);
      for (const control of layer.querySelectorAll('[data-clip]')) control.setAttribute('aria-pressed', String(control.dataset.clip === color));
    },
  };
}

// What stays in the menus, and what the studio's buttons no longer do.
const kept = new Set(['edit:cut', 'edit:copy', 'edit:paste', 'small-kids', 'help', 'help-tags', 'about']);
const shut = new Set(['print', 'slideshow', 'undo', 'redo', 'import-sound', 'import-movie', 'delete-imported', 'delete-movie']);
export const leavesMenu = action => !kept.has(action);
export const shutToKids = action => shut.has(action);
