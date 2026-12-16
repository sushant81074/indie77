#!/usr/bin/env python3
"""
SaffronExch game banners: one 600x800 SVG per game in src/config/catalog.js, written to
src/assets/lobby/covers-saffron/<game id>.svg. Only the exchange layout (SaffronExch) shows
them; LOGO keeps its own art (see src/config/game-art.js).

The look follows the casino tiles on the client's reference site: a dark casino poster
(stage glow, light rays, bokeh), one realistic object for the game (cards, chips, dice, a
roulette wheel, a plane, gems…) and the game's name as a big glossy wordmark at the foot.
All of it is drawn here, as our own art: no third-party images or logos.

The wordmark is turned into outlines from the site's own display font (Roboto Condensed
Bold, Apache 2.0), because an SVG shown as an <img> cannot load web fonts.

Slot machines show their own wild symbol instead of a drawn object: it is cut from the game's
symbol sheet (src/assets/slots-v2/<game>/symbols.webp, our own art) and embedded as a data URI.
Games with no wild use their collector, else their top symbol; a slot with no sheet keeps 777.

Needs fontTools, brotli (to read the woff2) and Pillow (to cut the wild from the sheet):
  python3 -m venv /tmp/covers-venv && /tmp/covers-venv/bin/pip install fonttools brotli Pillow
  /tmp/covers-venv/bin/python scripts/make-saffron-covers.py

Other exchange clients get the same banners with their own name on the corner badge, in their
own folder (src/config/game-art.js picks the folder by the brand's theme):
  .../python scripts/make-saffron-covers.py --badge "REDDY ANNA" --out covers-reddyanna
  .../python scripts/make-saffron-covers.py --badge "ROYAL WIN" --out covers-royalwin
  .../python scripts/make-saffron-covers.py --badge "1XBT" --out covers-onexbt
  .../python scripts/make-saffron-covers.py --badge "FAIRPLAY" --out covers-fairplay
Only the badge differs; everything else comes out byte-identical to the Saffron set.
"""
import argparse
import base64
import functools
import hashlib
import io
import json
import math
import os
import random
import re

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = os.path.join(ROOT, "public/fonts/roboto-condensed-latin-700.woff2")
CATALOG = os.path.join(ROOT, "src/config/catalog.js")
ARGS = argparse.ArgumentParser()
ARGS.add_argument("--badge", default="SAFFRON", help="the word on the corner badge")
ARGS.add_argument("--out", default="covers-saffron", help="folder under src/assets/lobby")
ARGS = ARGS.parse_args()
OUT = os.path.join(ROOT, "src/assets/lobby", ARGS.out)

W, H = 640, 360

# ── Font ────────────────────────────────────────────────────────────────────────────────────

font = TTFont(FONT)
GLYPHS = font.getGlyphSet()
CMAP = font.getBestCmap()
HMTX = font["hmtx"]
UPM = font["head"].unitsPerEm
CAP = font["OS/2"].sCapHeight / UPM


def text_path(text, size, x0=0.0, y0=0.0, spacing=0.0):
    """The outline of `text` at `size` px with its baseline at y0, from x0. Returns (d, width)."""
    pen = SVGPathPen(GLYPHS)
    scale = size / UPM
    x = 0.0
    for ch in text:
        name = CMAP.get(ord(ch)) or CMAP.get(ord("?"))
        GLYPHS[name].draw(TransformPen(pen, (scale, 0, 0, -scale, x0 + x, y0)))
        x += HMTX[name][0] * scale + spacing
    return compact(pen.getCommands()), max(0.0, x - spacing)


NUM = re.compile(r"-?\d+\.\d+")


def compact(d):
    """Path data with one decimal place: far smaller files, no visible difference at 600x800."""
    def short(m):
        v = f"{float(m.group()):.1f}".rstrip("0").rstrip(".")
        return "0" if v in ("-0", "") else v
    return NUM.sub(short, d)


def text_width(text, size, spacing=0.0):
    scale = size / UPM
    names = [CMAP.get(ord(c)) or CMAP.get(ord("?")) for c in text]
    return sum(HMTX[n][0] * scale for n in names) + spacing * max(0, len(text) - 1)


# ── Catalog ─────────────────────────────────────────────────────────────────────────────────


def read_games():
    src = open(CATALOG, encoding="utf-8").read()
    body = src[src.index("export const gameCategories") :]
    games, genre = [], None
    for line in body.splitlines():
        m = re.match(r'\s{4}id: "([^"]+)",', line)
        if m:
            genre = m.group(1)
            continue
        for g in re.finditer(r'\{ id: "([^"]+)", name: "([^"]+)"', line):
            games.append({"genre": genre, "id": g.group(1), "name": g.group(2)})
    return games


# ── Looks ───────────────────────────────────────────────────────────────────────────────────

PALETTES = {
    "crimson": dict(top="#5c0b0b", bot="#0d0203", glow="#ff3a24", glow2="#ffad5c", word="red"),
    "ember": dict(top="#6a2600", bot="#120500", glow="#ff7a1a", glow2="#ffe08a", word="gold"),
    "royal": dict(top="#16349a", bot="#040a24", glow="#3f7fff", glow2="#a8c8ff", word="redgold"),
    "violet": dict(top="#4c1080", bot="#0c0318", glow="#c444ff", glow2="#ff8ae4", word="gold"),
    "emerald": dict(top="#075030", bot="#010e08", glow="#22d36e", glow2="#d4ff8a", word="gold"),
    "teal": dict(top="#05484e", bot="#010c0e", glow="#1adbd4", glow2="#8affee", word="silver"),
    "ocean": dict(top="#0b3e80", bot="#020a1c", glow="#25a9ff", glow2="#8ae4ff", word="gold"),
    "burgundy": dict(top="#600c28", bot="#0e0207", glow="#ff3d7a", glow2="#ffbf66", word="gold"),
    "slate": dict(top="#2a3342", bot="#06080c", glow="#d9b35e", glow2="#ffffff", word="silver"),
    "midnight": dict(top="#121f52", bot="#03050f", glow="#7c5cff", glow2="#4ae2ff", word="neon"),
}

WORDS = {
    # stops top → bottom (a sharp light line at the middle), the outline and the glow.
    "gold": dict(stops=["#fffbe2", "#ffe17a", "#f7c63c", "#c27f0a", "#ffe9a8"], line="#3a1f00", glow="#ffb000"),
    "red": dict(stops=["#ffe6df", "#ff7258", "#ec1f10", "#8c0803", "#ff8466"], line="#2a0200", glow="#ff2a10"),
    "redgold": dict(stops=["#ffe6df", "#ff6650", "#e3180c", "#8a0703", "#ff7a5c"], line="#2a0200", glow="#ff5a20", rim="#f5c542"),
    "silver": dict(stops=["#ffffff", "#eef3f9", "#b4bfcd", "#5e6a7a", "#e4ecf5"], line="#0e141d", glow="#9fd0ff"),
    "neon": dict(stops=["#ffffff", "#c4f6ff", "#40d4ff", "#0b6fd6", "#b0f0ff"], line="#04122e", glow="#20b8ff"),
}

GENRE_PALETTES = {
    "crash": ["crimson", "crimson", "midnight", "ember", "ocean"],
    "tables": ["royal", "royal", "burgundy", "emerald", "violet"],
    "multiplayer": ["royal", "violet", "burgundy", "emerald"],
    "chess": ["slate", "slate", "midnight"],
    "rummygames": ["burgundy", "emerald", "royal"],
    "solocards": ["emerald", "royal", "burgundy"],
    "trickcards": ["burgundy", "royal", "emerald", "violet"],
    "classiccards": ["royal", "burgundy", "emerald"],
    "slots": ["violet", "violet", "ember", "midnight", "burgundy", "emerald"],
    "mines": ["teal", "teal", "midnight", "ocean"],
    "lottery": ["ocean", "ocean", "violet", "midnight"],
    "instant": ["ocean", "violet", "ember", "teal", "midnight", "crimson", "emerald"],
    "roulette": ["emerald", "emerald", "burgundy", "royal"],
}

TAGLINES = {
    "crash": "CRASH GAME",
    "tables": "CASINO TABLE",
    "multiplayer": "MULTIPLAYER",
    "chess": "CHESS",
    "rummygames": "RUMMY",
    "solocards": "CARD GAME",
    "trickcards": "CARD GAME",
    "classiccards": "CARD GAME",
    "slots": "SLOTS",
    "mines": "MINES",
    "lottery": "LOTTERY",
    "instant": "INSTANT WIN",
    "roulette": "ROULETTE",
}

# Which object a game shows: the first rule whose words match its name or id wins, then its genre.
MOTIF_RULES = [
    (r"velvet bull", "cardschips"),
    (r"canyon stampede|golden mane|sunfire pharaoh", "coin"),
    (r"winter howl", "gem"),
    (r"aviator|plane crash|\baero\b", "plane"),
    (r"jet|carrier", "jet"),
    (r"rocket(?! parade| dice)|blast off|astronaut", "rocket"),
    (r"balloon", "balloon"),
    (r"market", "candles"),
    (r"roulette", "roulette"),
    (r"wheel|spin\b|color spin|lucky spin|spin strike", "fortune"),
    (r"cricket|six or out|fielder|striker", "cricket"),
    (r"football|goal|penalty", "football"),
    (r"plinko|boom basket", "plinko"),
    (r"dice|\bk3\b|big small|fish prawn|7 up|bozó|ludo|snakes|double roll|magic dice", "dice"),
    (r"coin|heads|thimbles|panda|lantern|treasury|tiki|idol", "coin"),
    (r"color|colour", "colorballs"),
    (r"keno|bingo|loto|lottery|ball|\b5d\b|quick 3d|digits|win go|lines|more or less|vortex|twist|popcorn", "balls"),
    (r"mines|stone|jewel|gems|prism|jade|vault|heist|tower|stairs|chicken|zombie|magnet|forest|rock paper", "gem"),
    (r"seven|neon|storm|blazing|star vault|rocket parade|trio", "seven"),
    (r"fruit|orchard|harvest|clover|paws|ember dragon|wire", "cherries"),
    (r"chess|check|king of the hill|atomic|crazyhouse|antichess|horde|racing kings", "chess"),
    (r"carrom", "carrom"),
    (r"tiles", "tiles"),
]
GENRE_MOTIF = {
    "crash": "curve",
    "tables": "cardschips",
    "multiplayer": "cards",
    "chess": "chess",
    "rummygames": "cards",
    "solocards": "cards",
    "trickcards": "cards",
    "classiccards": "cards",
    "slots": "seven",
    "mines": "gem",
    "lottery": "balls",
    "instant": "dice",
    "roulette": "roulette",
}


