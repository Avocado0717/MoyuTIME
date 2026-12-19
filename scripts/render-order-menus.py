"""Render the table scenes with Pillow, NumPy and the standard macOS typefaces."""

import json
import math
import subprocess
from argparse import ArgumentParser
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "casual/order/images"
DATA = ROOT / "casual/order/menus.js"
MENUS = json.loads(subprocess.check_output([
    "node", "-e", "const fs = require('node:fs');"
    "const code = fs.readFileSync(process.argv[1], 'utf8');"
    "console.log(require('node:vm').runInNewContext(code + '\\nJSON.stringify(restaurantMenus.map(shop => ({...shop, layout: getMenuLayout(shop)})))'));",
    str(DATA),
]))
SCALE = 2
FONTS = Path("/System/Library/Fonts")
PALETTES = {
    "noodles": ("#f2e9d3", "#732e23", "#eee0c5", "#332b21", "#786753"),
    "sichuan": ("#f6d9ca", "#932921", "#efc5b2", "#3d2520", "#87625b"),
    "skewers": ("#d4ae7e", "#462b20", "#c59c6b", "#2e2119", "#745541"),
    "cafe": ("#e8eadf", "#175946", "#cfe2d3", "#28362d", "#586e60"),
}
TABLE_COLORS = {
    "noodles": [99, 67, 47], "sichuan": [83, 50, 41],
    "skewers": [64, 53, 46], "cafe": [112, 115, 108],
}


def px(x, y):
    return round(x * SCALE), round(y * SCALE)


@lru_cache
def font(size, lang, display):
    if lang == "zh":
        file, index = ("Supplemental/Songti.ttc", 1) if display else ("STHeiti Light.ttc", 1)
    else:
        file, index = ("Supplemental/Baskerville.ttc", 1) if display else ("Avenir Next.ttc", 5)
    return ImageFont.truetype(str(FONTS / file), size * SCALE, index)


def bitmap(values):
    return Image.fromarray(np.clip(values, 0, 255).astype(np.uint8))


def grids(width, height):
    y, x = np.ogrid[:height, :width]
    return x.astype(np.float32) / SCALE, y.astype(np.float32) / SCALE


def noise(rng, size, grid):
    values = rng.normal(0, 1, (grid[1], grid[0])).astype(np.float32)
    return np.asarray(Image.fromarray(values).resize(size, Image.Resampling.BICUBIC))


@lru_cache(maxsize=3)
def table(theme, width, height):
    size = px(width, height)
    rng = np.random.default_rng(9324)
    x, y = grids(*size)
    coarse = noise(rng, size, (6, 28))
    streak = noise(rng, size, (16, 420))
    fine = noise(rng, size, (95, 760))
    along = y + 1.5 * coarse + 1.2 * np.sin(x / 107 + y / 37)
    for cx, cy in [(116, 390), (703, 858), (492, 104)]:
        along += (y - cy) * 0.9 * np.exp(-((x - cx) / 148) ** 2 - ((y - cy) / 21) ** 2)
    grain = np.sin(along * 2.4)
    base = np.asarray(TABLE_COLORS[theme], dtype=np.float32)
    lamp = 26 * np.exp(-((x - 135) / 680) ** 2 - ((y - 95) / 670) ** 2)
    falloff = 19 * ((x - 335) ** 2 / 720 ** 2 + (y - 365) ** 2 / 925 ** 2)
    seams = np.zeros((size[1], size[0]), dtype=np.float32)
    for index, seam in enumerate((-40, 166, 440, 713, 951)):
        edge = y - seam + 0.042 * x
        seams += -33 * np.exp(-(edge / 1.15) ** 2) + 7 * np.exp(-((edge + 2) / 1.8) ** 2)
        seams += (3 if index % 2 else -3) * ((edge > 0) & (edge < 230))
    if theme == "cafe":
        # Laminated café tabletop with a finer, diffuse surface.
        texture = 2.8 * coarse + 1.4 * fine + lamp - falloff
    else:
        texture = 7.5 * coarse + 4.6 * streak + 1.5 * fine + 1.1 * grain + lamp - falloff + seams
    rgb = base + texture[..., None] * [1, 0.85, 0.65]
    rgb += rng.normal(0, 1.0, (size[1], size[0], 1))
    return bitmap(rgb)


def shade(image, mask, amount, blur):
    shade_mask = mask.filter(ImageFilter.GaussianBlur(blur * SCALE)).point(lambda value: value * amount)
    image.paste((34, 21, 16), mask=shade_mask)


