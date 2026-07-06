#!/usr/bin/env python3
"""Nyan-X のアイコン（ピクセルアートの猫）を生成する。

依存ライブラリなし（zlib/struct のみ）で PNG を書き出す。
    python3 tools/make_icons.py
"""
import struct
import sys
import zlib
from pathlib import Path

# 16x16 のピクセルアート猫。文字 → 色
GRID = [
    "................",
    ".P............P.",
    ".PP..........PP.",
    ".PKP........PKP.",
    ".PKKPPPPPPPPKKP.",
    ".PKKKKKKKKKKKKP.",
    ".PKKKKKKKKKKKKP.",
    ".PKWKKKKKKKKWKP.",
    ".PKBKKKKKKKKBKP.",
    ".PKKKKKNNKKKKKP.",
    ".PKKKKNKKNKKKKP.",
    "..PKKKKKKKKKKP..",
    "...PPKKKKKKPP...",
    ".....PPPPPP.....",
    "....M......M....",
    "................",
]

COLORS = {
    ".": (0, 0, 0, 0),          # 透明
    "P": (242, 140, 177, 255),  # ピンク（輪郭・耳）
    "K": (255, 233, 221, 255),  # クリーム（顔）
    "W": (255, 255, 255, 255),  # 白（目のハイライト用の枠）
    "B": (58, 43, 40, 255),     # こげ茶（目）
    "N": (226, 106, 151, 255),  # 濃いピンク（鼻・口）
    "M": (242, 140, 177, 255),  # ひげ足元の肉球ピンク
}


def render(size: int) -> bytes:
    scale = size // len(GRID)
    rows = []
    for row in GRID:
        pixel_row = bytearray()
        for ch in row:
            pixel_row += bytes(COLORS[ch]) * scale
        rows.extend([bytes(pixel_row)] * scale)

    raw = b"".join(b"\x00" + r for r in rows)  # filter type 0

    def chunk(tag: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data))
        )

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )


def main() -> int:
    out_dir = Path(__file__).resolve().parent.parent / "icons"
    out_dir.mkdir(exist_ok=True)
    for size in (16, 48, 128):
        path = out_dir / f"icon{size}.png"
        path.write_bytes(render(size))
        print(f"wrote {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
