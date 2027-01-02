"""Build dated whole-island links using the existing SVG shore ring IDs."""
from collections import defaultdict
from restore import historical_name
import json
import math
from pathlib import Path
import re
import sys
import numpy as np
import shapely as s
from shapely.geometry import Polygon, shape
from shapely.affinity import scale

data = Path(__file__).resolve().parents[1] / 'data'
# The offline viewer loads the same dated metadata via a classic script.
history = json.loads((data/'island-history.js').read_text().split('=', 1)[1])
svg = (data/'atlas.js').read_text()
rings = svg.split('id="shore" d="')[1].split('"')[0].split('Z')
# Ignore large land masses and lakes. Ring positions match parseAtlas.
ids, islands = [], []
for i, ring in enumerate(rings):
    if not ring:
        continue
    island = Polygon([(int(x)/200-180, 90-int(y)/200)
                      for x, y in re.findall(r'(\d+),(\d+)', ring)]).buffer(0)
    if 0 < island.area < 700:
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
# A longitude degree is only ~25 km in the high Arctic. For otherwise
# unresolved tiny offshore rings, compare local distances in kilometres.
# Keep estimates separate from evidence so they cannot seed other links.
nearby_admin = {}
for col, island in enumerate(islands):
    if col in modern or coverage.get(col) or areas[col] >= .01:
        continue
    centre = island.representative_point()
    cosine = max(.08, math.cos(math.radians(centre.y)))
    reach = 45 / (111 * cosine)
    window = island.envelope.buffer(reach)
    local = scale(island, xfact=cosine, origin=centre)
    distances = []
    for j in admin_tree.query(window, predicate='intersects'):
        shore = scale(admin[j].intersection(window), xfact=cosine, origin=centre)
        distance = local.distance(shore) * 111
        if distance <= 45:
            distances.append((distance, countries[j]['properties']['ADMIN']))
    if len(distances) == 1 and distances[0][0] <= 25:
        nearby_admin[col] = distances[0][1]

aliases = {'United States of America':'United States', 'United Kingdom':'United Kingdom',
           'United Republic of Tanzania':'Tanzania, United Republic of',
           'South Korea':'Korea, Republic of', 'Russian Federation':'Russia',
           'Myanmar':'Burma', 'North Korea':"Korea, Democratic People's Republic of",
           'Trinidad and Tobago':'Trinidad', 'The Bahamas':'Bahamas', 'Hong Kong S.A.R.':'Hong Kong'}
maps = json.loads((data/'boundaries.js').read_text().split('=',1)[1].strip().rstrip(';'))
root = Path(sys.argv[2])
sources = {str(r['year']): root/'history'/r['filename']
           for r in json.loads((root/'years.json').read_text())['years']}
links, conflicts, candidates, disputed = {}, {}, {}, {}

# Compile reference-map corrections once. Bounds only identify an island
# group within a known administration. They never define the drawn geometry.
corrections = defaultdict(dict)
for group in json.loads(Path(__file__).with_name('island-snapshots.json').read_text()):
    west, south, east, north = group.get('bounds', [-180, -90, 180, 90])
    for i, country in modern.items():
        if country != group['admin'] or areas[i] >= 50:
            continue
        x, y = islands[i].representative_point().coords[0]
        if not (west < x < east and south < y < north):
            continue
        for owner, years in group['snapshots'].items():
            for year in years:
                if i in corrections[year]:
                    raise ValueError(f'Overlapping island records for ring {ids[i]} in {year}')
                corrections[year][i] = owner

for date, records in maps.items():
    year = int(date)
    names = {r[0] for r in records}
    polys, labels = [], []
    # Match before cartographic simplification removes small parts.
    for feature in json.loads(sources[date].read_text())['features']:
        name = historical_name(year, feature)
        if not name or not feature['geometry']:
            continue
        if year == 1930 and name == 'White Russia':
            name = 'USSR'
        for part in s.get_parts(shape(feature['geometry'])):
            if part.geom_type == 'Polygon' and not part.is_empty:
                polys.append(part if part.is_valid else part.buffer(0))
                labels.append(name)
    historical, scores = owners(polys, labels, .5)
    # Large islands must have near-complete, single-owner historical coverage.
    # Never infer the ownership of a large island from its neighbours.
    for i in list(historical):
        if areas[i] >= 50 and (year < 1878 or scores[i][historical[i]] < .95):
            del historical[i]
    conflicts[year] = {i for i, v in scores.items() if len(v)>1}
    coast_index = s.STRtree(polys)
    # Build once per snapshot. Only infer a missing coastal islet when
    # modern coverage agrees with a unique nearby historical territory.
    coastal = coast_index if 1878 <= year < 1994 else None
    for col, country in modern.items():
        if areas[col] >= 50:
            continue
        x,y = islands[col].representative_point().coords[0]
        # Large high-latitude rings are exaggerated in square degrees.
        # Require full administrative evidence instead of excluding them.
        if areas[col] >= 2:
            if year < 1994:
                continue
            if coverage[col][country] < .95 or col in historical:
                continue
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
        # A tiny encroachment from a generalized coast (e.g. Sylt)
        # cannot establish a second owner on an otherwise empty ring.
        if (set(scores.get(col, {})) - allowed and
            (len(scores[col])>1 or sum(scores[col].values()) >= .025)):
            continue
        historical[col] = label if label==owner else label+'|'+owner
    for i, owner in corrections[year].items():
        if i not in conflicts[year]:
            historical[i] = owner
    # Use only direct evidence as seeds. A chain of guesses cannot
    # propagate across a strait or through several missing centuries.
    links[year] = historical
    candidates[year] = {}
    missing = [i for i in range(len(ids)) if i not in historical and i not in conflicts[year]
               and areas[i] < .5 and year >= -1000]
    disputed[year] = set()
    if missing:
        nearby = defaultdict(set)
        left,right = coast_index.query(islands[missing], predicate='dwithin', distance=.35)
        for a,b in zip(left,right):
            nearby[missing[a]].add(labels[b])
        for i, matches in nearby.items():
            if len(matches)>1:
                disputed[year].add(i)
            elif len(matches)==1:
                candidates[year][i] = next(iter(matches))