# ── Drawing helpers ─────────────────────────────────────────────────────────────────────────


def stops_xml(stops):
    out = []
    for o, c, a in stops:
        op = "" if a is None else f' stop-opacity="{a}"'
        out.append(f'<stop offset="{o}" stop-color="{c}"{op}/>')
    return "".join(out)


class Svg:
    def __init__(self, rng):
        self.defs, self.body, self.n, self.rng = [], [], 0, rng
        self.seen = {}  # gradient markup -> id, so an identical gradient is defined once

    def id(self, prefix="g"):
        self.n += 1
        return f"{prefix}{self.n}"

    def lin(self, stops, x1=0, y1=0, x2=0, y2=1, units=None):
        u = f' gradientUnits="{units}"' if units else ""
        return self._grad("l", f'linearGradient x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}"{u}', stops_xml(stops), "linearGradient")

    def _grad(self, prefix, head, stops, tag):
        key = head + stops
        if key not in self.seen:
            gid = self.id(prefix)
            self.seen[key] = gid
            self.defs.append(f'<{head} id="{gid}">{stops}</{tag}>')
        return f"url(#{self.seen[key]})"

    def rad(self, stops, cx=0.5, cy=0.5, r=0.5, fx=None, fy=None, units=None):
        u = f' gradientUnits="{units}"' if units else ""
        f = f' fx="{fx}" fy="{fy}"' if fx is not None else ""
        return self._grad("r", f'radialGradient cx="{cx}" cy="{cy}" r="{r}"{f}{u}', stops_xml(stops), "radialGradient")

    def add(self, s):
        self.body.append(s)

    def render(self, title):
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">'
            f"<title>{title}</title><defs>{''.join(self.defs)}</defs>{''.join(self.body)}</svg>\n"
        )


def shade(hex_colour, f):
    """Lighter (f > 0) or darker (f < 0) version of a colour."""
    h = hex_colour.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) for i in (0, 2, 4))
    if f >= 0:
        r, g, b = (round(c + (255 - c) * f) for c in (r, g, b))
    else:
        r, g, b = (round(c * (1 + f)) for c in (r, g, b))
    return f"#{r:02x}{g:02x}{b:02x}"


def star4(cx, cy, r, colour="#fff", opacity=0.9):
    k = r * 0.18
    return (
        f'<path d="M{cx},{cy - r} L{cx + k},{cy - k} L{cx + r},{cy} L{cx + k},{cy + k} L{cx},{cy + r} '
        f'L{cx - k},{cy + k} L{cx - r},{cy} L{cx - k},{cy - k}Z" fill="{colour}" opacity="{opacity}"/>'
    )


def sphere(svg, cx, cy, r, colour, light=0.55):
    fill = svg.rad([(0, shade(colour, light), None), (0.45, colour, None), (1, shade(colour, -0.65), None)], cx=0.38, cy=0.32, r=0.75)
    shine = svg.rad([(0, "#ffffff", 0.85), (1, "#ffffff", 0)])
    return (
        f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}"/>'
        f'<ellipse cx="{cx - r * 0.32}" cy="{cy - r * 0.42}" rx="{r * 0.36}" ry="{r * 0.22}" fill="{shine}" transform="rotate(-30 {cx - r * 0.32} {cy - r * 0.42})"/>'
    )


def shadow(svg, cx, cy, rx, ry, opacity=0.55):
    fill = svg.rad([(0, "#000", opacity), (1, "#000", 0)])
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}"/>'


# ── Objects ─────────────────────────────────────────────────────────────────────────────────

SUITS = {
    "H": ("M0,35 C-5,28 -50,2 -50,-22 C-50,-42 -32,-50 -20,-50 C-8,-50 0,-40 0,-32 C0,-40 8,-50 20,-50 C32,-50 50,-42 50,-22 C50,2 5,28 0,35Z", "#d4111e"),
    "D": ("M0,-50 L36,0 L0,50 L-36,0Z", "#d4111e"),
    "S": (
        "M0,-50 C5,-40 50,-12 50,10 C50,28 36,36 24,36 C14,36 6,30 3,24 C4,34 8,42 14,50 L-14,50 C-8,42 -4,34 -3,24 "
        "C-6,30 -14,36 -24,36 C-36,36 -50,28 -50,10 C-50,-12 -5,-40 0,-50Z",
        "#121212",
    ),
    "C": (
        "M0,-46 A21,21 0 1 1 -0.1,-46Z M-23,-4 A21,21 0 1 1 -23.1,-4Z M23,-4 A21,21 0 1 1 22.9,-4Z "
        "M-5,8 C-5,30 -11,42 -17,50 L17,50 C11,42 5,30 5,8Z",
        "#121212",
    ),
}


def suit(code, cx, cy, size):
    d, colour = SUITS[code]
    k = size / 100
    if code == "C":
        # Three lobes as circles, then the stem.
        return (
            f'<g transform="translate({cx} {cy}) scale({k})" fill="{colour}">'
            '<circle cx="0" cy="-25" r="21"/><circle cx="-23" cy="5" r="21"/><circle cx="23" cy="5" r="21"/>'
            '<path d="M-5,8 C-5,30 -11,42 -17,50 L17,50 C11,42 5,30 5,8Z"/></g>'
        )
    return f'<path d="{d}" fill="{colour}" transform="translate({cx} {cy}) scale({k})"/>'


def card(svg, rank, code, w=150, h=212):
    """A playing card drawn around (0, 0)."""
    colour = SUITS[code][1]
    face = svg.lin([(0, "#ffffff", None), (1, "#e9e6df", None)])
    rd, rw = text_path(rank, 40)
    x0, y0 = -w / 2, -h / 2
    out = [
        f'<rect x="{x0 + 7}" y="{y0 + 10}" width="{w}" height="{h}" rx="13" fill="#000" opacity="0.45"/>',
        f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" rx="13" fill="{face}" stroke="#b9b4a8" stroke-width="1.6"/>',
        f'<rect x="{x0 + 7}" y="{y0 + 7}" width="{w - 14}" height="{h - 14}" rx="9" fill="none" stroke="{colour}" stroke-opacity="0.18" stroke-width="1.5"/>',
        f'<path d="{rd}" fill="{colour}" transform="translate({x0 + 12} {y0 + 46})"/>',
        suit(code, x0 + 12 + rw / 2, y0 + 66, 20),
        f'<g transform="rotate(180)"><path d="{rd}" fill="{colour}" transform="translate({x0 + 12} {y0 + 46})"/>{suit(code, x0 + 12 + rw / 2, y0 + 66, 20)}</g>',
        suit(code, 0, 6, 74),
    ]
    return "".join(out)


def fan(svg, cards, cx=300, pivot_y=600, lift=330, spread=15, scale=1.0):
    n = len(cards)
    out = []
    for i, (rank, code) in enumerate(cards):
        a = (i - (n - 1) / 2) * spread
        out.append(
            f'<g transform="rotate({a:.1f} {cx} {pivot_y}) translate({cx} {pivot_y - lift}) scale({scale})">{card(svg, rank, code)}</g>'
        )
    return "".join(out)


def chip(svg, cx, cy, colour, rx=66, ry=24, t=11):
    side = svg.lin([(0, shade(colour, -0.35), None), (0.5, shade(colour, -0.1), None), (1, shade(colour, -0.55), None)], 0, 0, 1, 0)
    top = svg.rad([(0, shade(colour, 0.35), None), (0.7, colour, None), (1, shade(colour, -0.3), None)], cx=0.4, cy=0.35, r=0.7)
    return (
        f'<path d="M{cx - rx},{cy} L{cx - rx},{cy + t} A{rx},{ry} 0 0 0 {cx + rx},{cy + t} L{cx + rx},{cy} A{rx},{ry} 0 0 1 {cx - rx},{cy}Z" fill="{side}"/>'
        f'<path d="M{cx - rx},{cy + t / 2} A{rx},{ry} 0 0 0 {cx + rx},{cy + t / 2}" fill="none" stroke="#fff" stroke-width="{t * 0.7}" stroke-dasharray="12 14" opacity="0.85"/>'
        f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{top}"/>'
        f'<ellipse cx="{cx}" cy="{cy}" rx="{rx * 0.84}" ry="{ry * 0.84}" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="11 13" opacity="0.9"/>'
        f'<ellipse cx="{cx}" cy="{cy}" rx="{rx * 0.58}" ry="{ry * 0.58}" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="1.6"/>'
    )


def chip_stack(svg, cx, base_y, colours, rx=66, ry=24, t=11):
    out = [shadow(svg, cx, base_y + t + 6, rx * 1.25, ry * 1.1)]
    for i, c in enumerate(colours):
        out.append(chip(svg, cx, base_y - i * (t + 1), c, rx, ry, t))
    return "".join(out)


def die(svg, cx, cy, s, faces, colour="#e01f1f"):
    """An isometric die: top, left and right faces showing `faces` pips."""
    k = 0.866
    top = svg.lin([(0, shade(colour, 0.25), None), (1, colour, None)])
    left = svg.lin([(0, shade(colour, -0.15), None), (1, shade(colour, -0.4), None)])
    right = svg.lin([(0, shade(colour, -0.4), None), (1, shade(colour, -0.62), None)])
    pts = {
        "top": [(cx, cy - s), (cx + k * s, cy - s / 2), (cx, cy), (cx - k * s, cy - s / 2)],
        "left": [(cx - k * s, cy - s / 2), (cx, cy), (cx, cy + s), (cx - k * s, cy + s / 2)],
        "right": [(cx, cy), (cx + k * s, cy - s / 2), (cx + k * s, cy + s / 2), (cx, cy + s)],
    }
    frames = {
        "top": ((cx - k * s, cy - s / 2), (k * s, -s / 2), (k * s, s / 2)),
        "left": ((cx - k * s, cy - s / 2), (k * s, s / 2), (0, s)),
        "right": ((cx, cy), (k * s, -s / 2), (0, s)),
    }
    pip_at = {
        1: [(0.5, 0.5)],
        2: [(0.27, 0.27), (0.73, 0.73)],
        3: [(0.25, 0.25), (0.5, 0.5), (0.75, 0.75)],
        4: [(0.27, 0.27), (0.73, 0.27), (0.27, 0.73), (0.73, 0.73)],
        5: [(0.25, 0.25), (0.75, 0.25), (0.5, 0.5), (0.25, 0.75), (0.75, 0.75)],
        6: [(0.27, 0.22), (0.73, 0.22), (0.27, 0.5), (0.73, 0.5), (0.27, 0.78), (0.73, 0.78)],
    }
    out = [shadow(svg, cx, cy + s + 8, s * 1.15, s * 0.32)]
    for name, fill in (("left", left), ("right", right), ("top", top)):
        p = " ".join(f"{x:.1f},{y:.1f}" for x, y in pts[name])
        out.append(f'<polygon points="{p}" fill="{fill}" stroke="{fill}" stroke-width="10" stroke-linejoin="round"/>')
    for (name, n) in zip(("top", "left", "right"), faces):
        (ox, oy), (ux, uy), (vx, vy) = frames[name]
        dots = "".join(f'<circle cx="{x}" cy="{y}" r="0.085"/>' for x, y in pip_at[n])
        out.append(f'<g transform="matrix({ux:.2f} {uy:.2f} {vx:.2f} {vy:.2f} {ox:.1f} {oy:.1f})" fill="#fff7f2">{dots}</g>')
    out.append(f'<path d="M{cx - k * s + 6},{cy - s / 2 + 3} L{cx - 2},{cy - s + 6}" stroke="#fff" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round"/>')
    return "".join(out)


