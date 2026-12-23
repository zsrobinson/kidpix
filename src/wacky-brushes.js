// The twenty-five Wacky Paint brushes, rebuilt from the Mac program's own
// drawing routines. Addresses and the reasoning are in docs/wacky-brushes.md.
//
// A brush draws on `ink`, a transparent layer above the picture. Brushes that
// stretch something from where the press began clear that layer and draw again.

const TAU = Math.PI * 2;
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!?&+-=,.;';
export const ABC_FONT = 'KPX Native Jester';

const same = (a, b) => a.x === b.x && a.y === b.y;
const css = ([r, g, b], alpha = 1) => `rgb(${r} ${g} ${b} / ${alpha})`;

function line(ink, from, to, color, width) {
  ink.strokeStyle = css(color);
  ink.lineWidth = width;
  ink.lineCap = ink.lineJoin = 'round';
  ink.beginPath();
  ink.moveTo(from.x, from.y);
  ink.lineTo(to.x, to.y);
  ink.stroke();
}

function shape(ink, points, color, { width = 1, outline = false } = {}) {
  // The program strokes what it can't fill, half a pixel in.
  const open = outline || points.length < 3;
  const inset = open ? .5 : 0;
  ink.beginPath();
  for (const point of points) ink.lineTo(point.x + inset, point.y + inset);
  if (open) {
    ink.strokeStyle = css(color);
    ink.lineWidth = width;
    ink.lineCap = ink.lineJoin = 'round';
    ink.stroke();
  } else {
    ink.fillStyle = css(color);
    ink.fill('evenodd');
  }
}

function box(a, b) {
  return { left: Math.min(a.x, b.x), top: Math.min(a.y, b.y), right: Math.max(a.x, b.x), bottom: Math.max(a.y, b.y) };
}

// A brush that repaints on a clock while the button is held, moving or not.
const timed = (interval, draw, rest = {}) => ({ ...rest, interval, draw });
// A brush that paints once for each place the pointer has been.
const tracked = (draw, rest = {}) => ({ ...rest, moved: draw });
// Something stretched between the press and the pointer.
const stretched = (draw, rest = {}) => ({ ...rest, stretch: true, moved(brush, point) { brush.clear(); draw(brush, box(brush.start, point), point); } });

const sizes = (small, medium, large) => ({ size: [small, medium, large] });

function tiles(images, shift) {
  return tracked((brush, point) => {
    const { ink, art, random, keys } = brush;
    const bank = art[images];
    const { width, height } = bank[0];
    const row = Math.trunc(point.y / height);
    const offset = shift && row % 2 === 0 && !keys.shift ? -width / 2 : 0;
    const across = point.x - offset;
    const cell = { x: across - across % width + offset, y: row * height };
    if (brush.cell && same(brush.cell, cell)) return false;
    brush.cell = cell;
    ink.drawImage(bank[Math.trunc((bank.length - 1) * random() + .5)], cell.x, cell.y);
    brush.sound?.();
  });
}

