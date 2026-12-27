"""Generate layered SVG, embedded as text so the atlas also opens via file://."""
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
import contourpy
from shapely.geometry import shape, LineString

def path(points):
    return 'M'+' '.join(f'{round((x+180)*200)},{round((90-y)*200)}' for x,y in points)+'Z'

def outlines(filename, kind=None, tolerance=.065):
    pieces=[]
    for f in json.loads(Path(filename+'.json').read_text())['features']:
        if kind and f['properties']['FEATURECLA']!=kind:continue
        g=shape(f['geometry'])
        for p in getattr(g,'geoms',[g]):
            if p.area<.001:continue
            p=p.simplify(tolerance)
            pieces.append(path(p.exterior.coords))
            pieces.extend(path(h.coords) for h in p.interiors if h.length>1)
    return ''.join(pieces)

def elevation():
    elevation=np.empty((4096,4096),'float32')
    for x in range(16):
        for y in range(16):
            p=np.array(Image.open(f'tiles/4/{x}/{y}.png'),dtype='float32')
            elevation[y*256:y*256+256,x*256:x*256+256]=p[:,:,0]*256+p[:,:,1]-32768
    lat=np.linspace(90,-90,1024)
    indices=(1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)*2048
    field=elevation[np.clip(indices.astype(int),0,4095),::2]
    field[np.abs(lat)>85]=0
    data=Image.fromarray(np.clip(field/25,0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.25))
    return contourpy.contour_generator(x=np.linspace(-180,180,2048),y=lat,z=np.array(data),fill_type='OuterOffset')

def relief():
    contours=elevation()
    for height,color in [(300,'#b8bd91'),(800,'#b8ae83'),(1500,'#b39473'),(2500,'#977c68'),(3800,'#ddd1bb'),(5000,'#f8f2e6')]:
        rings,offsets=contours.filled(height/25,300)
        pieces=[]
        for points,indices in zip(rings,offsets):
            for a,b in zip(indices,indices[1:]):
                line=LineString(points[a:b])
                if line.length>1.3:pieces.append(path(line.simplify(.085).coords))
        yield f'<path id="elevation-{height}" fill="{color}" d="{"".join(pieces)}"/>'

land=outlines('land',tolerance=.008)
lakes=outlines('lakes',tolerance=.015)
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" width="4096" height="2048" viewBox="0 0 72000 36000" fill-rule="evenodd">
<title>WoHiAt · Physical atlas</title>
<defs><path id="shore" d="{land}"/><clipPath id="land-clip"><use href="#shore" clip-rule="evenodd"/></clipPath></defs>
<g id="base"><rect id="sea" width="72000" height="36000" fill="#204866"/><use href="#shore" fill="none" stroke="#396783" stroke-width="36" stroke-linejoin="round"/><use id="land" href="#shore" fill="#ded3b4"/></g>
<g id="terrain" clip-path="url(#land-clip)">
<use id="lowlands" href="#shore" fill="#c6cfaa"/>
{"".join(relief())}
<path id="deserts" fill="#e1bd80" opacity=".8" d="{outlines('geography_regions_polys','Desert')}"/>
<path id="tundra" fill="#a2b3aa" d="{outlines('geography_regions_polys','Tundra')}"/>
<path id="glaciers" fill="#e1eff2" d="{outlines('glaciated_areas')}"/>
</g>
<path id="lakes" fill="#386988" d="{lakes}"/>
</svg>'''
out=Path(__file__).resolve().parents[1]/'data/atlas.js'
out.write_text('const atlasSVG = `'+svg+'`\n')
