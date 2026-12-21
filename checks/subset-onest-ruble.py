"""Exact Onest currency glyph from the existing package lock. Run from the project root (Python 3, FontTools 4, Node)."""
from pathlib import Path
import shutil
import subprocess
import sys
import types

# Use a single Brotli implementation for repeatable output whether or not an
# extra Python Brotli wheel is installed. No project production dependency.
codec = types.ModuleType("brotli")
codec.MODE_FONT = 2


def transcode(blob, method):
    if not shutil.which("node"):
        raise RuntimeError("Node is required for the pinned WOFF2 recipe")
    script = "process.stdout.write(require('node:zlib')." + method + "(require('node:fs').readFileSync(0)))"
    return subprocess.run(["node", "-e", script], input=blob, capture_output=True, check=True).stdout


codec.decompress = lambda blob: transcode(blob, "brotliDecompressSync")
codec.compress = lambda blob, **_kwargs: transcode(blob, "brotliCompressSync")
sys.modules["brotli"] = codec

from fontTools import subset
from fontTools.ttLib import TTFont

base = Path("app/fonts")
master = Path("node_modules/@fontsource-variable/onest/files/onest-latin-ext-wght-normal.woff2")
face = TTFont(master, recalcTimestamp=False)
options = subset.Options()
options.layout_features = ["*"]
options.name_IDs = ["*"]
options.name_legacy = True
options.name_languages = ["*"]
slicer = subset.Subsetter(options=options)
slicer.populate(unicodes=[0x20BD])
slicer.subset(face)
assert set(face.getBestCmap()) == {0x20BD}
face.save(base / "onest-ruble.woff2")
