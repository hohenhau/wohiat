"""Pack Natural Earth 50m urban polygons and selected 10m waterway centrelines."""
from pathlib import Path
import json,sys,base64,struct
from shapely.geometry import shape
from shapely import get_parts
data=Path(__file__).resolve().parents[1]/'data'
urban=bytearray()
for f in json.loads(Path(sys.argv[1]).read_text())['features']:
    for poly in get_parts(shape(f['geometry']).simplify(.009)):
        points=list(poly.exterior.coords)[:-1]
        urban.extend(struct.pack('<H',len(points)))
        for x,y in points:
            urban.extend(struct.pack('<HH',round((x+180)*180),round((90-y)*180)))
# Smaller chunks keep the static data usable with single-file repository APIs.
encoded=base64.b64encode(urban).decode()
for i in range(0,len(encoded),64000):
    prefix='let urbanData = ' if i==0 else 'urbanData += '
    (data/f'urban-{i//64000}.js').write_text(prefix+repr(encoded[i:i+64000])+'\n')
canals={'Suez Canal':[1869,[32.33,30.6],[]],'Panama Canal':[1914,[-79.71,9.12],[]]}
for f in json.loads(Path(sys.argv[2]).read_text())['features']:
    name=f['properties'].get('name')
    if name in canals:
        canals[name][2].extend([[[round(x,4),round(y,4)] for x,y in line.coords] for line in get_parts(shape(f['geometry']).simplify(.002))])
(data/'canals.js').write_text('const shipCanals = '+json.dumps(canals,separators=(',',':'))+'\n')
