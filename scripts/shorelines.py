"""Precompute narrow coastal joins once, in map coordinates, for recent frames."""
from collections import defaultdict
from difflib import SequenceMatcher
import json
from pathlib import Path
import re
import subprocess

import numpy as np
import shapely as s
from shapely.geometry import Polygon

root = Path(__file__).resolve().parents[1]
data = root / 'data'
# Use the same corrected rows as the offline viewer, before screen projection.
source = """
const fs=require('fs'),vm=require('vm')
const rows=vm.runInNewContext(['data/boundaries','data/modern','data/interwar','data/sudan','temporal']
.map(f=>fs.readFileSync(f+'.js','utf8')).join('\\n')+
';Object.fromEntries(snapshotDates().filter(t=>t>=1878).map(t=>[t,snapshotRows(t)]))')
console.log(JSON.stringify(rows))
"""
maps = json.loads(subprocess.check_output(['node', '-e', source], cwd=root))
rings = (data/'atlas.js').read_text().split('id="shore" d="')[1].split('"')[0].split('Z')
land = []
for ring in rings:
    if not ring:
        continue
    polygon = Polygon([(int(x)/200-180, 90-int(y)/200)
                       for x, y in re.findall(r'(\d+),(\d+)', ring)]).buffer(0)
    land.append(polygon)
links = json.loads((data/'islands.js').read_text().split('=',1)[1].strip().rstrip(';'))
land_tree = s.STRtree(land)


def edits(original, updated):
    """Keep the original vertices outside the repaired spans."""
    before = list(map(tuple, original))
    after = [(round(x, 3), round(y, 3)) for x, y in updated.exterior.coords[:-1]]
    if not Polygon(after).is_valid:
        return []
    if updated.exterior.is_ccw != Polygon(original).exterior.is_ccw:
        after.reverse()
    if before[0] in after:
        i = after.index(before[0])
        after = after[i:] + after[:i]
    return [[a, b-a, after[c:d]] for op, a, b, c, d in
            SequenceMatcher(None, before, after, autojunk=False).get_opcodes() if op != 'equal']


def repair(year, rows):
    items = [(i, j, Polygon(part[0], part[1:])) for i, row in enumerate(rows)
             for j, part in enumerate(row[3]) if len(part[0]) >= 3]
    shapes = np.array([poly if poly.is_valid else poly.buffer(0) for _, _, poly in items])
    tree = s.STRtree(shapes)
    whole = {k for group in links['2010' if year == '2012' else year].values() for k in group}
    patches = defaultdict(list)
    for k, shore in enumerate(land):
        if k in whole or shore.area < 2 or k == 0:
            continue
        occupied = tree.query(shore, predicate='intersects')
        if not len(occupied):
            continue
        free = s.get_parts(shore.difference(s.union_all(shapes[occupied])))
        # Exclude inland gaps and components too small to see at regional zoom.
        free = free[s.area(free) >= .008]
        if not len(free):
            continue
        free = free[s.dwithin(free, shore.boundary, 1e-7)]
        left, right = tree.query(free, predicate='dwithin', distance=1e-7)
        counts = np.bincount(left)
        for a, b in zip(left, right):
            gap = free[a]
            i, j, original = items[b]
            if (counts[a] != 1 or rows[i][1] != 3 or not original.is_valid or
                    gap.interiors or gap.area > .22 * gap.length):
                continue
            # At most the existing 0.22 * 2.35 degree coastal tolerance.
            if not s.dwithin(original, s.points(gap.exterior.coords), .517).all():
                continue
            # A small overshoot puts the simplified line offshore. Final clipping
            # uses the actual SVG outline. Reject contact with any other owner.
            pad = gap.buffer(.055, quad_segs=2).simplify(.04)
            if len(tree.query(pad, predicate='intersects')) != 1:
                continue
            if len(land_tree.query(pad, predicate='intersects')) > 1:
                pad = gap.buffer(.005, quad_segs=1).simplify(.003)
                if (len(land_tree.query(pad, predicate='intersects')) > 1 or
                        len(tree.query(pad, predicate='intersects')) != 1):
                    continue
            patches[b].append(pad)
    results = []
    for b, pieces in patches.items():
        i, j, original = items[b]
        updated = s.union_all([original, *pieces], grid_size=.001)
        if updated.geom_type != 'Polygon':
            continue
        # Reject any newly enclosed enclave. Tiny offshore holes from padding
        # can be ignored because water is clipped by the physical map.
        prior = [Polygon(r) for r in original.interiors]
        def encloses_land(ring):
            hole = Polygon(ring)
            if any(h.equals(hole) for h in prior):
                return False
            return len(land_tree.query(hole.buffer(-.001), predicate='intersects')) > 0

        if any(encloses_land(r) for r in updated.interiors):
            continue
        ring = rows[i][3][j][0]
        changes = edits(ring, updated)
        if changes:
            results.append([i, rows[i][0], j, len(ring), changes])
    return results


# Identical coastlines recur across many dates. Store each edit list once.
catalog = {}
frames = {}
for year, rows in maps.items():
    records = []
    for i, name, part, length, changes in repair(year, rows):
        key = json.dumps(changes,separators=(',',':'))
        records.append([i, name, part, length, catalog.setdefault(key,len(catalog))])
    frames[year] = records
    print(year, len(records),flush=True)

(data/'shorelines.js').write_text('const shoreEdits = [' + ','.join(catalog) +
    ']\nconst shoreFrames = ' + json.dumps(frames,separators=(',',':'),ensure_ascii=False)+'\n')
