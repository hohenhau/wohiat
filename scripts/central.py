"""Reconcile 1815 central European shapes before simplifying shared arcs."""
import json
import sys
import shapely as s
from shapely.geometry import shape, box, Polygon
from pathlib import Path
from collections import defaultdict
data = Path(__file__).resolve().parents[1]/'data'
region=box(2.7,47,18,58)
def pieces(g):
    if g.geom_type=='Polygon' and not g.is_empty:
        yield g
    elif hasattr(g,'geoms'):
        for p in g.geoms:
            yield from pieces(p)

raw=defaultdict(list)
for f in json.loads(Path(sys.argv[1]).read_text())['features']:
    if not f['geometry']: continue
    g=shape(f['geometry'])
    if not region.intersects(g): continue
    props=f['properties']
    name=(props.get('NAME') or props.get('ABBREVN') or '').strip() or props.get('ABBREVN')
    for p in pieces(g):
        if not name:
            x,y=p.representative_point().coords[0]
            if 13<x<14 and 54<y<55: n='Prussia'
            elif 10<x<16 and 54<y<56:n='Denmark'
            else:continue
        elif name=='Austrian Empire' and p.bounds[0]<5 and p.bounds[1]>49:
            n='Netherlands'
        else:n=name
        raw[n].append(s.set_precision(p,.001))

# Keep the small enclaves, then subtract their footprints from surrounding states.
ordered=sorted((p.area,i,n,p) for i,(n,polys) in enumerate(raw.items()) for p in polys)
occupied=Polygon()
parts=defaultdict(list)
for _,_,name,p in ordered:
    parts[name].append(p.difference(occupied))
    occupied=occupied.union(p)
zones={n:s.union_all(v) for n,v in parts.items()}
# Assign enclosed slivers to the neighbour with the longest common edge.
for part in pieces(occupied):
    for hole in part.interiors:
        gap=Polygon(hole)
        if gap.area>.20:continue
        gap=gap.difference(occupied)
        if gap.is_empty:continue
        name=max(zones,key=lambda n:zones[n].intersection(gap).length)
        zones[name]=zones[name].union(gap)
# Re-node shared arcs before a joint Visvalingam-Whyatt simplification.
lines=s.union_all([g.boundary for g in zones.values()])
faces=list(s.get_parts(s.polygonize(s.get_parts(lines))))
tree=s.STRtree(list(zones.values()))
assigned=defaultdict(list)
for face in faces:
    hits=tree.query(face.representative_point(),predicate='within')
    if len(hits):assigned[list(zones)[hits[0]]].append(face)
shapes=[s.union_all(v) for v in assigned.values()]
simple=s.coverage_simplify(shapes,.012)
out=[]
for name,geometry in zip(assigned,simple):
    rings=[]
    for p in pieces(geometry):
        if p.area<.0002:continue
        rings.append([[[round(x,3),round(y,3)] for x,y in ring.coords[:-1]] for ring in [p.exterior,*p.interiors]])
    if not rings:continue
    pt=max(pieces(geometry),key=lambda p:p.area).representative_point()
    out.append([name,3,[round(pt.x,2),round(pt.y,2)],rings])
(data/'central.js').write_text('const central1815='+json.dumps(out,separators=(',',':'),ensure_ascii=False)+';\n')
