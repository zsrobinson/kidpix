"""Pack whole control archives for the Slide Show and the original dialogs.

Each Mohawk archive becomes one manifest, one or more lossless atlases and its
sounds. Scripts keep their authored images, positions, waits and cues, so the
browser draws the same steps the original did.

Run it on the installed program's Data folder:
    python scripts/native-pack.py ".../Kid Pix 3D/Data"
"""

import argparse
from importlib import import_module
import json
import plistlib
from pathlib import Path
import re
import struct
import subprocess
import sys
import types

# import-ui reads the Mac installer through PyObjC; only its decoders are needed.
if "Foundation" not in sys.modules:
    try:
        import Foundation  # noqa: F401
    except ImportError:
        stub = types.ModuleType("Foundation")
        stub.NSData = stub.NSUnarchiver = None
        sys.modules["Foundation"] = stub

from PIL import Image

ui = import_module("import-ui")
decode_script = import_module("mohawk-script").decode_script
button_records = import_module("button-animation").button_records
region_rectangles = import_module("button-animation").region_rectangles

# name: (archive, button table, animated cast kept in its own atlas)
PACKS = {
    "slide-show": ("Picker.MHK", 888, [*range(18, 38), *range(64, 68), 91, 104, *range(128, 132), 133, *range(137, 243)]),
    "tray": ("Tools/Tp.MHK", None, []),
    "recorder": ("Tools/Tp.MHK", None, []),
    "slide-undo": ("PickerUndo.MHK", None, []),
    "slide-controls": ("SlideShowControls.MHK", 770, []),
    "timer": ("TimerSettings.MHK", 1889, []),
    "audio-options": ("SlideShow.MHK", 777, []),
    "transitions": ("TransSound.MHK", 777, []),
    "name": ("EnterName.MHK", 777, []),
    "sound-name": ("EnterSnd.MHK", 777, []),
    "background-color": ("RPickBgColorDlg.MHK", 777, []),
    "alphabet-text": ("RABCTextDlg.MHK", 777, []),
    "flatten": ("RFlattenDlg.MHK", 777, []),
    "pronounce": ("RPronounceDlg.MHK", 777, []),
}


def atlas(images, width):
    """Shelf-pack images, tallest first, with a clear pixel between them."""
    x = y = shelf = 0
    places = {}
    for number, image in sorted(images.items(), key=lambda item: (-item[1].height, item[0])):
        if x + image.width > width:
            x, y, shelf = 0, y + shelf + 1, 0
        places[number] = (x, y)
        x += image.width + 1
        shelf = max(shelf, image.height)
    sheet = Image.new("RGBA", (width, y + shelf))
    for number, place in places.items():
        sheet.paste(images[number], place)
    return sheet, places


def timeline(archive, resource):
    """Registered image positions and their duration in script ticks."""
    parsed = decode_script(archive[b"tSCR", resource])
    collection = parsed["collection"]
    if (b"tBMH", collection) not in archive:
        # The playback controls name another archive's bank; they own only one.
        collection, = (number for tag, number in archive if tag == b"tBMH")
    origin_x, origin_y = parsed["origin"]
    has_registers = (b"REGS", collection) in archive
    frames, sounds, tick, interval = [], [], 0, 100
    for event in parsed["events"]:
        if event["op"] == "interval":
            interval = event["ms"]
        elif event["op"] == "draw":
            parts = []
            for image_id, x, y in event["images"]:
                number = image_id & 0x7FFF
                if has_registers:
                    x -= struct.unpack_from(">h", archive[b"REGS", collection], number * 2)[0]
                    y -= struct.unpack_from(">h", archive[b"REGS", collection + 1], number * 2)[0]
                parts.append([number, origin_x + x, origin_y + y])
            frames.append([0, parts])
        elif event["op"] == "wait" and frames:
            frames[-1][0] += 1
            tick += 1
        elif event["op"] == "sound":
            sounds.append([tick, collection + event["cue"]])
    return collection, {"ms": interval, "frames": frames, "sounds": sounds}


# Only these scripts of an archive that is mostly exported elsewhere.
SOME = {"tray": {*range(18028, 18034), 18275, 18276}, "recorder": {18043, *range(18251, 18254), *range(18262, 18274), 18376}}


