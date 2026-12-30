from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(r"C:/Users/DANTEL/Documents/dnatel-reactnative/Dantel")
ASSETS = ROOT / "store-assets"
CAPTURES = ASSETS / "captures"
PLAY_DIR = ASSETS / "google-play"
IOS_DIR = ASSETS / "app-store"
FONT_DIR = ROOT / "node_modules/@expo-google-fonts"

BOLD = FONT_DIR / "plus-jakarta-sans/700Bold/PlusJakartaSans_700Bold.ttf"
SEMIBOLD = FONT_DIR / "plus-jakarta-sans/600SemiBold/PlusJakartaSans_600SemiBold.ttf"
REGULAR = FONT_DIR / "inter/400Regular/Inter_400Regular.ttf"
MEDIUM = FONT_DIR / "inter/500Medium/Inter_500Medium.ttf"
LOGO = ROOT / "assets/images/dantel-logo.png"

DESIGNS = [
    {
        "capture": "clean-home.png",
        "headline": "Shop",
        "subtitle": ["Online shopping in Ethiopia,", "made simple."],
        "keywords": ["New arrivals", "Live prices", "Cash on delivery"],
        "colors": ("#155EEF", "#073B9E"),
        "accent": "#67E8F9",
    },
    {
        "capture": "clean-search.png",
        "headline": "Search",
        "subtitle": ["Find exactly what you need."],
        "keywords": ["Product search", "Categories", "Fast browsing"],
        "colors": ("#6842D9", "#25155F"),
        "accent": "#C4B5FD",
    },
    {
        "capture": "clean-find-it.png",
        "headline": "Find It",
        "subtitle": ["Ask the community.", "Compare real offers."],
        "keywords": ["Post a request", "Compare offers", "Save favorites"],
        "colors": ("#00875F", "#034E3A"),
        "accent": "#6EE7B7",
    },
    {
        "capture": "clean-goal.png",
        "headline": "Earn",
        "subtitle": ["Turn your orders into", "Goal Challenge rewards."],
        "keywords": ["Reseller commission", "Weekly goals", "Track progress"],
        "colors": ("#123C74", "#071A33"),
        "accent": "#34D399",
    },
    {
        "capture": "clean-bulk.png",
        "headline": "Source",
        "subtitle": ["Bulk orders and wholesale,", "in one place."],
        "keywords": ["Bulk products", "Wholesale", "Business buying"],
        "colors": ("#E66B2E", "#8F2D16"),
        "accent": "#FDE68A",
    },
]


def rgb(value):
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def font(path, size):
    return ImageFont.truetype(str(path), size)


def fit_font(text, path, max_size, max_width, min_size=20):
    size = max_size
    while size > min_size:
        candidate = font(path, size)
        box = candidate.getbbox(text)
        if box[2] - box[0] <= max_width:
            return candidate
        size -= 2
    return font(path, min_size)


def text_center(draw, xy, text, text_font, fill):
    draw.text(xy, text, font=text_font, fill=fill, anchor="mm")


def rounded_mask(size, radius):
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), radius=radius, fill=255)
    return mask


def gradient(size, top, bottom):
    width, height = size
    image = Image.new("RGB", size)
    draw = ImageDraw.Draw(image)
    top_rgb = rgb(top)
    bottom_rgb = rgb(bottom)
    for y in range(height):
        t = y / max(1, height - 1)
        color = tuple(round(top_rgb[i] * (1 - t) + bottom_rgb[i] * t) for i in range(3))
        draw.line((0, y, width, y), fill=color)
    return image


