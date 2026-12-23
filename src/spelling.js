// Check Spelling, as the original's own checker worked: it goes through every
// text box and offers likely words, judged by letters and by sound.
export const LEARNED_KEY = 'kidpix.learned-words';

// Everything but letters, digits, _ and ' parts one word from the next.
const token = /[\p{L}\p{N}_'’]+/gu;
export function wordsIn(text) {
  const words = [];
  for (const match of text.matchAll(token)) {
    const lead = match[0].match(/^['’]*/)[0].length, word = match[0].slice(lead).replace(/['’]+$/, '');
    if (/\p{L}/u.test(word) && word.length > 1) words.push({ start: match.index + lead, end: match.index + lead + word.length, word });
  }
  return words;
}

// Swapping letters that sound alike, or doubling one, is a smaller mistake.
const alike = new Float32Array(128 * 128).fill(1);
for (let code = 0; code < 128; code++) alike[code * 129] = 0;
const near = (a, b) => { alike[a.charCodeAt() * 128 + b.charCodeAt()] = alike[b.charCodeAt() * 128 + a.charCodeAt()] = .5; };
for (const [a, b] of ['sz', 'sc', 'ck', 'kq', 'cq', 'gj', 'fv', 'uw']) near(a, b);
for (const a of 'aeiouy') for (const b of 'aeiouy') if (a !== b) near(a, b);
const spoken = [[/^kn/, 'n'], [/^wr/, 'r'], [/^wh/, 'w'], [/ph/g, 'f'], [/^sch/, 'sk'], [/gh(?=t|$)/g, ''], [/ck/g, 'k'], [/tion/g, 'shun'], [/x/g, 'ks'], [/qu/g, 'kw']];
const sound = word => spoken.reduce((result, [from, to]) => result.replace(from, to), word);

// The usual edit distance, kept to words within three letters of each other.
const reach = 3, apostrophe = 39;
const codes = word => Uint8Array.from(word, letter => Math.min(127, letter.charCodeAt()));
let older = new Float32Array(64), row = new Float32Array(64), next = new Float32Array(64);
function distance(from, to, limit) {
  const length = to.length;
  if (from.length > 60 || length > 60 || Math.abs(from.length - length) > reach) return Infinity;
  row.fill(Infinity, 0, length + 2);
  row[0] = 0;
  for (let j = 1; j <= Math.min(length, reach); j++) row[j] = row[j - 1] + (to[j - 1] === apostrophe ? .3 : 1);
  for (let i = 1; i <= from.length; i++) {
    const a = from[i - 1], first = Math.max(1, i - reach), last = Math.min(length, i + reach), drop = a === from[i - 2] ? .5 : 1;
    next.fill(Infinity, 0, length + 2);
    if (i <= reach) next[0] = i;
    let least = next[0];
    for (let j = first; j <= last; j++) {
      const b = to[j - 1];
      let cost = row[j - 1] + alike[a * 128 + b];
      const dropped = row[j] + drop, added = next[j - 1] + (b === apostrophe ? .3 : b === to[j - 2] ? .5 : 1);
      if (dropped < cost) cost = dropped;
      if (added < cost) cost = added;
      if (i > 1 && j > 1 && a === to[j - 2] && from[i - 2] === b && older[j - 2] + .6 < cost) cost = older[j - 2] + .6;
      next[j] = cost;
      if (cost < least) least = cost;
    }
    if (least > limit + .6) return Infinity;
    [older, row, next] = [row, next, older];
  }
  return row[length];
}

// Of two equally near words, a child more likely meant the everyday one.
const everyday = new Set(`the and was were have has had that this with they there their then than them what when where which who why how you your
  are said some come came from for not but all can could would should about because friend friends people little very good great like love house school
  mother father mom dad brother sister baby family dog cat bird fish horse animal dinosaur elephant monkey rainbow flower tree water color picture
  happy birthday birthdays monster princess castle rocket space planet beautiful favorite pretty funny really again always every other another before after today
  tomorrow yesterday morning night play playing draw drawing paint painting write writing read reading make made take look going went want does done don't`.split(/\s+/));
// Correct words all the same, but not ones to offer a child.
const unfit = /^(slut|whor|bitch|bastard|rap(e|es|ed|ing|ist|ists)$|sex|dick|cock(s|ed|ing)?$|penis|tit(s|ty|ties)?$|piss|crap|porn|fag|damn|goddam|hooker|boob|fart|ass(es)?$|asshole|arse|nud|orgy|orgi|heroin(s)?$|fuck|shit|cunt|nigg|vagina|erotic|naked|cum$|hell$|homo$|dyke|spic$|kike|chink|wop$|coon)/;

export async function createSpeller({ aff, dic, storage = () => globalThis.localStorage }) {
  const { default: nspell } = await import('nspell');
  const spell = nspell({ aff, dic });
  let learned = [];
  try { learned = JSON.parse(storage().getItem(LEARNED_KEY)).filter(word => typeof word === 'string'); } catch { /* nothing learned yet */ }
  for (const word of ['KidPix', 'Pix', ...learned]) spell.add(word);
  const hidden = spell.flags.NOSUGGEST;
  const known = Object.keys(spell.data).filter(word => word.length > 1 && !unfit.test(word.toLowerCase()) && !/\d/.test(word)
    && !(hidden && spell.data[word]?.includes(hidden))).map(word => { const lower = word.toLowerCase(); const said = sound(lower);
      return { word, lower, letters: codes(lower), said: said === lower ? null : codes(said), proper: lower !== word }; });
  const plain = word => word.replaceAll('’', "'");
  return {
    correct: word => spell.correct(plain(word)),
    learn(word) {
      const value = plain(word);
      spell.add(value);
      if (!learned.includes(value)) learned.push(value);
      try { storage().setItem(LEARNED_KEY, JSON.stringify(learned)); } catch { /* keep it for this visit */ }
    },
    suggest(unknown, count = 9) {
      const typed = plain(unknown), from = typed.toLowerCase(), letters = codes(from), limit = Math.max(1.6, Math.min(3, from.length * .4));
      const said = codes(sound(from));
      const upper = typed.length > 1 && typed === typed.toUpperCase(), capital = /^\p{Lu}/u.test(typed);
      const found = new Map();
      for (const entry of known) {
        let score = distance(letters, entry.letters, limit);
        if (entry.said || said.length !== letters.length) score = Math.min(score, distance(said, entry.said ?? entry.letters, limit) + .1);
        if (score > limit) continue;
        if (entry.lower[0] !== from[0]) score += .4;
        if (entry.proper && !capital) score += .6;
        if (entry.lower.endsWith("'s") && !from.includes("'")) score += 1;
        if (everyday.has(entry.lower)) score -= .8;
        const word = upper ? entry.word.toUpperCase() : capital ? entry.word[0].toUpperCase() + entry.word.slice(1) : entry.word;
        if (!(found.get(word) <= score)) found.set(word, score);
      }
      for (const word of found.keys()) if (word !== word.toLowerCase() && found.has(word.toLowerCase())) found.delete(word);
      return [...found].sort((a, b) => a[1] - b[1] || a[0].length - b[0].length || a[0].localeCompare(b[0])).slice(0, count).map(([word]) => word);
    },
  };
}

let speller = null;
export function loadSpeller() {
  return speller ??= (async () => {
    const [aff, dic] = await Promise.all([import('../node_modules/dictionary-en/index.aff?url'), import('../node_modules/dictionary-en/index.dic?url')]
      .map(async file => { const response = await fetch((await file).default); if (!response.ok) throw new Error(`dictionary ${response.status}`); return response.text(); }));
    return createSpeller({ aff, dic });
  })().catch(error => { speller = null; throw error; });
}
