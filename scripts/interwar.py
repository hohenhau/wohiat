"""Align only the German–Polish frontier in three Historical Basemaps frames.

Keep each frame's remaining borders, including Poland's eastern neighbours.
See data/control-sources.md for the League map used in Upper Silesia.
"""
import json
from pathlib import Path

data = Path(__file__).resolve().parents[1] / 'data'
maps = json.loads((data / 'boundaries.js').read_text().split('=', 1)[1].strip().rstrip(';'))


def region(date, name):
    return next(row for row in maps[str(date)] if row[0] == name)


def ring(date, name):
    return region(date, name)[3][0][0]


def section(points, first, last):
    start, end = points.index(first), points.index(last)
    assert start < end
    return points[start:end+1]


# Work from one shared line for both sides. The 1920 and 1938 sources
# truncate southern East Prussia and omit the Free City of Danzig.
coast, junction = [14.47, 53.91], [18.27, 50.01]
baltic, suwalki = [18.06, 54.83], [22.7, 54.41]
german = ring(1930, 'Germany')
polish = ring(1930, 'Poland')
pomerania = section(german, coast, baltic)
# Generalised partition line west of Katowice and east of Gliwice.
silesia = [[18.55, 50.99], [18.71, 50.76], [18.56, 50.7], [18.62, 50.59],
           [18.78, 50.55], [18.87, 50.39], [18.96, 50.36], [18.9, 50.32],
           [18.84, 50.34], [18.75, 50.29], [18.7, 50.21], [18.47, 50.2],
           [18.32, 50.14], junction]
frontier = section(german, baltic, silesia[0])[:-1] + silesia
corridor = section(polish, baltic, [18.77, 53.63])
masuria = section(polish, corridor[-1], suwalki)
east = region(1930, 'East Prussia')
prussia = ring(1930, 'East Prussia')
east[3][0][0] = ([[22.55, 55.06], [22.82, 54.79]] + masuria[::-1] +
                  prussia[prussia.index([19.23, 54.22]):])
danzig = region(1930, 'Danzig')
danzig[3][0][0] = [corridor[2], [19.23, 54.22], *corridor[:2:-1]]

corrections = {}
for year in (1920, 1930, 1938):
    germany = region(year, 'Germany')
    poland = region(year, 'Poland')
    west, east_bank = ring(year, 'Germany'), ring(year, 'Poland')
    end = [18.02, 49.6] if year == 1938 else [17.75, 50.04]
    germany[3][0][0] = (west[:west.index(coast)] + pomerania[:-1] + frontier +
                        west[west.index(end):])
    if year == 1938:
        # This source bundles East Prussia into Germany's second polygon.
        assert len(germany[3]) == 2 and [21.38, 55.28] in germany[3][1][0]
        germany[3].pop()
    poland[3][0][0] = (east_bank[:east_bank.index(junction)] + frontier[::-1] +
                       corridor[1:-1] + masuria + east_bank[east_bank.index([23.31, 54.31]):])
    corrections[year] = [germany, poland, east, danzig]

(data / 'interwar.js').write_text('const interwar = ' + json.dumps(corrections, separators=(',', ':')) + '\n')
