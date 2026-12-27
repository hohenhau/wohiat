"""Build the 100 longest mapped courses from Natural Earth 10m river lines."""
import json
import math
import sys
from pathlib import Path
from collections import defaultdict
from shapely.geometry import shape
from shapely.ops import linemerge, unary_union

# Natural Earth river numbers distinguish homonyms. Combine sections of
# the same course, including alternate names and delta outlets.
courses = {
    'Yangtze': [1, 15, 18, 11, 13], 'Amazon': [2], 'Mississippi': [3, 156],
    'Nile': [4, 5, 9, 14, 16, 17, 19, 20], 'Lena': [12, 21, 22],
    'Ob': [24, 114], 'Danube': [25, 38, 48, 49, 50], 'Angara': [28, 32],
    'Irtysh': [29, 30, 44], 'Mekong': [35, 40, 46], 'Paraná': [36, 99],
    'Congo': [37, 41, 43, 45], 'Brahmaputra': [31, 42, 47, 51],
    'Murray': [54, 97], 'Indus': [56, 63], 'Euphrates': [62, 65, 69],
    'Yellow River': [66, 95], 'Blue Nile': [67, 73, 85], 'Amur': [72, 93],
    'Rio Negro': [78, 521], 'Darling': [82, 86], 'Snake': [103],
    'Rhine': [105, 140, 141, 142, 150, 151], 'Yenisei': [113, 145],
    'Tocantins': [115, 335], 'Dnieper': [116, 121], 'Tigris': [120, 135],
    'Salween': [134, 146, 153], 'Red River of the South': [414],
    'Colorado': [163], 'Oka': [464], 'Benue': [119, 137],
}
names = {i: name for name, ids in courses.items() for i in ids}
groups = defaultdict(list)
for feature in json.loads(Path(sys.argv[1]).read_text())['features']:
    p = feature['properties']
    i = p['rivernum']
    label = names.get(i) or p['name_en'] or p['name']
    if not label or not i:
        continue
    name = ' '.join(label.split())
    groups[name if i in names else (i, name)].extend(shape(feature['geometry']).geoms)

def length(line):
    points = [(math.radians(x), math.radians(y)) for x, y in line.coords]
    return sum(12742 * math.asin(math.sqrt(math.sin((b-d)/2)**2 +
               math.cos(b)*math.cos(d)*math.sin((a-c)/2)**2))
               for (a, b), (c, d) in zip(points, points[1:]))

ranked = []
for key, lines in groups.items():
    geom = unary_union(lines)
    if geom.geom_type == 'MultiLineString':
        geom = linemerge(geom)
    parts = list(getattr(geom, 'geoms', [geom]))
    name = key if isinstance(key, str) else key[1]
    ranked.append((sum(map(length, parts)), name, parts))

result = []
for km, name, parts in sorted(ranked, reverse=True)[:100]:
    paths = []
    for line in parts:
        points = []
        for x, y in line.simplify(.009).coords:
            point = [round(x, 2), round(y, 2)]
            if not points or point != points[-1]:
                points.append(point)
        if len(points) >= 2:
            paths.append(points)
    result.append([name, round(km), paths])
assert len(set(row[0] for row in result)) == 100
out = Path(__file__).resolve().parents[1] / 'data/rivers.js'
out.write_text('const riverData=' + json.dumps(result, ensure_ascii=False, separators=(',', ':')) + ';\n')
