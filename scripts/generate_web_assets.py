from pathlib import Path

from PIL import Image, ImageColor, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "public" / "assets"
FONTS = ROOT / "src" / "fonts"
NIGHT = "#1a1c1f"

# The Writing lamp, redrawn on a favicon grid so its bulb survives at 16 px.
LAMP = (
    "................",
    ".......yo.......",
    ".....hhgggd.....",
    "....hhggggdd....",
    "...hhgggggddd...",
    "...hggggggddd...",
    "..ggggggggdddd..",
    "..yyyyyyyyyyyy..",
    ".....owwwwo.b...",
    "......oyyo..b...",
    ".......yb...y...",
    ".......yb.......",
    ".......yb.......",
    "......oyyb......",
    "....yyyyybbb....",
    "................",
)
COLORS = {
    ".": NIGHT, "g": "#46957a", "d": "#226351", "h": "#83c6a2",
    "y": "#ffce77", "w": "#fff8d9", "o": "#e49045", "b": "#9c552b",
}


def save_icon_set():
    lamp = Image.new("RGB", (16, 16))
    lamp.putdata([ImageColor.getrgb(COLORS[c]) for row in LAMP for c in row])
    paths = []
    for symbol, color in COLORS.items():
        pixels = "".join(f"M{x} {y}h1v1h-1z" for y, row in enumerate(LAMP)
                         for x, pixel in enumerate(row) if pixel == symbol)
        paths.append(f'  <path fill="{color}" d="{pixels}"/>')
    (ROOT / "assets" / "brand-source.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">\n'
        '  <title>Arabinda Saha’s writing lamp</title>\n'
        + "\n".join(paths) + "\n</svg>\n", encoding="utf-8", newline="\n"
    )

    frames = [lamp.resize((n, n), Image.Resampling.NEAREST) for n in (16, 32, 48, 96)]
    frames[-1].save(ROOT / "public" / "favicon.ico", sizes=[i.size for i in frames],
                    append_images=frames[:-1])
    for icon in frames:
        if icon.width != 48:
            icon.save(ASSETS / f"favicon-{icon.width}x{icon.width}.png")
    for size in (180, 192, 512):
        tile = Image.new("RGB", (size, size), NIGHT)
        side = size // 20 * 16
        margin = (size - side) // 2
        tile.paste(lamp.resize((side, side), Image.Resampling.NEAREST), (margin, margin))
        name = "apple-touch-icon" if size == 180 else f"android-chrome-{size}x{size}"
        tile.save(ASSETS / f"{name}.png", optimize=True)


def save_profile_variants():
    profile_path = ROOT / "assets" / "Profile picture.png"
    if not profile_path.exists():
        raise FileNotFoundError(f"Missing profile asset: {profile_path}")

    profile = Image.open(profile_path).convert("RGBA")
    for size in (360, 540, 1080):
        profile.resize((size, size), Image.Resampling.LANCZOS).save(
            ASSETS / f"profile-{size}.webp",
            "WEBP",
            quality=75,
            method=6,
        )


def save_social_cards():
    title_font = ImageFont.truetype(FONTS / "tiro-bangla.woff2", 77)
    subtitle_font = ImageFont.truetype(FONTS / "inter.woff2", 32)
    for scene, title, subtitle in [
        ("durgapur", "Arabinda Saha", "Data Analyst & BI Consultant"),
        ("launch", "Selected work", "Arabinda Saha"),
        ("desk", "Writing", "Arabinda Saha"),
        ("shelf", "Shelf", "Arabinda Saha"),
    ]:
        art = Image.open(ROOT / "public" / "art" / f"{scene}-night.png").convert("RGBA")
        art = art.crop(art.getbbox())
        art = art.resize((art.width * 2, art.height * 2), Image.Resampling.NEAREST)
        for channel, height in [("og", 630), ("x", 600)]:
            card = Image.new("RGB", (1200, height), NIGHT)
            cy = height // 2
            card.paste(art, (888 - art.width // 2, cy - art.height // 2), art)
            draw = ImageDraw.Draw(card)
            draw.text((76, cy), title, fill="#f3f4f4", font=title_font, anchor="ls")
            draw.rectangle((78, cy + 43, 89, cy + 54), fill="#82b8e8")
            draw.text((106, cy + 61), subtitle, fill="#9ba1a6", font=subtitle_font, anchor="ls")
            card.save(ASSETS / f"{scene}-{channel}.png", optimize=True)

            # Keep previously shared image URLs usable after the switch.
            if scene == "durgapur":
                old = "og-image" if channel == "og" else "twitter-image"
                if channel == "x":
                    padded = Image.new("RGB", (1200, 675), NIGHT)
                    padded.paste(card, (0, 37))
                    card = padded
                card.save(ASSETS / f"{old}.png", optimize=True)
                card.save(ASSETS / f"{old}.jpg", quality=85, subsampling=0, optimize=True)


if __name__ == "__main__":
    ASSETS.mkdir(exist_ok=True)
    save_icon_set()
    save_profile_variants()
    save_social_cards()
