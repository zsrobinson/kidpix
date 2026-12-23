# Sound Art and Hands-free

Rebuilt in `src/sound-art.js` from the Mac program's i386 code and the brush
sections of `KPD3.cfg`. Addresses are in the Mac binary.

## What the program hears

`0xfef1e` takes the newest 1024 samples of a 22,050 Hz, 16-bit mono recording
(buffers of 4096, so a new look every 186 ms) and runs a plain FFT with no
window. Each of the 512 pitches gets `|X| / sqrt(1024) / 256`, cut to a whole
number. The strongest one gives the peak and its position the pitch.

Volume is `peak * amplitudeBias / 100` and pitch `position * 10 *
frequencyBias / 100`. The pitch, in degrees, is added to the hue of the chosen
colour, so black, white and grey never change.

## Following the pointer

`0x1271ba` runs about every 5 ms while the button is down, moving or not, and
draws at the point or every third pixel of the line to it. A volume under 5
counts as silence. Brushes 1–10: `0x11d974`–`0x11ef2e`. Every mark starts as a
five-pixel square around the point, moved by a random distance (up to volume ×
size, capped by `oscillation`) in a random direction (`0x127568`).

## Hands-free

Chosen brushes start in the middle of the page (`0x120cfe`) and are moved by
`0x1206f8` each time the program is idle: volume is the push and pitch the
direction, the middle pulls back with the square of the distance
(`0x1210c0`), speed stops at 50 pixels, and a small drag (`dampBias`) slows it.

Three oddities are kept because they shape the result:

- The angle is in degrees but goes to `cos` and `sin`, which want radians
  (`0x120fbc`).
- The brush's square moves twice for every step of the point, so marks swing
  twice as far from the middle as the point does. Brush 10 moves once.
- In silence the clock (`0x120bc8`) is stored as a wait and read as a time, so
  every other look is skipped when `gravityTime` is longer than a frame.

Brushes 1–10: `0x124e30`, `0x125508`, `0x125806`, `0x125b20`, `0x125e32`,
`0x126146`, `0x12647a`, `0x1268f4`, `0x126bac`, `0x12521e`.

## Chosen here

- The program moves Hands-free brushes as fast as it idles, which the code
  doesn't fix. Here it is 60 times a second.
- One undo step covers a sound and the coasting after it.
- A look that would take longer than a frame keeps moving and stops drawing.
