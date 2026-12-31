"""Generate editorial sectors for the dated ledger. See data/campaign-sources.md."""
from pathlib import Path
import json
from shapely import union_all, get_parts
from shapely.geometry import Polygon

data=Path(__file__).resolve().parents[1]/'data'
maps=json.loads((data/'boundaries.js').read_text().split('=',1)[1].strip().rstrip(';'))
out={}
def add(key,shape):
    out[key]=[[[[round(x,3),round(y,3)] for x,y in ring.coords[:-1]]
               for ring in [p.exterior,*p.interiors]] for p in get_parts(shape.buffer(0)) if p.area>.002]
    assert out[key]
def country(name):
    return union_all([Polygon(p[0],p[1:]).buffer(0) for n,_,_,parts in maps['1914']
                      if n==name for p in parts])
# Schematic sectors. The edges between sectors are shared, not tribal boundaries.
gaul=Polygon([(-5.6,48.9),(-5.2,46.6),(-2.2,45.75),(-2.1,43.35),(.4,42.85),
 (1.45,43.55),(2.75,44.1),(4.5,44.45),(4.9,45.55),(5.85,46.2),(7.55,47.55),
 (7.9,48.65),(7.2,49.8),(6.1,50.9),(5.1,51.35),(2.1,51.25),(.9,50.7),(-.15,49.85),
 (-2.05,49.85),(-2.3,49.25)])
for key,zone in [
 ('eastGaul',Polygon([(3.25,46),(4.9,45.35),(8,46),(8,49),(5.8,48.25),(4.95,47.95),(4.8,47.28),(3.25,47.2)])),
 ('belgae',Polygon([(.1,50.3),(2,49.05),(4.3,48.83),(5.8,48.25),(8,49),(8,52),(0,52)])),
 ('armorica',Polygon([(-6,46.7),(-1.1,47.15),(.85,47.45),(.1,50.3),(-6,50.3)])),
 ('aquitania',Polygon([(-3,46),(-.1,45.15),(1.6,44.25),(1.45,42),(-3,42)]))]:
    add(key,gaul.intersection(zone))
    gaul=gaul.difference(zone)
add('centralGaul',gaul)
# Selected portions of the Eastern Front within the 1914 Russian Empire.
russia=country('Russian Empire')
for y,line in {
 1915:[(19.2,53.1),(20.2,52.5),(20.17,51.95),(20.35,51.2),(20.15,50.25)],
 1916:[(23,57.7),(23.6,56.78),(25.6,56.55),(26.3,55.8),(26.9,55.25),(26.65,54),
       (26.15,53.1),(25.9,52.15),(25.8,50.6),(25.4,49.9)],
 1917:[(23,57.7),(23.6,56.78),(25.6,56.55),(26.3,55.8),(26.9,55.25),(26.65,54),
       (26.15,53.1),(25.9,52.15),(25.4,51.5),(24.65,50.85),(24.8,49.9)],
 1918:[(24.6,57.6),(24.98,56.95),(25.8,56.5),(26.3,55.8),(26.9,55.25),(26.65,54),
       (26.15,53.1),(25.9,52.15),(25.4,51.5),(24.65,50.85),(24.8,49.9)]}.items():
    add('east'+str(y),russia.intersection(Polygon(line+[(16,line[-1][1]),(16,line[0][1])])))
add('piave',country('Kingdom of Italy').intersection(Polygon([(12.75,45.4),(12.47,45.79),
    (12.07,45.87),(11.93,46.1),(12.1,46.8),(14,46.8),(14,45.4)])))
add('palestine',country('Ottoman Empire').intersection(Polygon([(34.1,31.2),(34.6,32.24),
    (35.02,32.08),(35.28,31.92),(35.33,31.6),(34.7,30.85)])))
(data/'sectors.js').write_text('const sectors = '+json.dumps(out,separators=(',',':'))+'\n')