def ceramic(image):
    """A partially cropped glazed dish at the upper-right of the frame."""
    width, height = image.size
    x, y = grids(width, height)
    cx, cy = 804, 69
    radius = np.hypot(x - cx, (y - cy) / 0.96)
    shadow = np.hypot(x - cx - 11, (y - cy - 14) / 0.96)
    shade(image, bitmap(255 * (shadow < 123)), 0.51, 15)
    local_light = -0.15 * (x - cx) - 0.09 * (y - cy)
    glaze = (
        188 + local_light
        + 39 * np.exp(-((radius - 115) / 4.2) ** 2)
        - 42 * np.exp(-((radius - 103) / 4) ** 2)
        + 8 * np.exp(-((radius - 96) / 3.5) ** 2)
        + 21 * np.exp(-((x - 746) / 155) ** 2 - ((y - 31) / 28) ** 2)
        - 49 * np.exp(-((radius - 121) / 2) ** 2)
    )
    rng = np.random.default_rng(518)
    glaze += rng.normal(0, 0.85, radius.shape)
    glaze -= 19 * (rng.random(radius.shape) < 0.006)
    ceramic_rgb = glaze[..., None] * np.array([1.02, 1, 0.92])
    image.paste(bitmap(ceramic_rgb), mask=bitmap(np.clip((122.5 - radius) * 170, 0, 255)))


def chopsticks(image):
    """Keep the chopsticks cropped and behind the paper."""
    mask = Image.new("L", image.size)
    shadow = ImageDraw.Draw(mask)
    tips = [((733, 515), (822, 914)), ((749, 511), (840, 915))]
    for start, end in tips:
        shadow.line([px(start[0] + 5, start[1] + 6), px(*end)], fill=240, width=13 * SCALE)
    shade(image, mask, 0.56, 3.5)
    draw = ImageDraw.Draw(image)
    for start, end in tips:
        for shift, color, width in [
            (0, "#2f211a", 9), (-1, "#694936", 6), (-2, "#8a624a", 2), (2, "#463026", 2),
        ]:
            draw.line([px(start[0] + shift, start[1]), px(end[0] + shift, end[1])], fill=color, width=width * SCALE)