def export_pack(data, name, output):
    source, table, cast = PACKS[name]
    archive = ui.mohawk((data / source).read_bytes())
    folder = output / name
    folder.mkdir(parents=True, exist_ok=True)
    scripts, bank = {}, None
    for tag, resource in sorted(archive):
        if tag != b"tSCR" or resource not in SOME.get(name, {resource}):
            continue
        collection, clip = timeline(archive, resource)
        if not clip["frames"]:
            continue
        bank = collection
        scripts[resource] = clip
    count, = struct.unpack_from(">H", archive[b"tBMH", bank])
    images = {}
    for number in sorted({part[0] for clip in scripts.values() for _, parts in clip["frames"] for part in parts}):
        if 0 < number <= count:
            images[number] = ui.sprite(archive[b"tBMH", bank], number - 1)
    for clip in scripts.values():
        for frame in clip["frames"]:
            frame[1] = [part for part in frame[1] if part[0] in images]
    sheets, sprites = [], {}
    groups = [{key: value for key, value in images.items() if key not in cast},
              {key: value for key, value in images.items() if key in cast}]
    for index, group in enumerate(groups):
        if not group:
            continue
        sheet, places = atlas(group, 1024)
        filename = f"{name}/{index}.webp"
        sheet.save(output / filename, lossless=True, method=6, exact=True)
        for number, (x, y) in places.items():
            sprites[number] = [len(sheets), x, y, group[number].width, group[number].height]
        sheets.append(filename)
    buttons = []
    if table is not None:
        for record in button_records(archive[b"MBTN", table]):
            button = {"states": record["stateScripts"], "hover": record["rolloverScript"],
                      "loops": record["rolloverLoops"], "group": record["group"], "command": record["command"]}
            if record["hotspotKind"] == 2:
                button["region"] = region_rectangles(archive[b"MRGN", record["hotspotResource"]])["rectsLTRB"]
            buttons.append(button)
    regions = {resource: region_rectangles(raw)["rectsLTRB"] for (tag, resource), raw in archive.items()
               if tag == b"MRGN" and name not in SOME}
    cues = {cue for clip in scripts.values() for _, cue in clip["sounds"]}
    sounds = {}
    for cue in sorted(cues):
        if (b"tWAV", cue) in archive:
            sounds[cue] = f"{name}/{cue}.wav"
            ui.pcm_sound(archive[b"tWAV", cue], output / sounds[cue])
    manifest = {"version": 1, "source": source, "sheets": sheets, "sprites": sprites, "scripts": scripts,
                "buttons": buttons, "regions": regions, "sounds": sounds}
    (output / f"{name}.json").write_text(json.dumps(manifest, separators=(",", ":")) + "\n")
    return manifest


# Where each heading letter stands clear of its neighbours: archive, bank,
# image, run of joined columns, and the part of that run (None keeps it all).
LETTERS = {
    "A": ("TransSound.MHK", 7000, 2, 2, None), "B": ("RFlattenDlg.MHK", 8000, 2, 9, None),
    "C": ("TimerSettings.MHK", 17000, 2, 3, None), "D": ("TransSound.MHK", 7000, 2, 13, None),
    "E": ("TimerSettings.MHK", 17000, 2, 4, None), "F": ("RFlattenDlg.MHK", 8000, 2, 11, None),
    "G": ("EnterName.MHK", 7200, 2, 0, None), "H": ("RFlattenDlg.MHK", 8000, 2, 1, None),
    "I": ("TransSound.MHK", 7000, 2, 5, None), "K": ("RPickBgColorDlg.MHK", 7700, 2, 1, (0, 13)),
    "L": ("TimerSettings.MHK", 17000, 2, 11, None), "M": ("EnterName.MHK", 7200, 2, 11, None),
    "N": ("TransSound.MHK", 7000, 2, 3, None), "O": ("TransSound.MHK", 7000, 2, 8, None),
    "P": ("SlideShow.MHK", 7000, 2, 5, None), "R": ("TransSound.MHK", 7000, 2, 1, None),
    "S": ("TransSound.MHK", 7000, 2, 4, None), "T": ("TransSound.MHK", 7000, 2, 0, None),
    "U": ("TransSound.MHK", 7000, 2, 16, None), "V": ("EnterSnd.MHK", 7200, 2, 2, None),
    "W": ("RFlattenDlg.MHK", 8000, 2, 0, None), "X": ("TimerSettings.MHK", 17000, 2, 8, None),
    "Y": ("EnterName.MHK", 7200, 2, 3, (0, 14)), ":": ("TimerSettings.MHK", 17000, 2, 15, None),
    "?": ("RFlattenDlg.MHK", 8000, 2, 18, None),
}


