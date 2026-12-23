# Where things stand

Last updated 2026-12-23, for 0.34.0.

Kid Pix runs at <https://kidpix.zsrobinson.com>. Its [version.json](https://kidpix.zsrobinson.com/version.json) names the published version and commit. Pushing to `main` deploys it.

## What works

- All drawing, painting, bucket, mixer, stamp, text, grab and eraser tools, with the original button animations and sounds.
- Backgrounds, stickers, animations, sounds and movies, with recording and imports kept in the browser.
- Export to picture files and to movies, with or without 3D, and printing on one page or as a poster.
- Mixed styles in one text box, Check Spelling and Small Kids Mode.
- The whole Slide Show, Extended Help, help tags and Preferences, drawn from the original control archives.
- Pictures and shows saved in the browser, as My Pictures and My Slide Shows were on disk.
- iPad: finger and Apple Pencil drawing, dragging or tapping library items onto the page, Add to Home Screen, and Save Image through the share sheet.
- The open picture and slide show survive a reload. They are stored only in that browser.

## What is not settled

- **iPad feel.** Pencil lag, animations stopping in a page left open, and audio timing have only been tested in desktop engines. They need a real iPad.
- **Matching the original.** None of the 17 comparison views has a capture from the original app. Timing and artwork come from its files, not from watching it run.
- **Pencil prediction** is available but off by default.
- Saved pictures cannot be exchanged with the original app.
- **No browser equivalent.** iTunes, iPhoto and GarageBand imports, publishing to YouTube, and speech inside an exported movie.

## Where things live

| What | Where |
| --- | --- |
| Imported media, not in Git | `public/original/` on the server, and the private `kidpix-media` R2 bucket |
| Original Mac installer | `KPD3DMac.dmg` in the main checkout |
| Extracted Windows files and research | `artifacts/` in the main checkout |
| Notes and reports from before 0.31.0 | `artifacts/archive/notes-2026-12-23.tar.gz` |
| Unmerged experiments | nine local branches listed in `artifacts/archive/branches-before-cleanup.txt` |

New or changed media must reach R2 before the code that uses it. See the [README](../README.md) for commands, [releases](releases.md) for history and [tablet input](tablet-input.md) for the WebKit checks.