// A door is never smaller than three of its panes.
function doorway(brush, point, pane) {
  const reach = (from, to, least) => {
    const span = Math.max(Math.abs(to - from), least);
    return to < from ? [from - span, from] : [from, from + span];
  };
  const [left, right] = reach(brush.start.x, point.x, pane.width * 3);
  const [top, bottom] = reach(brush.start.y, point.y, pane.height * 3);
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

function frame(ink, { left, top, width, height }) {
  ink.strokeStyle = '#000';
  ink.lineWidth = 1;
  ink.lineJoin = 'miter';
  ink.strokeRect(left + .5, top + .5, width - 1, height - 1);
}

function branch(brush, x, y, length, angle, spread) {
  const { ink, random, between } = brush;
  const color = brush.keys.shift ? brush.anyColor() : brush.color;
  const width = length > 6 ? Math.trunc(length / 7) : 1;
  const tip = degrees => {
    const turn = degrees * .01745;
    return {
      x: x + Math.trunc((length + between(-5, 5)) * Math.cos(turn)),
      y: y + Math.trunc((length + between(-5, 5)) * Math.sin(turn)),
    };
  };
  const left = tip(angle - spread);
  const right = tip(angle + spread);
  line(ink, { x, y }, left, color, width);
  line(ink, { x, y }, right, color, width);
  const next = Math.trunc(length * .9);
  if (next <= 10) return;
  branch(brush, left.x, left.y, next, angle - spread - between(-20, 20), spread);
  branch(brush, right.x, right.y, next, angle + spread, spread);
}

function tree(brush, point) {
  const { ink, keys, between } = brush;
  const [low, high] = keys.shift ? [21, 25] : keys.option ? [25, 31] : [18, 22];
  const height = between(low, high);
  line(ink, point, { x: point.x, y: point.y - 2 - height }, keys.shift ? brush.anyColor() : brush.color,
    Math.max(1, Math.trunc(Math.trunc(height * 1.5) / 7)));
  branch(brush, point.x, point.y - height, height, 270, between(5, 30));
}

// Purple outside, red inside, faded at both edges: the sixteen colours at
// 0x340cc4, blended from one to the next.
const RAINBOW = [
  [127, 0, 127, 0], [127, 0, 127, 1], [191, 0, 191, 1], [0, 0, 255, 1], [0, 191, 191, 1], [0, 255, 0, 1],
  [191, 255, 0, 1], [255, 255, 0, 1], [255, 127, 0, 1], [255, 0, 0, 1], [255, 0, 0, 0],
];

function rainbow(brush, { left, top, right, bottom }) {
  if (right === left || bottom === top) return;
  const { ink, keys } = brush;
  const inner = keys.option ? .85 : .7;
  const band = ink.createRadialGradient(0, 0, inner, 0, 0, 1);
  RAINBOW.forEach(([r, g, b, alpha], index) => {
    // Colour n sits in the middle of texel n + 4; the band spans 4 to 15.
    const from = (index + .5) / 11;
    band.addColorStop(1 - from, `rgb(${r} ${g} ${b} / ${alpha})`);
  });
  ink.save();
  ink.globalAlpha = keys.shift ? .3 : keys.command ? 1 : .6;
  ink.translate((left + right) / 2, bottom);
  ink.scale((right - left) / 2, bottom - top);
  ink.fillStyle = band;
  ink.beginPath();
  ink.arc(0, 0, 1, Math.PI, TAU);
  ink.arc(0, 0, inner, TAU, Math.PI, true);
  ink.fill();
  ink.restore();
}

// Adds the brush's colour to a dimmed copy of what is underneath, which is
// what makes the tiles glow where they overlap.
function colorTile(brush, { left, top, right, bottom }) {
  const page = brush.page;
  const area = { left: Math.max(0, left), top: Math.max(0, top), right: Math.min(page.width, right), bottom: Math.min(page.height, bottom) };
  const width = area.right - area.left;
  const height = area.bottom - area.top;
  if (width <= 0 || height <= 0) return;
  const { color, keys } = brush;
  const strength = ((color[0] + color[1] + color[2] < 450 ? 100 : 207) - (keys.command ? 10 : 0)) / 255;
  const pixels = brush.under().getImageData(area.left, area.top, width, height);
  const mapped = color.map(channel => {
    const keep = 1 - (keys.shift ? channel / 255 : strength);
    return Uint8ClampedArray.from({ length: 256 }, (_, under) => channel + under * keep);
  });
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i] = mapped[0][pixels.data[i]];
    pixels.data[i + 1] = mapped[1][pixels.data[i + 1]];
    pixels.data[i + 2] = mapped[2][pixels.data[i + 2]];
    pixels.data[i + 3] = 255;
  }
  brush.ink.putImageData(pixels, area.left, area.top);
}

let spin = 0;
let spinner;
// One triangle, red, blue and yellow at its corners and blended between.
function triangle(make) {
  if (spinner) return spinner;
  const side = 96;
  const ink = make(side, side);
  const pixels = ink.createImageData(side, side);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      // Corners: red at (1, 1), blue at (-1, -1), yellow at (1, -1).
      const u = (x + .5) / side * 2 - 1;
      const v = (y + .5) / side * 2 - 1;
      const red = (v + 1) / 2;
      const blue = (1 - u) / 2;
      const yellow = 1 - red - blue;
      if (yellow < 0) continue;
      pixels.data.set([255 * (red + yellow), 255 * yellow, 255 * blue, 255], (y * side + x) * 4);
    }
  }
  ink.putImageData(pixels, 0, 0);
  spinner = ink.canvas;
  return spinner;
}

