#!/usr/bin/env python3
"""Build PWA icons and iOS splash images from assets/logo.webp.

Icons keep the wordmark inside the square. Maskable icons use a smaller
scale so the letters stay inside the center 80% safe zone. Splash images
are optional iOS startup screens on the site background color.
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
LOGO_PATH = ROOT / "assets" / "logo.webp"
BG = (0x12, 0x0C, 0x24, 255)

# (filename, px, logo width as a fraction of the canvas)
ICONS = [
    ("apple-touch-icon.png", 180, 0.90),
    ("icons/icon-192.png", 192, 0.90),
    ("icons/icon-512.png", 512, 0.90),
    ("icons/icon-maskable-192.png", 192, 0.70),
    ("icons/icon-maskable-512.png", 512, 0.70),
]

# Portrait startup images. Pixel size is CSS size × device pixel ratio.
# JPEG keeps these optional screens small; iOS accepts JPEG startup images.
SPLASHES = [
    ("splash/apple-splash-1320x2868.jpg", 1320, 2868, "(device-width: 440px) and (device-height: 956px) and (-webkit-device-pixel-ratio: 3)"),
    ("splash/apple-splash-1206x2622.jpg", 1206, 2622, "(device-width: 402px) and (device-height: 874px) and (-webkit-device-pixel-ratio: 3)"),
    ("splash/apple-splash-1290x2796.jpg", 1290, 2796, "(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3)"),
    ("splash/apple-splash-1179x2556.jpg", 1179, 2556, "(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3)"),
    ("splash/apple-splash-1284x2778.jpg", 1284, 2778, "(device-width: 428px) and (device-height: 926px) and (-webkit-device-pixel-ratio: 3)"),
    ("splash/apple-splash-1170x2532.jpg", 1170, 2532, "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)"),
    ("splash/apple-splash-1242x2688.jpg", 1242, 2688, "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 3)"),
    ("splash/apple-splash-828x1792.jpg", 828, 1792, "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 2)"),
    ("splash/apple-splash-1125x2436.jpg", 1125, 2436, "(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3)"),
    ("splash/apple-splash-750x1334.jpg", 750, 1334, "(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2)"),
    ("splash/apple-splash-1242x2208.jpg", 1242, 2208, "(device-width: 414px) and (device-height: 736px) and (-webkit-device-pixel-ratio: 3)"),
    ("splash/apple-splash-2048x2732.jpg", 2048, 2732, "(device-width: 1024px) and (device-height: 1366px) and (-webkit-device-pixel-ratio: 2)"),
    ("splash/apple-splash-1668x2388.jpg", 1668, 2388, "(device-width: 834px) and (device-height: 1194px) and (-webkit-device-pixel-ratio: 2)"),
    ("splash/apple-splash-1640x2360.jpg", 1640, 2360, "(device-width: 820px) and (device-height: 1180px) and (-webkit-device-pixel-ratio: 2)"),
    ("splash/apple-splash-1536x2048.jpg", 1536, 2048, "(device-width: 768px) and (device-height: 1024px) and (-webkit-device-pixel-ratio: 2)"),
]


def feather_edges(image: Image.Image) -> Image.Image:
    """The source logo's glow is cut off at the top and bottom. Fade those edges into the page color."""
    image = image.convert("RGBA")
    pixels = image.load()
    width, height = image.size
    fade = max(6, int(height * 0.045))
    for y in range(height):
        if y < fade:
            blend = y / fade
        elif y > height - 1 - fade:
            blend = (height - 1 - y) / fade
        else:
            continue
        for x in range(width):
            red, green, blue, _alpha = pixels[x, y]
            pixels[x, y] = (
                int(red * blend + BG[0] * (1 - blend)),
                int(green * blend + BG[1] * (1 - blend)),
                int(blue * blend + BG[2] * (1 - blend)),
                255,
            )
    return image


def compose(logo: Image.Image, width: int, height: int, scale: float) -> Image.Image:
    canvas = Image.new("RGBA", (width, height), BG)
    target_w = max(1, int(width * scale))
    target_h = max(1, int(target_w * logo.height / logo.width))
    if target_h > int(height * scale):
        target_h = max(1, int(height * scale))
        target_w = max(1, int(target_h * logo.width / logo.height))
    resized = feather_edges(logo.resize((target_w, target_h), Image.Resampling.LANCZOS))
    x = (width - target_w) // 2
    y = (height - target_h) // 2
    canvas.paste(resized, (x, y), resized)
    return canvas


def save_png(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, "PNG", optimize=True)


def save_jpeg(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, "JPEG", quality=80, optimize=True, progressive=True)


def main() -> None:
    logo = Image.open(LOGO_PATH).convert("RGBA")
    for rel, size, scale in ICONS:
        image = compose(logo, size, size, scale)
        save_png(image, ROOT / rel)
        print(f"icon {rel} {image.size}")

    print("\n<!-- iOS splash screens -->")
    for rel, width, height, query in SPLASHES:
        # Logo width tracks the shorter screen edge so it stays large on phones
        # and does not overwhelm a tablet.
        scale = 0.86 if width < height else 0.7
        short = min(width, height)
        image = compose(logo, width, height, (short * scale) / width)
        save_jpeg(image, ROOT / rel)
        media = f"screen and {query} and (orientation: portrait)"
        print(
            f'<link rel="apple-touch-startup-image" media="{media}" href="/{rel}">'
        )
        print(f"  {rel} {(ROOT / rel).stat().st_size}")


if __name__ == "__main__":
    main()
