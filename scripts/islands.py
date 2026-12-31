"""Build dated whole-island links using the existing SVG shore ring IDs."""
from collections import defaultdict
import json
from pathlib import Path
import re
import sys
import numpy as np
import shapely as s
from shapely.geometry import Polygon, shape

data = Path(__file__).resolve().parents[1] / 'data'
svg = (data/'atlas.js').read_text()
rings = svg.split('id="shore" d="')[1].split('"')[0].split('Z')
# Ignore large land masses and lakes. Ring positions match parseAtlas.
ids, islands = [], []
for i, ring in enumerate(rings):
    if not ring:
        continue
    island = Polygon([(int(x)/200-180, 90-int(y)/200)
                      for x, y in re.findall(r'(\d+),(\d+)', ring)]).buffer(0)
    if .0001 < island.area < 2:
        ids.append(i)
        islands.append(island)
islands = np.asarray(islands)
areas = s.area(islands)
tree = s.STRtree(islands)

def owners(polygons, labels, minimum):
    # Reject divided islands. Border slivers below 1% can be rounding.
    rows, cols = tree.query(polygons, predicate='intersects')
    overlap = s.area(s.intersection(np.asarray(polygons)[rows], islands[cols])) / areas[cols]
    scores = defaultdict(lambda: defaultdict(float))
    for row, col, fraction in zip(rows, cols, overlap):
        if fraction > .01:
            scores[col][labels[row]] += fraction
    return {col: next(iter(matches)) for col, matches in scores.items()
            if len(matches) == 1 and max(matches.values()) >= minimum}, scores

countries = json.loads(Path(sys.argv[1]).read_text())['features']
sovereigns = {f['properties']['ADMIN']: f['properties']['SOVEREIGNT'] for f in countries}
admin = [shape(f['geometry']).buffer(0) for f in countries]
modern, coverage = owners(admin,
                   [f['properties']['ADMIN'] for f in countries], .55)
# Small islets sometimes exist only in the physical file. Use a bounded
# lookup at build time and refuse ambiguous or divided islands.
admin_tree = s.STRtree(admin)
for col, island in enumerate(islands):
    if col in modern or island.area > .01 or len(coverage.get(col, {})) > 1:
        continue
    near = admin_tree.query(island, predicate='dwithin', distance=.2)
    # Resolve tiny islets omitted from admin polygons only when one
    # coastline is close and every competing shore is materially farther.
    if len(near) > 1 and not coverage.get(col):
        distances = sorted((island.distance(admin[i]), i) for i in near)
        if distances[0][0] < .05 and distances[1][0] > .1:
            near = [distances[0][1]]
    if len(near) == 1:
        modern[col] = countries[near[0]]['properties']['ADMIN']
    # Niuatoputapu (GeoNames 4032413) and Cikobia (Getty TGN 1009437).
    elif island.distance(s.Point(-179.9167, -15.7333)) < .02:
        modern[col] = 'Fiji'
    elif island.distance(s.Point(-173.77334, -15.95618)) < .06:
        modern[col] = 'Tonga'
aliases = {'United States of America':'United States', 'United Kingdom':'United Kingdom',
           'United Republic of Tanzania':'Tanzania, United Republic of',
           'South Korea':'Korea, Republic of', 'Russian Federation':'Russia',
           'Myanmar':'Burma', 'North Korea':"Korea, Democratic People's Republic of",
           'Trinidad and Tobago':'Trinidad', 'The Bahamas':'Bahamas', 'Hong Kong S.A.R.':'Hong Kong'}
