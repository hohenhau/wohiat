"""Pack Natural Earth 10m land as scanline transitions for offline use."""
import base64
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw

width, height = 8192, 4096
land = Image.new("L", (width, height))
draw = ImageDraw.Draw(land)
polygons = []
for feature in json.loads(Path(sys.argv[1]).read_text())["features"]:
    geo = feature["geometry"]
    coords = geo["coordinates"]
    polygons.extend(coords if geo["type"] == "MultiPolygon" else [coords])

for poly in polygons:
    for i, ring in enumerate(poly):
        draw.polygon([((x + 180) * width / 360, (90 - y) * height / 180)
                      for x, y in ring], fill=255 if i == 0 else 0)

# Each pair of unsigned 16-bit offsets marks one continuous land span.
edges = np.diff(np.pad(np.asarray(land), ((0, 0), (1, 1))), axis=1)
rows, offsets = edges.nonzero()
counts = np.bincount(rows, minlength=height)
packed = np.concatenate((counts, offsets)).astype("<u2").tobytes()
out = Path(__file__).resolve().parents[1] / "data/coast.js"
out.write_text(f"const coastWidth={width},coastHeight={height},coastSpans='{base64.b64encode(packed).decode()}'\n")
