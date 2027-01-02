"""Reconcile incomplete 1815 records before simplifying or assigning islands."""
import json
from pathlib import Path
import sys
from shapely.geometry import shape


def historical_name(year, feature):
    p = feature['properties']
    name = (p.get('NAME') or '').strip().replace('Burgandy', 'Burgundy')
    if year == 1815:
        if not name and p.get('ABBREVN') == 'East Indies' and p.get('SUBJECTO') == 'Dutch East Indies':
            return p['SUBJECTO']
        # The other identically named record lies in the Cape Colony.
        if name == 'Dutch East Indies' and feature.get('geometry'):
            west, south, east, north = shape(feature['geometry']).bounds
            if 17 < west < east < 26 and -35 < south < north < -30:
                return 'Cape Colony'
    return name


if __name__ == '__main__':
    data = Path(__file__).resolve().parents[1] / 'data'
    groups = {'Dutch East Indies': [], 'Cape Colony': []}
    for feature in json.loads(Path(sys.argv[1]).read_text())['features']:
        name = historical_name(1815, feature)
        if name not in groups:
            continue
        polygon = shape(feature['geometry'])
        groups[name].extend(getattr(polygon, 'geoms', [polygon]))
    rows = []
    for name, polygons in groups.items():
        anchor = max(polygons, key=lambda p: p.area).representative_point()
        parts = []
        for poly in polygons:
            if poly.area < .113 ** 2:
                continue
            poly = poly.simplify(.113)
            parts.append([[[round(x, 2), round(y, 2)] for x, y in r.coords[:-1]]
                          for r in [poly.exterior, *poly.interiors]])
        rows.append([name, 3, [round(anchor.x, 2), round(anchor.y, 2)], parts])
    (data / 'restored.js').write_text('const restored1815 = ' + json.dumps(rows, separators=(',', ':')) + '\n')