function symmetric(center, dx, dy) {
  return [[dx, dy], [-dx, dy], [-dy, dx], [-dy, -dx], [-dx, -dy], [dx, -dy], [dy, -dx], [dy, dx]]
    .map(([x, y]) => ({ x: center.x + x, y: center.y + y }));
}

const brushes = {
  // A four-sided pyramid seen from above, its point following the pointer.
  pyramid: { ...sizes(10, 20, 40), stretch: true,
    begin(brush, point) {
      brush.faces = Array.from({ length: 4 }, () => brush.anyColor());
      this.moved(brush, point);
    },
    moved(brush, point) {
      const { start: { x, y }, size } = brush;
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([dx, dy]) => ({ x: x + dx * size, y: y + dy * size }));
      const dx = point.x - x;
      const dy = point.y - y;
      const near = Math.abs(dx) < Math.abs(dy) ? dy >= 0 ? 2 : 0 : dx < 0 ? 3 : 1;
      brush.clear();
      for (const face of [0, 1, 3, 2]) {
        const index = face ^ near;
        shape(brush.ink, [corners[index], corners[(index + 1) % 4], point], brush.faces[index]);
      }
    } },

  swirls: { interval: 5,
    begin(brush, point) {
      const palette = Array.from({ length: 16 }, () => brush.anyColor());
      Object.assign(brush, { angle: 0, radius: 1.5, last: point, palette, shade: 0 });
    },
    // It winds out from the press for as long as it is held.
    draw(brush) {
      const { start, keys } = brush;
      const to = { x: start.x + brush.radius * Math.cos(brush.angle), y: start.y + brush.radius * Math.sin(brush.angle) };
      if (!keys.option) brush.shade = (brush.shade + 1) % 16;
      line(brush.ink, brush.last, to, brush.palette[brush.shade], keys.shift ? 1 : 3);
      brush.angle = brush.angle < TAU ? brush.angle + Math.PI / 16 : 0;
      brush.radius += keys.control ? .2 : keys.shift ? .075 : .08;
      brush.last = to;
    } },

  // Leaves a corner behind each second; the last corner follows the pointer.
  fracture: { stretch: true,
    begin(brush, point, now) { Object.assign(brush, { corners: [point], cornerAt: now }); },
    moved(brush, point, now) {
      if (now - brush.cornerAt > 1000) {
        brush.corners.push(point);
        brush.cornerAt = now;
      }
      brush.clear();
      shape(brush.ink, [...brush.corners, point], brush.color, { outline: brush.keys.shift });
    } },

  'triangle-swirls': tracked((brush, point) => {
    const { ink, keys } = brush;
    const reach = brush.size * (keys.option ? 2 : 1);
    ink.save();
    ink.translate(point.x, point.y);
    ink.rotate(spin * Math.PI / 180);
    ink.globalAlpha = keys.command ? .65 : keys.shift ? .085 : .3;
    ink.drawImage(triangle(brush.make), -reach, -reach, reach * 2, reach * 2);
    ink.restore();
    spin = (spin + 6) % 360;
  }, { ...sizes(5, 10, 20), press: true }),

  'green-hoops': tracked((brush, point) => {
    const { ink, color, size } = brush;
    const alpha = (brush.keys.shift ? 25 : 60) / 255;
    ink.lineWidth = 1;
    for (const [radius, tint] of [[size - 2.5, color.map(channel => 255 - (channel >> 1))], [size - .5, color]]) {
      ink.strokeStyle = css(tint, alpha);
      ink.beginPath();
      ink.arc(point.x, point.y, radius, 0, TAU);
      ink.stroke();
    }
  }, { ...sizes(5, 15, 25), press: true }),

  // Sparks fly up towards the viewer, turn from the opposite colour to the
  // chosen one, and leave a single dot each.
  'pixie-dust': { ...sizes(5, 10, 50), interval: 5, still: true,
    begin(brush) {
      Object.assign(brush, { sparks: [], step: null, opposite: brush.color.map(channel => 255 - channel) });
      this.draw(brush);
    },
    draw(brush) {
      const { sparks, spread, position } = brush;
      for (let count = Math.trunc(10 + 5 * spread()); count > 0 && sparks.length < 1000; count--) {
        const yaw = Math.PI * 2 * spread();
        const pitch = Math.PI / 2 + brush.size * Math.PI / 180 * spread();
        const speed = 3 + spread();
        const across = Math.cos(pitch) * speed;
        const life = Math.trunc(60 + 15 * spread());
        sparks.push({ x: position.x, y: position.y, height: 150, dx: -Math.sin(yaw) * across, dy: Math.cos(yaw) * across,
          rise: Math.sin(pitch) * speed, age: 0, life, end: brush.color.map(channel => channel + 25.5 * spread()) });
      }
    },
    live(brush, now) {
      brush.step ??= now;
      for (let steps = 0; now - brush.step >= 8 && steps < 100; steps++) {
        brush.step += 8;
        brush.sparks = brush.sparks.filter(spark => {
          if (spark.age >= spark.life || spark.height <= 0) {
            this.leave(brush, brush.ink, spark);
            return false;
          }
          spark.x += spark.dx;
          spark.y += spark.dy;
          spark.height += spark.rise;
          spark.rise -= .1;
          spark.age++;
          return true;
        });
      }
      if (now - brush.step >= 8) brush.step = now;
      return brush.sparks.length > 0;
    },
    leave(brush, ink, { x, y, age, life, end }) {
      const blend = age / life;
      ink.fillStyle = css(end.map((channel, i) => Math.round(Math.max(0, Math.min(255, brush.opposite[i] + (channel - brush.opposite[i]) * blend)))));
      ink.fillRect(Math.trunc(x), Math.trunc(y), 1, 1);
    },
    show(brush, ink) { for (const spark of brush.sparks) this.leave(brush, ink, spark); },
    finish(brush, ink) {
      for (const spark of brush.sparks) {
        const left = spark.life - spark.age;
        this.leave(brush, ink, { ...spark, x: spark.x + spark.dx * left, y: spark.y + spark.dy * left, age: spark.life });
      }
    } },

  kooshie: timed(20, (brush, point) => {
    const { ink, size, random, keys } = brush;
    for (let i = 0; i < 11; i++) {
      const angle = Math.trunc(random() * 360 + .5);
      const to = { x: Math.trunc(point.x + size * Math.cos(angle)), y: Math.trunc(point.y + size * Math.sin(angle)) };
      line(ink, point, to, keys.shift ? brush.color : brush.anyColor(), 2);
    }
  }, sizes(10, 20, 40)),

  // The blot spreads while the pen rests and starts again when it moves.
  'leaky-pen': timed(40, (brush, point) => {
    brush.radius += .5;
    brush.ink.fillStyle = css(brush.color);
    brush.ink.beginPath();
    brush.ink.ellipse(point.x, point.y, brush.radius, brush.radius * .8, 0, 0, TAU);
    brush.ink.fill();
  }, { ...sizes(2, 5, 10),
    begin(brush) { brush.radius = brush.size; },
    moved(brush) { brush.radius = brush.size; return false; } }),

  'scratchy-pen': tracked((brush, point) => {
    const { size, random } = brush;
    const stray = () => Math.trunc(size * 2 * random() + .5) - size;
    const to = { x: point.x + stray(), y: point.y + stray() };
    line(brush.ink, brush.last, to, brush.keys.shift ? brush.anyColor() : brush.color, 1);
    brush.last = to;
  }, { begin(brush, point) { brush.last = point; } }),

  'spiral-pen': tracked((brush, point) => loop(brush, point, .4)),
  'zig-zag-pen': tracked((brush, point) => loop(brush, point, 3)),

  bricks: { ...tiles('bricks', true), art: ['bricks'] },
  logs: { ...tiles('logs', false), art: ['logs'] },

  window: { ...stretched((brush, { left, top, right, bottom }) => {
    if (right > left && bottom > top) brush.ink.drawImage(brush.art.window, left, top, right - left, bottom - top);
  }), art: ['window'] },

  'french-door': { ...stretched((brush, _, point) => {
    const { ink, art: { pane, knob } } = brush;
    const door = doorway(brush, point, pane);
    const { left, top, right, width, height } = door;
    const paint = ink.createLinearGradient(0, top, 0, door.bottom);
    paint.addColorStop(0, '#ffffcf');
    paint.addColorStop(1, '#ffffff');
    ink.fillStyle = paint;
    ink.fillRect(left, top, width, height);
    frame(ink, door);
    ink.drawImage(knob, right - 2 - knob.width, top - pane.height + Math.trunc(height / 2));
    const across = pane.width + 2;
    const down = pane.height + 2;
    const columns = Math.trunc((width - 18) / across);
    const rows = Math.trunc((height - 40) / down);
    const inset = Math.trunc((width + 2 - columns * across) / 2);
    for (let column = 0; column < columns; column++) {
      for (let row = 0; row < rows; row++) ink.drawImage(pane, left + inset + column * across, top + 10 + row * down);
    }
  }), art: ['pane', 'knob'] },

  'wood-door': { ...stretched((brush, _, point) => {
    const { ink, art: { panels } } = brush;
    const door = doorway(brush, point, panels[0]);
    ink.fillStyle = '#cc6633';
    ink.fillRect(door.left, door.top, door.width, door.height);
    frame(ink, door);
    const across = panels[0].width + 8;
    const columns = Math.trunc((door.width - 12) / across);
    const inset = Math.trunc((door.width + 8 - columns * across) / 2);
    let y = door.top + 10;
    for (let row = 0; y + panels[row % 3].height < door.bottom - 20; row++) {
      const panel = panels[row % 3];
      for (let column = 0; column < columns; column++) ink.drawImage(panel, door.left + inset + column * across, y);
      y += panel.height + 8;
    }
  }), art: ['panels'] },

  roof: { ...stretched((brush, { left, top, right, bottom }) => {
    const { ink, art } = brush;
    const slope = Math.trunc((right - left) / 4);
    ink.save();
    ink.translate(left, top);
    ink.beginPath();
    ink.moveTo(slope, 0);
    ink.lineTo(right - left - slope, 0);
    ink.lineTo(right - left, bottom - top);
    ink.lineTo(0, bottom - top);
    ink.closePath();
    ink.fillStyle = ink.createPattern(art.roof, 'repeat');
    ink.fill();
    ink.strokeStyle = '#000';
    ink.lineWidth = 1;
    ink.lineJoin = 'round';
    ink.stroke();
    ink.restore();
  }), art: ['roof'] },

  // The joining line is only a guide: letting go leaves the numbered dots.
  'dot-to-dots': { interval: 400,
    begin(brush) { Object.assign(brush, { fresh: true, dots: [] }); },
    moved(brush) { brush.fresh = true; return false; },
    draw(brush, point) {
      const { ink, page } = brush;
      if (!brush.fresh || point.x < 0 || point.y < 0 || point.x >= page.width || point.y >= page.height) return false;
      brush.fresh = false;
      brush.dots.push(point);
      this.paint(brush);
      shape(ink, brush.dots.length > 1 ? brush.dots : [point, point], brush.color, { outline: true });
      brush.sound?.();
    },
    paint(brush) {
      const { ink } = brush;
      brush.clear();
      ink.save();
      ink.fillStyle = css(brush.color);
      ink.font = '12px Geneva, Verdana, sans-serif';
      ink.textAlign = 'center';
      ink.textBaseline = 'middle';
      brush.dots.forEach(({ x, y }, index) => {
        ink.beginPath();
        ink.arc(x, y, 2, 0, TAU);
        ink.fill();
        ink.fillText(String(index + 1), x + 10, y + 10);
      });
      ink.restore();
    },
    end(brush) { this.paint(brush); } },

  'abc-text': { ...sizes(16, 24, 32), press: true,
    begin(brush) { brush.letter = 0; },
    moved(brush, point) {
      const { ink, size } = brush;
      const text = [...(brush.text || ABC)];
      if (brush.placed) {
        const gap = { x: size * .8 + 10, y: size + 3 };
        if (Math.abs(point.x - brush.placed.x) <= gap.x && Math.abs(point.y - brush.placed.y) <= gap.y) return false;
      }
      brush.placed = point;
      ink.fillStyle = css(brush.color);
      ink.font = `${size}px "${ABC_FONT}", sans-serif`;
      ink.textAlign = 'left';
      ink.textBaseline = 'top';
      ink.fillText(text[brush.letter], point.x, point.y);
      brush.letter = (brush.letter + 1) % text.length;
      brush.sound?.();
    } },

  rainbow: stretched(rainbow),
  'color-tiles': stretched(colorTile),

  // Eight copies turned and mirrored about the press.
  kaleidoscope: { begin(brush, point) { brush.copies = null; brush.last = point; },
    moved(brush, point) {
      const { ink, color, keys, last } = brush;
      if (!brush.copies) {
        brush.center = point;
        brush.copies = symmetric(point, -5, -10);
      } else {
        const dx = point.x - last.x;
        const dy = point.y - last.y;
        const next = symmetric({ x: 0, y: 0 }, dx, dy).map((step, i) => ({ x: brush.copies[i].x + step.x, y: brush.copies[i].y + step.y }));
        next.forEach((to, i) => line(ink, keys.command ? brush.center : to, brush.copies[i], color, keys.option ? 2 : 1));
        brush.copies = next;
      }
      brush.last = point;
    } },

  splats: timed(50, (brush, point) => {
    const { ink, size, between, keys, random } = brush;
    for (let i = 0; i < 6; i++) {
      const color = keys.shift ? brush.color : brush.anyColor();
      if (keys.option) {
        const corner = reach => ({ x: point.x - Math.trunc(random() * reach * 2 + .5) + reach, y: point.y - Math.trunc(random() * reach * 2 + .5) + reach });
        const first = corner(size * 5);
        shape(ink, [first, corner(size * 11), corner(size * 17), first], color, { width: size, outline: keys.command });
        continue;
      }
      ink.beginPath();
      const radius = between(size * 3, size * 8);
      ink.arc(point.x + between(size * -2, size * 2), point.y + between(size * -2, size * 2), radius, 0, TAU);
      ink.lineWidth = size;
      ink.strokeStyle = ink.fillStyle = css(color);
      if (keys.command) ink.stroke();
      else ink.fill();
    }
  }, sizes(1, 2, 3)),

  // One tree to a press; holding Command plants a row of them.
  'fractal-trees': { press: true,
    begin(brush) { brush.plantedAt = -Infinity; },
    moved(brush, point, now) {
      if (brush.plantedAt > -Infinity && (!brush.keys.command || now - brush.plantedAt < 50)) return false;
      brush.plantedAt = now;
      tree(brush, point);
    } },
};

