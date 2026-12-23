"""
Cuts the site's variable fonts down to the weights and widths the design uses.

Sources: scripts/fonts/*.woff2, the Latin files Google Fonts serves (all SIL Open
Font License 1.1, with no reserved font names, so trimmed copies may keep the name).
Output: src/fonts/*.woff2, loaded with next/font/local in src/app/layout.tsx.

If the type scale starts using a weight or width outside these ranges, widen the
range here and run `pnpm fonts:trim` (needs Python with `pip install fonttools brotli`).
"""

from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "scripts" / "fonts"
OUT = ROOT / "src" / "fonts"

# The same characters Google's "latin" subset covers.
UNICODES = (
    [*range(0x0000, 0x0100)]
    + [0x0131, 0x0152, 0x0153, 0x02BB, 0x02BC, 0x02C6, 0x02DA, 0x02DC, 0x0304, 0x0308, 0x0329]
    + [*range(0x2000, 0x2070)]
    + [0x20AC, 0x2122, 0x2191, 0x2193, 0x2212, 0x2215, 0xFEFF, 0xFFFD]
)

# Weight and width ranges actually used (see src/styles/typography.css and the components).
FONTS = {
    # Headings h1 to h4, nav (600), bold labels (700), h1/h2 (800). Widths 100% to 108%.
    "saira": {"wght": (600, 800), "wdth": (100, 108)},
    # Hero headlines (800, 900 at 112%) and the footer wordmark (900 at 100%).
    "saira-italic": {"wght": (800, 900), "wdth": (100, 112)},
    # Body text 400, labels 500, buttons and table headers 600 to 700.
    "inter": {"wght": (400, 700)},
    # Part numbers and micro-labels 400 to 500, cart count 700.
    "jetbrains-mono": {"wght": (400, 700)},
}


def trim(name: str, axes: dict) -> None:
    font = TTFont(SOURCE / f"{name}.woff2")

    # Subset before cutting the axes: the subsetter trips over glyph variations
    # that the instancer has already emptied.
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]  # keep kerning, ligatures, tabular figures
    options.name_IDs = ["*"]  # keep copyright and licence
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=UNICODES)
    subsetter.subset(font)
    font = instancer.instantiateVariableFont(font, axes, updateFontNames=False)

    OUT.mkdir(exist_ok=True)
    target = OUT / f"{name}.woff2"
    font.flavor = "woff2"
    font.save(target)
    before = (SOURCE / f"{name}.woff2").stat().st_size
    print(f"{name}: {before // 1024} KB -> {target.stat().st_size // 1024} KB")


for font_name, font_axes in FONTS.items():
    trim(font_name, font_axes)
