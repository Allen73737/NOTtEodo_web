"""
Turns text into SVG outline paths, for art that must look the same everywhere (the README's
SVGs: GitHub serves them with `default-src 'none'`, which blocks embedded fonts).

stdin:  JSON list of {"font": path, "size": px, "text": str, "ls": letter-spacing px, "anchor": "start"|"middle"|"end"}
stdout: JSON list of {"d": path data with the baseline at y=0, "w": advance width in px}

Kerning comes from the font's legacy `kern` table when it has one; letter-spacing is added
after every glyph but the last, as CSS does.
"""
import json
import sys

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

_fonts: dict = {}


def load(path):
    if path not in _fonts:
        f = TTFont(path)
        kern = {}
        if "kern" in f:
            for table in f["kern"].kernTables:
                kern.update(getattr(table, "kernTable", {}))
        _fonts[path] = (f, f.getGlyphSet(), f.getBestCmap(), f["hmtx"], f["head"].unitsPerEm, kern)
    return _fonts[path]


def fmt(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def outline(req):
    f, gs, cmap, hmtx, upm, kern = load(req["font"])
    scale = req["size"] / upm
    ls = req.get("ls", 0.0)
    missing = sorted({ch for ch in req["text"] if ord(ch) not in cmap})
    if missing:
        print(f"warning: {req['font'].split('/')[-1].split(chr(92))[-1]} has no glyph for {missing!r}", file=sys.stderr)
    names = [cmap.get(ord(ch)) or ".notdef" for ch in req["text"]]
    # First pass: advances (in px), so the anchor can be applied before drawing.
    xs, x = [], 0.0
    for i, name in enumerate(names):
        xs.append(x)
        x += hmtx[name][0] * scale
        if i + 1 < len(names):
            x += kern.get((name, names[i + 1]), 0) * scale + ls
    width = x
    shift = {"middle": -width / 2, "end": -width}.get(req.get("anchor", "start"), 0.0)
    parts = []
    for name, gx in zip(names, xs):
        pen = SVGPathPen(gs, ntos=fmt)
        # Font units, y up -> px, y down, baseline at 0.
        gs[name].draw(TransformPen(pen, (scale, 0, 0, -scale, gx + shift, 0)))
        cmds = pen.getCommands()
        if cmds:
            parts.append(cmds)
    return {"d": "".join(parts), "w": round(width, 2)}


if __name__ == "__main__":
    reqs = json.loads(sys.stdin.read())
    json.dump([outline(r) for r in reqs], sys.stdout)
