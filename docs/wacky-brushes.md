# Wacky Paint brushes

Rebuilt in `src/wacky-brushes.js` from the Mac program's i386 code. Addresses
are in the Mac binary. The program's class name is given where it differs from
the name in the tray.

| Brush | Drawing routine |
| --- | --- |
| Pyramid (RMadonna) | `0x12c8c4` |
| Drippy Paint | `0x11ab80`, `0x11a990`, `0x11a802`; tint `0x1ca702` |
| Swirls (RSpiral) | `0x1337ec` |
| Fracture (RPoly) | `0x130404`, `0x130544` |
| Triangle Swirls (RTriSpin) | `0x139d74`, `0x139ca8` |
| Green Hoops (RWhispyCircle) | `0x13a538`, `0x13a2d8` |
| Pixie Dust (RParticle) | `0x12f1f6`, `0x12fa3a`, `0x12efb0`, `0x12ef08` |
| Kooshie (RGarland) | `0x12a49a`, every 20 ms |
| Leaky Pen | `0x12bc50`, every 40 ms |
| Scratchy Pen | `0x131d36` |
| Spiral Pen, Zig Zag Pen (RLoopingLine) | `0x12c4c2` |
| Bricks | `0x114e74` |
| Window | `0x13aa04` |
| French Door | `0x118fee`, `0x119176` |
| Wood Door | `0x11961e`, `0x11976e` |
| Roof | `0x13135c` |
| Dot to Dots | `0x119af2`, `0x1199a2`, every 400 ms |
| ABC Text | `0x1149a4`, `0x1148fe` |
| Rainbow | `0x130adc`, `0x1309de` |
| Color Tiles | `0x115db2` |
| Kaleidoscope (R8WayMirror) | `0x1141fc` |
| Splats | `0x133ebe`, every 50 ms |
| Fractal Trees | `0x139922`, `0x13950c` |

Drips and pixie dust go on moving after the button is let go. Their paint
already belongs to the stroke's undo step, and a saved picture shows them where
they will come to rest.