def gem(svg, cx, cy, size, hue):
    s = size / 300
    P = lambda x, y: (cx + x * s, cy + y * s)
    T1, T2 = P(-70, -90), P(70, -90)
    G = [P(-150, -30), P(-75, -30), P(0, -30), P(75, -30), P(150, -30)]
    C = P(0, 150)
    facets = [
        ([G[0], T1, G[1]], 0.35),
        ([T1, G[2], G[1]], 0.6),
        ([T1, T2, G[2]], 0.85),
        ([T2, G[3], G[2]], 0.45),
        ([T2, G[4], G[3]], 0.15),
        ([G[0], G[1], C], -0.15),
        ([G[1], G[2], C], 0.25),
        ([G[2], G[3], C], -0.35),
        ([G[3], G[4], C], -0.6),
    ]
    out = [shadow(svg, cx, cy + 165 * s, 150 * s, 26 * s)]
    halo = svg.rad([(0, hue, 0.55), (1, hue, 0)])
    out.append(f'<circle cx="{cx}" cy="{cy}" r="{210 * s}" fill="{halo}"/>')
    for pts, f in facets:
        p = " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)
        out.append(f'<polygon points="{p}" fill="{shade(hue, f)}" stroke="#ffffff" stroke-opacity="0.55" stroke-width="{1.4 * max(s, 0.6):.2f}" stroke-linejoin="round"/>')
    out.append(star4(*P(-40, -78), 26 * s))
    out.append(star4(*P(95, -20), 18 * s, opacity=0.8))
    return "".join(out)


def bomb(svg, cx, cy, r):
    body = svg.rad([(0, "#6a7280", None), (0.45, "#262a31", None), (1, "#050607", None)], cx=0.36, cy=0.32, r=0.75)
    spark = svg.rad([(0, "#ffffff", 1), (0.3, "#ffd34a", 0.95), (1, "#ff5a00", 0)])
    return (
        shadow(svg, cx, cy + r + 6, r * 1.1, r * 0.26)
        + f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{body}"/>'
        + f'<rect x="{cx + r * 0.38}" y="{cy - r * 1.02}" width="{r * 0.42}" height="{r * 0.34}" rx="4" fill="#3a3f47" transform="rotate(35 {cx + r * 0.6} {cy - r * 0.85})"/>'
        + f'<path d="M{cx + r * 0.72},{cy - r * 1.05} C{cx + r * 0.95},{cy - r * 1.5} {cx + r * 1.3},{cy - r * 1.3} {cx + r * 1.35},{cy - r * 1.6}" fill="none" stroke="#c9a46a" stroke-width="5" stroke-linecap="round"/>'
        + f'<circle cx="{cx + r * 1.35}" cy="{cy - r * 1.6}" r="{r * 0.5}" fill="{spark}"/>'
        + star4(cx + r * 1.35, cy - r * 1.6, r * 0.45)
        + f'<ellipse cx="{cx - r * 0.35}" cy="{cy - r * 0.4}" rx="{r * 0.28}" ry="{r * 0.16}" fill="#fff" opacity="0.35" transform="rotate(-35 {cx - r * 0.35} {cy - r * 0.4})"/>'
    )


def motif_plane(svg, palette, game):
    name = game["name"].lower()
    body = {"plane crash": ("#ffe07a", "#c88a12", "#5a3a00")}.get(name, ("#ff5a45", "#d11c12", "#4a0805"))
    if "aero" in name:
        body = ("#f2f6fb", "#9aa7b8", "#20262e")
    red = svg.lin([(0, body[0], None), (0.5, body[1], None), (1, shade(body[1], -0.35), None)])
    glass = svg.lin([(0, "#e8f6ff", None), (1, "#7fb8e0", None)])
    trail = svg.lin([(0, palette["glow"], 0), (1, palette["glow"], 1)], 0, 0, 1, 0)
    fill = svg.lin([(0, palette["glow"], 0.0), (1, palette["glow"], 0.45)], 0, 1, 0, 0)
    out = [
        f'<path d="M-20,560 C150,555 300,500 420,360 L420,620 L-20,620Z" fill="{fill}"/>',
        f'<path d="M-20,560 C150,555 300,500 420,360" fill="none" stroke="{trail}" stroke-width="9" stroke-linecap="round"/>',
    ]
    for i in range(5):
        y = 250 + i * 34
        out.append(f'<path d="M{60 + i * 12},{y + 90} L{230 + i * 8},{y}" stroke="#fff" stroke-opacity="{0.12 + 0.04 * i:.2f}" stroke-width="3" stroke-linecap="round"/>')
    l = body[2]
    out.append(
        f'<g transform="translate(420 330) rotate(-22) scale(3.3)" stroke="{l}" stroke-linejoin="round" stroke-linecap="round">'
        f'<path d="M-38 0 L-54 -1 C-58 1 -57 5 -52 5 L-37 4 Z" fill="{shade(body[1], -0.25)}" stroke-width="1.2"/>'
        f'<path d="M-34 -8 C-40 -18 -45 -30 -51 -31 C-57 -32 -58.5 -24 -56 -4 Z" fill="{red}" stroke-width="1.2"/>'
        f'<path d="M30 -10 C14 -13 -12 -12 -32 -7 L-55 -4 L-56 2 C-32 6 0 10 30 10 Z" fill="{red}" stroke-width="1.4"/>'
        '<path d="M26 -8.5 C10 -11 -12 -10.5 -40 -5.5" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="1"/>'
        f'<path d="M0 -11 C3 -21 17 -22 24 -11.5 Z" fill="{glass}" stroke-width="1.2"/>'
        f'<path d="M22 4 L-14 5 C-19 9 -17 15 -10 16 L24 13 C29 12 29 6 22 4 Z" fill="{shade(body[1], -0.1)}" stroke-width="1.3"/>'
        f'<path d="M28 -11.5 C36 -13.5 43 -12 46.5 -8.5 L46.5 8.5 C43 12 36 13.5 28 12 Z" fill="{red}" stroke-width="1.4"/>'
        '<ellipse cx="55" cy="0" rx="3.2" ry="27" fill="#fff" fill-opacity="0.18" stroke="none"/>'
        f'<path d="M54 0 Q57 -12 54.5 -24 Q52 -12 54 0 Z" fill="{body[1]}" stroke-width="0.9"/>'
        f'<path d="M54 0 Q57 12 54.5 24 Q52 12 54 0 Z" fill="{shade(body[1], -0.3)}" stroke-width="0.9"/>'
        f'<path d="M46.5 -6.5 C52 -5.5 55.5 -2 56 0 C55.5 2 52 5.5 46.5 6.5 Z" fill="{red}" stroke-width="1.2"/>'
        "</g>"
    )
    return "".join(out)


def motif_jet(svg, palette, game):
    metal = svg.lin([(0, "#3e4652", None), (0.45, "#e6ecf3", None), (0.55, "#c3ccd8", None), (1, "#2c333d", None)], 0, 0, 1, 0)
    glass = svg.lin([(0, "#fff4c2", None), (1, "#c98a12", None)])
    flame = svg.lin([(0, "#ffffff", 1), (0.25, "#ffd34a", 1), (0.6, "#ff6a00", 0.8), (1, "#ff2a00", 0)])
    out = []
    for i in range(7):
        x = 90 + i * 60
        out.append(f'<path d="M{x},{520 - i * 10} L{x - 70},{620 - i * 6}" stroke="#fff" stroke-opacity="0.1" stroke-width="2.5" stroke-linecap="round"/>')
    out.append(
        f'<g transform="translate(300 300) rotate(38)">'
        f'<path d="M-11,160 L0,300 L11,160Z" fill="{flame}"/>'
        f'<path d="M18,-10 L160,95 L160,118 L18,82Z" fill="{metal}" stroke="#1a1f26" stroke-width="2.5" stroke-linejoin="round"/>'
        f'<path d="M-18,-10 L-160,95 L-160,118 L-18,82Z" fill="{metal}" stroke="#1a1f26" stroke-width="2.5" stroke-linejoin="round"/>'
        f'<path d="M14,108 L72,160 L72,174 L12,152Z" fill="{metal}" stroke="#1a1f26" stroke-width="2" stroke-linejoin="round"/>'
        f'<path d="M-14,108 L-72,160 L-72,174 L-12,152Z" fill="{metal}" stroke="#1a1f26" stroke-width="2" stroke-linejoin="round"/>'
        f'<path d="M0,-190 C14,-160 19,-90 19,-20 L19,120 L11,165 L-11,165 L-19,120 L-19,-20 C-19,-90 -14,-160 0,-190Z" fill="{metal}" stroke="#1a1f26" stroke-width="2.5"/>'
        f'<ellipse cx="0" cy="-95" rx="9" ry="34" fill="{glass}" stroke="#1a1f26" stroke-width="1.5"/>'
        '<path d="M0,-185 L0,150" stroke="#fff" stroke-opacity="0.35" stroke-width="1.5"/>'
        "</g>"
    )
    return "".join(out)


