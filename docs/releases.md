# Public releases

The current public build identifies its version, source revision and build time at [version.json](https://kidpix.zsrobinson.com/version.json). About also displays the version. Release validation includes the built-app browser suite and a repeat against the public site.

## 0.34.0

- Add Small Kids Mode: the ten crayons, the letter stamps with their recorded names, the clipboard buttons and the shorter menus. Print, Undo and the Slide Show close as they did.
- Let one text box mix fonts, sizes, colors and styles. Formatting applies to the chosen letters or to the next ones typed, through copy, paste, Undo, saving and export.
- Add Check Spelling, with suggestions that allow for spelling by sound. Learned words stay in the browser.
- Ask how to print: a full page, or a poster of 2 x 2 or 3 x 3 sheets, fitted or at its own size, and reversed for transfers.
- Export through the original's dialog: PNG, JPEG, BMP, TIFF, PDF, or a movie. Pictures and whole Slide Shows film with their animations, transitions and sounds, in 3D if asked, or at a smaller size. Text read aloud is not in the movie, because browsers do not share their voices. Where a browser cannot record, the movie choice is left out.
- Ask how an imported picture should fill the page, make stickers from movies, animations and text, and choose a picture's name in Save Picture As.
- Show the Stop button while a picture plays and the Help cursor under Extended Help, and light Undo while typing. Slide Show exports in 3D and waits for its stickers.
- Full suites: 424 Node, 1029 development, 887 built and 748 WebKit cases pass, with the existing skips. Four other cases failed once. Two led to fixes, for a movie that could open on its background color and for Enter in Check Spelling on a tablet; the other two were interrupted page loads. All four then passed repeated runs.

## 0.33.0

- Rebuild the Wacky Paint brushes, the Mega Mixer, the Mixer Wand, Sound Art and Hands-free from the original program, with its paint sounds. The Big Eraser's page effects move as they did.
- Give placed objects the original edit frame: corner handles, flips, frame-by-frame buttons, loop and path. A path keeps the speed it was drawn at.
- Rebuild the Sound Recording tray and the Record Video dialog, and keep recordings and imported files in My Sounds, My Movies and My Backgrounds.
- Choose movie frames in the Video Frames dialog, and let the trash can take a movie away.
- Add the remaining menu commands: Flatten Text, Stickers and Movies, Alphabet Text, Say It This Way, Enlarge to Fill Canvas, templates and the original shortcuts.
- Full suites: 413 Node, 981 development, 871 built and 736 WebKit cases pass, with the existing skips. The cases that failed were tests that no longer matched the rebuilt trays or that raced under load; each was corrected and repeated.

## 0.32.0

- Rebuild the Slide Show from its own control archive: numbered slots that may stay empty, dragging with an insertion line, the two-step trash, saved shows as suitcases, page advance, sounds and background color for each slide, and the 30 original transitions. Shows play full-window, loop or wait for a click, and print in the five original layouts.
- Save pictures and shows inside the browser with the original's Save and Open dialogs. New, Open, Quit and the Idea Machine ask first, and only when something would be lost.
- Bring back Extended Help and help tags with the original balloons, wording and recorded voice, and add Kid Pix Preferences.
- Run the menus across the top as the original does, with its menu names, order and shortcuts. Narrow windows keep the folding list.
- Draw dialogs, tray arrows and the paper canister with the original art. Dark sizes and shapes for the Big Eraser, wrapping rows in every tray, and Arial 48 for new text also follow the original.

## 0.31.0

- Bring back the vacuum's large hose, which sprays across the page while it washes. Its position comes from matching the tank in its artwork to the resting tank; see [the measurements](audits/firehose-hose.md).
- Drag stickers, animations, backgrounds, sounds and movies onto the page with a finger or Pencil. Tapping the page places the selected sticker, animation or movie. Backgrounds replace the drawing, so they still need a drag or double-tap.
- Keep the open picture and slide show in the browser, so a reload or a discarded tab returns to them.
- Play brush sounds through Web Audio and keep every drawing surface in the same memory, to reduce work during a stroke. The effect on a physical iPad is not measured.
- Release each interface sound's media player when it finishes, and stop a stalled sound from holding its animation. This addresses possible causes of animations stopping in a page left open; the reported cause is not confirmed.
- Move placed objects without rebuilding the others. Offer Save Image through the share sheet on touch devices. Add a Home Screen icon and full-screen launch.
- Stop development and test loads from requesting the visit counter.
- Full suites: 386 Node, 960 development, 870 built and 735 WebKit cases pass, with the existing skips. Two other cases failed once under load. One then passed 6 of 6 repeats. The other, a hover check that could pause its clock too early, also failed on 0.30.0; it is fixed and passes 30 of 30. All 17 static captures match 0.30.0.

## 0.30.0

- Add 25 original font families using 28 unchanged recovered TrueType faces. Preserve the four existing font choices, default Chalkboard/32px, and unknown saved font identities. Load only the selected or referenced faces; exclude the malformed Tabloid face.
- Keep delayed font choices bound to their original text, selection and document. Preserve focus, directional ranges and Undo/Redo; failed or cancelled loads leave committed text and defaults intact. Use Schoolhouse's four real faces and browser synthesis for single-face families.
- Prepare fonts before PNG, print, stereo, Flipbook and slide rendering. Reject stale-document output and refresh reused Canvas contexts to avoid WebKit retaining fallback text. Report restored-font failures only while the failed face is still referenced.
- Focused validation passes 158 browser checks and 378 Node checks. Independent review and correction recheck found no remaining issue within their scopes. Full suites pass 949 development, 860 built and 725 WebKit cases with existing skips; all 17 captures are RGBA-identical to accepted 0.28.1. Source-only checks pass 349 cases with 29 expected asset skips; build and Worker dry run pass. Public acceptance is recorded separately against the exact published revision and all 29 font-media bodies.
- Browser font rendering, layout and synthesis are adaptations; native references remain 0/17. Physical iPad latency, foreground idle, audio and IME remain unverified. Enlarged vacuum stays disabled and Pencil preview defaults off.

## 0.29.1

- Preserve accepted Stamp Editor pointer and keyboard input when artwork binds before release. Read the current selected stamp before accepting fallback input and before every owner-ready update, so editor/size/arrow completion order cannot cancel an unchanged selection.
- Retire cancelled Space suppression at its matching release, including after focus moves outside the control. Preserve cancellation and competing-contact rejection while permitting fresh semantic activation.
- Independent final review found no actionable issues within readiness/order/cancellation scope: 106 positive checks pass, and the prior-adapter control fails both forced editor-first cases while size-first controls pass. The scoped Chromium/WebKit dev/built matrix passes 668 cases without skips. All 372 Node checks, source-only 344 checks with 28 existing asset skips, assets, build and Worker dry run pass. Full suites pass 909 development, 821 built and 685 WebKit cases with existing skips. All 17 captures are RGBA-identical to accepted 0.28.1 without baseline changes. Public acceptance is recorded separately against the exact published revision.
- No media, artwork, source timelines, cues, history or baseline changes. Native references remain 0/17; physical iPad latency, foreground idle, audible behavior and IME remain unverified. Enlarged vacuum stays disabled and Pencil preview defaults off.

## 0.29.0

- Restore Add Picture to Slide Show's authored three-pose, silent hover loop at 100 ms per source update. Clip playback to its original 79×95 control rectangle and restore the clean backing before each frame; preserve the existing Add Picture action and sound.
- Accept only the exact source-identified 1128 resource through an explicit decoder opt-in. Preserve its unreachable trailing bytes as metadata; keep unknown tails and Play program 1039 rejected. Reuse existing artwork and clean backing, without adding media or changing baselines.
- Retire ready or pending hover playback on leave, press, cancellation, lost capture, inactivity or disposal. Independent review found no actionable issues: 92 scoped browser checks and 20 Python checks passed. All 372 Node checks, source-only 344 checks with 28 existing imported-asset skips, asset verification, build and Worker dry run pass. Full suites pass 886 development, 798 built and 662 WebKit cases with existing skips. All 17 static captures are RGBA-identical to accepted 0.28.1. Public Chromium passed 543 selected cases; one WebKit editor-opening failure was retained. Subsequent controlled readiness defects are addressed by 0.29.1 without claiming forensic proof of that original failure.
- Native references remain 0/17. Physical iPad latency, foreground idle, audible behavior and IME remain unverified; enlarged vacuum stays disabled and Pencil preview defaults off.

## 0.28.1

- Recover once from a rejected storage metadata/body read within the existing two-attempt limit. Refresh metadata and re-evaluate HTTP conditions and ranges before the retry; retain ETag pinning and streamed bodies.
- Preserve healthy-request storage call counts, cache behavior and HTTP response contracts. Persistent failures remain bounded and visible; no retry occurs after response streaming starts.
- Independent review found no objections within read-retry, HTTP, stream and cache scope. All 371 Node checks and original-sound fault replays pass; source-only checks pass with existing imported-asset skips. Packaging, deployment dry run and 43 media-heavy built-browser cases pass. All 17 captures are identical to accepted 0.28, with no media, baseline or drawing/UI source changes. Selected public acceptance passed 528 Chromium and 303 WebKit cases, all 17 captures matched, and 13 HTTP contracts passed. The historical sound-request 503 cause remains unresolved; no physical iPad latency or audio-perception fix is claimed.

## 0.28.0

- Restore non-Stamp library category arrows from eight original programs and ten draw groups, including disabled boundary artwork, finite rollover and the delayed tracking cue. Preserve category dropdowns, page navigation, tiles, Stamp controls and document history.
- Restore only the source-verified 43×62 category footprint. Add seventeen payloads and extend the secondary manifest without changing existing records or sounds.
- Keep the first accepted activation key through tracking and delayed artwork loading. A held Space gesture rejects Enter and unrelated semantic clicks, completes once on its matching release, and retains cancellation and fresh activation.
- Independent correction review found no remaining objection within keyboard/shared-default scope. Verified 362 Node checks, 862 development cases, 774 built cases and 625 WebKit cases, with existing explicit skips; source-only 334 checks pass with 28 imported-asset skips, build and deployment dry run. All 18 published media objects match their pinned hashes.
- All 17 final captures exactly match the reviewed preflight. Sixteen remain unchanged; Backgrounds changes by 791 pixels entirely within category ownership. An independent original-resource reconstruction matches the full 786,432-pixel image exactly and seven mutation controls reject corruption. Only that web baseline changes; native references and pixel tolerances are unchanged.
- Ten additional Stamp WebKit pixel assertions initially failed identically on accepted 0.27 and the candidate. A test-only follow-up isolated PNG alpha presentation, retained all raw-source pins and tolerances, and added corruption controls. Independent review passed; the expanded standard WebKit suite now passes 647 cases with three existing skips. Application rendering is unchanged. Native references stay 0/17; physical iPad feel, foreground idle and audible delivery remain unverified. Enlarged vacuum stays disabled and Pencil preview defaults off.

## 0.27.0

- Replace immediate Stamp Editor erase with the recovered seven-step normal progression: cumulative white ovals in a separate enlarged presentation, one delivered update per nominal 66 ms interval, then one final transparent browser clear and preview sync. Keep committed pixels and the small preview unchanged until completion, with one Undo checkpoint.
- Add the original operation sound 14006 independently of button tracking cues. Preserve existing images and sounds; metadata gains only the erase contract and that sound reference.
- Cancel safely on Escape, inactivity, resize, close or owner teardown. Guard history and ordinary controls during erase, preserve actual Cancel activation, and quarantine rejected contacts through their released compatibility click.
- Independent correction review found no remaining objection within correction/shared-input scope. Verified 348 Node checks, 830 development cases, 743 built cases and 595 WebKit cases, with existing explicit skips; source-only 320 checks pass with 28 imported-asset skips, build and deployment dry run. All 17 static captures are RGBA-identical to 0.26, without baseline or tolerance changes; all 37 required public media bodies match their pinned hashes.
- The pixel-center oval mask, browser scaling, transparent final storage and interruption policy are explicit browser adaptations; exact native edges/runtime, physical iPad feel, audible timing and IME behavior remain unverified. Native references stay 0/17; enlarged vacuum stays disabled and Pencil preview defaults off.
- Retain the first full-run media-receipt failures. Recognize a full-file HTTP 206 response from native Audio alongside HTTP 200 while preserving exact payload count, size, RIFF and hash checks; all twelve actual Range-delivery composition checks pass.

## 0.26.0

- Give Stamp Editor buttons, palette chips and blank chrome a shared first-contact policy. Preserve matched release, capture recovery and keyboard/assistive activation while protecting an active Pencil gesture from competing contacts and commands.
- Keep each original tracking cue owned by its control; stop and remove its observers on replacement, release, interruption or teardown. Preserve the existing artwork, geometry, pixel edits and history policies. The original 32 scripts each contain one pose; no animation sequence is invented.
- Contain closing-touch compatibility clicks across WebKit pointer-ID remapping and consume their released-sequence records without retaining each accepted touch ID. Held-contact rejection remains separate; a fresh primary down retires a cancelled sequence with no click.
- Independent correction review found no remaining objections within contact and shared-input scope. Verified 328 Node checks, 806 development cases, 720 built cases and 571 WebKit cases, with existing explicit skips; source-only 300 checks pass with 28 imported-asset skips, build and deployment dry run. All 17 captures are RGBA-identical to 0.25, with no media, baseline or tolerance changes; all 36 existing public media bodies match their pinned hashes. Native references remain 0/17; physical iPad feel, audible timing and IME safety remain unverified. The enlarged vacuum stays disabled and Pencil preview stays off by default.
- Preserve the initial public WebKit cancellation reports and correct only the test observer: accept its cancellation message when the exact outgoing fetch's AbortSignal aborted. Four classification checks and controlled browser failures keep real asset, HTTP and transport errors visible; application bodies are unchanged.

## 0.25.0

- Animate Grab Hand's Next Object and Previous Object controls with six original programs and eight source-verified draw groups. Retain Scissors' separate Make Sticker owner and source sound/cancellation behavior.
- Follow current saved scene order, wrap both directions and preserve content, empty text, media/editor nodes, clipboards and selection-only history. Reconcile stale input after edits and restore; keep singleton controls available as a no-op.
- Require pending typing to belong to its originating live editor, selected object and document epoch. Independent review and the ownership recheck found no remaining objections. Verified 313 Node checks, 787 development cases, 702 built cases and 553 WebKit cases, with existing explicit skips; source-only checks, build and deployment dry run pass. All 15 required media bodies match existing source hashes; no upload is needed.
- All 17 captures match the independently reviewed source composition. Fifteen remain identical to 0.24; the two Grab captures each differ by 272 pixels with a maximum channel difference of one, entirely inside the navigation artwork. Raw backing, registrations and alpha composition reconstruct both exactly, with five corruption controls rejected. Baselines and tolerances are unchanged.
- Preserve the initial full-run failures: two touch checks lacked a touch-enabled test context, and the exhaustive frame total omitted eight new navigation frames. Enable touch only for the new shipped navigation spec and assert exact fixture-derived coverage for all 692 frames; the complete rerun passes without application changes.
- Browser ordering and immediate reconciliation are explicit adaptations. Native observer/filter/handoff/Undo behavior, hardware IME safety and physical iPad feel remain unverified. Native references stay 0/17; the enlarged vacuum stays disabled and Pencil preview stays off by default.

## 0.24.0

- Enable Make Sticker for fresh completed ellipse and polygon Scissors selections, retaining exact browser masks, source pixels and clipboards through the existing single-step Undo/Redo transaction.
- Keep pending, held, cancelled, empty and out-of-page selections unavailable. Preserve existing polygon editing behavior and the legacy thresholds for other tiny selections; keep cookie templates excluded according to the original availability rule.
- Independent review found no release objection, with actual old-runtime controls and cancellation mutations. Verified 309 Node checks, 779 development cases, 694 built cases and 546 WebKit cases, with existing explicit skips; source-only 281 checks pass with 28 imported-asset skips, build and deployment dry run. All 17 captures are RGBA-identical to 0.23, without media or baseline changes.
- Preserve the initial exhaustive Grab-oracle timeout and failed report. Remove only unused Chromium reference-PNG serialization from the test oracle; keep every pose, expected pixel, assertion and the 30-second limit. The complete release rerun passes.
- Native contours, event/Undo behavior and physical iPad feel remain unverified; native references stay 0/17 and the enlarged vacuum stays disabled.

## 0.23.0

- Add Make Sticker for fresh rectangular and freehand Scissors selections, with its three recovered motion programs and four source-verified poses.
- Keep the original drawing and all clipboards; preserve the exact masked selection size and position. Select Grab Hand after conversion, with one browser Undo/Redo step and atomic rollback on failure.
- Keep moved, pasted and other selection styles unavailable. Native Undo, error and cancellation behavior remain unverified; the coordinated transaction is an explicit browser policy.
- Independent runtime and source-pixel reviews found no remaining release objection. Verified 309 Node checks, 777 development cases, 692 built cases and 544 WebKit cases, with explicit browser skips; source-only 281 checks pass with 28 imported-asset skips, build and deployment dry run. All 11 required public media bodies match their source hashes; no upload is needed.
- Update only the Scissors web baseline after the full-frame source oracle matched all 786,432 pixels and rejected six corruptions. Its 3,839 changed pixels stay inside the recovered control; the other 16 captures are RGBA-identical. The initial comparison failure is retained; the 19-case capture/drawing repeat passes without tolerance changes.
- The experimental Pencil option stays off by default. Native references remain 0/17; the enlarged vacuum is disabled and physical Pencil performance remains unverified.

## 0.22.0

- Add an explicit “Pencil preview (experimental)” switch in the Paint Zone menu, off by default. A browser preference remembers explicit choices without changing saved projects or document history.
- Use browser-provided estimates only for eligible pen/freehand Pencil strokes. Keep temporary marks out of saved ink, exports, clipboard and Undo/Redo; clear them on correction, release, cancellation, expiry or switching the option off.
- Keep expanded menus readable and touch-sized in tablet portrait and split view, with scrolling and viewport-aware placement. Reject remapped compatibility clicks while paper or another control owns input.
- Preserve existing native tools and display settings. Independent review found no remaining release objection. Verified 294 Node checks, 775 development cases, 690 built cases and 542 WebKit cases; browser skips are explicit. Source-only 266 checks pass with 28 imported-asset skips, build and deployment dry run. All 17 static captures are pixel-identical to 0.21, without baseline changes or new media.
- Full Chromium suites passed serially after two initial context-close trace failures exhausted temporary disk space. Failed reports are retained; source, assertions and tracing are unchanged.
- Physical Pencil accuracy and latency benefit remain unverified. Native references remain 0/17; the enlarged vacuum stays disabled.

## 0.21.0

- Animate New, Print and Help with their nine recovered programs and 29 source-verified frames. New and Print reset before their existing synchronous dispatch; Help follows its actual on/off state.
- Preserve confirmation, printing, semantic command availability, shared contact ownership and silent artwork handoff. No new media is required.
- Preserve a pending fallback press across unrelated semantic Print/Help commands, consume only the same command’s older proposal, and reject competing contacts until release or canonical modal cancellation.
- Independent review found no remaining source release objections. Verified 271 Node checks, 762 development cases, 677 built cases and 529 WebKit cases; browser skips are explicit. Source-only 243 checks pass with 28 imported-asset skips, build and deployment dry run. All 169 library/tab/command frame pins match; all 17 static captures are pixel-identical to 0.20, without baseline changes. All 42 required public media bodies match their source hashes; no upload is needed.
- No drawing-performance change is included. Native references remain 0/17; physical iPad/Pencil latency, foreground-idle causation and audible feel remain unverified. The enlarged vacuum actor remains disabled.

## 0.20.0

- Animate Save and the existing 3D Export button with their six recovered programs and twenty source-verified frames, including authored press, rest and hover playback.
- Preserve Save's existing dialog choices and stereo Export behavior. Keep command dispatch immediate, motion ownership independent of modal/download lifetime, and artwork adoption silent through held fallback input.
- Preserve static controls when required artwork programs are missing, empty or truncated; keep the existing library and tool-tab motion contracts.
- Keep semantic Save and Export activation available independently of artwork readiness while preserving physical contact ownership and the existing modal behavior.
- Verified 266 Node checks, 667 development cases, 584 built cases and 434 WebKit cases; browser skips are explicit. Source-only 242 checks pass with 24 imported-asset skips, build and deployment dry run. All 140 library/tab/command frame pins match. All 17 static captures are pixel-identical to 0.19.1, with no baseline changes. All 29 required public media bodies match their source hashes; no upload is needed. Independent review found no remaining source release objections.
- No drawing-performance change is included. Native references remain 0/17; physical iPad/Pencil latency, foreground-idle causation and audible feel remain unverified. The enlarged vacuum actor remains disabled.

## 0.19.1

- Preserve held tray controls and keyboard focus when optional tool artwork finishes loading. Artwork readiness updates presentation in place; tray and option changes retain their structural rendering.
- Keep fallback pointer and Space gestures under shared ownership through artwork handoff. Validate the original control and target at release, reject incidental contacts and stale targets, and consume compatibility clicks once.
- Independent review found no remaining source release objections. Verified 262 Node checks, 613 development cases, 533 built cases and 380 WebKit cases; browser skips are explicit. Source-only 241 checks pass with 21 imported-asset skips, build and deployment dry run. All 17 static captures are pixel-identical to 0.19, with no baseline changes. No media or source-program changes are included. Native references remain 0/17; physical iPad latency and foreground-idle causation remain unverified.

## 0.19.0

- Animate the eight tool tabs with their24 original rest, press, selected and hover programs, retaining80 source-verified frames, exact hit rectangles, sound gates and shared-script progress.
- Load and adopt artwork silently, defer ownership during held fallback input, and follow committed tray selection for pointer, keyboard and programmatic changes. Play the outgoing rest cue only on a real transition; keep other idle tabs unchanged.
- Keep a held fallback Space contact until its matching release, including when Shift is released while artwork finishes loading. Preserve once-only WebKit touch activation and the four existing library controls.
- Independent review found no remaining release objection. Verified262 Node checks,594 development cases,514 built cases and361 WebKit cases; browser skips are explicit. Source-only241 checks pass with21 imported-asset skips, build and deployment dry run. All120 Easel frame pins and684 bounded source compositions match. All17 static captures are pixel-identical to0.18, with zero web regression or comparison errors and no baseline changes. All116 required public media bodies match their local hashes, with no additions. Native references remain0/17; physical Pencil latency, foreground animation loss and audible feel remain unverified. The enlarged vacuum actor remains disabled.

## 0.18.0

- Play the original rest, press and selected sequences for Backgrounds, Stickers, Animations and Sounds & Movies, alongside their separate hover programs. Preserve shared-script progress through release and selection, group cleanup and exact registered artwork.
- Keep one activation and one cue across slow artwork handoff, cancelled keyboard input and WebKit touch compatibility clicks. Static fallback and retries remain usable. No media upload is needed; all59 existing response bodies match their source hashes.
- Independent Mac checks verify all40 authored frames. Verified253 Node checks,536 development cases,475 built cases and303 WebKit cases; browser skips are explicit. Source-only240 checks pass with13 imported-asset skips, build and deployment dry run. Independent review found no remaining release objections, including actual touchscreen once-only activation and later mouse/semantic input. All684 bounded source compositions match. All17 captures match the accepted web baselines:16 are pixel-identical to0.17, and only Backgrounds received a reviewed baseline update for its authored selected pose.
- Native references remain0/17. Physical iPad/Pencil latency, foreground-idle causation and audible feel remain unverified; the enlarged vacuum actor remains disabled.

## 0.17.0

- Added Text Cut, Copy and Paste with nine recovered source programs and the original rest, hover and tracking artwork. The document-local plaintext clipboard operates on the current editor range and preserves directional selection through Cut/Paste Undo and Redo. Native keyboard editing, whole-object menus, Grab and Scissors retain their own clipboard behavior.
- Keep copied text across box/tray changes, Clear and history, including page-wipe Undo/Redo; clear it on New/Open/document replacement. Canceled or stale held controls cannot modify replacement text. Clipboard contents are not saved with projects; OS clipboard and rich-style interoperability remain separate work.
- Retire held source proposals when pointer capture is denied and honor Escape while the text editor retains focus. Preserve the0.16 audio completion contract.
- Verified253 Node checks,508 development cases,449 built cases and266 WebKit cases; browser skips are explicit. Source-only240 checks pass with13 imported-asset skips, build and deployment dry run. All684 bounded source compositions match. Independent review found no release objections. Static captures have no web regression:16/17 are pixel-identical to0.16, with Text's changes confined to its clipboard artwork (maximum channel difference2). No baseline change is required.
- All24 required existing public media bodies match local hashes; no media upload is needed. Native references remain0/17; physical iPad/Pencil latency, audible behavior and foreground-idle causation remain unverified. No drawing-performance patch is included.

## 0.16.0

- Release UI animation completion gates when browser audio is paused, aborted, emptied, fails or its play request is rejected. Undo, Color Picker, primary/secondary tool motion and Firehose recover from interrupted audio and permit fresh actions.
- Preserve pending playback, actively playing channel1/2 gates, authored poses/cues, retained-hover behavior and existing Audio return values. Remove obsolete listeners so replacement sounds retain their own completion state.
- Real-browser interruption cases fail against the prior source and pass in Chromium/WebKit dev and built apps. Verified232 Node checks,419 development cases,368 built cases and177 WebKit cases; browser skips are explicit. Source-only220 checks pass with12 imported-asset skips, build and deployment dry run. All17 static captures are pixel-identical to0.15 and all672 source compositions match. Independent review found no release objections. No media upload or baseline change is required.
- The physical iPad foreground-idle cause, drawing latency and audible behavior remain unverified. This release does not include the rejected drawing-performance experiments; native references remain0/17.

## 0.15.0

- Bounded tool-animation backing stores to every source pose and restoration region, with a transparent sampling fringe. Drawing's three motion canvases use 272,628 nominal RGBA bytes instead of 9,437,184; this estimate excludes engine copies, images and other canvases.
- Preserved native coordinates, mode9 color arithmetic, source clipping and hit regions while keeping large transparent animation surfaces off the drawing area. Stroke sampling, pressure, randomness and history remain unchanged.
- Repeated desktop WebKit controls show improved callback coverage across Pencil, Chalk, Crayon and Marker; gains vary by input pattern and do not establish a 60 Hz or physical iPad latency fix. See [bounded-canvas measurements](audits/bounded-ui-canvas.md).
- Verified 223 Node checks, 408 development cases, 357 built cases, and 166 full WebKit cases; browser skips are explicit. All 17 static captures are pixel-identical to 0.14 without baseline changes. Source-only validation passed 211 checks with 12 imported-asset skips, build and deployment dry run. Independent review found no blocking runtime defect; its square-Eraser coverage gap is closed. No media upload is needed.
- Canonical pixel checks verify backing dimensions and CSS placement against independently recovered geometry. Full and bounded WebKit targets match across 672 source frames, and the existing wrong-origin and old-hover-clipping negatives still fail. Native references remain 0/17; the reported foreground idle failure remains unproved.

## 0.14.0

- Restored the full Crayon and Marker hover artwork by removing an excess clip from the tinted source copy. Ordinary base clipping and hit regions remain unchanged; every hover pose and restoration passes at four desktop/tablet viewport sizes in Chromium and WebKit.
- Clear stops Firehose's retained bubbling rollover while preserving the separate wipe sound. Completion, cancellation, failure and fresh hover retain their own audio ownership.
- Reused immutable brush rasters and batched Marker uploads before preview composition and commit. Repeated measurements reduce expensive canvas work while preserving delivered samples, pressure, source pixels and history. Desktop WebKit frame cadence and physical iPad latency remain open; see [performance measurements](audits/ipad-pen-performance.md).
- Verified 221 Node checks, 407 development cases and 357 built cases with one opt-in BFCache skip in each browser lane; 72 focused pinned WebKit cases passed with two explicit skips. Source-only validation passed 209 checks with 12 imported-asset skips, build and deployment dry run. All 17 static captures are pixel-identical to 0.13; no baseline changed. All 15 required existing media keys match public checksums, with no upload. Independent review found no release blockers.
- Added loaded-page lifecycle and clear-audio acceptance probes. The reported idle Safari failure is not yet reproduced or claimed fixed. Original hose placement remains unproved and its large actor stays disabled. Native references remain 0/17.

## 0.13.0

- Read speaks the selected range in the current text box, falling back to that box when the caret is collapsed. Whole-picture Play retains its existing ordered text queue and each object's voice.
- Restored Read's three original programs and four poses, including shared tracking/running progress, source sound gates and completion artwork. Enabled secondary scope is 49 rows, 155 programs and 207 poses.
- Owned speech requests prevent late completion callbacks and held Stop gestures from affecting replacement requests or other playback. Selection, text, voice, object and browser interruption retire the appropriate request.
- Preserved directional UTF-16 ranges, surrogate boundaries, multiline text and exact trailing-break caret/selection positions through focus changes. No media upload is needed; all ten required existing keys match public checksums.
- Verified 199 Node checks, 399 development cases, 350 built cases and 163 WebKit cases with one explicit Chromium-only skip. Source-only validation passed 193 cases with six asset-dependent skips, build and deployment dry run. Final independent review found no objections; all 17 captures pass existing web comparisons without changing baselines. Native references remain 0/17; physical iPad and audible speech delivery are unverified.

## 0.12.0

- Public verification covered all 323 cases across 315 initial passes and eight unchanged rechecks. The initial full run failed eight loading/navigation cases; its cause remains unresolved. All 17 live captures pass the existing web comparison rules; no native reference was accepted.

- Animated Text's previous/next voice arrows with eight source programs and ten poses, including both tracking groups, source cues and disabled boundaries. Enabled secondary scope is now 48 rows, 152 programs and 203 poses; the voice popup remains a native select.
- Preserved saved voice URIs across asynchronous catalog updates, reordered lists, missing voices and duplicate identities. Selection, save/restore and Undo/Redo synchronize the selected text object's voice without silently choosing another voice.
- Kept catalog changes scoped to voice gestures, preserving unrelated held formatting and Grab actions. Native-select sessions retain their target through blur, and selection/history update control values and artwork together.
- Verified 195 Node checks, 370 development cases, 323 built cases and 134 WebKit cases with one explicit Chromium-only skip. Source-only checks passed 189 cases with six asset-dependent skips, plus build and deployment dry run. Reviewed all 17 static captures: Text's intentional change is confined to the voice select/arrows; the other 16 captures are pixel-identical. The accepted web report has zero comparison/regression errors.
- No new media is needed; all 26 referenced keys are publicly checksum-verified. Read's selected-range speech ownership, native popup behavior, original runtime feel and physical iPad acceptance remain separate work; native references stay 0/17.

## 0.11.0

- Restored Firehose's original cumulative page-wipe paths and WaterCleaner sound, with the recovered delay and update gates. The picture freezes while the wipe runs; no extra confirmation or guessed large hose placement was added.
- Kept the clear as one Undo/Redo operation across ink, objects, background and picture tracks. Escape and browser interruption cancel without clearing the picture; contacts begun during the wipe cannot activate controls after cancellation. Existing paper preservation remains a browser policy.
- Canceled pending Stamp Editors during the wipe and protected partial-start and failed-commit cleanup. Failed commits retain the original scene clock and playback handles; Stop still controls resumed tracks.
- Verified 193 Node checks, 345 development cases, 298 built cases, 39 affected Chromium cases and 109 WebKit cases with one explicit Chromium-only skip. Source-only checks passed 187 cases with six asset-dependent skips, plus build and deployment dry run. All 17 static captures remain pixel-identical to 0.10; both required media files were publicly checksum-verified before code publication.
- The large hose actor, other Big Eraser engines, native runtime feel and physical iPad acceptance remain unverified; native references stay 0/17.

## 0.10.0

- Restored the Color Picker's seven opening poses at 30 ms and seven closing poses at 100 ms, exact clipping and source sound completion gates. Interrupted opening plays the full closing program; controls become live when opening finishes.
- Added source-mask color sampling, preview/selection separation and Eye Dropper rest/hover/tracking artwork. Pointer ownership, keyboard/custom-color access, scaled input, cancellation and failed-art retry preserve usable controls.
- Fixed recorded paths when Cut, Undo, Delete or Paste changes their target. Capture and preview clear before the edit; deleted or replaced objects cannot receive a stray path or history entry.
- Verified 193 Node checks, 330 development cases, 285 built cases, assets and build/dry run. Source-only checks passed 187 cases with six asset-dependent skips; all 17 static captures remain pixel-identical to 0.9. WebKit passed 94 cases with one explicit Chromium-only delivery skip. All 17 new media objects were publicly checksum-verified before code publication.
- Actual iPad hardware acceptance and original-program runtime feel remain unverified; native references remain 0/17.

## 0.9.0

- Animated Text's previous/next font and larger/smaller size arrows with 16 source programs and 20 poses, including tracking and boundary-disabled artwork. The enabled secondary scope is now 46 source rows, 144 programs and 193 poses.
- Added the 23 recovered size presets, bounded at 7–336. Retained the existing four browser font families, custom typed sizes, unknown saved font names, and directional text selections. Original font rasterization and native popup interiors remain outside this release.
- Kept font, numeric and Stamp library controls intact when optional animation art finishes loading. Static keyboard/pointer presses remain owned through art binding and cancel on Escape, interruption or target changes.
- Preserved library tiles through Stamp readiness and covered category focus, an active drag and later placement. Regression coverage includes category focus, immediate drags and dragging while art becomes ready.
- Verified 193 Node checks, 303 development cases and 262 built cases. The final field-spacing/capture updates also passed 45 affected cases per Chromium lane and 26 WebKit cases. Reviewed all 17 static captures; the accepted report has zero web comparison/regression errors. Source-only checks passed with six asset-dependent skips. No new media files were required.
- Expanded the WebKit lane to Text controls and library readiness: 67 cases passed with one Chromium-only delivery skip. Actual iPad hardware testing and original-runtime timing/feel remain unverified; native references stay 0/17.

## 0.8.0

- Added shared gesture ownership for drawing, objects, recorded paths and both Stamp Editors. Secondary contacts cannot take over or activate controls, including late clicks and browser-generated double-taps after the first contact releases.
- Recovered from capture loss, blur, backgrounding, resize and teardown while preserving each tool's history policy. Discrete paint actions and every polygon/curve contact release correctly; recorded paths release the canvas's actual capture on interruption or Escape.
- Added optional pressure for freehand pen Pencil, Chalk and Crayon with chronological coalesced sampling and per-dab interpolation. Mouse/finger, Marker, shapes and timed tools retain their behavior.
- Added built/public studio checks for pen pressure, capture cleanup, path interruption and mixed undo/redo. Verified 191 Node checks, 277 development cases, 236 built cases, 99 focused integration cases and four DPR2 mapping/resize cases; all 17 accepted captures remain pixel-identical.
- WebKit 27.2 passed 41 input/renderer/editor cases using the pinned Playwright container; one Chromium-only delivery case is explicitly skipped. Source-only checks pass with six asset-dependent skips. Actual iPad/Safari hardware acceptance remains separate. See [tablet input](tablet-input.md).

## 0.7.0

- Animated 19 more secondary controls using 59 complete source programs and 81 authored poses: Text alignment and independent Bold/Italic/Underline, Grab clipboard/ordering actions, and Stamp category arrows, sizes and editor entry.
- Synchronized animation state with actual text styles, selection, clipboard and category bounds. Held actions cancel when their target changes, including changes before the next animation frame; formatting preserves the direction and active end of text selections.
- Restored Stamp artwork within three separate footprints so arrows, sizes, editor controls, library tiles and the category popup coexist. Independently verified 29 source compositions and 123 restoration transitions; fixed baked arrow contamination in the clean backdrop.
- Preserved static Grab object-navigation arrows by restoring clipboard and ordering artwork within separate source footprints. Their web actions remain follow-up work.
- Kept Path, Loop Path and Play Object available in the Paint Zone menu while preserving the native Grab tray layout.
- Optional animation failures retain usable static controls. Browser coverage includes source pixels, pointer/keyboard cancellation, asset retry, editor entry, library dragging and boundary-disabled states.
- Verified 188 Node checks, 237 development browser cases, all 226 public-site cases, 226 built-browser cases and 13 exporter checks. Reviewed and accepted all 17 Ubuntu web captures; the resulting comparison report has zero web regressions/errors. Source-only checks pass with six asset-dependent cases skipped.
- iPad input hardening is the next focused milestone. Original runtime timing, sound latency and feel remain unverified; native references remain 0/17.

## 0.6.0

- Restored all 16 primary tool actors across Drawing, Painting, Bucket, Mixer, Eraser and Grab, retaining 48 source programs and 453 authored poses, exact hit regions and source sound cues.
- Animated 23 secondary selector rows: Drawing styles, Painting modes, applicable sizes and Mini Eraser shapes. Their 69 complete programs retain 92 authored poses, shared selection progress and finite rollovers.
- Preserved actor ownership through option rerenders, keyboard/pointer capture and cancellation. Optional asset failure leaves static choices usable and supports hover retry after a failed backdrop change.
- Added portable Linux source extraction, source-pixel browser coverage, checksummed sprite/audio/backdrop verification and static capture recipes across all eight tool tabs.
- Verified 157 Node checks, all 206 development browser cases and all 195 built-browser cases. Reviewed and accepted 17 Ubuntu web baselines while preserving the previous macOS baselines separately; native references were not changed.
- Stamp/Text/Grab secondary actions and original-runtime feel remain follow-up work. Native references remain 0/17; Windows source extraction provides matching artwork/sounds but does not establish runtime parity.

## 0.5.0

- Restored the paper canister's selected-texture artwork, six authored opening poses, clipping and control readiness. Delayed updates preserve every pose and its terminal hold; canceled texture loads and failed-animation fallback navigation stay coherent with history.
- Recovered native bitmap-brush spacing, integer placement, paper sampling and Marker destination-pixel math. Removed per-pixel allocations from Marker strokes; three local sparse-input trials reduced dispatch p95 from 31–44 ms to 4.5–8.8 ms while preserving tested pixels.
- Corrected source control hit regions and Firehose rollover retention, reentry and owner cleanup. Undo Guy retains every authored update, owns its cues independently, uses source rounded selection and also animates redo.
- Prevented accidental chrome text selection and native image dragging, preserved editable text selection, stopped object movement after lost capture or blur, and synchronized menu accessibility state on Escape.
- Added source-pixel and interaction regression coverage. Recovered standalone Color Picker, drawing-control and Big Eraser helpers, cursor metadata and bundled-font extraction are retained for subsequent integration; those new helpers are not enabled by this release.
- Native runtime captures remain unavailable. Resource/binary reconstruction and browser checks establish the implemented source rules, while original-app timing, palette installation and subjective feel still need a compatible running Mac environment.

## 0.4.0

- Replaced sampled Moving Paints loops with all authored clips, registered placement, source holds and sound-gated finite completion. Stationary spraying emits every 150 ms; releasing stops emission while live particles continue.
- Included live paint in snapshots, saving and PNG export; tool cleanup freezes the current pose and stops owned sounds. Fixed unified undo history when undoing a held moving stroke.
- Corrected verified grayscale mask density, random per-pixel Airbrush coverage, spatter rejection and CFG shadow/glint offsets, biases and pass order. Marker, texture, smear and stroke interpolation remain documented gaps.
- Added actual-app moving-paint and brush pixel comparisons, reusable public-site browser checks and a full-layout resize wait for Stamp Editor tests.

## 0.3.0

- Source revision `d452afb928f93d442a719d06992fda1829fdc485`; all 25 browser checks passed against the public site.

- Restored the complete Paint Shapes banks and native selection, dimensions, registration, stationary spraying and reset behavior. Removed procedural rotation/scaling from that renderer.
- Restored source button rollover sequences, timing, looping and cancellation.
- Replaced the custom Stamp Editor with the native frame, controls and palette, while preserving editable pixels, transformations, undo and saved-stamp placement.
- Improved small-screen stamp editing, duplicate-modal prevention and failed-load recovery.
- Added full-canvas source-pixel comparisons, native editor workflows and two additional comparison captures.
- Recovered complete Moving Paints data and a tested lifecycle controller; the new moving renderer is not enabled in this release.

## 0.2.1

- Corrected native cursor URLs that were resolved relative to the production stylesheet's `assets/` directory.
- Added a local built-app browser harness, with the media library streamed separately.
- Verified 13 browser checks against the public site; source revision `a04da4a593b010e46d8dc4188be5993341c7fa8f`.

## 0.2.0

- Restored native tool/size/effect selection artwork, cursors, Undo Guy expressions and source-derived 100 ms timing.
- Corrected Undo Guy face toggling and eyedropper preview/picking across placed objects.
- Added repeatable browser scenarios, a local comparison report and native-reference import support.
- Source revision `845d4090545818533f5e6604c6a2f7ca41524d6f`. The production-only cursor URL issue found during live verification was corrected in 0.2.1.
