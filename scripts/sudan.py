"""Generate the first January map after South Sudan's 2011 independence."""
import json
from pathlib import Path
import sys

import shapely as s
from shapely.geometry import LineString, Point, Polygon, shape
from shapely.ops import nearest_points, split

data = Path(__file__).resolve().parents[1] / 'data'
maps = json.loads((data / 'boundaries.js').read_text().split('=', 1)[1].strip().rstrip(';'))
row, = [r for r in maps['2010'] if r[0] == 'Sudan']
polygon, = row[3]
base = Polygon(polygon[0], polygon[1:])
countries = json.loads(Path(sys.argv[1]).read_text())['features']
areas = {f['properties']['ADMIN']: shape(f['geometry']) for f in countries
         if f['properties']['ADMIN'] in ('Sudan', 'South Sudan')}
edge = s.line_merge(areas['Sudan'].boundary.intersection(areas['South Sudan'].boundary))
assert edge.geom_type == 'LineString'
points = list(edge.simplify(.05).coords)

# Tie both ends to the existing perimeter. Cutting the old polygon once
# keeps the neighbours' external borders and gives both halves the same line.
def extend(xy):
    x, y = nearest_points(Point(xy), base.boundary)[1].coords[0]
    return (2*x - xy[0], 2*y - xy[1])

line = LineString([extend(points[0]), *points, extend(points[-1])])
parts = list(split(base, line).geoms)
assert len(parts) == 2 and all(p.is_valid for p in parts)
assert base.symmetric_difference(s.union_all(parts)).area < 1e-8
rows = []
for name, city in [('Sudan', (32.53, 15.5)), ('South Sudan', (31.58, 4.85))]:
    part, = [p for p in parts if p.contains(Point(city))]
    assert not part.interiors
    point = part.representative_point()
    ring = [[round(x, 7), round(y, 7)] for x, y in part.exterior.coords[:-1]]
    rows.append([name, 3, [round(point.x, 2), round(point.y, 2)], [[ring]],
                 {'source': 'Historical Basemaps and Natural Earth'}])
(data / 'sudan.js').write_text('const sudanSplit=' + json.dumps(rows, separators=(',', ':')) + ';\n')
