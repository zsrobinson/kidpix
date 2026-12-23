// Which numbered message in KPD5.ini explains a control. ExtendedHelp.plist and
// AutoHelp.plist list them by button; most messages and tags share a number,
// and a pair gives [message, tag] where they differ.
const topics = {
  'tray:backgrounds': 0, 'tray:stickers': 1, 'tray:toons': 2, 'tray:media': 3, 'tray:draw': 4, 'tray:paint': 5,
  'tray:bucket': 6, 'tray:mixer': 7, 'tray:stamp': 8, 'tray:text': 9, 'tray:grab': 10, 'tray:eraser': 11,
  save: 12, play: 13, new: 14, print: 15, paper: 16, help: 18, slideshow: 19, palette: 20, 'undo-face': 21,
  clear: 22, quit: 23, stereo: 207, flipbook: 208, undo: 214, redo: 215,
  'tool:pencil': 51, 'tool:chalk': 52, 'tool:crayon': 49, 'tool:marker': 50,
  'style:freehand': 54, 'style:line': 55, 'style:curve': 56, 'style:rectangle': 57, 'style:filled-rectangle': 58,
  'style:ellipse': 59, 'style:filled-ellipse': 60, 'style:polygon': 61, 'style:filled-polygon': 62,
  'tool:brush': 63, 'tool:sound': 64, 'tool:spray': 65, 'tool:bucket': 70, 'tool:gradient': 71, 'tool:pattern': 72,
  'tool:mega': 74, 'tool:wand': 75, 'stamp-edit': 82, 'tool:round': 99, 'tool:big': 100, 'eraser-shape': 102,
  'font-step': 84, 'font-size-step': 85, bold: 86, italic: 86, underline: 86, align: 87,
  'text-clipboard:cut': 88, 'text-clipboard:copy': 89, 'text-clipboard:paste': 90, 'voice-step': 91, speak: 92,
  'tool:grab': 93, 'tool:scissors': 94, 'edit:cut': 95, 'edit:copy': 96, 'edit:paste': 97, cookie: 98,
  'edit:front': 227, 'edit:back': 228, 'edit:forward': 229, 'edit:backward': 230, 'navigate:1': 224, 'navigate:-1': 231,
  'make-sticker': 233, 'page:1': 29, 'page:-1': 30, 'lib-page:1': 29, 'lib-page:-1': 30,
  'library-tab:backgrounds': 177, 'library-tab:projects': 178, 'library-tab:maps': 179,
  'library-tab:stickers': 181, 'library-tab:flags': 182, 'library-tab:3d': 212, 'library-tab:2d': 213,
  'library-tab:sounds': 217, 'library-tab:movies': 218,
  'import-background': [203, 204], 'remove-background': [204, 205], 'remove-sound': 45, 'record-sound': 46,
  'recorder:record': 169, 'recorder:stop': 170, 'recorder:play': 171, 'recorder:save': 175, 'recorder:close': 174,
  'import-sound': 176, 'import-movie': 219, 'record-video': 220, 'movie-frame': 221, enlarge: 222, 'delete-movie': 223,
  // Slide Show
  'slide-play': 153, 'slide-save': 156, 'slide-export': 209, 'slide-print': 155, 'slide-help': 157, 'slide-new': 152,
  'paint-zone': 158, 'slide-sound': 193, 'slide-sound-off': 194, 'slide-up': 159, 'slide-down': 160,
  'slide-face': 180, 'slide-undo': 214, 'slide-redo': 215, 'slide-delete': 150,
  'slide-options:on': 225, 'slide-options:off': 226, 'slide-tray': 161, slide: 164, 'slide-load': 165,
  'slide-effect': 166, 'slide-advance': 167, 'slide-audio': 168, 'slide-shows': 151,
};
const byTray = {
  size: { eraser: 101, stamp: 81, mixer: 77, default: 53 },
  effect: { bucket: 73, mixer: 76, eraser: 148, default: 69 },
  'category-step:-1': { backgrounds: 26, stickers: [33, 26], toons: 38, stamp: 80, media: [43, 38], default: 26 },
  'category-step:1': { backgrounds: [26, 33], stickers: 33, toons: [38, 33], stamp: 80, media: [43, 33], default: 26 },
  category: { backgrounds: 24, stickers: 31, toons: [36, 211], stamp: 78, media: 41, movies: 216 },
  tile: { backgrounds: 27, stickers: 34, toons: 39, stamp: 83, media: 47, movies: 250 },
  name: { backgrounds: 28, stickers: 35, toons: 40, media: 201, movies: 251 },
};

