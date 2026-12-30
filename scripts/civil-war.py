"""Build schematic 1 January Confederate control areas. See data/control-sources.md."""
import json, sys
from pathlib import Path
from shapely import union_all, get_parts
from shapely.geometry import shape, Polygon, Point, LineString

states = {f['properties']['name']:shape(f['geometry']) for f in
          json.loads(Path(sys.argv[1]).read_text())['features'] if f['properties']['iso_a2']=='US'}
south = union_all([states[n] for n in ('Virginia','North Carolina','South Carolina',
    'Georgia','Florida','Tennessee','Alabama','Mississippi','Arkansas','Louisiana','Texas')])
def corridor(width,*pts):
    return LineString(pts).buffer(width)
def port(x,y,r=.23):
    return Point(x,y).buffer(r)

# Northwestern Virginia, Kentucky and Missouri are outside this reconstruction.
union = [port(-80.72,32.24),port(-81.8,24.6),port(-76.3,36.98,.12),
         port(-77.08,38.85,.18),port(-75.63,37.8,.57)]
maps={1861:states['South Carolina'],1862:south.difference(union_all(union))}
# Union advance into Tennessee, river approaches to Vicksburg and coastal enclaves.
union += [
    Polygon([(-95,36.8),(-94.6,35.9),(-93.7,36.4),(-90.7,36.5),(-90.25,34.8),
             (-88.5,34.8),(-87.25,35.8),(-86.8,35.72),(-85.8,36.4),(-84,36.8)]),
    corridor(.21,(-90.1,35.2),(-90.58,34.55),(-91.15,33.4),(-91.12,32.54)),
    corridor(.29,(-91.3,30.5),(-90.9,30.1),(-90.06,29.95),(-89.25,29.1)),
    port(-76.9,35.1,.38),port(-76.31,36.84,.38),port(-77.27,38.72,.38),
    port(-87.22,30.43),port(-81.45,30.65),port(-81.3,29.9,.12)]
maps[1863]=south.difference(union_all(union))
union += [
    Polygon([(-95,37),(-94.7,35.15),(-93.1,34.9),(-92.3,34.45),(-91,34.2),
             (-90.4,34.95),(-89.9,35.35),(-88,35.3),(-87.5,34.75),(-85.35,34.87),
             (-84,35.48),(-83.37,36.12),(-82.6,36.7)]),
    corridor(.23,(-91.1,32.65),(-90.88,32.35),(-91.43,31.54),(-91.3,30.5)),
    port(-77.75,38.8,.45),port(-97.5,25.93,.36)]
maps[1864]=south.difference(union_all(union))
# Sherman's march was a moving army. The route was not a permanent occupation.
union += [port(-81.09,32.08,.32),port(-81.65,30.33),port(-88.05,30.21,.17),
          corridor(.17,(-85.32,35.04),(-84.94,34.76),(-84.91,34.48)),
          corridor(.2,(-78.15,39.2),(-78.45,38.97)),
          corridor(.14,(-76.35,37.06),(-77.22,37.32),(-77.51,37.08)),
          port(-86.1,35.5,.84),port(-87.39,35.5,.66)]
maps[1865]=south.difference(union_all(union))
def parts(area):
    return [[[[round(x,3),round(y,3)] for x,y in ring.coords[:-1]]
             for ring in [p.exterior,*p.interiors]] for p in get_parts(area.simplify(.035)) if p.area>.007]
out=Path(__file__).resolve().parents[1]/'data/civil-war.js'
out.write_text('const civilWar = '+json.dumps({y:parts(a) for y,a in maps.items()},separators=(',',':'))+'\n')