def motif_rocket(svg, palette, game):
    metal = svg.lin([(0, "#59616d", None), (0.4, "#f4f7fb", None), (0.6, "#d3dae4", None), (1, "#3a414c", None)], 0, 0, 1, 0)
    red = svg.lin([(0, "#7a0a06", None), (0.4, "#ff4a32", None), (1, "#7a0a06", None)], 0, 0, 1, 0)
    flame = svg.lin([(0, "#ffffff", 1), (0.2, "#ffe066", 1), (0.6, "#ff7a00", 0.85), (1, "#ff3000", 0)])
    glass = svg.rad([(0, "#c8f0ff", None), (0.6, "#2a8ad6", None), (1, "#0a2c55", None)], cx=0.35, cy=0.35)
    smoke = svg.rad([(0, "#d9dde4", 0.55), (1, "#d9dde4", 0)])
    out = [f'<circle cx="{150 + i * 40}" cy="{520 - (i % 2) * 20}" r="{60 + (i % 3) * 14}" fill="{smoke}"/>' for i in range(8)]
    out.append(
        f'<g transform="translate(320 300) rotate(28) scale(0.95)">'
        f'<path d="M-34,150 C-28,220 -10,270 0,330 C10,270 28,220 34,150Z" fill="{flame}"/>'
        f'<path d="M-50,40 L-104,140 L-104,168 L-50,122Z" fill="{red}" stroke="#2a0402" stroke-width="2.5" stroke-linejoin="round"/>'
        f'<path d="M50,40 L104,140 L104,168 L50,122Z" fill="{red}" stroke="#2a0402" stroke-width="2.5" stroke-linejoin="round"/>'
        f'<path d="M0,-200 C42,-148 52,-62 52,40 L52,124 L-52,124 L-52,40 C-52,-62 -42,-148 0,-200Z" fill="{metal}" stroke="#1d2229" stroke-width="2.5"/>'
        f'<path d="M0,-200 C28,-166 41,-128 46,-96 L-46,-96 C-41,-128 -28,-166 0,-200Z" fill="{red}" stroke="#2a0402" stroke-width="2.5"/>'
        f'<circle cx="0" cy="-30" r="25" fill="{glass}" stroke="#9aa3ae" stroke-width="7"/>'
        f'<path d="M-36,124 L-44,152 L44,152 L36,124Z" fill="#2a2f37" stroke="#111" stroke-width="2"/>'
        f'<path d="M-5,124 L-5,170 L5,170 L5,124Z" fill="{red}"/>'
        "</g>"
    )
    return "".join(out)


def motif_balloon(svg, palette, game):
    out = []
    for cx, cy, r, c in ((160, 230, 62, "#ffb21a"), (455, 210, 70, "#2aa8ff")):
        out.append(f'<path d="M{cx},{cy + r * 1.15} C{cx - 10},{cy + r * 2} {cx + 18},{cy + r * 2.6} {cx + 4},{cy + r * 3.4}" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="2"/>')
        out.append(f'<g transform="translate(0 0) scale(1)"><ellipse cx="{cx}" cy="{cy}" rx="{r}" ry="{r * 1.18}" fill="{svg.rad([(0, shade(c, 0.6), None), (0.45, c, None), (1, shade(c, -0.6), None)], cx=0.36, cy=0.3, r=0.75)}"/></g>')
    c = "#ff2a3c"
    out.append('<path d="M300,470 C285,520 320,560 300,620" fill="none" stroke="#fff" stroke-opacity="0.7" stroke-width="2.5"/>')
    out.append(f'<ellipse cx="300" cy="290" rx="140" ry="168" fill="{svg.rad([(0, shade(c, 0.6), None), (0.45, c, None), (1, shade(c, -0.65), None)], cx=0.36, cy=0.3, r=0.75)}"/>')
    out.append('<path d="M288,456 L312,456 L306,472 L294,472Z" fill="#a0101c"/>')
    out.append(f'<ellipse cx="250" cy="210" rx="44" ry="26" fill="{svg.rad([(0, "#fff", 0.8), (1, "#fff", 0)])}" transform="rotate(-35 250 210)"/>')
    return "".join(out)


def motif_candles(svg, palette, game):
    out = []
    for i in range(6):
        y = 160 + i * 66
        out.append(f'<path d="M40,{y} L560,{y}" stroke="#fff" stroke-opacity="0.07" stroke-width="1.5"/>')
    rng = svg.rng
    base = 470
    tops = []
    for i in range(11):
        x = 70 + i * 46
        trend = base - i * 28
        o = trend + rng.uniform(-18, 18)
        c = trend - rng.uniform(-10, 40)
        hi, lo = min(o, c) - rng.uniform(10, 34), max(o, c) + rng.uniform(10, 30)
        up = c < o
        col = "#21d07a" if up else "#ff3b4e"
        out.append(f'<path d="M{x},{hi:.0f} L{x},{lo:.0f}" stroke="{col}" stroke-width="3"/>')
        out.append(f'<rect x="{x - 14}" y="{min(o, c):.0f}" width="28" height="{max(6, abs(o - c)):.0f}" rx="3" fill="{col}"/>')
        tops.append((x, min(o, c)))
    d = "M" + " L".join(f"{x},{y - 30:.0f}" for x, y in tops)
    glow = palette["glow2"]
    out.append(f'<path d="{d}" fill="none" stroke="{glow}" stroke-opacity="0.35" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"/>')
    out.append(f'<path d="{d}" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>')
    x, y = tops[-1]
    out.append(f'<path d="M{x - 26},{y - 46} L{x + 12},{y - 42} L{x - 6},{y - 8}Z" fill="#fff"/>')
    return "".join(out)


def motif_curve(svg, palette, game):
    """A crash run: a glowing rising curve, gold coins, and a big extruded multiplier."""
    glow = palette["glow"]
    rng = svg.rng
    fill = svg.lin([(0, glow, 0.55), (1, glow, 0)])
    out = [
        f'<path d="M40,560 C240,555 390,480 540,170 L540,600 L40,600Z" fill="{fill}"/>',
        f'<path d="M40,560 C240,555 390,480 540,170" fill="none" stroke="{glow}" stroke-opacity="0.4" stroke-width="26" stroke-linecap="round"/>',
        f'<path d="M40,560 C240,555 390,480 540,170" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>',
    ]
    halo = svg.rad([(0, "#ffffff", 1), (0.25, palette["glow2"], 0.9), (1, glow, 0)])
    out.append(f'<circle cx="540" cy="170" r="80" fill="{halo}"/>')
    out.append(star4(540, 170, 66))
    for _ in range(16):
        t = rng.uniform(0.2, 0.95)
        x = 40 + 500 * t
        y = 560 - 390 * t**2.2 + rng.uniform(-40, 10)
        out.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{rng.uniform(1.5, 4.5):.1f}" fill="#fff" opacity="{rng.uniform(0.4, 0.9):.2f}"/>')
    # Gold coins: a short stack and a few flying up the curve.
    gold = "#f2b51d"
    out.append(chip_stack(svg, 450, 560, [gold] * 5, rx=52, ry=19, t=10))
    for cx, cy, r in ((380, 470, 22), (470, 380, 18), (300, 520, 16)):
        out.append(sphere(svg, cx, cy, r, gold, 0.6))
    # The multiplier: gold face, dark outline, extruded side.
    label = ["x100", "x500", "x1000", "x50"][int(hashlib.sha1(game["id"].encode()).hexdigest(), 16) % 4]
    size = 190 if len(label) <= 4 else 160
    w = text_width(label, size)
    x0, y0 = 300 - w / 2, 420
    d, _ = text_path(label, size, x0, y0)
    pid = svg.id("x")
    svg.defs.append(f'<path id="{pid}" d="{d}"/>')
    ref = f'href="#{pid}"'
    face = svg.lin([(0, "#fffbe2", None), (0.45, "#ffe17a", None), (0.5, "#f7c63c", None), (0.85, "#c27f0a", None), (1, "#ffe9a8", None)], 0, y0 - size * CAP, 0, y0, units="userSpaceOnUse")
    side = svg.lin([(0, "#8a4d00", None), (1, "#3a1f00", None)])
    g = [f'<g transform="skewX(-10) translate({y0 * math.tan(math.radians(10)):.1f} 0)">']
    g.append(f'<use {ref} fill="none" stroke="#ffb000" stroke-opacity="0.35" stroke-width="40" stroke-linejoin="round"/>')
    for k in range(16, 0, -2):
        g.append(f'<use {ref} transform="translate(0 {k})" fill="#2a1600" stroke="#2a1600" stroke-width="18" stroke-linejoin="round"/>')
    g.append(f'<use {ref} fill="#3a1f00" stroke="#3a1f00" stroke-width="18" stroke-linejoin="round"/>')
    g.append(f'<use {ref} fill="none" stroke="#ffe08a" stroke-width="7" stroke-linejoin="round"/>')
    for k in range(10, 0, -2):
        g.append(f'<use {ref} transform="translate(0 {k})" fill="{side}"/>')
    g.append(f'<use {ref} fill="{face}"/>')
    g.append(f'<use {ref} fill="none" stroke="#fff" stroke-opacity="0.6" stroke-width="2"/>')
    g.append("</g>")
    out.append("".join(g))
    return "".join(out)


def cards_for(game, rng):
    name = game["name"].lower()
    picks = [
        (r"teen patti|muflis", [("A", "S"), ("K", "H"), ("Q", "D")]),
        (r"andar bahar", [("J", "C"), ("J", "H")]),
        (r"dragon tiger lion", [("K", "S"), ("Q", "H"), ("J", "D")]),
        (r"dragon tiger|casino war|banker", [("K", "S"), ("Q", "H")]),
        (r"baccarat|chemin", [("9", "D"), ("8", "C")]),
        (r"blackjack|twenty-one|non stop", [("A", "S"), ("K", "H")]),
        (r"lucky 7|7 up", [("7", "H")]),
        (r"four aces", [("A", "C"), ("A", "D"), ("A", "H"), ("A", "S")]),
        (r"red queen|red & black", [("Q", "H")]),
        (r"amar akbar", [("A", "H"), ("K", "C"), ("Q", "D")]),
        (r"poker|hold|stud|let it ride|pai gow", [("10", "S"), ("J", "S"), ("Q", "S"), ("K", "S"), ("A", "S")]),
        (r"hearts", [("A", "H"), ("K", "H"), ("Q", "H")]),
        (r"spades|call break", [("A", "S"), ("K", "S"), ("Q", "S")]),
        (r"rummy|gin|canasta|hand & foot|go fish|old maid|crazy eights", [("5", "H"), ("6", "H"), ("7", "H"), ("K", "S"), ("K", "D")]),
        (r"solitaire|freecell", [("K", "S"), ("Q", "H"), ("J", "C"), ("10", "D")]),
        (r"crash hi-lo|zombie|six or out", [("A", "D"), ("2", "C")]),
    ]
    for pattern, cards in picks:
        if re.search(pattern, name):
            return cards
    ranks = ["A", "K", "Q", "J", "10", "9"]
    suits = ["S", "H", "D", "C"]
    return [(rng.choice(ranks), rng.choice(suits)) for _ in range(3)]


