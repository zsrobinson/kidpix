// Kid Pix Preferences for this browser, starting from the original's defaults.
export const PREFERENCES_KEY = 'kidpix.preferences';
export const defaultPreferences = Object.freeze({
  toolSounds: true, addedSounds: true, readText: true,
  slideSounds: true, slideText: true, transition: 4, transitionSound: 30, seconds: 7, background: 14,
  helpTags: true, speakTags: false, speakTagsAfter: 5, coaching: false, coachingAfter: 15, readAlerts: false,
  spelling: true, smallKids: false,
  font: 'Arial, Helvetica, sans-serif', textSize: 48,
});

export function createPreferences({ storage = () => globalThis.localStorage, onChange } = {}) {
  let values = { ...defaultPreferences };
  try {
    const saved = JSON.parse(storage().getItem(PREFERENCES_KEY)) ?? {};
    for (const key of Object.keys(values)) if (typeof saved[key] === typeof values[key]) values[key] = saved[key];
  } catch { /* unavailable or damaged storage: the defaults stand */ }
  return {
    get values() { return values; },
    set(changes) {
      values = { ...values, ...changes };
      try { storage().setItem(PREFERENCES_KEY, JSON.stringify(values)); } catch { /* keep this session's choice */ }
      onChange?.(values);
    },
  };
}
