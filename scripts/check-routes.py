"""Check the sampled life splines against the atlas itself. Run with Shapely 2 and Node."""
import json
from pathlib import Path
import re
import subprocess
from shapely import LineString, Polygon, union_all

root = Path(__file__).resolve().parents[1]
svg = (root / 'data/atlas.js').read_text()

def polygons(layer):
    path = re.search(f'id="{layer}".*? d="([^"]+)', svg)[1]
    shapes = []
    for ring in path.split('Z'):
        if not ring:
            continue
        coords = (map(float, pair.split(',')) for pair in ring[1:].split())
        shapes.append(Polygon([(x/200-180, 90-y/200) for x,y in coords]).buffer(0))
    return union_all(shapes)

shore = polygons('shore')
dry = shore.difference(polygons('lakes'))
source = r"""
const fs = require('fs'), vm = require('vm')
const js = ['temporal','data/people','features','journeys'].map(n=>fs.readFileSync(n+'.js','utf8')).join('\n')
console.log(JSON.stringify(vm.runInNewContext(js+';features.filter(f=>f.stops).map(f=>[f.name,lifeLegs(f)])')))
"""
people = json.loads(subprocess.check_output(['node','-e',source], cwd=root))
count=0
for name,legs in people:
    for leg in legs:
        # Split dateline crossings instead of testing a chord around the planet.
        pieces=[[]]
        for x,y in leg['geometry']['coordinates']:
            if pieces[-1] and abs(x-pieces[-1][-1][0])>180:
                a,b=pieces[-1][-1]
                edge=180 if a>0 else -180
                mid=b+(y-b)*(edge-a)/(x+2*edge-a)
                pieces[-1].append((edge,mid))
                pieces.append([(-edge,mid)])
            pieces[-1].append((x,y))
        for piece in pieces:
            line=LineString(piece)
            error=line.difference(dry) if leg['mode']=='land' else line.intersection(shore)
            # Sub-metre rounding at port coordinates is clipped by the renderer.
            if error.length>0.00001:
                raise ValueError((name,leg['index'],leg['mode'],error.bounds))
        count+=1
print(f'Checked {count} route sections for {len(people)} people.')
