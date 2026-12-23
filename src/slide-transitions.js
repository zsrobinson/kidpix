// The original's transitions are QuickTime effects; Data/Quicktimefx names each
// one's SMPTE wipe or motion. A wipe returns the revealed part of the new
// picture as SVG path data, a motion moves one or both pictures.
const wipes = [];
const quad = (...points) => `M${points.map(([x, y]) => `${+x.toFixed(2)} ${+y.toFixed(2)}`).join('L')}Z`;
const box = (x, y, w, h) => w > 0 && h > 0 ? quad([x, y], [x + w, y], [x + w, y + h], [x, y + h]) : '';

// A sector reaching past every corner, from one angle clockwise to another.
function sector(x, y, from, to, radius) {
  const points = [[x, y]];
  const steps = Math.max(1, Math.ceil(Math.abs(to - from) / 0.4));
  for (let i = 0; i <= steps; i++) {
    const angle = from + (to - from) * i / steps;
    points.push([x + Math.cos(angle) * radius, y + Math.sin(angle) * radius]);
  }
  return quad(...points);
}

// A shape given around 0,0 grows from the middle until it covers the corners.
const iris = (points, reach) => (p, w, h) => quad(...points.map(([x, y]) =>
  [w / 2 + x * reach * p * w / 2, h / 2 + y * reach * p * h / 2]));
const ring = (count, radius) => Array.from({ length: count }, (_, i) => {
  const angle = -Math.PI / 2 + i * 2 * Math.PI / count;
  const r = radius(i);
  return [Math.cos(angle) * r, Math.sin(angle) * r];
});
const heart = Array.from({ length: 120 }, (_, i) => {
  const t = i * Math.PI / 60;
  return [16 * Math.sin(t) ** 3 / 16,
    -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) / 16];
});

// Blocks appear one after another along a route; the current one grows.
const blocks = 8;
function along(route) {
  return (p, w, h) => {
    const bw = w / blocks, bh = h / blocks, at = p * route.length;
    return route.slice(0, Math.ceil(at)).map(([column, row, dx, dy], i) => {
      const part = Math.min(1, at - i);
      const x = column * bw, y = row * bh;
      // A half pixel of overlap hides the seams between finished blocks.
      if (part === 1) return box(x - .5, y - .5, bw + 1, bh + 1);
      return box(dx < 0 ? x + bw * (1 - part) : x, dy < 0 ? y + bh * (1 - part) : y, dx ? bw * part : bw, dy ? bh * part : bh);
    }).join('');
  };
}
const snake = Array.from({ length: blocks * blocks }, (_, i) => {
  const row = Math.floor(i / blocks), across = i % blocks, back = row % 2;
  return [back ? blocks - 1 - across : across, row, back ? -1 : 1, 0];
});
const spiral = (() => {
  const route = [], seen = new Set();
  let x = 0, y = 0, dx = 1, dy = 0;
  for (let i = 0; i < blocks * blocks; i++) {
    route.push([x, y, dx, dy]);
    seen.add(`${x},${y}`);
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= blocks || ny >= blocks || seen.has(`${nx},${ny}`)) [dx, dy] = [-dy, dx];
    x += dx; y += dy;
  }
  return route;
})();