function loop(brush, point, turn) {
  const { size } = brush;
  const to = {
    x: Math.trunc(point.x + size * Math.cos(brush.angle ?? 0)),
    y: Math.trunc(point.y + size * Math.sin(brush.angle ?? 0)),
  };
  brush.angle = ((brush.angle ?? 0) + turn) % TAU;
  const color = brush.keys.shift ? brush.anyColor() : brush.color;
  const first = !brush.last;
  if (!first) line(brush.ink, brush.last, to, color, 2);
  brush.last = to;
  return !first;
}

// Drops grow out of the line every tenth of a second or so, run down it, and
// stay. The line itself is an ordinary brush; see paint.js.
brushes['drippy-paint'] = { art: ['drips'], still: true, line: 1013,
  begin(brush, point, now) { Object.assign(brush, { drops: [], dropAt: now }); },
  poll(brush, point, now) {
    if (now < brush.dropAt) return;
    brush.dropAt = now + 100 + Math.trunc(brush.random() * 50 + .5);
    const [first, count] = brush.ordinal < 3 ? [0, 8] : [8, 16];
    const clip = brush.art.drips.clips[first + Math.min(count - 1, Math.trunc((count - 1) * brush.random() + .5))];
    brush.drops.push({ ...point, clip, since: now });
    brush.sound?.(true);
  },
  live(brush, now) {
    brush.now = now;
    brush.drops = brush.drops.filter(drop => {
      if (now - drop.since < drop.clip.interval * drop.clip.frames.length) return true;
      drip(brush, brush.ink, drop, Infinity);
      return false;
    });
    return brush.drops.length > 0;
  },
  show(brush, ink) { for (const drop of brush.drops) drip(brush, ink, drop, brush.now); },
  finish(brush, ink) { for (const drop of brush.drops) drip(brush, ink, drop, Infinity); } };