def export_letters(data, output):
    """The headings exist only as pictures; collect their letters for new ones."""
    archives, glyphs = {}, {}
    for letter, (source, bank, number, run, part) in LETTERS.items():
        archive = archives.setdefault(source, ui.mohawk((data / source).read_bytes()))
        image = ui.sprite(archive[b"tBMH", bank], number - 1)
        alpha = image.getchannel("A")
        runs, start = [], None
        for x in range(image.width + 1):
            solid = x < image.width and max(alpha.crop((x, 0, x + 1, image.height)).tobytes()) > 40
            if solid and start is None:
                start = x
            elif not solid and start is not None:
                runs.append((start, x))
                start = None
        left, right = runs[run]
        if part:
            left, right = left + part[0], left + part[1]
        glyphs[letter] = image.crop((left, 0, right, image.height))
    sheet, places = atlas(glyphs, 256)
    sheet.save(output / "letters.webp", lossless=True, method=6, exact=True)
    manifest = {letter: [*places[letter], glyphs[letter].width, glyphs[letter].height] for letter in sorted(glyphs)}
    (output / "letters.json").write_text(json.dumps(manifest, separators=(",", ":")) + "\n")


def strings(raw):
    return [text.decode("mac_roman") for text in raw[1:].split(b"\0") if text]


def export_transitions(data, output):
    """Names, pictures and sounds for the Transitions and Sounds dialog."""
    archive = ui.mohawk((data / "Soundfx/TransitionSounds.MHK").read_bytes())
    folder = output / "effects"
    folder.mkdir(parents=True, exist_ok=True)
    names, sounds = strings(archive[b"STRL", 7500]), strings(archive[b"STRL", 8500])
    icons = {index: ui.bitmap(archive[b"tBMP", 12000 + index]) for index in range(64) if (b"tBMP", 12000 + index) in archive}
    sheet, places = atlas(icons, 512)
    sheet.save(output / "effects.webp", lossless=True, method=6, exact=True)
    for (tag, resource), raw in archive.items():
        if tag == b"tWAV":
            ui.pcm_sound(raw, folder / f"{resource}.wav")
    manifest = {"version": 1, "sheet": "effects.webp", "transitions": names, "sounds": sounds,
                "icons": {index: [*places[index], icons[index].width, icons[index].height] for index in icons},
                "waves": sorted(resource for tag, resource in archive if tag == b"tWAV")}
    (output / "effects.json").write_text(json.dumps(manifest, separators=(",", ":")) + "\n")
    return manifest


def ini_section(text, name):
    """One section of KPD5.ini: numbered values, quoted or commented out."""
    body = text.split(f"[{name}]", 1)[1].split("\n[", 1)[0]
    values = {}
    for line in body.splitlines():
        found = re.match(r'\s*(?:HelpStrings\.)?(\d+)\s*=\s*"((?:[^"\\]|\\.)*)"', line)
        if found:
            values[int(found[1])] = found[2].replace('\\"', '"').replace("\\n", "\n")
    return values


