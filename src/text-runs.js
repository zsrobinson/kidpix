// One text box can mix fonts, sizes, colors and styles, as the original's
// style runs did. A box of one style keeps it on itself; `runs` appears only
// when its letters differ, and always covers the whole text.
export const characterKeys = Object.freeze(['font', 'size', 'color', 'bold', 'italic', 'underline']);
const pick = style => Object.fromEntries(characterKeys.map(key => [key, style[key]]));
const same = (a, b) => characterKeys.every(key => (a[key] || '') === (b[key] || ''));

// Each stretch of one style, with where it starts and ends.
export function styleRuns(object) {
  const total = object.text.length;
  if (!object.runs?.length) return [{ start: 0, end: total, ...pick(object) }];
  const runs = [];
  let start = 0;
  for (const run of object.runs) {
    const end = Math.min(total, start + run.length);
    if (end > start) runs.push({ start, end, ...pick(run) });
    start = end;
  }
  if (!runs.length) return [{ start: 0, end: total, ...pick(object) }];
  runs.at(-1).end = total;
  return runs;
}

// Every style a box needs a font for.
export const textStylesOf = object => object.runs?.length ? styleRuns(object) : [object];

function setRuns(object, runs) {
  const merged = [];
  for (const run of runs) {
    if (run.end <= run.start) continue;
    const last = merged.at(-1);
    if (last && same(last, run)) last.end = run.end;
    else merged.push({ ...run });
  }
  if (merged.length) Object.assign(object, pick(merged[0]));
  if (merged.length > 1) object.runs = merged.map(({ start, end, ...style }) => ({ length: end - start, ...pick(style) }));
  else delete object.runs;
}

// Letters take after the one before them; the first, after itself.
export function styleAt(object, offset) {
  const runs = styleRuns(object);
  return pick(runs.find(run => offset > run.start && offset <= run.end) ?? runs[0]);
}

function cut(runs, start, end) {
  const between = [], outside = [];
  for (const run of runs) {
    if (run.start < start) outside.push({ ...run, end: Math.min(run.end, start) });
    if (run.end > start && run.start < end) between.push({ ...run, start: Math.max(run.start, start), end: Math.min(run.end, end) });
    if (run.end > end) outside.push({ ...run, start: Math.max(run.start, end) });
  }
  return { before: outside.filter(run => run.end <= start), between, after: outside.filter(run => run.start >= end) };
}

export function restyle(object, change, start = 0, end = object.text.length) {
  const style = Object.fromEntries(characterKeys.filter(key => key in change).map(key => [key, change[key]]));
  if (!Object.keys(style).length) return;
  if (!object.text.length) { delete object.runs; Object.assign(object, style); return; }
  const { before, between, after } = cut(styleRuns(object), start, end);
  setRuns(object, [...before, ...between.map(run => ({ ...run, ...style })), ...after]);
}

export const runsBetween = (object, start, end) => cut(styleRuns(object), start, end).between
  .map(({ start: from, end: to, ...style }) => ({ length: to - from, ...style }));

// Replaces letters and gives the new ones a style: their own, or a neighbor's.
export function replaceText(object, start, end, inserted, runs = null) {
  const { before, after } = cut(styleRuns(object), start, end);
  const own = runs ?? [{ length: inserted.length, ...styleAt(object, start === 0 && end > 0 ? Math.min(end, 1) : start) }];
  let at = start;
  const added = own.map(run => { const next = { ...pick(run), start: at, end: at + run.length }; at = next.end; return next; });
  const shift = inserted.length - (end - start);
  object.text = object.text.slice(0, start) + inserted + object.text.slice(end);
  if (!object.text) { delete object.runs; return; }
  setRuns(object, [...before, ...added, ...after.map(run => ({ ...run, start: run.start + shift, end: run.end + shift }))]);
}

// What typing changed, told from the text and where it left the caret.
export function textChange(old, text, caret) {
  const matches = tail => tail >= 0 && old.endsWith(text.slice(text.length - tail)) && tail <= old.length;
  let tail = Math.max(0, Math.min(text.length - caret, old.length));
  if (!old.endsWith(text.slice(text.length - tail))) tail = 0;
  const limit = Math.min(old.length, text.length) - tail;
  let start = 0;
  while (start < limit && old[start] === text[start]) start++;
  while (tail < Math.min(old.length, text.length) - start && old[old.length - 1 - tail] === text[text.length - 1 - tail]) tail++;
  return { start, end: old.length - tail, inserted: text.slice(start, text.length - tail) };
}

export const fontOf = style => `${style.italic ? 'italic' : 'normal'} ${style.bold ? 'bold' : 'normal'} ${style.size}px ${style.font}`;
export const styleCss = style => `font-family:${style.font};font-size:${style.size}px;color:${style.color};font-weight:${style.bold ? 'bold' : 'normal'};font-style:${style.italic ? 'italic' : 'normal'};text-decoration:${style.underline ? 'underline' : 'none'}`;

export const lineHeight = 1.16;

// Lines of mixed letters, broken and stacked the way the page shows them.
export function layoutRuns(object, measure) {
  const runs = styleRuns(object), lines = [];
  // The pieces of [start, end), each in one style, and how wide they are.
  function pieces(start, end) {
    return runs.filter(run => run.end > start && run.start < end).map(run => {
      const text = object.text.slice(Math.max(run.start, start), Math.min(run.end, end));
      return { text, style: run, ...measure(run, text) };
    });
  }
  const width = (start, end) => pieces(start, end).reduce((sum, piece) => sum + piece.width, 0);
  function push(start, end) {
    let parts = pieces(start, end);
    // An empty line is as tall as the letter that ended it.
    if (!parts.length) { const style = runs.find(run => run.end > start) ?? runs.at(-1); parts = [{ text: '', style, ...measure(style, ''), width: 0 }]; }
    const above = Math.max(...parts.map(part => part.above)), below = Math.max(...parts.map(part => part.below));
    lines.push({ parts, above, height: above + below, width: parts.reduce((sum, part) => sum + part.width, 0) });
  }
  const { text, width: room } = object;
  let at = 0;
  for (const paragraph of text.split('\n')) {
    const end = at + paragraph.length;
    let start = at;
    do {
      let stop = end;
      if (width(start, end) > room) {
        stop = start;
        for (let space = text.indexOf(' ', start + 1); space > 0 && space < end && width(start, space) <= room; space = text.indexOf(' ', space + 1)) stop = space;
        // A word too long for the box breaks where it must.
        if (stop === start) for (stop = start + 1; stop < end && width(start, stop + 1) <= room;) stop++;
      }
      push(start, stop);
      start = stop < end && text[stop] === ' ' ? stop + 1 : stop;
    } while (start < end);
    at = end + 1;
  }
  return lines;
}
