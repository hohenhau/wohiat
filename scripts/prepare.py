import json,pathlib,shapely,base64
from shapely.geometry import shape
import sys
import os

out=pathlib.Path(__file__).resolve().parents[1] / 'data'
os.chdir(sys.argv[1])
(out/'earth.js').write_text("const earthImage='data:image/jpeg;base64,"+base64.b64encode(pathlib.Path("nasa.jpg").read_bytes()).decode()+"';")
def simplify(g,t):
 a=shape(g)
 if a.geom_type not in ('Polygon','MultiPolygon'): return []
 result=[]
 for p in getattr(a,'geoms',[a]):
  if p.area<t*t:continue
  p=p.simplify(t)
  if p.geom_type!='Polygon' or p.is_empty:continue
  result.append([[[round(x,2),round(y,2)] for x,y,*_ in r.coords[:-1]] for r in [p.exterior,*p.interiors]])
 return result
def save(name,data):
 (out/(name+'.js')).write_text('const '+name+'='+json.dumps(data,separators=(',',':'))+';\n')
history={}
for row in json.load(open('years.json'))['years'][1:]:
 d=[]
 for f in json.load(open('history/'+row['filename']))['features']:
  p=f['properties']
  n=(p.get('NAME') or '').strip().replace('Burgandy', 'Burgundy')
  if not n or not f.get('geometry'): continue
  rings=simplify(f['geometry'],.113)
  if rings:
   pt=shape(f['geometry']).representative_point()
   d.append([n,p.get('BORDERPRECISION') or 1,[round(pt.x,2),round(pt.y,2)],rings])
 history[row['year']]=d
save('boundaries',history)
plates={}
for path in sorted(pathlib.Path('plates').iterdir()):
 if int(path.name)>250:continue
 rings=[]
 for f in json.load(open(path))['features']:
  rings.extend(simplify(f['geometry'],.12))
 plates[int(path.name)]=rings
 print(path.name,len(rings),sum(1 for r in rings if max(x for x,y in r[0])-min(x for x,y in r[0])>300))
assert set(plates)==set(range(0,251,10))
save('plates',plates)