function drip(brush, ink, { x, y, clip, since }, now) {
  const { drips } = brush.art;
  const step = Math.min(clip.frames.length - 1, Math.max(0, Math.trunc((now - since) / clip.interval)));
  const [index, dx, dy] = clip.frames[step];
  const [left, width, height] = drips.images[index];
  brush.tinted ??= tintDrips(brush);
  ink.drawImage(brush.tinted, left, 0, width, height, x + dx, y + dy, width, height);
}

// 0x1ca702: paint times green plus red, covered by blue.
function tintDrips({ art: { drips }, color, make }) {
  const { width, height } = drips.sheet;
  const ink = make(width, height);
  ink.drawImage(drips.sheet, 0, 0);
  const pixels = ink.getImageData(0, 0, width, height);
  const { data } = pixels;
  for (let i = 0; i < data.length; i += 4) {
    const [shine, strength, cover] = [data[i], data[i + 1], data[i + 2]];
    for (let c = 0; c < 3; c++) data[i + c] = color[c] * strength / 255 + shine;
    data[i + 3] = cover;
  }
  ink.putImageData(pixels, 0, 0);
  return ink.canvas;
}

export const wackyNames = Object.keys(brushes);
export const wackyName = variant => variant?.toLowerCase().replaceAll(' ', '-');
export const wackyArtNames = variant => brushes[wackyName(variant)]?.art ?? [];
export const wackyLine = variant => brushes[wackyName(variant)]?.line;

