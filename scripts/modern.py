"""Recover the unnamed Swiss mainland from Historical Basemaps."""
from pathlib import Path
import json, sys
from shapely import get_parts
from shapely.geometry import shape, Point

swiss = None
for date in (1994, 2000, 2010):
    features=json.loads((Path(sys.argv[1])/f'world_{date}.geojson').read_text())['features']
    feature, = [f for f in features if not (f['properties'].get('NAME') or '').strip()
                and f['geometry'] and shape(f['geometry']).contains(Point(8.35,46.84))]
    mainland = shape(feature['geometry'])
    if swiss is not None:
        assert swiss.equals(mainland)
    swiss = mainland

point=swiss.representative_point()
parts=[[[[round(x,2),round(y,2)] for x,y in ring.coords[:-1]]
        for ring in [p.exterior,*p.interiors]]
       for p in get_parts(swiss.simplify(.113)) if p.area>.113**2]
row=['Switzerland',3,[round(point.x,2),round(point.y,2)],parts]
out=Path(__file__).resolve().parents[1]/'data/modern.js'
out.write_text('const swissMainland='+json.dumps(row,separators=(',',':'))+'\n')