def motif_cards(svg, palette, game, chips=False):
    cards = cards_for(game, svg.rng)
    n = len(cards)
    scale = {1: 1.55, 2: 1.35, 3: 1.25, 4: 1.12, 5: 1.0}[n]
    spread = {1: 0, 2: 18, 3: 16, 4: 13, 5: 11}[n]
    out = []
    halo = svg.rad([(0, "#ffffff", 0.18), (1, "#ffffff", 0)])
    out.append(f'<ellipse cx="300" cy="300" rx="250" ry="210" fill="{halo}"/>')
    out.append(fan(svg, cards, cx=300, pivot_y=640, lift=345, spread=spread, scale=scale))
    if chips:
        out.append(chip_stack(svg, 118, 500, ["#c8102e", "#1a1a1a", "#c8102e", "#e8b10a"]))
        out.append(chip_stack(svg, 485, 505, ["#1452c8", "#e8e8e8", "#1452c8"]))
    return "".join(out)


def motif_chess(svg, palette, game):
    out = []
    # A board in perspective.
    for row in range(5):
        y0, y1 = 410 + row * 26, 410 + (row + 1) * 26
        for col in range(-6, 7):
            def X(c, y):
                return 300 + (c * 60) * (0.55 + (y - 410) / 260)
            p = f"{X(col, y0):.0f},{y0} {X(col + 1, y0):.0f},{y0} {X(col + 1, y1):.0f},{y1} {X(col, y1):.0f},{y1}"
            dark = (row + col) % 2
            out.append(f'<polygon points="{p}" fill="{"#1b1410" if dark else "#d8c39a"}" opacity="{0.9 - row * 0.08:.2f}"/>')
    black = svg.lin([(0, "#050506", None), (0.35, "#4a4a55", None), (0.5, "#16161a", None), (1, "#020202", None)], 0, 0, 1, 0)
    ivory = svg.lin([(0, "#b9a988", None), (0.35, "#fff8e8", None), (0.6, "#e6dbc4", None), (1, "#8a7a5c", None)], 0, 0, 1, 0)
    gold = "#d4af5f"
    out.append(shadow(svg, 285, 500, 120, 18))
    out.append(
        f'<g stroke="{gold}" stroke-width="3" stroke-linejoin="round">'
        f'<path d="M185,500 L385,500 L370,470 L200,470Z" fill="{black}"/>'
        f'<ellipse cx="285" cy="470" rx="88" ry="11" fill="{black}"/>'
        f'<path d="M215,470 C225,440 240,430 247,420 L323,420 C330,430 345,440 355,470Z" fill="{black}"/>'
        f'<ellipse cx="285" cy="420" rx="52" ry="10" fill="{black}"/>'
        f'<path d="M250,420 C260,360 265,320 263,290 L307,290 C305,320 310,360 320,420Z" fill="{black}"/>'
        f'<ellipse cx="285" cy="290" rx="54" ry="11" fill="{black}"/>'
        f'<path d="M233,288 C225,240 247,215 285,212 C323,215 345,240 337,288Z" fill="{black}"/>'
        f'<path d="M276,150 L294,150 L294,168 L313,168 L313,186 L294,186 L294,212 L276,212 L276,186 L257,186 L257,168 L276,168Z" fill="{black}"/>'
        "</g>"
    )
    out.append(shadow(svg, 445, 505, 60, 10))
    out.append(
        f'<g stroke="#6a5a3c" stroke-width="2" stroke-linejoin="round">'
        f'<path d="M395,505 L495,505 L486,486 L404,486Z" fill="{ivory}"/>'
        f'<path d="M412,486 C420,462 432,450 436,440 L454,440 C458,450 470,462 478,486Z" fill="{ivory}"/>'
        f'<ellipse cx="445" cy="440" rx="30" ry="7" fill="{ivory}"/>'
        f'<circle cx="445" cy="410" r="27" fill="{ivory}"/>'
        "</g>"
    )
    out.append(star4(258, 236, 16))
    return "".join(out)


def motif_cricket(svg, palette, game):
    wood = svg.lin([(0, "#f7e3b4", None), (0.5, "#dcb06a", None), (1, "#a8783a", None)], 0, 0, 1, 0)
    grip = "#8c1020"
    out = []
    # Stumps behind.
    stump = svg.lin([(0, "#f4e6c8", None), (1, "#b8935a", None)], 0, 0, 1, 0)
    for i in range(3):
        x = 120 + i * 34
        out.append(f'<rect x="{x}" y="250" width="16" height="250" rx="6" fill="{stump}" stroke="#5a4020" stroke-width="1.5"/>')
    out.append(f'<rect x="114" y="242" width="50" height="10" rx="5" fill="{stump}"/><rect x="150" y="242" width="50" height="10" rx="5" fill="{stump}"/>')
    out.append(shadow(svg, 330, 520, 170, 20))
    out.append(
        f'<g transform="translate(340 320) rotate(32)">'
        f'<rect x="-12" y="-250" width="24" height="120" rx="10" fill="{grip}"/>'
        + "".join(f'<path d="M-12,{-240 + i * 14} L12,{-232 + i * 14}" stroke="#4a0510" stroke-width="3"/>' for i in range(8))
        + f'<path d="M-8,-132 L8,-132 L30,-100 L36,150 C36,175 -36,175 -36,150 L-30,-100Z" fill="{wood}" stroke="#6a4a1e" stroke-width="2.5" stroke-linejoin="round"/>'
        + '<path d="M0,-100 L0,160" stroke="#fff" stroke-opacity="0.35" stroke-width="3"/>'
        + "</g>"
    )
    out.append(sphere(svg, 455, 450, 46, "#c8102e", 0.45))
    out.append('<path d="M420,428 C445,440 465,460 478,488" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="5 5" opacity="0.85"/>')
    return "".join(out)