export function helpTopic(action, { tray, tool, tab, selection, editing } = {}) {
  if (!action) return null;
  const [command, value] = action.split(/:(.*)/s);
  const place = tray === 'media' && tab === 'movies' ? 'movies' : tray;
  let topic;
  if (command === 'mode') {
    const wild = value === 'true';
    topic = (tool === 'sound' ? [67, 68] : tool === 'spray' ? [138, 139] : [134, 135])[Number(wild)];
  } else if (command === 'style' && selection) topic = 98;
  else if (command === 'delete-imported') topic = tray === 'media' ? 44 : [205, 206];
  else if (place === 'movies' && command === 'remove-sound') topic = 223;
  else if (place === 'movies' && command === 'import-sound') topic = 219;
  else if (place === 'movies' && command === 'record-sound') topic = 220;
  else if (action === 'slide-options') topic = editing ? 210 : 154;
  else {
    const choice = byTray[action] ?? byTray[command];
    topic = choice ? choice[place] ?? choice.default : topics[action] ?? topics[command];
  }
  if (topic === undefined) return null;
  const [message, tag] = Array.isArray(topic) ? topic : [topic, topic];
  return { message, tag };
}

// Extended Help: which splat holds a message, and which way it opens. The
// program keeps the last direction while the next splat still fits that way.
export function splatFor(length) {
  return length <= 44 ? 14 : length <= 84 ? 15 : length <= 144 ? 16 : length <= 214 ? 17 : 18;
}

export function splatPlace(item, size, last = 10, stage = [1024, 768]) {
  const x = Math.trunc((item[0] + item[2]) / 2), y = Math.trunc((item[1] + item[3]) / 2);
  const [w, h] = size;
  const right = stage[0] - x - w > 0, below = stage[1] - y - h > 0;
  const left = x - w > 0, above = y - h > 0;
  const fits = { 10: right && below, 11: right && above, 12: left && below, 13: left && above };
  const drip = fits[last] ? last : below ? right ? 10 : 12 : right ? 11 : 13;
  return { drip, x: drip === 10 || drip === 11 ? x : x - w, y: drip === 10 || drip === 12 ? y : y - h };
}

// Help tags: five bubbles by length, four tails by the quarter of the screen,
// each at a fixed offset from the pointer. [bubble x, y, words x, y]
const tags = [
  [[-18, 0, -4, 31], [-28, -70, -14, -63], [-105, 0, -91, 31], [-100, -70, -86, -63]],
  [[-18, 0, -4, 31], [-28, -70, -14, -63], [-187, 0, -173, 31], [-182, -70, -168, -63]],
  [[-18, 0, -4, 31], [-28, -70, -14, -63], [-262, 0, -248, 31], [-257, -70, -243, -63]],
  [[-18, 0, -4, 31], [-28, -70, -14, -63], [-352, 0, -338, 31], [-347, -70, -333, -63]],
  [[-18, 0, -8, 31], [-28, -90, -14, -85], [-262, 0, -252, 31], [-257, -90, -245, -83]],
];
const tagWords = [[95, 27], [177, 27], [252, 27], [342, 27], [252, 54]];

export function tagPlace(length, item, pointer, stage = [1024, 768]) {
  const size = length < 14 ? 0 : length <= 24 ? 1 : length <= 40 ? 2 : length <= 50 ? 3 : 4;
  const right = (item[0] + item[2]) / 2 >= stage[0] / 2, low = (item[1] + item[3]) / 2 >= stage[1] / 2;
  const side = (right ? 2 : 0) + (low ? 1 : 0);
  const [bx, by, wx, wy] = tags[size][side];
  return { image: 101 + size * 4 + side, x: pointer[0] + bx, y: pointer[1] + by,
    words: [pointer[0] + wx, pointer[1] + wy, ...tagWords[size]] };
}
