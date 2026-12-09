#!/usr/bin/env python3
"""Generate clean BandoriDesk app icons (PNG + ICO) for Tauri bundling."""

import math
from pathlib import Path
from PIL import Image, ImageDraw


def draw_icon(size: int) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    pad = max(2, size // 16)
    radius = size // 4

    draw.rounded_rectangle(
        (pad, pad, size - pad, size - pad),
        radius=radius,
        fill=(0, 170, 187, 255),
        outline=(255, 255, 255, 235),
        width=max(2, size // 32),
    )

    cx, cy = size / 2, size / 2
    outer = size * 0.31
    inner = size * 0.14
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        r = outer if i % 2 == 0 else inner
        pts.append((cx + math.cos(ang) * r, cy + math.sin(ang) * r))
    draw.polygon(pts, fill=(255, 250, 232, 255))
    return img


def main():
    out_dir = Path("src-tauri/icons")
    out_dir.mkdir(parents=True, exist_ok=True)
    icon_256 = draw_icon(256)
    icon_256.save(out_dir / "icon.png")
    draw_icon(128).save(out_dir / "128x128.png")
    draw_icon(32).save(out_dir / "32x32.png")
    icon_256.save(
        out_dir / "icon.ico",
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print(f"[OK] Generated icons in {out_dir}")


if __name__ == "__main__":
    main()