const reach = (w, h) => Math.hypot(w, h) * 1.1;
const turn = Math.PI * 2;
Object.assign(wipes, {
  0: (p, w, h) => box(w / 2 * (1 - p), 0, w * p, h),                              // 21 vertical barn doors
  1: (p, w, h) => sector(w / 2, h / 2, -turn / 4, -turn / 4 + turn * p, reach(w, h)), // 201 clock
  6: iris(ring(48, () => 1), Math.SQRT2),                                         // 119 circle
  7: iris(heart, 2.9),                                                            // 130 heart
  8: iris([[-1, -1], [1, -1], [1, 1], [-1, 1]], 1),                               // 101 rectangle
  9: iris(ring(10, i => i % 2 ? .42 : 1), 4.4),                                   // 128 five-point star
  10(p, w, h) {                                                                   // 74 zigzag barn doors
    const teeth = 8, depth = h / 12, open = p * (h / 2 + depth), points = [];
    for (let i = 0; i <= teeth; i++) points.push([w * i / teeth, h / 2 - open + (i % 2 ? depth : 0)]);
    for (let i = teeth; i >= 0; i--) points.push([w * i / teeth, h / 2 + open - (i % 2 ? 0 : depth)]);
    return quad(...points);
  },
  11(p, w, h) {                                                                   // 102 diamonds, three by three
    let path = '';
    for (let row = 0; row < 3; row++) for (let column = 0; column < 3; column++) {
      const x = w * (column + .5) / 3, y = h * (row + .5) / 3;
      path += quad([x, y - h / 3 * p], [x + w / 3 * p, y], [x, y + h / 3 * p], [x - w / 3 * p, y]);
    }
    return path;
  },
  12: along(snake),                                                               // 301 mowing in rows
  13(p, w, h) {                                                                   // 47 both diagonals open
    const x = w * p, y = h * p;
    return quad([0, 0], [x, 0], [w, h - y], [w, h], [w - x, h], [0, y]) + quad([w, 0], [w, y], [x, h], [0, h], [0, h - y], [w - x, 0]);
  },
  20: along(spiral),                                                              // 310 spiral
  21: (p, w, h) => sector(w / 2, 0, turn / 4 - turn / 4 * p, turn / 4 + turn / 4 * p, reach(w, h)), // 231 fan from the top
  22(p, w, h) {                                                                   // 350 columns falling from the left
    return Array.from({ length: blocks }, (_, i) =>
      box(w * i / blocks - .5, 0, w / blocks + 1, h * Math.max(0, Math.min(1, p * 2 - i / (blocks - 1))))).join('');
  },
  23: (p, w, h) => [0, 1, 2, 3].map(i => sector(w / 2, h / 2, turn * (i - 1) / 4, turn * (i - 1 + p) / 4, reach(w, h))).join(''), // 207 pinwheel
  24: (p, w, h) => quad([0, 0], [w * 2 * p, 0], [0, h * 2 * p]),                  // 41 diagonal
  25: (p, w, h) => box(0, 0, w, h * p),                                           // 2 down
  26: (p, w, h) => sector(w / 2, h, turn / 2, turn / 2 + turn / 2 * p, reach(w, h)), // 223 windscreen wiper
  27: (p, w, h) => box(0, 0, w * p, h),                                           // 1 right
});

// The picture grows from a point; the point itself may travel.
const grow = (x, y) => p => ({ to: `translate(${x(p) * (1 - p) * 50}%,${y(p) * (1 - p) * 50}%) scale(${p})` });
const slide = (x, y) => p => ({ to: `translate(${x * (1 - p) * 100}%,${y * (1 - p) * 100}%)` });
const still = () => 0;
const motions = {
  2: grow(still, p => 2 - 4 * p),
  3: grow(still, still),
  4: p => ({ opacity: p }),
  5: p => ({ from: `scale(${1 - p})`, under: true }),
  14: grow(p => -2 + 4 * p, p => -2 + 2 * p),
  15: p => ({ to: `translateX(${-(1 - p) * 100}%)`, from: `translateX(${p * 100}%)` }),
  16: slide(0, -1), 17: slide(1, 0), 18: slide(-1, 0), 19: slide(0, 1),
  // A soft-edged matte moving up.
  28: p => ({ mask: `linear-gradient(to top, #000 ${p * 200 - 100}%, transparent ${p * 200}%)` }),
  29: p => p < .5
    ? { from: `scale(${1 + p * 8})`, opacity: 0 }
    : { from: 'scale(5)', to: `scale(${1 + (1 - p) * 8})`, opacity: Math.min(1, (p - .5) * 5) },
};

// 120 frames, a sixtieth of a second each (0xca0b8, 0x13d1a8).
export const TRANSITION_MS = 2000;
export const transitionCount = 30;

export function transitionStep(id, progress, width, height) {
  const p = Math.max(0, Math.min(1, progress));
  if (p === 1) return {};
  if (wipes[id]) return { clip: wipes[id](p, width, height) || 'M0 0Z' };
  return motions[id]?.(p) ?? {};
}

// Applies one step to the two picture elements; an empty step is the end.
export function applyTransition(step, from, to) {
  to.style.clipPath = step.clip ? `path("${step.clip}")` : '';
  to.style.transform = step.to ?? '';
  to.style.opacity = step.opacity ?? '';
  to.style.maskImage = step.mask ?? '';
  to.style.webkitMaskImage = step.mask ?? '';
  from.style.transform = step.from ?? '';
  from.style.zIndex = step.under ? 1 : '';
}

export const chosen = (id, random = Math.random) => id === 31 ? Math.floor(random() * transitionCount) : id;
