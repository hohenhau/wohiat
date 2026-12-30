"""Generate the separate ODbL control layer from VIINA 2.0 settlement data."""
import csv
import json
from pathlib import Path
import sys
from zipfile import ZipFile
from shapely import union_all
from shapely.geometry import shape, Polygon, box

source = Path(sys.argv[1])
out = Path(__file__).resolve().parents[1]/'data'
features = json.loads((source/'tess.json').read_text())['features']
areas = {int(f['properties']['geonameid']):shape(f['geometry']) for f in features}

def status(year):
    date = str(year)+('0223' if year == 2022 else '0101')
    daily = source/(date+'.csv')
    if not daily.exists():
        with ZipFile(source/f'{year}.zip') as archive, archive.open(archive.namelist()[0]) as src, daily.open('wb') as dst:
            dst.write(next(src))
            needle = b','+date.encode()+b','
            for line in src:
                if needle in line:
                    dst.write(line)
    rows = list(csv.DictReader(daily.open()))
    assert len(rows)==len(areas) and all(row['date']==date for row in rows)
    # Do not award contested settlements to either side as confirmed control.
    cells = [areas[int(row['geonameid'])] for row in rows if row['status']=='RU']
    return union_all(cells,grid_size=.00001).buffer(0)

def export(g):
    output=[]
    for p in getattr(g,'geoms',[g]):
        if p.area<.0005:continue
        p=p.simplify(.009)
        output.append([[[round(x,4),round(y,4)] for x,y in ring.coords[:-1]] for ring in [p.exterior,*p.interiors] if ring.length>.055])
    return [p for p in output if p]

result={}
for year in range(2022,2027):
    control=status(year)
    print(year, control.bounds, round(control.area,3),flush=True)
    if year==2022:
        # Schematic pre-February 2015 Debaltseve salient.
        salient=Polygon([(38.16,48.55),(38.33,48.25),(38.47,48.29),(38.48,48.54)])
        result[2015]=export(control.difference(salient))
    result[year]=export(control)
(out/'ukraine.js').write_text('// Contains information from VIINA, available under ODbL 1.0. See data/control-sources.md.\nconst ukraineControl='+json.dumps(result,separators=(',',':'))+';\n')
