"""Coarse 1 January control areas, clipped to historical atlas polygons.
The lines are editorial approximations, not survey data. See control-sources.md.
"""
import json
from pathlib import Path
from shapely import union_all
from shapely.geometry import Polygon, box

data = Path(__file__).resolve().parents[1]/'data'
maps = json.loads((data/'boundaries.js').read_text().split('=',1)[1].strip().rstrip(';'))
# Use the same corrected Polish outline as the viewer.
interwar = json.loads((data/'interwar.js').read_text().split('=',1)[1])
for year, rows in interwar.items():
    replaced = {r[0] for r in rows}
    maps[year] = [r for r in maps[year] if r[0] not in replaced] + rows

def country(year, *names):
    return union_all([Polygon(p[0],p[1:]).buffer(0) for n,_,_,parts in maps[str(year)]
                      if n in names for p in parts]).intersection(box(-10,35,45,72))

def east(line):
    return Polygon(line+[(50,line[-1][1]),(50,line[0][1])]).buffer(0)

def north(line):
    return Polygon(line+[(line[-1][0],75),(line[0][0],75)]).buffer(0)

fronts = {}
def add(key, geom):
    parts=[]
    for p in getattr(geom,'geoms',[geom]):
        if p.area < .001:
            continue
        parts.append([[[round(x,3),round(y,3)] for x,y in ring.coords[:-1]]
                      for ring in [p.exterior,*p.interiors] if ring.length>.03])
    fronts[key]=parts

west=country(1914,'France','Belgium','Luxembourg')
flanders=[(2.72,52),(2.73,51.15),(2.86,51.03),(2.96,50.88),(2.99,50.79),
          (2.86,50.7),(2.75,50.56),(2.67,50.32)]
lorraine=[(3.55,49.43),(3.96,49.29),(4.31,49.19),(4.85,49.17),(5.27,49.29),
          (5.55,49.2),(5.64,48.9),(5.94,49),(6.33,48.94),(6.66,48.72),
          (7.02,48.4),(7.13,48.07),(7.19,47.79),(7.17,47.42)]
for y,centre in {
    1915:[(2.67,50.02),(2.78,49.87),(2.79,49.64),(2.92,49.54),(3.3,49.42)],
    1916:[(2.64,50.02),(2.76,49.86),(2.79,49.64),(2.92,49.54),(3.3,49.42)],
    1917:[(2.78,50.05),(2.98,49.99),(2.98,49.85),(2.8,49.69),(2.96,49.56),(3.33,49.43)],
    1918:[(2.91,50.25),(3.16,50.13),(3.27,49.86),(3.36,49.64),(3.5,49.5)]
}.items():
    add('west'+str(y),west.intersection(east(flanders+centre+lorraine)))
# Plebiscite perimeter, generalised from the League of Nations map, p. 165.
add('upperSilesia', Polygon([
    (17.61,51.08),(18.12,51.08),(18.50,50.96),(18.61,50.82),(18.85,50.78),
    (19.09,50.63),(19.13,50.46),(19.04,50.39),(19.14,50.24),(19.24,50.12),
    (19.1,49.97),(18.73,49.91),(18.27,50.01),(17.75,50.04),(17.68,50.34),
    (17.32,50.31),(17.5,50.49),(17.46,50.64),(17.63,50.70),
    (17.39,50.85),(17.59,51.02),(17.61,51.08)
]).intersection(country(1930,'Germany','Poland')))
poland=country(1938,'Poland')
soviet=east([(23,56.5),(22.91,54.1),(22.73,53.79),(22.3,53.5),(21.89,53.21),
             (21.72,52.92),(22,52.68),(22.86,52.37),(23.65,52.09),(23.68,51.48),
             (24.12,50.82),(24.03,50.39),(23.25,50.28),(22.68,50.14),(22.79,49.78),
             (22.52,49.54),(22.47,49.12),(22.6,47)])
vilnius=Polygon([(24.35,55.9),(24.8,54.25),(25.55,54.22),(26.53,55.12),(26.61,56)])
add('polandWest',poland.difference(soviet))
add('polandEast',poland.intersection(soviet).difference(vilnius))
add('vilnius',poland.intersection(vilnius))
add('poland',poland)
vistula=east([(22.8,56),(22.91,53.7),(21.76,53.18),(21.1,52.91),(20.67,52.42),
             (21.06,52.25),(21.27,51.85),(21.18,51.67),(21.8,51.38),(21.83,50.96),
             (21.28,50.66),(20.92,50.35),(21.1,49.92),(21.46,49.54),(21,47)])
add('poland45west',poland.difference(vistula))
add('poland45east',poland.intersection(vistula))
france=country(1938,'France')
# Demarcation from the Basque frontier through Angoulême, Tours and Moulins.
occupied=Polygon([(-7,53),(-7,41),(-1.5,42.95),(-1.24,43.24),(-.58,43.96),
 (-.27,44.55),(.08,44.85),(.3,45.42),(.18,45.65),(.76,46.27),(.72,47.34),
 (1.3,47.32),(2.07,47.23),(2.38,47.58),(2.94,47.41),(3.17,46.96),(3.33,46.57),
 (3.99,46.47),(4.85,46.78),(5.35,46.58),(5.83,46.32),(6.21,46.22),(7.5,46.55),(9,53)])
add('northFrance',france.intersection(occupied))
add('southFrance',france.difference(occupied))
italianZone=france.intersection(east([(6.5,48),(5.84,46.3),(5.71,45.74),(4.82,45.73),
                                     (4.88,44.93),(4.81,44.31),(5.02,43.6),(5.95,43.08),(6,40)]))
add('france43',france.difference(italianZone))
add('italianZone',italianZone)
add('france44',france.difference(box(8.4,41,10,43.2)))
add('lowCountries',country(1938,'Belgium','Netherlands','Luxembourg'))
add('czech',country(1938,'Czechoslovakia').intersection(box(11,47,17.4,52)))
italy=country(1938,'Italy')
add('italy44',italy.intersection(north([(6,41.25),(13.59,41.23),(13.84,41.49),(14.16,41.79),(14.38,42.25),(16,42.45),(19,42.45)])))
add('italy45',italy.intersection(north([(6,44),(10.16,44.04),(10.54,44.15),(11.3,44.26),(11.79,44.35),(12.17,44.55),(16,44.62)])))
(data/'fronts.js').write_text('const fronts='+json.dumps(fronts,separators=(',',':'))+';\n')