maps = json.loads((data/'boundaries.js').read_text().split('=',1)[1].strip().rstrip(';'))
links = {}
for date, records in maps.items():
    year = int(date)
    names = {r[0] for r in records}
    polys, labels = [], []
    for name, _, _, parts in records:
        if year == 1930 and name == 'White Russia':
            name = 'USSR'
        for part in parts:
            if not part or len(part[0])<3:
                continue
            polys.append(Polygon(part[0],[h for h in part[1:] if len(h)>=3]).buffer(0))
            labels.append(name)
    historical, scores = owners(polys, labels, .5)
    # Build once per snapshot. Only infer a missing coastal islet when
    # modern coverage agrees with a unique nearby historical territory.
    coastal = s.STRtree(polys) if 1878 <= year < 1994 else None
    for col, country in modern.items():
        x,y = islands[col].representative_point().coords[0]
        label = aliases.get(country, country)
        parent = sovereigns[country]
        owner = aliases.get(parent, parent)
        # Only extend a modern footprint backwards for specified island groups.
        if country=='Chile' and -110<x<-109 and year>=1900:
            label,owner='Rapa Nui','Chile'
        elif country == 'United States of America' and y>51 and (x < -129 or x>170) and year>=1815:
            label = 'Alaska'
            owner = 'Russian Empire' if year < 1867 else ('United States' if 'United States' in names else country)
        elif country == 'United States of America' and -161<x<-154 and 18<y<23 and year>=1815:
            label='Hawaii'
            owner='Kingdom of Hawaii' if year<1898 else ('United States' if 'United States' in names else country)
        elif country == 'Canada' and x < -123 and 48 < y < 56 and year>=1815:
            owner=label='Canada'
        elif country == 'Portugal' and x<-15 and year>=1500:
            label = 'Azores' if y>36 else 'Madeira'
        elif country == 'Spain' and -19<x<-13 and 27<y<30 and year>=1500:
            label = 'Canary Islands'
        elif country == 'Cabo Verde' and year>=1500:
            owner='Portugal' if year<1975 else country
        elif country in ('Bermuda','Saint Helena') and year>=1878:
            owner='United Kingdom'
        elif country in ('French Polynesia','New Caledonia') and year>=1914:
            owner='France'
        elif country in ('Fiji','The Bahamas') and year>=1878:
            owner='United Kingdom' if year<1970 else label
        elif country in ('Guam','American Samoa') and year>=1900:
            owner='United States'
        elif country in ('Australia','New Zealand','Japan','Mexico','Chile','Brazil','Argentina','Canada') and year>=1914 and country in names:
            if country=='Japan' and (y>44 or (year<1972 and year>=1945 and y<30)):
                continue
        elif country in ('United Kingdom','France','Spain','Portugal') and year>=1815 and 35<y<62 and -12<x<10:
            pass
        elif country in ('Falkland Islands','South Georgia and the Islands','Pitcairn Islands','Cayman Islands','British Virgin Islands','Montserrat','Turks and Caicos Islands') and year>=1900:
            owner='United Kingdom'
        elif country in ('Saint Pierre and Miquelon','Wallis and Futuna') and year>=1914:
            owner='France'
        elif country in ('Samoa','Tonga','Indonesia','Philippines','Papua New Guinea','Solomon Islands','Vanuatu','Kiribati','Mauritius','Jamaica','Cuba') and year>=1960 and label in names:
            pass
        elif (1878 <= year < 1994 and country in ('Netherlands', 'Germany', 'Denmark')
              and (4.5 < x < 9 and 52.9 < y < 55.8 or 9 <= x < 14.2 and 54 < y < 58 and year >= 1920)):
            # Preserve the Dutch/German split at the Ems. North Schleswig
            # was German before 1920. Use the dated mainland palette.
            if country == 'Germany' or (country == 'Denmark' and year < 1920 and y < 55.1):
                owner = label = {1914: 'German Empire', 1945: 'Germany (UK)',
                                 1960: 'West Germany'}.get(year, 'Germany')
                if x > 11.1 and y < 54.45 or x > 12:
                    owner = label = {1945: 'Germany (Soviet)', 1960: 'East Germany'}.get(year, 'Germany')
        elif coastal is not None and col not in historical and islands[col].area < .05 and label in names:
            nearby = coastal.query(islands[col], predicate='dwithin', distance=.25)
            if {labels[i] for i in nearby} != {label}:
                continue
            owner = label
        elif year>=1994 and country!='Antarctica':
            if country=='Hong Kong S.A.R.' and year<1997:
                owner='United Kingdom'
        else:
            continue
        # Never overwrite a distinct local polity or a divided island.
        allowed = {label, owner, country, 'United States of America' if owner=='United States' else owner}
        if set(scores.get(col, {})) - allowed:
            continue
        historical[col] = label if label==owner else label+'|'+owner
    by_name = defaultdict(list)
    for col, name in sorted(historical.items()):
        by_name[name].append(ids[col])
    links[date] = by_name
out = data/'islands.js'
out.write_text('const islandLinks='+json.dumps(links,separators=(',',':'),ensure_ascii=False)+';\n')
print(len(islands),len(modern),len(links),out.stat().st_size)
