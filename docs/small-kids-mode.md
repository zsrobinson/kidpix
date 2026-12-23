# Small Kids Mode

Go > Turn Small Kids Mode On swaps two parts of the studio and shuts others. The setting is kept with the other preferences.

| What | Evidence | Here |
| --- | --- | --- |
| Letters instead of text boxes | `RAlphaPanel` (0xe95f6): tray script 18039, 71 characters, Vogel at 36 points, seven to a row | `letterTray`, stamped in 48-pixel cells |
| Letters say their names | `AlphabetSounds.strings`: sounds 22000–22041 and 22090–22092, on opening the tray and on every choice | `letterName` |
| A clipboard of 21 colors instead of the palette | `RSmallColorPicker`, `LittlePicker.MHK`: clipboard at (15, 608), chosen color at (52, 615) | `createClipboard` |
| Print rests on its pressed picture; Go to Slide Show does nothing | Easel buttons 1049 and 1082 (button numbers, not region numbers) | both disabled |
| Undo and Redo arrows stay dark; the Undo Guy works | same function | Ctrl+Z and Ctrl+Y act as the Undo Guy |
| Menus keep Cut, Copy, Paste and the mode's own switch | menu commands disabled at 0x5e2dd | Help and About stay as well |

The original also hides the system menu bar, which a page cannot do. White letters get a gray tile here, because white on white could not be seen in the tray.
