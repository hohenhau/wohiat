"""Generate stable territory colours across all historical maps with Shapely 2 and Node."""
from pathlib import Path
import subprocess, json, os
from collections import defaultdict
from shapely import STRtree, Polygon

os.chdir(Path(__file__).resolve().parents[1])
# Use the same owners and corrected geometry as the browser.
source = """
const fs=require('fs'),vm=require('vm')
const data=vm.runInNewContext(['data/boundaries','data/central','data/interwar','data/affiliations','temporal']
.map(f=>fs.readFileSync(f+'.js','utf8')).join('\\n')+
';[Object.keys(boundaries).map(Number).map(y=>snapshotRows(y).map(([name,,,parts])=>{const t=Territory.forRegion(name,y);return [t.id,t.color,parts]})),Object.fromEntries(powerColors),palette]')
console.log(JSON.stringify(data))
"""
maps,fixed,palette=json.loads(subprocess.check_output(['node','-e',source]))
graph=defaultdict(set)
base={}
for rows in maps:
    names,shapes=[],[]
    for name,color,parts in rows:
        base[name]=color
        for part in parts:
            if not part or len(part[0])<3: continue
            shapes.append(Polygon(part[0]))
            names.append(name)
    # Include near misses due to independently simplified borders.
    left,right=STRtree(shapes).query(shapes,predicate='dwithin',distance=.075)
    for i,j in zip(left,right):
        if names[i]!=names[j]: graph[names[i]].add(names[j])
extra={'USSR':'#c95857','Russian Empire':'#779c80','Rome':'#ff785e','Roman Empire':'#ff785e','Parthian Empire':'#efb753'}
assigned={**fixed,**extra}
alternates={'Germany':['#5e6379'],'Italy':['#596d3f'],'USSR':['#779c80'],'Russian Empire':['#c95857']}
def rgb(c): return bytes.fromhex(c[1:])
def dist(a,b): return sum((x-y)**2 for x,y in zip(rgb(a),rgb(b)))
choices=palette+['#b95d43','#5b7994','#419768','#8f62a5','#afab51','#7c665b','#b85d86','#699bbc','#d5aa8b','#a66c5a','#579395','#dd8d47']
out={}
for n in sorted(graph,key=lambda n:(-len(graph[n]),n)):
    if n in assigned: continue
    avoid={col for other in graph[n] if other in assigned for col in [assigned[other],*alternates.get(other,[])]}
    score=lambda c:min((dist(c,b) for b in avoid),default=100000)
    assigned[n]=base[n] if score(base[n])>=65**2 else max(choices,key=score)
    if assigned[n]!=base[n]: out[n]=assigned[n]
conflicts={tuple(sorted((n,m))) for n in graph for m in graph[n] if assigned[n]==assigned[m]}
assert not conflicts, conflicts
print(len(out),'adjustments, collisions:',sorted(conflicts)[:30])
Path('data/neighbours.js').write_text('const neighbourColors = '+json.dumps(out,indent=2,ensure_ascii=False)+'\n')