def export_help(data, output):
    """Extended Help, help tags and coaching: balloons, words and recorded speech.

    Extended Help keeps its own image numbers; the help tags' follow from 101.
    """
    images, speech = {}, {}
    for source, bank, first in (("EaselHelp.MHK", 20000, 0), ("AutoHelp.MHK", 22000, 100), ("PickerHelp.MHK", None, 0)):
        archive = ui.mohawk((data / source).read_bytes())
        if bank:
            count, = struct.unpack_from(">H", archive[b"tBMH", bank])
            images.update({first + index + 1: ui.sprite(archive[b"tBMH", bank], index) for index in range(count)})
        speech.update({resource - 20000: raw for (tag, resource), raw in archive.items() if tag == b"tWAV"})
    # Images 19 to 23 are the clean copies of the text plates the program redraws.
    images = {number: image for number, image in images.items() if number not in range(19, 24)}
    folder = output / "help"
    folder.mkdir(parents=True, exist_ok=True)
    sheet, places = atlas(images, 1024)
    sheet.save(folder / "0.webp", lossless=True, method=6, exact=True)
    text = (data.parent / "KPD5.ini").read_text(encoding="utf-8-sig", errors="replace")
    sounds = {number: int(cue) for number, cue in ini_section(text, "HelpSounds").items() if int(cue) in speech}
    for cue in sorted(speech):
        wave = folder / f"{cue}.wav"
        ui.pcm_sound(speech[cue], wave)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wave, "-ac", "1", "-b:a", "64k", wave.with_suffix(".mp3")], check=True)
        wave.unlink()
    # Coaching rings one part of a tray at a time while a clip explains it.
    tray = ui.mohawk((data / "Tools/Tp.MHK").read_bytes())
    registers = ui.mohawk((data / "EaselHelp.MHK").read_bytes())
    coaching = {}
    for name, steps in plistlib.loads((data.parent / "CoachingTags.plist").read_bytes()).items():
        for script, ring, cue in steps:
            x, y = struct.unpack_from(">hh", tray[b"tSCR", script], 16)
            left, top = (struct.unpack_from(">h", registers[b"REGS", 20000 + axis], ring * 2)[0] for axis in (0, 1))
            # The tool half's ring is registered for another place; it fits the tray exactly here.
            place = [119, 618] if ring == 3 else [x - left, y - top]
            coaching.setdefault(name, []).append([ring, *place, cue])
    manifest = {"version": 1, "source": "EaselHelp.MHK", "sheets": ["help/0.webp"], "scripts": {}, "sounds": {},
                "sprites": {number: [0, *places[number], image.width, image.height] for number, image in images.items()},
                "help": ini_section(text, "HelpStrings"), "hints": ini_section(text, "HintStrings"), "speech": sounds,
                "clips": sorted(speech), "coaching": coaching}
    (output / "help.json").write_text(json.dumps(manifest, separators=(",", ":")) + "\n")
    return manifest


def export_backdrop(data, output):
    """The empty Slide Show frame over the same stars as the Paint Zone."""
    frame = ui.bitmap(ui.mohawk((data / "Picker.MHK").read_bytes())[b"tBMP", 5000])
    stars = ui.bitmap(ui.mohawk((data / "StarySky.MHK").read_bytes())[b"tBMP", 6000]).crop((768, 336, 1792, 1104))
    stars.alpha_composite(frame)
    stars.convert("RGB").save(output / "slide-show/back.webp", lossless=True, method=6)


def export_strip(data, archive, number, count, size, output):
    """A bank whose images share one size, side by side."""
    width, height = size
    bank = ui.mohawk((data / archive).read_bytes())
    strip = Image.new("RGBA", (width * count, height))
    for index in range(count):
        if (b"tBMH", number) in bank:
            picture = ui.sprite(bank[b"tBMH", number], index)
        else:
            picture = ui.bitmap(bank[b"tBMP", number + index])
        strip.paste(picture, (index * width, 0))
    strip.save(output, lossless=True, method=6, exact=True)


def export_frame(data, output):
    """Single pictures: the plain dialog frame and button, the bare paper canister, one's own sounds."""
    bank = ui.mohawk((data / "RFlattenDlg.MHK").read_bytes())[b"tBMH", 8000]
    for name, number in (("panel", 1), ("pill", 14)):
        ui.sprite(bank, number - 1).save(output / f"{name}.webp", lossless=True, method=6, exact=True)
    easel = ui.mohawk((data / "Easel.MHK").read_bytes())[b"tBMH", 1000]
    ui.sprite(easel, 216).save(output / "canister.webp", lossless=True, method=6, exact=True)
    # What sounds of one's own look like in their tray.
    own = ui.mohawk((data / "Misc.MHK").read_bytes())
    for name, number in (("recorded-sound", 31500), ("imported-sound", 31501)):
        ui.bitmap(own[b"tBMP", number]).save(output / f"{name}.webp", lossless=True, method=6, exact=True)


