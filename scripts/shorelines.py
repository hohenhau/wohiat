"""Precompute narrow seam repairs in geographic coordinates, independent of the camera."""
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
source = r"""
const fs = require('fs'), vm = require('vm')
const files = [
  'data/boundaries', 'data/modern', 'data/interwar', 'data/sudan',
  'data/central', 'data/restored', 'data/homelands', 'temporal', 'territories'
]
const api = vm.runInNewContext(files.map(f => fs.readFileSync(f + '.js', 'utf8')).join('\n') +
  ';({snapshotDates, snapshotRows, homelandRows, territoryRecord, isCulturalRegion})')
const maps = {}
for (const date of api.snapshotDates()) {
  const rows = api.homelandRows(api.snapshotRows(date), date).map(row =>
    api.territoryRecord(row).independent || api.isCulturalRegion(row[0])
      ? [row[0], 0, ...row.slice(2)] : row)
  if (rows.some(row => row[1] === 3)) maps[date] = rows
}
console.log(JSON.stringify(maps))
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
    whole = {k: key.split('|')[0]
             for key, group in links['2010' if year == '2012' else year].items() for k in group}
    # Never infer ownership from a neighbouring island. Older frames use
    # a tighter tolerance than modern maps, as in the detailed viewer.
    limit = .517 if int(year) >= 1878 else .32
    patches = defaultdict(list)
    trims = defaultdict(list)
    tight = {}
    eligible = [rows[i][1] == 3 and poly.is_valid and not poly.interiors
                for i, j, poly in items]
    # Remove thin overlaps only between two precise exterior rings. Never
    # erase a small holding or modify an enclave or a disputed claim.
    for a, b in zip(*tree.query(shapes, predicate='overlaps')):
        if a >= b or not (eligible[a] and eligible[b]):
            continue
        overlap = shapes[a].intersection(shapes[b])
        if (overlap.area < .00001 or overlap.area > .1 * min(shapes[a].area, shapes[b].area)
                or not overlap.buffer(-.055).is_empty):
            continue
        trims[b].extend(p for p in s.get_parts(overlap) if p.area > 0)
    for k, shore in enumerate(land):
        if k in whole or shore.area < 2 or k == 0:
            continue
        occupied = tree.query(shore, predicate='intersects')
        if not len(occupied):
            continue
        free = s.get_parts(shore.difference(s.union_all(shapes[occupied])))
        # Keep small inland seams, but leave broad interiors alone.
        free = free[s.area(free) >= .001]
        if not len(free):
            continue

        left, right = tree.query(free, predicate='dwithin', distance=1e-7)
        neighbours = defaultdict(list)
        for a, b in zip(left, right):
            neighbours[a].append(b)
        for a, owners in neighbours.items():
            gap = free[a]
            # A small water hole in the physical shoreline is not an enclave.
            if gap.area > .22 * gap.length or any(
                    Polygon(ring).intersection(shore).area > 1e-8 for ring in gap.interiors):
                continue
            if len(owners) > 1:
                if (len(owners) > 5 or not all(eligible[b] for b in owners)
                        or not gap.buffer(-.11).is_empty):
                    continue
                contacts = [(gap.intersection(shapes[b]).length, b) for b in owners]
                length, b = max(contacts)
                if length > 0 and s.dwithin(shapes[b], s.points(gap.exterior.coords), .22).all():
                    patches[b].append(gap)
                continue
            b = owners[0]
            i, j, original = items[b]
            if (rows[i][1] != 3 or not original.is_valid or gap.area < .004
                    or gap.distance(shore.boundary) >= 1e-7
                    or not s.dwithin(original, s.points(gap.exterior.coords), limit).all()):
                continue
            # A small overshoot puts the simplified line offshore. Final clipping
            # uses the actual SVG outline. Reject contact with any other owner.
            def safe_padding(polygon):
                if len(tree.query(polygon, predicate='intersects')) != 1:
                    return False
                # SVG simplification can leave a tiny intersection with a
                # separately painted island. Never assign a new island here.
                return all(other == k or whole.get(other) == rows[i][0]
                           for other in land_tree.query(polygon, predicate='intersects'))

            pad = gap.buffer(.055, quad_segs=2).simplify(.04)
            if not safe_padding(pad):
                pad = gap.buffer(.005, quad_segs=1).simplify(.003)
                if not safe_padding(pad):
                    continue
            # Keep a closer-fitting candidate if the larger overshoot
            # would close an inlet during the union.
            smaller = gap.buffer(.003, quad_segs=1).simplify(.001)
            if safe_padding(smaller):
                tight[id(pad)] = smaller
            patches[b].append(pad)
    results = []
    for b in sorted(patches.keys() | trims.keys()):
        pieces = patches[b]
        i, j, original = items[b]
        # Reject any newly enclosed enclave. Tiny offshore holes from padding
        # can be ignored because water is clipped by the physical map.
        prior = [Polygon(r) for r in original.interiors]
        def encloses_land(ring):
            hole = Polygon(ring)
            if any(h.equals(hole) for h in prior):
                return False
            return len(land_tree.query(hole.buffer(-.001), predicate='intersects')) > 0

        ring = rows[i][3][j][0]

        def apply_batch(base, batch):
            # One pad can close an inlet or isolate a sliver. Bisect only
            # failed batches so unrelated coast edits survive validation.
            additions = [piece for op, piece in batch if op == 'add']
            removals = [piece for op, piece in batch if op == 'trim']
            updated = s.union_all([base, *additions], grid_size=.001)
            if removals:
                updated = s.difference(updated, s.union_all(removals), grid_size=.001)
            if (updated.geom_type == 'Polygon' and not updated.is_empty
                    and not any(encloses_land(r) for r in updated.interiors)
                    and Polygon([(round(x, 3), round(y, 3))
                                 for x, y in updated.exterior.coords]).is_valid):
                return updated
            if len(batch) == 1:
                op, piece = batch[0]
                alternative = tight.get(id(piece))
                return base if alternative is None else apply_batch(base, [(op, alternative)])
            mid = len(batch) // 2
            return apply_batch(apply_batch(base, batch[:mid]), batch[mid:])

        batch = [('add', p) for p in pieces] + [('trim', p) for p in trims[b]]
        updated = apply_batch(original, batch)
        changes = edits(ring, updated)
        if changes:
            results.append([i, rows[i][0], j, len(ring), changes])
    return results


# Identical coastlines recur across many dates. Store each edit list once.
catalog = {}
spans = {}
frames = {}
for year, rows in maps.items():
    records = []
    for i, name, part, length, changes in repair(year, rows):
        compact = []
        for start, count, points in changes:
            coordinates = json.dumps(points, separators=(',', ':'))
            compact.append([start, count, spans.setdefault(coordinates, len(spans))])
        key = json.dumps(compact,separators=(',',':'))
        records.append([i, name, part, length, catalog.setdefault(key,len(catalog))])
    frames[year] = records
    print(year, len(records),flush=True)

(data/'shorelines.js').write_text('const shoreSpans = [' + ','.join(spans) +
    ']\nconst shoreEdits = [' + ','.join(catalog) +
    ']\nconst shoreFrames = ' + json.dumps(frames,separators=(',',':'),ensure_ascii=False)+'\n')