def motif_football(svg, palette, game):
    cx, cy, r = 300, 320, 150
    white = svg.rad([(0, "#ffffff", None), (0.7, "#e2e7ee", None), (1, "#8f9aa8", None)], cx=0.38, cy=0.32, r=0.8)
    cid = svg.id("c")
    svg.defs.append(f'<clipPath id="{cid}"><circle cx="{cx}" cy="{cy}" r="{r}"/></clipPath>')

    def pent(px, py, s, rot):
        pts = []
        for k in range(5):
            a = math.radians(rot + 72 * k - 90)
            pts.append(f"{px + s * math.cos(a):.1f},{py + s * math.sin(a):.1f}")
        return f'<polygon points="{" ".join(pts)}" fill="#141414"/>'

    out = [shadow(svg, cx, cy + r + 20, r * 1.1, 26), f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{white}"/>', f'<g clip-path="url(#{cid})">']
    out.append(pent(cx, cy, 44, 0))
    for k in range(5):
        a = math.radians(72 * k - 90 + 36)
        out.append(pent(cx + 128 * math.cos(a), cy + 128 * math.sin(a), 46, 36 + 72 * k))
        a2 = math.radians(72 * k - 90 + 36)
        out.append(f'<path d="M{cx + 44 * math.cos(a2 + math.radians(-36)):.0f},{cy + 44 * math.sin(a2 + math.radians(-36)):.0f} L{cx + 92 * math.cos(a2):.0f},{cy + 92 * math.sin(a2):.0f}" stroke="#555" stroke-width="2"/>')
    out.append("</g>")
    shine = svg.rad([(0, "#fff", 0.9), (1, "#fff", 0)])
    out.append(f'<ellipse cx="{cx - 55}" cy="{cy - 65}" rx="55" ry="32" fill="{shine}" transform="rotate(-35 {cx - 55} {cy - 65})"/>')
    out.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="#000" stroke-opacity="0.35" stroke-width="3"/>')
    return "".join(out)


def motif_roulette(svg, palette, game):
    out = [shadow(svg, 300, 460, 250, 50, 0.7)]
    wood = svg.rad([(0, "#7a3a12", None), (0.8, "#4a1f08", None), (1, "#200c02", None)])
    cone = svg.rad([(0, "#8a5a2a", None), (0.7, "#4a2810", None), (1, "#2a1506", None)])
    gold = svg.lin([(0, "#fff2b8", None), (0.5, "#d4a23a", None), (1, "#7a5410", None)])
    g = ['<g transform="translate(300 330) scale(1 0.6)">']
    g.append(f'<circle r="235" fill="{wood}"/><circle r="214" fill="none" stroke="{gold}" stroke-width="7"/>')
    order = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]
    n = len(order)
    r1, r2 = 160, 205
    for i, num in enumerate(order):
        a0, a1 = 2 * math.pi * i / n - math.pi / 2, 2 * math.pi * (i + 1) / n - math.pi / 2
        col = "#0a8a3c" if num == 0 else ("#c8102e" if i % 2 else "#121212")
        p = (
            f"M{r1 * math.cos(a0):.1f},{r1 * math.sin(a0):.1f} L{r2 * math.cos(a0):.1f},{r2 * math.sin(a0):.1f} "
            f"A{r2},{r2} 0 0 1 {r2 * math.cos(a1):.1f},{r2 * math.sin(a1):.1f} L{r1 * math.cos(a1):.1f},{r1 * math.sin(a1):.1f} "
            f"A{r1},{r1} 0 0 0 {r1 * math.cos(a0):.1f},{r1 * math.sin(a0):.1f}Z"
        )
        g.append(f'<path d="{p}" fill="{col}" stroke="#d4a23a" stroke-width="1.6"/>')
    g.append(f'<circle r="{r1}" fill="{cone}" stroke="{gold}" stroke-width="5"/>')
    for k in range(8):
        a = 2 * math.pi * k / 8
        g.append(f'<path d="M{70 * math.cos(a):.1f},{70 * math.sin(a):.1f} L{150 * math.cos(a):.1f},{150 * math.sin(a):.1f}" stroke="#d4a23a" stroke-opacity="0.5" stroke-width="3"/>')
    g.append(f'<circle r="62" fill="{gold}"/>')
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        g.append(f'<path d="M0,0 L{85 * math.cos(a):.1f},{85 * math.sin(a):.1f}" stroke="{gold}" stroke-width="12" stroke-linecap="round"/>')
        g.append(f'<circle cx="{85 * math.cos(a):.1f}" cy="{85 * math.sin(a):.1f}" r="11" fill="{gold}"/>')
    g.append(f'<circle r="26" fill="{gold}" stroke="#7a5410" stroke-width="2"/>')
    g.append("</g>")
    out.extend(g)
    out.append(sphere(svg, 300 + 182 * math.cos(-0.6), 330 + 182 * 0.6 * math.sin(-0.6) - 6, 12, "#f4f4f4", 0.6))
    out.append(star4(160, 230, 18))
    return "".join(out)


def motif_fortune(svg, palette, game):
    cx, cy, r = 300, 290, 190
    colours = ["#e8202a", "#f6b415", "#7a2cff", "#18a0ff", "#1cc46a", "#ff6a1a"]
    out = [shadow(svg, cx, 535, 170, 20)]
    stand = svg.lin([(0, "#ffe9a0", None), (0.5, "#d49a20", None), (1, "#6a4400", None)], 0, 0, 1, 0)
    out.append(f'<path d="M{cx - 40},{cy + 120} L{cx - 110},{530} L{cx + 110},{530} L{cx + 40},{cy + 120}Z" fill="{stand}" stroke="#4a2c00" stroke-width="2"/>')
    rim = svg.lin([(0, "#fff3c0", None), (0.5, "#e2a52c", None), (1, "#7a4c06", None)])
    out.append(f'<circle cx="{cx}" cy="{cy}" r="{r + 22}" fill="{rim}" stroke="#4a2c00" stroke-width="3"/>')
    n = 12
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        col = colours[i % len(colours)]
        fill = svg.rad([(0, shade(col, 0.35), None), (1, shade(col, -0.25), None)], units="userSpaceOnUse", cx=cx, cy=cy, r=r)
        p = f"M{cx},{cy} L{cx + r * math.cos(a0):.1f},{cy + r * math.sin(a0):.1f} A{r},{r} 0 0 1 {cx + r * math.cos(a1):.1f},{cy + r * math.sin(a1):.1f}Z"
        out.append(f'<path d="{p}" fill="{fill}" stroke="#fff4c8" stroke-width="2.5"/>')
    bulb = svg.rad([(0, "#ffffff", 1), (0.5, "#fff1a8", 1), (1, "#ffb000", 0)])
    for i in range(24):
        a = 2 * math.pi * i / 24
        out.append(f'<circle cx="{cx + (r + 11) * math.cos(a):.1f}" cy="{cy + (r + 11) * math.sin(a):.1f}" r="7" fill="{bulb}"/>')
    hub = svg.rad([(0, "#fff6cf", None), (0.6, "#e0a22a", None), (1, "#7a4c06", None)], cx=0.4, cy=0.35)
    out.append(f'<circle cx="{cx}" cy="{cy}" r="34" fill="{hub}" stroke="#4a2c00" stroke-width="2"/>')
    out.append(f'<path d="M{cx - 22},{cy - r - 40} L{cx + 22},{cy - r - 40} L{cx},{cy - r + 6}Z" fill="{rim}" stroke="#4a2c00" stroke-width="2.5" stroke-linejoin="round"/>')
    return "".join(out)


def motif_dice(svg, palette, game):
    rng = svg.rng
    f = lambda: rng.randint(1, 6)
    out = [die(svg, 220, 320, 100, (f(), f(), f())), die(svg, 395, 300, 84, (f(), f(), f()), "#f4f4f4" if rng.random() < 0.4 else "#e01f1f")]
    out.append(star4(470, 200, 20))
    return "".join(out)


def motif_coin(svg, palette, game):
    gold = svg.rad([(0, "#fff6c8", None), (0.5, "#f2b828", None), (1, "#8a5a06", None)], cx=0.38, cy=0.32, r=0.8)
    edge = svg.lin([(0, "#7a4c06", None), (0.5, "#d49a20", None), (1, "#5a3604", None)], 0, 0, 1, 0)
    out = [shadow(svg, 300, 515, 200, 22)]
    for i in range(6):
        y = 500 - i * 16
        out.append(f'<ellipse cx="170" cy="{y + 8}" rx="72" ry="20" fill="{edge}"/><ellipse cx="170" cy="{y}" rx="72" ry="20" fill="{gold}" stroke="#7a4c06" stroke-width="1.5"/>')
    for i in range(4):
        y = 505 - i * 16
        out.append(f'<ellipse cx="440" cy="{y + 8}" rx="66" ry="18" fill="{edge}"/><ellipse cx="440" cy="{y}" rx="66" ry="18" fill="{gold}" stroke="#7a4c06" stroke-width="1.5"/>')
    out.append(f'<circle cx="300" cy="300" r="150" fill="{edge}"/>')
    out.append(f'<circle cx="300" cy="290" r="150" fill="{gold}" stroke="#6a4004" stroke-width="3"/>')
    out.append('<circle cx="300" cy="290" r="122" fill="none" stroke="#8a5a06" stroke-width="5"/>')
    pts = []
    for k in range(10):
        a = math.radians(-90 + 36 * k)
        rr = 80 if k % 2 == 0 else 34
        pts.append(f"{300 + rr * math.cos(a):.1f},{292 + rr * math.sin(a):.1f}")
    out.append(f'<polygon points="{" ".join(pts)}" fill="#a86c08" stroke="#fff1b0" stroke-width="2" stroke-linejoin="round"/>')
    out.append(star4(220, 200, 26))
    return "".join(out)


def motif_balls(svg, palette, game, colours=None):
    rng = svg.rng
    colours = colours or ["#e8202a", "#1c8cff", "#f6b415"]
    spots = [(215, 340, 92), (385, 300, 84), (300, 450, 72)]
    out = [shadow(svg, 300, 530, 210, 24)]
    for (cx, cy, r), col in zip(spots, colours):
        out.append(sphere(svg, cx, cy, r, col))
        out.append(f'<circle cx="{cx}" cy="{cy}" r="{r * 0.5}" fill="#fff"/>')
        num = str(rng.randint(1, 90))
        size = r * (0.62 if len(num) == 1 else 0.5)
        d, w = text_path(num, size)
        out.append(f'<path d="{d}" fill="#141414" transform="translate({cx - w / 2:.1f} {cy + size * CAP / 2:.1f})"/>')
    return "".join(out)


def motif_colorballs(svg, palette, game):
    return motif_balls(svg, palette, game, ["#18b34a", "#e8202a", "#8a2be2"])


def motif_gem(svg, palette, game):
    name = game["name"].lower()
    hue = "#28c8ff"
    if "jade" in name:
        hue = "#20c070"
    elif "midnight" in name or "prism" in name:
        hue = "#a050ff"
    elif "aurora" in name:
        hue = "#3affc0"
    elif "hot" in name or "fury" in name:
        hue = "#ff3a3a"
    out = [gem(svg, 300, 300, 340, hue), gem(svg, 140, 470, 110, shade(hue, -0.2)), gem(svg, 470, 455, 90, shade(hue, 0.15))]
    if game["genre"] == "mines" or "mine" in name:
        out = [gem(svg, 240, 300, 300, hue), bomb(svg, 430, 420, 74), gem(svg, 120, 480, 100, shade(hue, -0.2))]
    return "".join(out)


def motif_seven(svg, palette, game):
    name = game["name"].lower()
    triple = game["genre"] == "slots"
    text = "777" if triple else "7"
    size = 300 if triple else 470
    d, w = text_path(text, size, spacing=-8)
    x = 300 - w / 2
    y = 330 + size * CAP / 2
    fill = svg.lin([(0, "#ffe2dc", None), (0.45, "#ff4a32", None), (0.5, "#d4110a", None), (1, "#6a0402", None)], 0, y - size * CAP, 0, y, units="userSpaceOnUse")
    if "neon" in name:
        fill = svg.lin([(0, "#ffffff", None), (0.45, "#5ae0ff", None), (0.5, "#1890ff", None), (1, "#06307a", None)], 0, y - size * CAP, 0, y, units="userSpaceOnUse")
    gold = svg.lin([(0, "#fff6c8", None), (0.5, "#f0b22a", None), (1, "#8a5a06", None)], 0, y - size * CAP, 0, y, units="userSpaceOnUse")
    t = "skewX(-8)"
    sid = svg.id("s")
    svg.defs.append(f'<path id="{sid}" d="{d}"/>')
    out = [
        f'<g transform="translate({size * 0.06:.0f} 0)">',
        f'<use href="#{sid}" transform="translate({x:.1f} {y + 10:.1f}) {t}" fill="#000" opacity="0.6" stroke="#000" stroke-width="16" stroke-linejoin="round"/>',
        f'<use href="#{sid}" transform="translate({x:.1f} {y:.1f}) {t}" fill="none" stroke="#3a1f00" stroke-width="22" stroke-linejoin="round"/>',
        f'<use href="#{sid}" transform="translate({x:.1f} {y:.1f}) {t}" fill="none" stroke="{gold}" stroke-width="12" stroke-linejoin="round"/>',
        f'<use href="#{sid}" transform="translate({x:.1f} {y:.1f}) {t}" fill="{fill}"/>',
        "</g>",
    ]
    out.append(star4(430, 190, 30))
    out.append(star4(170, 470, 20, opacity=0.8))
    return "".join(out)


WILD_SIZE = 430  # longest side of the wild symbol, in the 600-unit motif space


@functools.lru_cache(maxsize=None)
def wild_image(game_id):
    """The game's wild cut from its symbol sheet, trimmed to its edges: (data URI, w, h), or None."""
    folder = os.path.join(ROOT, "src/assets/slots-v2", game_id)
    try:
        with open(os.path.join(folder, "assets_v2.json"), encoding="utf-8") as fh:
            sheet = json.load(fh).get("symbols") or {}
    except FileNotFoundError:
        return None
    frames = sheet.get("frames") or {}
    key = next((k for k in ("W", "collector") if k in frames), next(iter(frames), None))
    if key is None or not sheet.get("sheet"):
        return None
    col, row = frames[key][:2]
    cell = sheet["cell"]
    img = Image.open(os.path.join(folder, sheet["sheet"])).convert("RGBA")
    img = img.crop((col * cell, row * cell, col * cell + cell, row * cell + cell))
    edges = img.getchannel("A").point(lambda a: 255 if a > 12 else 0).getbbox()
    if not edges:
        return None
    img = img.crop(edges)
    buf = io.BytesIO()
    img.save(buf, "WEBP", quality=90, method=6)
    uri = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
    return uri, img.width, img.height


def wild_box(game):
    """Where motif_wild draws the symbol: x0, y0, x1, y1 in the motif space."""
    _, w, h = wild_image(game["id"])
    k = WILD_SIZE / max(w, h)
    return 300 - w * k / 2, 300 - h * k / 2, 300 + w * k / 2, 300 + h * k / 2


def motif_wild(svg, palette, game):
    uri, _, _ = wild_image(game["id"])
    x0, y0, x1, y1 = wild_box(game)
    glow = svg.rad([(0, palette["glow2"], 0.55), (0.6, palette["glow2"], 0.12), (1, palette["glow2"], 0)])
    r = max(x1 - x0, y1 - y0) * 0.62
    return "".join([
        f'<circle cx="300" cy="300" r="{r:.0f}" fill="{glow}"/>',
        f'<image href="{uri}" x="{x0:.1f}" y="{y0:.1f}" width="{x1 - x0:.1f}" height="{y1 - y0:.1f}" preserveAspectRatio="xMidYMid meet"/>',
        star4(x1 - 18, y0 + 26, 26),
        star4(x0 + 20, y1 - 30, 18, opacity=0.8),
    ])


def motif_cherries(svg, palette, game):
    leaf = svg.lin([(0, "#8af05a", None), (1, "#1f7a1a", None)])
    out = [shadow(svg, 300, 520, 190, 22)]
    out.append('<path d="M235,360 C250,260 300,200 340,170" fill="none" stroke="#5a3a12" stroke-width="9" stroke-linecap="round"/>')
    out.append('<path d="M375,340 C370,260 355,210 340,170" fill="none" stroke="#5a3a12" stroke-width="9" stroke-linecap="round"/>')
    out.append(f'<path d="M340,172 C380,120 450,120 480,150 C440,190 380,195 340,172Z" fill="{leaf}" stroke="#14500f" stroke-width="2"/>')
    out.append('<path d="M345,170 C390,150 430,148 470,152" fill="none" stroke="#14500f" stroke-width="2"/>')
    out.append(sphere(svg, 235, 420, 92, "#d4101e"))
    out.append(sphere(svg, 385, 395, 84, "#e8182a"))
    out.append(star4(460, 300, 22))
    return "".join(out)


def motif_plinko(svg, palette, game):
    out = []
    peg = svg.rad([(0, "#ffffff", 1), (0.6, palette["glow2"], 0.9), (1, palette["glow2"], 0)])
    for row in range(9):
        n = row + 3
        for k in range(n):
            x = 300 + (k - (n - 1) / 2) * 44
            y = 120 + row * 40
            out.append(f'<circle cx="{x:.0f}" cy="{y}" r="9" fill="{peg}"/><circle cx="{x:.0f}" cy="{y}" r="4" fill="#fff"/>')
    cols = ["#ff2a3c", "#ff6a1a", "#f6b415", "#9adf2a", "#2ad46a", "#9adf2a", "#f6b415", "#ff6a1a", "#ff2a3c"]
    for i, c in enumerate(cols):
        x = 300 + (i - 4) * 50
        out.append(f'<rect x="{x - 22}" y="490" width="44" height="34" rx="7" fill="{c}" stroke="#000" stroke-opacity="0.4"/>')
    out.append(sphere(svg, 322, 245, 20, "#ff3aa0"))
    return "".join(out)


def motif_carrom(svg, palette, game):
    wood = svg.lin([(0, "#f2d9a0", None), (1, "#c79a52", None)])
    frame = svg.lin([(0, "#6a3a12", None), (1, "#2a1206", None)])
    out = [shadow(svg, 300, 520, 230, 26)]
    out.append(f'<g transform="translate(300 320) scale(1 0.62) rotate(45)">')
    out.append(f'<rect x="-210" y="-210" width="420" height="420" rx="18" fill="{frame}"/><rect x="-182" y="-182" width="364" height="364" fill="{wood}"/>')
    for x, y in ((-160, -160), (160, -160), (-160, 160), (160, 160)):
        out.append(f'<circle cx="{x}" cy="{y}" r="18" fill="#140a04"/>')
    out.append('<circle r="60" fill="none" stroke="#7a1010" stroke-width="3"/><circle r="12" fill="none" stroke="#7a1010" stroke-width="3"/>')
    out.append("</g>")
    for i, (dx, dy, c) in enumerate(((0, 0, "#d4101e"), (-34, -10, "#f4ece0"), (34, -10, "#1a1a1a"), (0, -32, "#f4ece0"), (-20, 22, "#1a1a1a"), (20, 22, "#f4ece0"))):
        out.append(f'<ellipse cx="{300 + dx}" cy="{320 + dy * 0.62}" rx="17" ry="11" fill="{c}" stroke="#000" stroke-opacity="0.4"/>')
    return "".join(out)


def motif_tiles(svg, palette, game):
    ivory = svg.lin([(0, "#fffaf0", None), (1, "#e0d6c0", None)])
    out = []
    for i, (x, rot) in enumerate(((190, -12), (300, 0), (410, 12))):
        out.append(f'<g transform="rotate({rot} {x} 330)"><rect x="{x - 62}" y="230" width="124" height="176" rx="14" fill="#0a6a3a"/><rect x="{x - 62}" y="222" width="124" height="176" rx="14" fill="{ivory}" stroke="#b8ac90" stroke-width="2"/>')
        for k in range(i + 1):
            out.append(f'<circle cx="{x}" cy="{258 + k * 42 + (2 - i) * 21}" r="16" fill="none" stroke="{["#d4101e", "#1a6aff", "#0a8a3c"][k % 3]}" stroke-width="7"/>')
        out.append("</g>")
    return "".join(out)


MOTIFS = {
    "wild": motif_wild,
    "plane": motif_plane,
    "jet": motif_jet,
    "rocket": motif_rocket,
    "balloon": motif_balloon,
    "candles": motif_candles,
    "curve": motif_curve,
    "cards": motif_cards,
    "cardschips": lambda svg, p, g: motif_cards(svg, p, g, chips=True),
    "chess": motif_chess,
    "cricket": motif_cricket,
    "football": motif_football,
    "roulette": motif_roulette,
    "fortune": motif_fortune,
    "dice": motif_dice,
    "coin": motif_coin,
    "balls": motif_balls,
    "colorballs": motif_colorballs,
    "gem": motif_gem,
    "seven": motif_seven,
    "cherries": motif_cherries,
    "plinko": motif_plinko,
    "carrom": motif_carrom,
    "tiles": motif_tiles,
}


def pick_motif(game):
    if game["genre"] == "slots" and wild_image(game["id"]):
        return "wild"
    hay = f'{game["name"]} {game["id"]}'.lower()
    for pattern, motif in MOTIF_RULES:
        if re.search(pattern, hay):
            return motif
    return GENRE_MOTIF.get(game["genre"], "cards")


# ── The wordmark ────────────────────────────────────────────────────────────────────────────


def layout_name(name, width, height):
    """The biggest size and line breaks (1 to 3 lines) that fit `name` in width x height."""
    # Words, and the halves of hyphenated words (a line may break after the hyphen).
    words = [w for w in re.split(r"\s+|(?<=-)", name.upper()) if w]
    join = lambda ws: re.sub(r"- ", "-", " ".join(ws))
    best = None
    caps = {1: 118, 2: 92, 3: 70}
    for k in range(1, min(3, len(words)) + 1):
        def cuts(ws, k):
            if k == 1:
                yield [join(ws)]
                return
            for i in range(1, len(ws) - k + 2):
                for rest in cuts(ws[i:], k - 1):
                    yield [join(ws[:i])] + rest

        for lines in cuts(words, k):
            size = min(caps[k], height / (k * CAP + (k - 1) * 0.2), *(width / text_width(l, 1) for l in lines))
            # Even line lengths read better: a slight penalty for a ragged stack.
            widths = [text_width(l, size) for l in lines]
            ragged = (max(widths) - min(widths)) / max(widths) if k > 1 else 0
            score = size * (1.0 if k == 1 else 0.93 if k == 2 else 0.85) * (1 - 0.12 * ragged)
            if best is None or score > best[0]:
                best = (score, size, lines)
    return best[1], best[2]


def wordmark(svg, name, style, skew, cx, cy, width, height):
    """The name as a bevelled, extruded casino wordmark centred on (cx, cy)."""
    look = WORDS[style]
    size, lines = layout_name(name, width, height)
    gap = size * (CAP + 0.2)
    block = size * CAP * len(lines) + size * 0.2 * (len(lines) - 1)
    top = cy - block / 2
    depth = max(3, round(size * 0.07))
    a, b, c, e, f = look["stops"]
    out = []
    for i, line in enumerate(lines):
        y = top + size * CAP + i * gap
        w = text_width(line, size)
        x = cx - w / 2
        d, _ = text_path(line, size, x, y)
        pid = svg.id("w")
        svg.defs.append(f'<path id="{pid}" d="{d}"/>')
        ref = f'href="#{pid}"'
        fill = svg.lin([(0, a, None), (0.42, b, None), (0.5, c, None), (0.84, e, None), (1, f, None)], 0, y - size * CAP, 0, y + 2, units="userSpaceOnUse")
        side = svg.lin([(0, shade(c, -0.35), None), (1, shade(e, -0.6), None)], 0, y - size * CAP, 0, y + depth, units="userSpaceOnUse")
        t = f' transform="skewX({-skew}) translate({y * math.tan(math.radians(skew)):.1f} 0)"' if skew else ""
        g = [f"<g{t}>"]
        # Soft coloured glow, then a drop shadow under the whole block.
        g.append(f'<use {ref} fill="none" stroke="{look["glow"]}" stroke-opacity="0.32" stroke-width="{size * 0.24:.1f}" stroke-linejoin="round"/>')
        g.append(f'<use {ref} transform="translate({size * 0.03:.1f} {depth + size * 0.06:.1f})" fill="#000" opacity="0.7" stroke="#000" stroke-width="{size * 0.12:.1f}" stroke-linejoin="round"/>')
        # The outline that frames the letters, extruded downwards.
        for k in range(depth, 0, -1):
            g.append(f'<use {ref} transform="translate(0 {k})" fill="{look["line"]}" stroke="{look["line"]}" stroke-width="{size * 0.11:.1f}" stroke-linejoin="round"/>')
        g.append(f'<use {ref} fill="{look["line"]}" stroke="{look["line"]}" stroke-width="{size * 0.11:.1f}" stroke-linejoin="round"/>')
        # A metal rim, the extruded side of the letters, then the glossy face.
        g.append(f'<use {ref} fill="none" stroke="{look.get("rim", f)}" stroke-width="{size * 0.05:.1f}" stroke-linejoin="round"/>')
        for k in range(depth, 0, -1):
            g.append(f'<use {ref} transform="translate(0 {k * 0.7:.1f})" fill="{side}"/>')
        g.append(f'<use {ref} fill="{fill}"/>')
        g.append(f'<use {ref} fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="{max(1.0, size * 0.012):.1f}"/>')
        g.append("</g>")
        out.append("".join(g))
    bottom = top + block + depth
    return "".join(out), bottom


def ribbon(svg, text, cx, y, colour, edge):
    """The genre under the name, on a dark ribbon with bright edges."""
    size = 15
    w = text_width(text, size, 3.2)
    d, _ = text_path(text, size, cx - w / 2, y + size * CAP / 2, 3.2)
    pad = 18
    x0, x1 = cx - w / 2 - pad, cx + w / 2 + pad
    h = 26
    back = svg.lin([(0, "#000", 0.0), (0.18, "#000", 0.72), (0.82, "#000", 0.72), (1, "#000", 0.0)], 0, 0, 1, 0)
    line = svg.lin([(0, edge, 0), (0.25, edge, 1), (0.75, edge, 1), (1, edge, 0)], 0, 0, 1, 0)
    return (
        f'<rect x="{x0 - 30:.0f}" y="{y - h / 2:.1f}" width="{x1 - x0 + 60:.0f}" height="{h}" fill="{back}"/>'
        f'<rect x="{x0 - 30:.0f}" y="{y - h / 2:.1f}" width="{x1 - x0 + 60:.0f}" height="1.5" fill="{line}"/>'
        f'<rect x="{x0 - 30:.0f}" y="{y + h / 2 - 1.5:.1f}" width="{x1 - x0 + 60:.0f}" height="1.5" fill="{line}"/>'
        f'<path d="{d}" fill="{colour}"/>'
    )


def badge(svg):
    d, w = text_path(ARGS.badge, 12, 0, 0, 1.8)
    gold = svg.lin([(0, "#fff1b8", None), (1, "#d49a20", None)])
    return (
        f'<rect x="12" y="12" width="{w + 22:.0f}" height="22" rx="11" fill="#000" fill-opacity="0.5" stroke="#d4a23a" stroke-opacity="0.8" stroke-width="1.2"/>'
        f'<path d="{d}" fill="{gold}" transform="translate(23 27.6)"/>'
    )


# ── One banner ──────────────────────────────────────────────────────────────────────────────

FELT = {"tables", "multiplayer", "rummygames", "solocards", "trickcards", "classiccards"}

# Each object is drawn in a 600x800 space; saffron-cover-boxes.json holds where its solid
# pixels really are (measured by rendering it alone), so it can be fitted to the right half.
# A new game without a box uses MOTIF_BOX. Re-measure after changing an object (see README).
MOTIF_BOX = (80, 130, 520, 540)
BOXES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "saffron-cover-boxes.json")))
ZONE = (352, 24, 628, 336)  # where the object goes on the banner: x0, y0, x1, y1
SCALE_CAP = {"football": 0.72}  # solid round objects look oversized at full zone height


