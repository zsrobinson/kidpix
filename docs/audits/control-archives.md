# Control archives

`scripts/native-pack.py` exports whole Mohawk archives from the installed Windows program. Each becomes one JSON manifest, one or more lossless WebP atlases and its sounds, under `public/original/ui/packs/`. The scripts keep their authored images, positions, waits and cues; `src/native-pack.js` plays them.

| Pack | Used for |
| --- | --- |
| `slide-show`, `slide-undo`, `slide-controls`, `effects`, `transitions` | Slide Show screen, player and transition choices |
| `name`, `timer`, `audio-options`, `background-color`, `letters` | Save, page advance, sound and color dialogs |
| `help` | Balloons, wording and recorded voice for Extended Help and help tags |
| `tray`, `canister`, `panel`, `pill` | Row arrows, bare metal canister, dialog frame and buttons |

To export again, put the installed program folder in place and run the script with its folder and the output folder; `--only` limits it to one group. Upload the results to R2 before publishing code that uses them.

Transition names map to the SMPTE wipe and motion numbers in `Data/Quicktimefx`. QuickTime itself drew them, so edge softness and timing are browser versions.
