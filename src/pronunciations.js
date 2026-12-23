// Words Kid Pix has been taught to say, kept in this browser.
export const PRONUNCIATIONS_KEY = 'kidpix.pronunciations';
const whole = /[\p{L}\p{N}'’]+/gu;

export function createPronunciations({ storage = () => globalThis.localStorage } = {}) {
  const words = new Map();
  try {
    for (const [word, sound] of Object.entries(JSON.parse(storage().getItem(PRONUNCIATIONS_KEY)) ?? {}))
      if (typeof sound === 'string') words.set(word, sound);
  } catch { /* unavailable or damaged storage: nothing is taught yet */ }
  return {
    // An empty pronunciation forgets the word.
    teach(word, sound) {
      const key = word.trim().toLowerCase(), value = sound.trim();
      if (!key) return;
      if (value) words.set(key, value); else words.delete(key);
      try { storage().setItem(PRONUNCIATIONS_KEY, JSON.stringify(Object.fromEntries(words))); } catch { /* keep it for this visit */ }
    },
    apply(text) {
      if (!words.size) return text;
      let spoken = text;
      for (const [word, sound] of words) if (/\s/.test(word)) spoken = spoken.replace(new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu'), () => sound);
      return spoken.replace(whole, word => words.get(word.toLowerCase()) ?? word);
    },
  };
}