class Menu:
    def __init__(self, shop, language):
        self.shop = shop
        self.lang = language
        self.index = int(language == "en")
        self.theme = shop["theme"]
        self.paper, self.ink, self.wash, self.body, self.line_ink = PALETTES[self.theme]
        if "paper" in shop:
            self.paper, self.ink, self.wash = shop["paper"]
        self.layout = shop["layout"]
        self.width = self.layout["width"]
        self.height = self.layout["height"]
        self.image = Image.new("RGB", px(self.width, self.height), self.paper)
        self.draw = ImageDraw.Draw(self.image)

    def local(self, zh, en):
        return (zh, en)[self.index]

    def line(self, points, color, width=1):
        self.draw.line([px(*point) for point in points], fill=color, width=max(1, round(width * SCALE)))

    def box(self, rect, outline=None, fill=None, width=1):
        self.draw.rectangle([px(*rect[:2]), px(*rect[2:])], outline=outline, fill=fill, width=max(1, round(width * SCALE)))

    def text(self, x, y, value, size, color, display=False, align="l", max_width=None):
        draw_font = font(size, self.lang, display)
        while max_width and draw_font.getlength(value) > max_width * SCALE and size > 10:
            size -= 1
            draw_font = font(size, self.lang, display)
        self.draw.text(px(x, y), value, font=draw_font, anchor=align + "m", fill=color)

    def star(self, x, y, color=None):
        points = []
        for index in range(10):
            angle = index * math.pi / 5 - math.pi / 2
            radius = 5 if index % 2 == 0 else 2
            points.append(px(x + math.cos(angle) * radius, y + math.sin(angle) * radius))
        self.draw.polygon(points, fill=color or self.ink)

    def heading(self):
        name = self.shop["name"][self.index]
        style = self.shop["style"][self.index]
        stamp_font = font(29, "zh", True)
        if self.theme == "sichuan":
            self.box((22, 22, 638, self.height - 22), self.ink, width=1.2)
            self.text(43, 62, name, 54, self.ink, True, max_width=442)
            self.text(46, 106, style, 17, self.ink)
            self.box((540, 41, 606, 108), self.ink, width=2)
            self.draw.text(px(573, 75), self.shop["mark"], font=stamp_font, anchor="mm", fill=self.ink)
            self.text(44, 133, self.local("川 味 点 菜 单" if self.shop["id"] == "sichuan" else "堂 食 点 菜 单", "ORDER SHEET"), 16, self.ink, True)
            self.star(515, 132)
            self.text(527, 132, self.local("店家推荐", "House special"), 12, self.ink)
        elif self.theme == "skewers":
            self.box((26, 24, 634, 106), self.ink, self.ink, 1)
            self.text(46, 66, name, 46, self.paper, True, max_width=410)
            caption = self.local("炭火单", "GRILL") if self.shop["id"] == "skewers" else self.local("点菜单", "MENU")
            self.text(611, 66, caption, 25, self.paper, True, "r")
            self.text(26, 127, style, 16, self.ink)
            self.star(526, 128)
            self.text(538, 128, self.local("店家推荐", "House special"), 12, self.ink)
        elif self.theme == "cafe":
            for left in (19, 378):
                self.box((left, 22, left + 323, self.height - 22), self.ink, width=0.8)
            self.text(180, 61, name, 41, self.ink, True, "m", 287)
            self.text(180, 97, style, 16, self.ink, align="m", max_width=282)
            caption = self.local("冰 室 餐 牌", "CAFÉ MENU") if self.shop["id"] == "cafe" else self.local("堂 食 餐 牌", "DINE-IN MENU")
            self.text(540, 62, caption, 31, self.ink, True, "m")
            self.star(490, 98)
            self.text(502, 98, self.local("店家推荐", "House special"), 13, self.ink)
            for left in (30, 388):
                for index in range(36):
                    x = left + index * 8
                    y = 116 + index % 2 * 6
                    self.box((x, y, x + 6, y + 6), fill=self.ink)
        else:
            self.line([(25, 25), (635, 25)], self.ink, 2.2)
            self.line([(25, 30), (635, 30)], self.ink, 0.7)
            self.box((44, 45, 100, 101), self.ink, width=1.4)
            self.draw.text(px(72, 74), self.shop["mark"], font=stamp_font, anchor="mm", fill=self.ink)
            self.text(119, 66, name, 50, self.ink, True, max_width=489)
            self.text(121, 102, style, 16, self.ink)
            self.text(25, 142, self.local("堂 食 点 菜 单", "DINE-IN ORDER SHEET"), 19, self.ink, True)
            self.star(550, 142)
            self.text(562, 142, self.local("店家推荐", "House special"), 12, self.ink)

    def section(self, layout, title, dishes, card_height):
        left, top, width = (layout[key] for key in ("left", "top", "width"))
        right = left + width
        heading, row = layout["heading"], layout["row"]
        tick = left + layout["tick"]
        featured = layout["featured"]
        grill = self.theme == "skewers"
        cafe = self.theme == "cafe"
        price = tick - 32 if grill else right - 10
        heading_ink = self.paper if featured or grill else self.ink
        if grill:
            self.box((left, top, right, top + card_height), self.ink, width=1.05)
            self.line([(tick - 24, top + heading), (tick - 24, top + card_height)], self.line_ink, 0.6)
        if not cafe:
            self.box((left, top, right, top + heading), fill=self.ink if featured or grill else self.wash)
            self.line([(left, top), (right, top)], self.ink, 0.8)
        self.line([(left, top + heading), (right, top + heading)], self.ink, 1)
        self.text(left + 8, top + heading / 2, title, 27 if featured else 20, heading_ink, True, max_width=width - 115)
        self.text(price, top + heading / 2, self.local("单价", "Price"), 12, heading_ink, align="r")
        top += heading
        for zh, en, cost, *recommended in dishes:
            y = top + row / 2
            name_x = left + (9 if grill else 39)
            max_name = price - name_x - (57 if grill else 54)
            if self.lang == "en" and not recommended:
                max_name += 12
            self.box((tick - 13, y - 13, tick + 13, y + 13), self.line_ink, width=0.9)
            self.text(name_x, y, self.local(zh, en), 23 if featured else 18, self.body, max_width=max_name)
            if recommended:
                self.star(price - 40, y)
            self.text(price, y, f"¥{cost}", 17 if featured else 14, self.body, align="r")
            top += row
            if grill:
                self.line([(left, top), (right, top)], self.line_ink, 0.55)
            elif not cafe:
                for x in range(left + 1, right, 4):
                    self.line([(x, top), (x + 1, top)], self.line_ink, 0.45)

    def render_paper(self):
        self.heading()
        placements = self.layout["sections"]
        for (zh, en, dishes), layout in zip(self.shop["sections"], placements):
            card_height = max(section["height"] for section in placements if section["top"] == layout["top"])
            self.section(layout, self.local(zh, en), dishes, card_height)
        if self.theme == "noodles":
            self.line([(25, self.height - 26), (635, self.height - 26)], self.ink, 1.2)

        rng = np.random.default_rng(278)
        size = self.image.size
        x, y = grids(*size)
        fiber = noise(rng, size, (44, 105)) * 0.8 + rng.normal(0, 1.3, (size[1], size[0]))
        light = 6 * np.exp(-((x - 12) / 355) ** 2 - ((y - 15) / 530) ** 2) - y / self.height * 8
        fold = y - self.height * 0.49 - 0.019 * x - np.sin(x / 84)
        crease = 6 * np.exp(-((fold - 1) / 1.9) ** 2) - 13 * np.exp(-((fold + 3) / 3.8) ** 2)
        if self.theme == "noodles":
            fiber += noise(rng, size, (76, 32)) * 2
            light += crease * 0.85
        elif self.theme == "sichuan":
            # Thin pink duplicate-order paper has a sharper crease and slight ink show-through.
            ghost = noise(rng, size, (33, 225))
            fiber += np.clip(ghost - 0.5, 0, 2) * -2.4
            light += crease * 1.38
        elif self.theme == "skewers":
            # Uncoated kraft is mottled and contains dark, irregular wood fibers.
            fiber += noise(rng, size, (112, 90)) * 3.8
            fiber -= np.clip(noise(rng, size, (350, 680)) - 1.55, 0, 2) * 14
            light += crease * 0.5
        else:
            # The facing pages have a dark binding and a curved highlight beside it.
            reflection = x + y * 0.55 - 480
            light += 13 * np.exp(-(reflection / 76) ** 2)
            gutter = x - self.width / 2
            light -= 48 * np.exp(-(gutter / 3.7) ** 2) + 23 * np.exp(-(gutter / 16) ** 2)
            light += 12 * np.exp(-((gutter + 16) / 7) ** 2)
            fiber *= 0.38
        light -= 12 * np.exp(-((x - 634) / 48) ** 2 - ((y - 803) / 86) ** 2)
        light -= 6 * np.exp(-x / 5) + 9 * np.exp(-(self.height - y) / 8)
        # A faint water mark stays clear of the printed dish names.
        ring = np.hypot((x - 605) / 1.06, y - 78)
        light -= 4 * np.exp(-((ring - 21 - np.sin(x / 4)) / 2.2) ** 2) * (y > 67)
        return bitmap(np.asarray(self.image).astype(np.float32) + (light + fiber)[..., None])


