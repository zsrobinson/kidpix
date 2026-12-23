# Mega Mixer and Mixer Wand

Rebuilt in `src/mixer-effects.js` from the Mac program's i386 code. Addresses
are in the Mac binary.

- Colours go to and from whole-number HSV at `0x11c727` and `0x11c84b`.
- The 22 page effects are tools 65–86 (tray icons 3900–3921). A press applies
  the effect once, around the pressed point where the effect has a centre.
- The 12 wands are tools 87–98 (icons 3800–3811). They use brush masks 1001 to
  1003 for the three sizes. Spacing is 2 for Smear, 0 for Smooth and Color
  Remover, and 1 for the rest.
- Most wands show the picture's negative under the brush while it is held
  (`0x19f26`) and apply the effect to everything touched on release (`0x19f84`,
  then `0x19d00` and `0x164be`). Option applies it to everything not touched.
- Mosaic's wand works on whole tiles (`0x15af8`).
- Smear (`0x124680`, `0x124d6e`) carries paint along by mask / 127, and only
  while the whole brush is on the page.
- Smooth (`0x11b982`, `0x11c088`) averages 3 × 3 pixels by mask / 255.

The archives hold two more tray icons than the program has effects; the
program never shows them.
