#!/usr/bin/env python3
"""Subset Noto Sans JP to the characters this site uses and write WOFF2 files.

Usage: python scripts/build_fonts.py [OUTPUT_DIR]   (default: font/)

Requires: pip install fonttools brotli
Run again whenever the site's text changes (the deploy workflow does this).
"""
import sys
from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ["index.html", "page/*.html", "js/*.js", "css/*.css"]
FONTS = ["NotoSansJP-Regular", "NotoSansJP-Bold"]
# Always keep printable ASCII and the ideographic space, so small edits or
# dynamic text (e.g. the language-switch animation) never fall back.
BASE_CHARS = {chr(c) for c in range(0x20, 0x7F)} | {"\u3000"}


def collect_chars() -> set[str]:
    chars = set(BASE_CHARS)
    for pattern in SOURCES:
        for path in sorted(ROOT.glob(pattern)):
            chars |= set(path.read_text(encoding="utf-8"))
    return {c for c in chars if c.isprintable() or c == "\u3000"}


def main() -> None:
    out_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "font"
    out_dir.mkdir(parents=True, exist_ok=True)
    text = "".join(sorted(collect_chars()))

    for name in FONTS:
        options = subset.Options()
        options.flavor = "woff2"
        options.layout_features = ["*"]
        options.name_IDs = ["*"]
        options.notdef_outline = True
        font = subset.load_font(str(ROOT / "font" / f"{name}.ttf"), options)
        subsetter = subset.Subsetter(options)
        subsetter.populate(text=text)
        subsetter.subset(font)
        dest = out_dir / f"{name}.woff2"
        subset.save_font(font, str(dest), options)
        print(f"{dest}: {dest.stat().st_size / 1024:.1f} KiB ({len(text)} chars)")


if __name__ == "__main__":
    main()