def compose(paper, theme, photo):
    image = table(theme, photo["width"], photo["height"]).copy()
    ceramic(image)
    chopsticks(image)
    a, b, c, d = photo["transform"]
    x, y = px(photo["x"], photo["y"])
    determinant = a * d - b * c
    inverse = (d / determinant, -c / determinant, (c * y - d * x) / determinant,
               -b / determinant, a / determinant, (b * x - a * y) / determinant)

    def place(layer):
        return layer.transform(image.size, Image.Transform.AFFINE, inverse, Image.Resampling.BICUBIC)

    w, h = paper.size
    backing = Image.new("L", paper.size, 255)
    if theme == "cafe":
        backing = Image.new("L", paper.size)
        ImageDraw.Draw(backing).rounded_rectangle((0, 0, w - 1, h - 1), radius=14 * SCALE, fill=255)
    elif theme != "sichuan":
        fold = [(w, h - 58), (w, h), (w - 63, h)]
        ImageDraw.Draw(backing).polygon(fold, fill=0)
        ImageDraw.Draw(paper).polygon([fold[0], (w - 53, h - 48), fold[2]], fill="#e8dcc9")
        ImageDraw.Draw(paper).line([fold[0], fold[2]], fill="#f4e9d4", width=2)
    mask = place(backing)
    soft_shadow = Image.new("L", image.size)
    soft_shadow.paste(mask, px(12, 15))
    shade(image, soft_shadow, 0.63, 12)
    contact = Image.new("L", image.size)
    contact.paste(mask, px(1.8, 3.5))
    shade(image, contact, 0.72, 2.25)
    image.paste(place(paper), mask=mask)
    x, y = grids(*image.size)
    light = 1 + 0.034 * np.exp(-((x + y * 0.57 - 180) / 240) ** 2)
    light -= 0.055 * ((x - 290) / 585) ** 2 + 0.034 * ((y - 365) / 760) ** 2
    rgb = np.asarray(image).astype(np.float32) * light[..., None]
    return bitmap(rgb).filter(ImageFilter.GaussianBlur(0.23 * SCALE))


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--language", choices=("zh", "en"))
    language = parser.parse_args().language
    ASSETS.mkdir(exist_ok=True)
    for shop in MENUS:
        for locale in (language,) if language else ("zh", "en"):
            menu = Menu(shop, locale)
            compose(menu.render_paper(), menu.theme, menu.layout["photo"]).save(
                ASSETS / f"{shop['id']}-{locale}.webp", "WEBP", quality=88, method=5
            )