def backdrop(svg, p, rng, felt, ox, oy):
    """The casino scene behind everything: colour, a burst behind the object, light, sparkle."""
    if felt:
        bg = svg.rad([(0, shade(p["top"], 0.25), None), (0.6, p["top"], None), (1, p["bot"], None)], cx=0.62, cy=0.45, r=0.8)
    else:
        bg = svg.lin([(0, p["top"], None), (1, p["bot"], None)], 0, 0, 0.35, 1)
    svg.add(f'<rect width="{W}" height="{H}" fill="{bg}"/>')
    if felt:
        # A table edge: a padded rail curving across the bottom, with a gold line.
        rail = svg.lin([(0, shade(p["bot"], 0.15), None), (1, "#000", None)])
        svg.add(f'<path d="M-40,{H + 10} Q{W * 0.55},{H - 120} {W + 40},{H - 40} L{W + 40},{H + 40} L-40,{H + 40}Z" fill="{rail}" opacity="0.85"/>')
        svg.add(f'<path d="M-40,{H + 10} Q{W * 0.55},{H - 120} {W + 40},{H - 40}" fill="none" stroke="#e8c15a" stroke-opacity="0.55" stroke-width="2.5"/>')
        # Fine felt grain.
        for _ in range(40):
            x, y = rng.uniform(0, W), rng.uniform(0, H)
            svg.add(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{rng.uniform(40, 120):.0f}" fill="#fff" opacity="{rng.uniform(0.006, 0.018):.3f}"/>')
    burst = svg.rad([(0, p["glow2"], 0.55), (0.25, p["glow"], 0.45), (0.65, p["glow"], 0.12), (1, p["glow"], 0)])
    svg.add(f'<ellipse cx="{ox}" cy="{oy}" rx="300" ry="230" fill="{burst}"/>')
    for k in range(14):
        a = k * (360 / 14) + rng.uniform(-4, 4)
        a1, a2 = math.radians(a), math.radians(a + 6)
        r = 520
        svg.add(
            f'<polygon points="{ox},{oy} {ox + r * math.cos(a1):.0f},{oy + r * math.sin(a1):.0f} {ox + r * math.cos(a2):.0f},{oy + r * math.sin(a2):.0f}" '
            f'fill="{p["glow2"]}" opacity="{0.05 if k % 2 else 0.08}"/>'
        )
    # Diagonal light streaks.
    for _ in range(4):
        x = rng.uniform(-100, W)
        streak = svg.lin([(0, "#fff", 0), (0.5, "#fff", rng.uniform(0.08, 0.16)), (1, "#fff", 0)], 0, 0, 1, 0)
        svg.add(f'<rect x="{x:.0f}" y="{rng.uniform(0, H):.0f}" width="{rng.uniform(180, 380):.0f}" height="{rng.uniform(1.5, 3.5):.1f}" fill="{streak}" transform="rotate(-24 {x:.0f} 0)"/>')
    bok = svg.rad([(0, p["glow2"], 0.6), (0.7, p["glow2"], 0.12), (1, p["glow2"], 0)])
    for _ in range(14):
        svg.add(f'<circle cx="{rng.uniform(0, W):.0f}" cy="{rng.uniform(0, H):.0f}" r="{rng.uniform(4, 22):.0f}" fill="{bok}"/>')


def banner(game):
    seed = int(hashlib.sha1(game["id"].encode()).hexdigest(), 16)
    rng = random.Random(seed)
    options = GENRE_PALETTES.get(game["genre"], list(PALETTES))
    pname = options[seed % len(options)]
    name = game["name"].lower()
    if re.search(r"aviator|plane", name):
        pname = "crimson"
    elif "jade" in name or "clover" in name:
        pname = "emerald"
    elif "neon" in name:
        pname = "midnight"
    elif "gold" in name or "ember" in name or "blazing" in name:
        pname = "ember"
    p = PALETTES[pname]
    style = p["word"]
    if "gold" in name:
        style = "gold"
    felt = game["genre"] in FELT and pname in ("emerald", "royal", "burgundy", "violet")

    svg = Svg(rng)
    # The object is fitted into ZONE on the right by its measured box, centred.
    x0, y0, x1, y1 = wild_box(game) if pick_motif(game) == "wild" else BOXES.get(game["id"], MOTIF_BOX)
    zx0, zy0, zx1, zy1 = ZONE
    wide = (x1 - x0) / (y1 - y0) > 1.35 and pick_motif(game) != "wild"  # wild plaques stay inside the zone
    if wide:  # boards and long charts may run to the right edge
        zx1 = W + 20
    k = min((zx1 - zx0) / (x1 - x0), (zy1 - zy0) / (y1 - y0), SCALE_CAP.get(pick_motif(game), 1.3))
    ox, oy = (zx0 + zx1) / 2, (zy0 + zy1) / 2
    tx, ty = ox - (x0 + x1) / 2 * k, oy - (y0 + y1) / 2 * k
    backdrop(svg, p, rng, felt, ox, oy)

    fade = svg.lin([(0, "#fff", 0), (0.3, "#fff", 1), (1, "#fff", 1)], 0, 0, 1, 0)
    mid = svg.id("m")
    mx = zx0 - 40
    svg.defs.append(f'<mask id="{mid}" maskUnits="userSpaceOnUse" x="0" y="0" width="{W}" height="{H}"><rect x="{mx:.0f}" y="0" width="{W - mx:.0f}" height="{H}" fill="{fade}"/></mask>')
    svg.rng = random.Random(seed)  # the same draw the boxes were measured with
    art = MOTIFS[pick_motif(game)](svg, p, game)
    svg.rng = rng
    svg.add(shadow(svg, ox, oy + (y1 - y0) * k / 2 + 4, (x1 - x0) * k * 0.45, 14, 0.5))
    svg.add(f'<g mask="url(#{mid})"><g transform="translate({tx:.1f} {ty:.1f}) scale({k:.4f})">{art}</g></g>')

    # Darken the left so the name always reads, plus a soft frame.
    left = svg.lin([(0, "#000", 0.62), (0.45, "#000", 0.32), (0.7, "#000", 0)], 0, 0, 1, 0)
    svg.add(f'<rect width="{W}" height="{H}" fill="{left}"/>')
    vignette = svg.rad([(0.6, "#000", 0), (1, "#000", 0.55)], cx=0.5, cy=0.5, r=0.75)
    svg.add(f'<rect width="{W}" height="{H}" fill="{vignette}"/>')
    for _ in range(7):
        svg.add(star4(round(rng.uniform(20, W - 20)), round(rng.uniform(20, H - 20)), round(rng.uniform(4, 10)), opacity=round(rng.uniform(0.55, 0.95), 2)))

    skew = 8 if game["genre"] in ("crash", "instant", "mines") else 0
    cx, width = 182, 300
    words, bottom = wordmark(svg, game["name"], style, skew, cx, 168, width, 190)
    svg.add(words)
    svg.add(ribbon(svg, TAGLINES.get(game["genre"], "CASINO"), cx, min(H - 26, bottom + 26), shade(p["glow2"], 0.35), p["glow2"]))
    svg.add(badge(svg))
    return svg.render(game["name"].replace("&", "&amp;"))


def main():
    os.makedirs(OUT, exist_ok=True)
    games = read_games()
    total = 0
    for game in games:
        data = banner(game)
        with open(os.path.join(OUT, f'{game["id"]}.svg'), "w", encoding="utf-8") as fh:
            fh.write(data)
        total += len(data)
    print(f"{len(games)} banners, {total / 1024:.0f} KB, in {os.path.relpath(OUT, ROOT)}")


if __name__ == "__main__":
    main()