def managed_resources(raw):
    """The files kept inside a .NET library's resource sets."""
    files, start = {}, -1

    def packed(at):
        value = shift = 0
        while True:
            byte = raw[at]
            at += 1
            value |= (byte & 127) << shift
            shift += 7
            if byte < 128:
                return value, at

    while (start := raw.find(struct.pack("<I", 0xBEEFCACE), start + 1)) >= 0:
        at = start + 12 + struct.unpack_from("<I", raw, start + 8)[0]
        _, count, kinds = struct.unpack_from("<III", raw, at)
        at += 12
        for _ in range(kinds):
            length, at = packed(at)
            at += length
        at += -(at - start) % 8 + 4 * count
        places = struct.unpack_from(f"<{count}I", raw, at)
        at += 4 * count
        data, = struct.unpack_from("<I", raw, at)
        for place in places:
            length, name = packed(at + 4 + place)
            offset, = struct.unpack_from("<I", raw, name + length)
            kind, value = packed(start + data + offset)
            if kind in (0x20, 0x21):
                size, = struct.unpack_from("<I", raw, value)
                files[raw[name:name + length].decode("utf-16le")] = raw[value + 4:value + 4 + size]
    return files


def export_video(data, output):
    """The Record Video dialog's round buttons."""
    files = managed_resources((data.parent / "Managed.CSharpExtension.dll").read_bytes())
    for name, source in (("record", "record"), ("recording", "recordon"), ("play", "play"), ("stop", "stop")):
        (output / f"video-{name}.png").write_bytes(files[f"videocapture/resources/{source}_l_n_a.png"])


def export_small_kids(data, output):
    """Small Kids Mode: the letter tray, the clipboard's colour patch and the characters' names."""
    tools = ui.mohawk((data / "Tools/Tp.MHK").read_bytes())
    tray = Image.new("RGBA", (1024, 768))
    for script in (18039, 18034, 18028, 18031):
        ui.render_script(tray, tools, script)
    tray.crop((113, 608, 930, 776)).save(output.parent / "libraries/letters.png")
    clipboard = ui.mohawk((data / "LittlePicker.MHK").read_bytes())[b"tBMH", 1500]
    patch = clipboard[struct.unpack_from(">I", clipboard, 12)[0]:]
    width, height, stride, _ = struct.unpack_from(">4H", patch)
    shade = Image.frombytes("L", (width, height), patch[8:8 + stride * height], "raw", "L", stride)
    Image.merge("RGBA", [Image.new("L", shade.size)] * 3 + [shade]).save(output / "clipboard-patch.png")
    folder = output / "names"
    folder.mkdir(exist_ok=True)
    for cue in (*range(22000, 22042), 22090, 22091, 22092):
        wave = folder / f"{cue}.wav"
        ui.pcm_sound(tools[b"tWAV", cue], wave)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wave, "-ac", "1", "-b:a", "64k", wave.with_suffix(".mp3")], check=True)
        wave.unlink()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("data", type=Path, help="Data folder of the installed program")
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1] / "public/original/ui/packs")
    parser.add_argument("--only", help="Export just this pack (a control archive's name, effects, help, pictures, video, kids or objects)")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    wanted = lambda name: args.only in (None, name)
    for name in filter(wanted, PACKS):
        pack = export_pack(args.data, name, args.output)
        print(f"{name}: {len(pack['scripts'])} scripts, {len(pack['sprites'])} images, {len(pack['sounds'])} sounds")
    if wanted("effects"):
        effects = export_transitions(args.data, args.output)
        print(f"effects: {len(effects['transitions'])} transitions, {len(effects['waves'])} sounds")
    if wanted("help"):
        words = export_help(args.data, args.output)
        print(f"help: {len(words['help'])} messages, {len(words['hints'])} tags, {len(words['clips'])} recordings")
    if wanted("pictures"):
        export_letters(args.data, args.output)
        export_backdrop(args.data, args.output)
        export_frame(args.data, args.output)
    if wanted("video"):
        export_video(args.data, args.output)
    if wanted("kids"):
        export_small_kids(args.data, args.output)
    if wanted("objects"):
        export_strip(args.data, "Buttons.MHK", 7000, 32, (30, 28), args.output / "object-frame.webp")
        export_strip(args.data, "PuffEffect.MHK", 1250, 7, (96, 96), args.output / "puff.webp")