const series = (name, count) => Array.from({ length: count }, (_, i) => `${name}-${i}`);
const files = {
  bricks: series('brick', 6), logs: series('log', 7), panels: series('panel', 3),
  window: 'window', roof: 'roof', pane: 'pane', knob: 'knob',
};

export async function loadWackyArt(names, base, loadImage, fetcher = globalThis.fetch) {
  const image = name => loadImage(`${base}wacky/${name}.png`);
  const entries = await Promise.all(names.map(async name => {
    if (name === 'drips') {
      const [sheet, table] = await Promise.all([image('drips'), fetcher(`${base}wacky/drips.json`).then(response => {
        if (!response.ok) throw new Error('Paint drips unavailable');
        return response.json();
      })]);
      return [name, { sheet, ...table }];
    }
    const file = files[name];
    return [name, await (Array.isArray(file) ? Promise.all(file.map(image)) : image(file))];
  }));
  return Object.fromEntries(entries);
}

/**
 * One stroke. The caller feeds it the pointer and a clock, and draws whatever
 * is still moving with show(). After end() the brush may stay alive: keep
 * calling tick() until it returns false.
 */
export function startWackyStroke(variant, { ink, clear, under, make, page, art = {}, color, ordinal = 1, text, sound,
  random = Math.random, keys = {} }, point, now) {
  const kind = brushes[wackyName(variant)];
  const between = (low, high) => Math.trunc((high - low) * random() + .5) + low;
  const channel = () => Math.trunc(random() * 255 + .5);
  const brush = {
    ink, clear, under, make, page, art, color, ordinal, text, sound, random, keys, between,
    anyColor: () => [channel(), channel(), channel()],
    spread: () => random() * 2 - 1,
    size: (kind.size ?? [5, 10, 20])[ordinal - 1],
    start: point, position: point,
  };
  let held = true;
  let drawn = false;
  let next = now + (kind.interval ?? 0);
  const mark = result => { if (result !== false) drawn = true; };

  kind.begin?.(brush, point, now);
  if (kind.still || (kind.stretch && kind.begin && wackyName(variant) === 'pyramid')) drawn = true;
  if (kind.press) mark(kind.moved(brush, point, now));

  function tick(time) {
    if (held) {
      // The program draws at most once each time it looks at the pointer.
      for (let turns = 0; kind.interval && time >= next && turns < 12; turns++) {
        mark(kind.draw(brush, brush.position, time));
        next += kind.interval;
      }
      if (kind.interval && time >= next) next = time + kind.interval;
      kind.poll?.(brush, brush.position, time);
    }
    return Boolean(kind.live?.(brush, time)) || held && Boolean(kind.interval || kind.poll);
  }

  return {
    get drawn() { return drawn; },
    setKeys(value) { brush.keys = value; },
    // Later marks belong to the picture once the stroke has been added to it.
    setInk(value) { brush.ink = value; },
    move(to, time) {
      if (same(to, brush.position)) return;
      brush.position = to;
      if (kind.moved) mark(kind.moved(brush, to, time));
    },
    tick,
    end(time) {
      held = false;
      // A tap that never moved still leaves something behind.
      if (!drawn && kind.draw) kind.draw(brush, brush.position, time);
      else if (!drawn && !kind.stretch) for (let i = 0; i < 2; i++) kind.moved(brush, brush.position, time);
      kind.end?.(brush);
    },
    show(target) { kind.show?.(brush, target); },
    // Everything still moving, where it will come to rest.
    finish(target) { kind.finish?.(brush, target); },
  };
}