def add_background_decor(image, accent):
    width, height = image.size
    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    draw.ellipse((-width * 0.32, -height * 0.12, width * 0.48, height * 0.30), fill=(255, 255, 255, 18))
    draw.ellipse((width * 0.66, height * 0.30, width * 1.22, height * 0.88), fill=(*rgb(accent), 24))
    draw.ellipse((width * 0.76, height * 0.42, width * 1.04, height * 0.72), outline=(255, 255, 255, 30), width=max(2, width // 400))
    draw.ellipse((-width * 0.18, height * 0.58, width * 0.20, height * 0.98), outline=(255, 255, 255, 24), width=max(2, width // 400))
    overlay = overlay.filter(ImageFilter.GaussianBlur(max(1, width // 180)))
    return Image.alpha_composite(image.convert("RGBA"), overlay)


def draw_brand(image, scale):
    width, height = image.size
    draw = ImageDraw.Draw(image)
    icon_size = round(74 * scale)
    x = round(72 * scale)
    y = round(64 * scale)
    logo = Image.open(LOGO).convert("RGB").resize((icon_size, icon_size), Image.Resampling.LANCZOS)
    logo = logo.convert("RGBA")
    logo.putalpha(rounded_mask(logo.size, round(20 * scale)))
    image.alpha_composite(logo, (x, y))
    draw.text((x + icon_size + round(18 * scale), y + icon_size * 0.50), "Dantel", font=font(BOLD, round(40 * scale)), fill="white", anchor="lm")
    label = "SHOP  •  RESELL  •  EARN"
    label_font = font(MEDIUM, round(18 * scale))
    label_width = draw.textbbox((0, 0), label, font=label_font)[2]
    draw.text((width - round(72 * scale) - label_width, y + icon_size * 0.50), label, font=label_font, fill=(255, 255, 255, 190), anchor="lm")


def draw_pills(image, labels, y, scale, accent):
    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    widths = []
    fonts = []
    for label in labels:
        text_font = fit_font(label, SEMIBOLD, round(26 * scale), round(285 * scale), round(18 * scale))
        box = text_font.getbbox(label)
        widths.append((box[2] - box[0]) + round(44 * scale))
        fonts.append(text_font)
    gap = round(14 * scale)
    total = sum(widths) + gap * (len(widths) - 1)
    x = (image.width - total) // 2
    for label, pill_width, text_font in zip(labels, widths, fonts):
        draw.rounded_rectangle((x, y, x + pill_width, y + round(58 * scale)), radius=round(29 * scale), fill=(255, 255, 255, 28), outline=(255, 255, 255, 74), width=max(1, round(scale)))
        text_center(draw, (x + pill_width / 2, y + round(29 * scale)), label, text_font, (255, 255, 255, 255))
        x += pill_width + gap
    image.alpha_composite(overlay)


def draw_phone(image, capture_path, x, y, phone_width, scale):
    source = Image.open(capture_path).convert("RGB")
    screen_height = round(source.height * phone_width / source.width)
    bezel = max(8, round(12 * scale))
    outer_width = phone_width + bezel * 2
    outer_height = screen_height + bezel * 2
    radius = round(56 * scale)
    shadow = Image.new("RGBA", image.size, (0, 0, 0, 0))
    shadow_draw = ImageDraw.Draw(shadow)
    shadow_draw.rounded_rectangle((x - bezel + round(10 * scale), y - bezel + round(28 * scale), x + phone_width + bezel + round(10 * scale), y + screen_height + bezel + round(28 * scale)), radius=radius, fill=(0, 0, 0, 115))
    shadow = shadow.filter(ImageFilter.GaussianBlur(round(30 * scale)))
    image.alpha_composite(shadow)

    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((x - bezel, y - bezel, x + phone_width + bezel, y + screen_height + bezel), radius=radius, fill="#07162D", outline="#36577E", width=max(2, round(3 * scale)))
    screen = source.resize((phone_width, screen_height), Image.Resampling.LANCZOS).convert("RGBA")
    screen.putalpha(rounded_mask(screen.size, round(43 * scale)))
    image.alpha_composite(screen, (x, y))

    glass = Image.new("RGBA", image.size, (0, 0, 0, 0))
    glass_draw = ImageDraw.Draw(glass)
    glass_draw.rounded_rectangle((x - bezel, y - bezel, x + phone_width + bezel, y + screen_height + bezel), radius=radius, outline=(255, 255, 255, 95), width=max(1, round(2 * scale)))
    image.alpha_composite(glass)


def compose(design, size, destination, platform):
    width, height = size
    scale = width / 1080
    image = gradient(size, *design["colors"]).convert("RGBA")
    image = add_background_decor(image, design["accent"])
    draw_brand(image, scale)
    draw = ImageDraw.Draw(image)

    if platform == "google-play":
        headline_y = round(248 * scale)
        headline_size = round(142 * scale)
        subtitle_y = round(392 * scale)
        subtitle_size = round(37 * scale)
        pills_y = round(512 * scale)
        phone_width = round(700 * scale)
        phone_x = (width - phone_width) // 2
        phone_y = round(620 * scale)
    else:
        headline_y = round(330 * scale)
        headline_size = round(172 * scale)
        subtitle_y = round(510 * scale)
        subtitle_size = round(46 * scale)
        pills_y = round(680 * scale)
        phone_width = round(920 * scale)
        phone_x = (width - phone_width) // 2
        phone_y = round(790 * scale)

    headline_font = fit_font(design["headline"], BOLD, headline_size, round(900 * scale), round(90 * scale))
    text_center(draw, (width / 2, headline_y), design["headline"], headline_font, "white")
    subtitle_font = font(MEDIUM, subtitle_size)
    line_height = round(54 * scale)
    for index, line in enumerate(design["subtitle"]):
        text_center(draw, (width / 2, subtitle_y + index * line_height), line, subtitle_font, (255, 255, 255, 226))
    draw_pills(image, design["keywords"], pills_y, scale, design["accent"])
    draw_phone(image, CAPTURES / design["capture"], phone_x, phone_y, phone_width, scale)

    final = image.convert("RGB")
    final.save(destination, format="PNG", optimize=True)


def prepare_clean_captures():
    home = Image.open(CAPTURES / "01-home.png").convert("RGB")
    home.save(CAPTURES / "clean-home.png", optimize=True)

    search = Image.open(CAPTURES / "03-search-results.png").convert("RGB")
    draw = ImageDraw.Draw(search)
    label_font = font(MEDIUM, 12)
    for y in (284, 587):
        for x in (10, 221):
            draw.rectangle((x, y, x + 194, y + 17), fill="white")
            draw.text((x + 5, y), "Shoes", font=label_font, fill="#64748B")
    search.save(CAPTURES / "clean-search.png", optimize=True)

    find_it = Image.open(CAPTURES / "04-find-it.png").convert("RGB")
    find_it.save(CAPTURES / "clean-find-it.png", optimize=True)

    goal = Image.open(CAPTURES / "05-goal-tiers.png").convert("RGB")
    goal.save(CAPTURES / "clean-goal.png", optimize=True)

    bulk = Image.open(CAPTURES / "06-bulk-order.png").convert("RGB")
    clean_bulk = Image.new("RGB", bulk.size, "white")
    clean_bulk.paste(bulk.crop((0, 0, 430, 152)), (0, 0))
    product_area = bulk.crop((0, 350, 430, 860)).resize((430, 708), Image.Resampling.LANCZOS)
    clean_bulk.paste(product_area, (0, 152))
    clean_bulk.paste(bulk.crop((0, 860, 430, 932)), (0, 860))
    clean_bulk.save(CAPTURES / "clean-bulk.png", optimize=True)


def contact_sheet(directory, output):
    thumbs = []
    for path in sorted(directory.glob("0[1-5]-*.png")):
        image = Image.open(path).convert("RGB")
        image.thumbnail((324, 576), Image.Resampling.LANCZOS)
        thumbs.append((path.name, image.copy()))
    if not thumbs:
        return
    sheet = Image.new("RGB", (len(thumbs) * 344 + 20, 636), "#E2E8F0")
    draw = ImageDraw.Draw(sheet)
    for index, (name, image) in enumerate(thumbs):
        x = 20 + index * 344
        sheet.paste(image, (x + 10, 40))
        draw.text((x + 10, 14), name, font=font(MEDIUM, 14), fill="#0F172A")
    sheet.save(output, format="JPEG", quality=90, optimize=True)


def main():
    PLAY_DIR.mkdir(parents=True, exist_ok=True)
    IOS_DIR.mkdir(parents=True, exist_ok=True)
    prepare_clean_captures()
    names = ["01-shop.png", "02-search.png", "03-find-it.png", "04-earn.png", "05-source.png"]
    for design, name in zip(DESIGNS, names):
        compose(design, (1080, 1920), PLAY_DIR / name, "google-play")
        compose(design, (1290, 2796), IOS_DIR / name, "app-store")
        print(f"created {name}")
    contact_sheet(PLAY_DIR, ASSETS / "google-play-preview.jpg")
    contact_sheet(IOS_DIR, ASSETS / "app-store-preview.jpg")


if __name__ == "__main__":
    main()
