// Kid Pix Preferences: the original's panes that mean something in a browser.
import { backgroundColors, loadEffects, openPanel } from './native-dialogs.js';
import { TEXT_FONTS, TEXT_SIZES } from './text-values.js';

const make = (tag, className = '', text = '') => {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
};
const colorNames = ['White', 'Pink', 'Peach', 'Light Yellow', 'Light Green', 'Light Blue', 'Lavender', 'Gray', 'Red', 'Orange', 'Yellow', 'Green',
  'Blue', 'Purple', 'Black', 'Dark Red', 'Brown', 'Olive', 'Dark Green', 'Navy', 'Indigo'];
const list = values => values.map((value, index) => [index, value]);
const seconds = values => values.map(value => [value, `${value} seconds`]);

export async function askPreferences(current) {
  const effects = await loadEffects().catch(() => ({ transitions: [], sounds: [] }));
  const panes = {
    Drawing: [
      ['toolSounds', 'Turn tool sounds on'],
      ['addedSounds', 'Play added music or sounds'],
      ['readText', 'Turn on Read-Aloud Text feature'],
      ['font', 'Font', TEXT_FONTS.map(font => [font.value, font.label])],
      ['textSize', 'Size', TEXT_SIZES.map(size => [size, size])],
    ],
    'Slide Show': [
      ['slideSounds', 'Play sounds during Slide Show'],
      ['slideText', 'Read aloud text during Slide Show'],
      ['transition', 'Transition', list(effects.transitions)],
      ['transitionSound', 'Sound', list(effects.sounds)],
      ['seconds', 'Timer', seconds([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 30, 60])],
      ['background', 'Background Color', list(colorNames.slice(0, backgroundColors.length))],
    ],
    Help: [
      ['helpTags', 'Turn automatic help tags on'],
      ['speakTags', 'Speak automatic help tag text'],
      ['speakTagsAfter', 'After', seconds([1, 3, 5, 10])],
      ['coaching', 'Provide coaching hints if no activity'],
      ['coachingAfter', 'Delay before hints', seconds([5, 10, 15, 30, 60])],
    ],
  };
  const values = { ...current };
  return openPanel({
    heading: 'Kid Pix Preferences', width: 520, height: 470,
    actions: [['Cancel', null, { cancel: true }], ['OK', () => values]],
    content() {
      const root = make('div', 'preferences'), tabs = make('div', 'preference-tabs'), pane = make('div', 'preference-pane');
      tabs.setAttribute('role', 'tablist');
      const show = name => {
        for (const tab of tabs.children) tab.setAttribute('aria-selected', String(tab.textContent === name));
        pane.replaceChildren(...panes[name].map(([key, label, choices]) => {
          const row = make('label', choices ? 'choice' : 'check');
          const field = make(choices ? 'select' : 'input');
          if (choices) {
            field.append(...choices.map(([value, text]) => new Option(text, value, false, value === values[key])));
            field.addEventListener('change', () => { values[key] = choices[field.selectedIndex][0]; });
            row.append(make('span', '', `${label}:`), field);
          } else {
            field.type = 'checkbox';
            field.checked = values[key];
            field.addEventListener('change', () => { values[key] = field.checked; });
            row.append(field, make('span', '', label));
          }
          return row;
        }));
      };
      tabs.append(...Object.keys(panes).map(name => {
        const tab = make('button', '', name);
        tab.type = 'button';
        tab.setAttribute('role', 'tab');
        tab.addEventListener('click', () => show(name));
        return tab;
      }));
      root.append(tabs, pane);
      show('Drawing');
      return root;
    },
  });
}