years = sorted(links)
left_group,right_group = tree.query(islands, predicate="dwithin", distance=.6)
for k, year in enumerate(years):
    assignments = dict(links[year])
    if 0 < k < len(years)-1 and years[k+1]-years[k-1] <= 200:
        before, after = links[years[k-1]], links[years[k+1]]
        names = {r[0] for r in maps[str(year)]}
        for i in before.keys() & after.keys():
            if (areas[i]<50 and i not in assignments and i not in conflicts[year] and before[i]==after[i]
                and before[i].split('|')[-1] in names):
                assignments[i] = before[i] + '|~'
    # Nearby islands within the same modern group can supply a historical
    # owner, but only if larger mapped islands agree and no coast conflicts.
    if year >= -1000:
        neighbours = defaultdict(set)
        for i,j in zip(left_group,right_group):
            if (i not in assignments and i not in conflicts[year] and j in links[year]
                and areas[i] < min(.5, areas[j]) and i in modern and modern[i]==modern.get(j)):
                neighbours[i].add(links[year][j])
        for i, matches in neighbours.items():
            if areas[i] < .25 and len(matches)==1 and i not in candidates[year] and i not in disputed[year]:
                assignments[i] = next(iter(matches))+'|~'
    for i, name in candidates[year].items():
        # Mid-sized estuary islands need agreement between an unambiguous
        # nearby coast AND a larger, directly mapped island in the same group.
        if areas[i] < .25 or neighbours[i] == {name}:
            assignments.setdefault(i, name+'|~')
    # Fill Soviet-era omissions only in the Arctic. Keep these inferred
    # assignments out of the historical evidence used by other snapshots.
    if 1930 <= year < 1994:
        for i, country in modern.items():
            if (country == 'Russia' and islands[i].centroid.y >= 70
                and i not in conflicts[year] and i not in disputed[year]
                and coverage.get(i, {}).get(country, 0) >= .95):
                assignments.setdefault(i, 'USSR|~')
    for i, country in nearby_admin.items():
        if i in assignments or i in conflicts[year] or i in disputed[year]:
            continue
        if country == 'Russia' and islands[i].centroid.y >= 70 and 1930 <= year < 1994:
            assignments[i] = 'USSR|~'
        elif year >= 1994 and country != 'Antarctica':
            label = aliases.get(country, country)
            if label in {row[0] for row in maps[str(year)]}:
                assignments[i] = label + '|~'
    # Some sources bundle a dependency into the governing territory. Only
    # infer outlying rings with evidence from the main island on this map.
    for group in history['groups']:
        if not group['from'] <= year <= group['through']:
            continue
        name, owner = group['name'], group['owner']
        members = [i for i, country in modern.items() if country == name]
        main_link = any(areas[i] >= 50 and links[year].get(i) in (name, owner)
                        for i in members)
        for i in members:
            label = assignments.get(i)
            if (not label and main_link and i not in conflicts[year] and i not in disputed[year]
                    and coverage[i].get(name, 0) >= .95):
                label = name + '|~'
            if label and label.split('|')[0] in (name, owner):
                assignments[i] = name + '|' + owner + ('|~' if label.endswith('|~') else '')
    by_name = defaultdict(list)
    for col,name in sorted(assignments.items()):
        by_name[name].append(ids[col])
    maps[str(year)] = by_name
links = maps
out = data/'islands.js'
out.write_text('const islandLinks='+json.dumps(links,separators=(',',':'),ensure_ascii=False)+';\n')
# Report every snapshot so coverage regressions surface during rebuilds.
print('year,linked,estimated,conflicting,unlinked')
for year in years:
    groups = links[str(year)]
    linked = sum(map(len, groups.values()))
    estimated = sum(len(v) for key,v in groups.items() if key.endswith('|~'))
    print(year, linked, estimated, len(conflicts[year]), len(islands)-linked, sep=',')
