#!/usr/bin/env python3
"""Export the Wacky Paint artwork from Data/Tools/Icons.MHK.

Usage: native-wacky.py ICONS.MHK OUTPUT_DIRECTORY   (needs Pillow)

Writes the tiles as PNG and the paint drips as one opaque atlas. The drips keep
their source channels: green is the paint's strength, red its highlight and
blue its coverage. The browser colours them the way 0x1ca702 does.
"""

import importlib.util
import json
import struct
import sys
import zlib
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent


def module(name, file):
    spec = importlib.util.spec_from_file_location(name, HERE / file)
    loaded = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(loaded)
    return loaded


source = module("import_original", "import-original.py")
scripts = module("mohawk_script", "mohawk-script.py")

TILES = {
    3300: "roof", 3600: "pane", 3601: "knob", 3605: "window",
    **{3602 + i: f"panel-{i}" for i in range(3)},
    **{3606 + i: f"log-{i}" for i in range(7)},
    **{3613 + i: f"brick-{i}" for i in range(6)},
}
# Small and medium brushes use the first eight scripts, large the other sixteen.
DRIPS = range(3200, 3224)
# Scripts are authored around the middle of the 1024 by 768 screen.
CENTRE = 512, 384


def bitmap(data):
    width, height, stride, flags = struct.unpack_from(">4H", data)
    if flags == 0x2305:
        data = data[:8] + zlib.decompress(data[16:])
    elif flags != 0x2005:
        raise ValueError(f"Unsupported bitmap {flags:#x}")
    return Image.frombytes("RGBA", (width, height), data[8:], "raw", "ARGB", stride)


def sprites(data):
    count, flags = struct.unpack_from(">H4xH", data)
    if flags == 0x302:
        data = data[:8] + zlib.decompress(data[16:])
    elif flags != 2:
        raise ValueError(f"Unsupported sprite bank {flags:#x}")
    return [bitmap(data[offset:]) for offset in struct.unpack_from(f">{count}I", data, 8)]


def main(archive, output):
    output.mkdir(parents=True, exist_ok=True)
    with archive.open("rb") as file:
        library = source.Library(file)
        for resource, name in TILES.items():
            image = bitmap(library.read("tBMP", resource))
            straight = Image.frombytes("RGBa", image.size, image.tobytes()).convert("RGBA")
            straight.save(output / f"{name}.png", optimize=True)

        bank = sprites(library.read("tBMH", 3200))
        registers = [struct.unpack(f">{len(bank) + 1}h", library.read("REGS", i)[:2 * len(bank) + 2]) for i in (3200, 3201)]
        clips, used = [], {}
        for resource in DRIPS:
            script = scripts.decode_script(library.read("tSCR", resource))
            interval = next(event["ms"] for event in script["events"] if event["op"] == "interval")
            frames = []
            for event in script["events"]:
                if event["op"] != "draw":
                    continue
                # The first image of each pair is an empty one by one marker.
                sprite, x, y = event["images"][-1]
                index = sprite & 0x7FFF
                frames.append([
                    used.setdefault(index, len(used)),
                    script["origin"][0] - CENTRE[0] + x - registers[0][index],
                    script["origin"][1] - CENTRE[1] + y - registers[1][index],
                ])
            clips.append({"interval": interval, "frames": frames})

        images, x, height = [], 0, 0
        for index in used:
            width, rows = bank[index - 1].size
            images.append([x, width, rows])
            x += width
            height = max(height, rows)
        atlas = Image.new("RGB", (x, height), (0, 255, 0))
        for index, (left, _, _) in zip(used, images):
            atlas.paste(bank[index - 1].convert("RGB"), (left, 0))
        atlas.save(output / "drips.png", optimize=True)
        (output / "drips.json").write_text(json.dumps({"images": images, "clips": clips}, separators=(",", ":")))


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
