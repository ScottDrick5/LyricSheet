#!/usr/bin/env python3
"""Builds the app icons from design/icon-source.jpg (the notepad icon on a light background).

Cuts the notepad out of its background, then writes:
  iOS  AppIcon-512@2x.png  - the icon on a light background
       AppIcon-dark.png    - the same colored icon on the charcoal gradient iOS uses for dark icons
       AppIcon-tinted.png  - a grayscale version on black (iPhone tinted mode)
  Mac  desktop/build/icon.png - the notepad shape itself, transparent around it, with a soft shadow
       desktop/icons/         - that icon (light.png) and one on a charcoal tile (dark.png) for the Dock
  Android  the adaptive icon's layers: the notepad (foreground) and a one-color drawing of it for
           themed icons (monochrome). The background color is in res/values and res/values-night.
Needs Pillow:  pip install pillow && python3 design/make-icons.py
"""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
IOS = os.path.join(ROOT, "ios/App/App/Assets.xcassets/AppIcon.appiconset")
SIZE = 1024
LIGHT_BG = (234, 238, 242)
# iOS dark-mode icons sit on a charcoal gradient, lighter at the top (Apple's dark icon template)
DARK_TOP, DARK_BOTTOM = (50, 50, 50), (20, 20, 20)


def cut_out(src):
    """Return the notepad as an RGBA image, cropped to its edges."""
    w, h = src.size
    # background = light, grayish pixels (includes the pale blue glow around the icon)
    cand = Image.new("L", src.size, 0)
    px, cp = src.load(), cand.load()
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            hi, lo = max(r, g, b), min(r, g, b)
            if hi > 175 and (hi - lo) / hi < 0.3:
                cp[x, y] = 255
    # only what's connected to the outside counts (the cream paper is inside the blue border)
    for corner in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if cand.getpixel(corner) == 255:
            ImageDraw.floodfill(cand, corner, 128)
    mask = cand.point(lambda v: 0 if v == 128 else 255)
    mask = mask.filter(ImageFilter.MinFilter(3))  # drop the light fringe around the edge
    box = mask.getbbox()
    icon = src.convert("RGBA")
    icon.putalpha(mask.filter(ImageFilter.GaussianBlur(0.8)))  # soften the cut edge
    return icon.crop(box)


def fit(icon, height):
    scale = height / icon.height
    return icon.resize((round(icon.width * scale), round(icon.height * scale)), Image.LANCZOS)


def vertical_gradient(top, bottom):
    g = Image.new("RGBA", (SIZE, SIZE))
    d = ImageDraw.Draw(g)
    for y in range(SIZE):
        t = y / (SIZE - 1)
        d.line([(0, y), (SIZE, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip(top, bottom)) + (255,))
    return g


def place(canvas, icon):
    canvas.alpha_composite(icon, ((SIZE - icon.width) // 2, (SIZE - icon.height) // 2))
    return canvas


def with_shadow(canvas, icon, color, blur, offset, opacity):
    pad = blur * 3
    sh = Image.new("RGBA", (icon.width + pad * 2, icon.height + pad * 2), color + (0,))
    a = Image.new("L", sh.size, 0)
    a.paste(icon.getchannel("A").point(lambda v: int(v * opacity)), (pad, pad + offset))
    sh.putalpha(a.filter(ImageFilter.GaussianBlur(blur)))
    canvas.alpha_composite(sh, ((SIZE - icon.width) // 2 - pad, (SIZE - icon.height) // 2 - pad))
    return place(canvas, icon)


src = Image.open(os.path.join(HERE, "icon-source.jpg")).convert("RGB")
icon = cut_out(src)
ios_icon = fit(icon, 800)  # iOS rounds the square's corners itself, so leave a margin

light = with_shadow(Image.new("RGBA", (SIZE, SIZE), LIGHT_BG + (255,)), ios_icon, (30, 136, 229), 28, 10, 0.35)
light.convert("RGB").save(os.path.join(IOS, "AppIcon-512@2x.png"), optimize=True)

dark = place(vertical_gradient(DARK_TOP, DARK_BOTTOM), ios_icon)
dark.convert("RGB").save(os.path.join(IOS, "AppIcon-dark.png"), optimize=True)

gray = ImageOps.grayscale(ios_icon.convert("RGB")).convert("RGBA")
gray.putalpha(ios_icon.getchannel("A"))
tinted = place(Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 255)), gray)
tinted.convert("RGB").save(os.path.join(IOS, "AppIcon-tinted.png"), optimize=True)

mac = with_shadow(Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0)), fit(icon, 840), (0, 0, 0), 18, 12, 0.3)
mac.save(os.path.join(ROOT, "desktop/build/icon.png"), optimize=True)
# Mac Dock: the usual icon in light mode; in dark mode the notepad on a rounded charcoal tile
ICONS = os.path.join(ROOT, "desktop/icons")
os.makedirs(ICONS, exist_ok=True)
mac.save(os.path.join(ICONS, "light.png"), optimize=True)
tile = Image.new("L", (SIZE * 4, SIZE * 4), 0)
ImageDraw.Draw(tile).rounded_rectangle([v * 4 for v in (100, 100, 924, 924)], radius=185 * 4, fill=255)
charcoal = vertical_gradient(DARK_TOP, DARK_BOTTOM)
charcoal.putalpha(tile.resize((SIZE, SIZE), Image.LANCZOS))
place(charcoal, fit(icon, 620)).save(os.path.join(ICONS, "dark.png"), optimize=True)

# Android: 108dp layers; the art stays inside the middle 66dp circle that every launcher shape keeps
RES = os.path.join(ROOT, "android/app/src/main/res")
for name, k in {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}.items():
    full = int(108 * k)
    height = 68 * k / (1 + (icon.width / icon.height) ** 2) ** 0.5
    art = fit(icon, round(height))
    at = ((full - art.width) // 2, (full - art.height) // 2)
    fg = Image.new("RGBA", (full, full), (0, 0, 0, 0))
    fg.alpha_composite(art, at)
    fg.save(os.path.join(RES, "mipmap-" + name, "ic_launcher_foreground.png"), optimize=True)
    # one color: the dark lines and colored parts are solid, the cream paper is see-through
    ink = ImageOps.grayscale(art.convert("RGB")).point(lambda v: max(0, min(255, (225 - v) * 3)))
    ink = Image.composite(ink, Image.new("L", art.size, 0), art.getchannel("A"))
    shape = Image.new("RGBA", art.size, (0, 0, 0, 0))
    shape.putalpha(ink)
    mono = Image.new("RGBA", (full, full), (0, 0, 0, 0))
    mono.alpha_composite(shape, at)
    mono.save(os.path.join(RES, "mipmap-" + name, "ic_launcher_monochrome.png"), optimize=True)
print("icon cut out at", icon.size, "- wrote the iOS, Mac and Android icons")
