const $ = (s) => document.querySelector(s),
  rad = Math.PI / 180
const clamp = (v, a, b) => Math.max(a, Math.min(v, b))
let mode = 'human',
  year = 100,
  lon = 26,
  lat = 32,
  zoom = 1,
  cx,
  cy,
  r,
  dpr
let layers = {
  terrain: true,
  satellite: false,
  borders: true,
  cities: true,
  events: true,
  wars: true,
  people: false,
  grid: false,
  ice: true,
  shelf: true,
  land: true,
  labels: true,
}
const map = document.createElement('canvas'),
  W = (map.width = 2048),
  H = (map.height = W / 2),
  ink = map.getContext('2d')
const canvas = $('#overlay'),
  ctx = canvas.getContext('2d')
if (!$('#globe').getContext('webgl2', { alpha: true, antialias: true })) {
  const warning = document.createElement('dialog')
  warning.textContent =
    'This globe needs WebGL 2. Open it in a current browser with hardware acceleration enabled.'
  document.body.append(warning)
  warning.showModal()
  throw Error('WebGL 2 unavailable')
}
const renderer = new THREE.WebGLRenderer({ canvas: $('#globe'), alpha: true, antialias: true })
const scene = new THREE.Scene(),
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2)
camera.position.z = 1
const texture = new THREE.CanvasTexture(map)
const earth = new THREE.TextureLoader().load(earthImage, () => draw())
function ancient() {
  return mode === 'deep' && year < -100000
}
// Render the SVG with or without the terrain group for the two globe materials.
function svgTexture(source) {
  const texture = new THREE.TextureLoader().load(
    'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source),
    () => draw(),
  )
  texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
  return texture
}
const baseMap = svgTexture(atlasSVG.replace('<g id="terrain"', '<g display="none" id="terrain"'))
const terrainMap = svgTexture(atlasSVG)
const depthTexture = (src) => new THREE.TextureLoader().load(src, () => draw())
const previousMap = map.cloneNode()
const previousTexture = new THREE.CanvasTexture(previousMap)
let transitionFrame
function blendGeology() {
  cancelAnimationFrame(transitionFrame)
  uniforms.progress.value = 1
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const prev = previousMap.getContext('2d')
  prev.clearRect(0, 0, W, H)
  prev.drawImage(map, 0, 0)
  previousTexture.needsUpdate = true
  uniforms.previousDrop.value = uniforms.drop.value
  uniforms.progress.value = 0
  const start = performance.now()
  function blend(now) {
    uniforms.progress.value = clamp((now - start) / 380, 0, 1)
    draw()
    if (uniforms.progress.value < 1) transitionFrame = requestAnimationFrame(blend)
  }
  transitionFrame = requestAnimationFrame(blend)
}
const coastTexture = new THREE.DataTexture(landPixels, coastWidth, coastHeight, THREE.RedFormat)
coastTexture.magFilter = coastTexture.minFilter = THREE.LinearFilter
coastTexture.needsUpdate = true
const uniforms = {
  coastline: { value: coastTexture },
  political: { value: false },
  humanGrid: { value: false },
  previousAtlas: { value: previousTexture },
  previousDrop: { value: 0 },
  progress: { value: 1 },
  depthMap: { value: depthTexture(worldDepth) },
  north: { value: depthTexture(northDepth) },
  drop: { value: 0 },
  atlas: { value: texture },
  earth: { value: earth },
  center: { value: new THREE.Vector2() },
  angle: { value: new THREE.Vector2() },
  radius: { value: 1 },
  cartography: { value: terrainMap },
  satellite: { value: false },
  deep: { value: false },
}
scene.add(
  new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `
 uniform sampler2D coastline; uniform bool political,humanGrid;
 uniform sampler2D atlas,earth,depthMap,north,previousAtlas; uniform float drop,previousDrop,progress;
 uniform vec2 center,angle;
 uniform float radius;
 uniform sampler2D cartography; uniform bool satellite,deep;
 vec3 surface(vec2 uv,vec4 layer,bool deep,float drop){
   vec3 t=texture2D(earth,uv,-.65).rgb;

   float water=smoothstep(.01,.13,t.b-t.r);
   vec3 ocean=vec3(.025,.105,.195)+t*vec3(.39,.55,.47);
   vec3 land=mix(t,vec3(dot(t,vec3(.32,.54,.14))),.25)*1.12+.035;
   vec3 chart=texture2D(cartography,uv,-.4).rgb;
   vec3 base=satellite?mix(land,ocean,water):chart;
   if(drop>0.){
 float depth=texture2D(depthMap,uv).r*255.;
 float lat=(uv.y-.5)*3.14159265;
 vec2 region=vec2((uv.x*256.-119.)/18.,1.-(128.*(1.-log(tan(.7853981634+lat*.5))/3.14159265)-74.)/16.);
 if(all(greaterThan(region,vec2(0.)))&&all(lessThan(region,vec2(1.)))) depth=texture2D(north,region).r*255.;
 float exposed=smoothstep(.0,1.,depth)*(1.-smoothstep(drop-1.,drop+1.,depth));
 vec3 shelf=mix(vec3(.76,.67,.40),vec3(.39,.50,.30),clamp((drop-depth)/40.,0.,1.));
 base=mix(base,shelf,exposed);
 }
 if(deep)base=vec3(.04,.16,.26);
   // Clip after sampling so blur and texture filtering cannot smear a border across water.
   if(political)layer.a*=(chart.b-chart.r>.13?0.:1.)*smoothstep(.5,.8,texture2D(coastline,vec2(uv.x,1.-uv.y)).r);
   vec3 result=mix(base,layer.rgb,layer.a);
   if(humanGrid){
    vec2 grid=uv*vec2(24.,12.);
    vec2 dist=abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(.0001));
    result=mix(result,vec3(.824,.918,1.),.27*(1.-smoothstep(.15,.95,min(dist.x,dist.y))));
   }
   return result;
 }
 void main(){
   vec2 p=(gl_FragCoord.xy-center)/radius;
   float d=length(p);
   if(d>1.){
     float glow=.46*exp(-65.*(d-1.))+.16*exp(-12.*(d-1.));
     gl_FragColor=vec4(.25,.57,.97,glow*(.8+.35*p.y));return;
   }
   vec3 n=vec3(p,sqrt(max(0.,1.-d*d)));
   float s=sin(angle.y),c=cos(angle.y);
   vec2 uv=vec2(fract(.5+(angle.x+atan(p.x,n.z*c-p.y*s))/6.2831853),.5+asin(clamp(p.y*c+n.z*s,-1.,1.))/3.14159265);
   vec3 col=surface(uv,texture2D(atlas,uv,-.6),deep,drop);
   if(progress<1.){
    vec3 old=surface(uv,texture2D(previousAtlas,uv,-.6),!deep,previousDrop);
    col=mix(old,col,smoothstep(0.,1.,progress));
   }
   float light=dot(n,normalize(vec3(-.43,.52,.94)));
   col*=.55+.58*smoothstep(-.46,.86,light);
   col+=vec3(.25,.56,.94)*pow(1.-n.z,3.)*(.75+.32*p.y);
   gl_FragColor=vec4(col,1.);
 }`,
    }),
  ),
)
const years = Object.keys(boundaries)
  .map(Number)
  .sort((a, b) => a - b)
let snapshot,
  regions = [],
  hits = [],
  lastKey = ''
const palette = [
  '#d4973f',
  '#c57854',
  '#a38fce',
  '#df9c88',
  '#7bad81',
  '#74a6cc',
  '#8cb158',
  '#bd7799',
  '#369e96',
  '#be935a',
  '#688aa6',
  '#d78865',
  '#ae7888',
  '#9586ce',
  '#93b3ae',
  '#d5a651',
  '#9b9b61',
]
function polygon(rings) {
  const path = new Path2D()
  for (const ring of rings) {
    ring.forEach(([x, y], i) =>
      path[i ? 'lineTo' : 'moveTo'](((x + 180) * W) / 360, ((90 - y) * W) / 360),
    )
    path.closePath()
  }
  return path
}
function paint(path, color, opacity, soft = false, fade = 1) {
  ink.fillStyle = ink.strokeStyle = color
  ink.lineWidth = 1
  ink.globalAlpha = opacity * fade
  ink.fill(path, 'evenodd')
  if (soft) {
    ink.shadowColor = color
    ink.shadowBlur = 4
  }
  if (mode === 'human' && !layers.satellite) ink.strokeStyle = mixColor(color, '#302938', 0.48)
  ink.globalAlpha = Math.min(0.86, opacity * 2.2) * fade
  ink.stroke(path)
  ink.shadowBlur = 0
  ink.globalAlpha = 1
}
function zoneColor(name) {
  let hash = 0
  for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) >>> 0
  return name === 'Roman Empire'
    ? '#ff785e'
    : name === 'Parthian Empire'
      ? '#efb753'
      : palette[hash % palette.length]
}
function updateMap() {
  snapshot =
    mode === 'human'
      ? years.reduce((a, b) => (Math.abs(year - b) < Math.abs(year - a) ? b : a))
      : ancient()
        ? Math.round(-year / 1e7) * 10
        : year
  let key = [
    mode,
    mode === 'human' ? shown : ancient() ? snapshot : Math.round(year / 100),
    JSON.stringify(layers),
  ].join()
  if (key === lastKey) return
  lastKey = key
  regions = []
  ink.clearRect(0, 0, W, H)
  if (mode === 'human' && layers.borders) {
    for (const [
      name,
      precision,
      point,
      parts,
      alpha = 1,
      primary = true,
      successor,
      fraction,
    ] of interpolateRegions(shown)) {
      const base = zoneColor(name)
      const style = appearance(name, shown, base)
      const color = successor ? mixColor(base, zoneColor(successor), fraction) : style.color
      const displayName = successor && fraction >= 0.5 ? successor : style.label
      const path = new Path2D()
      for (const rings of parts) path.addPath(polygon(rings))
      const culture =
        /hunter|gather|tribe|forest|paleo|mesolithic|neolithic|australian|pastoral|taiga|shellfish|finn[o]|pampas|plain bison/i.test(
          name,
        )
      const major = polityKey(name) === 'Rome' || /Roman Empire|Parthian Empire|^Han$/.test(name)
      paint(path, color, culture ? 0.12 : major ? 0.78 : 0.58, precision < 3 && !culture, alpha)
      regions.push({ name, displayName, point, path, color, culture, major, precision, alpha, primary })
    }
  }
  if (ancient() && layers.land) {
    const path = new Path2D()
    for (const rings of plates[snapshot]) path.addPath(polygon(rings))
    ink.fillStyle = '#779876'
    ink.fill(path)
    ink.strokeStyle = '#c2d6ac'
    ink.lineWidth = 0.9
    ink.stroke(path)
  }
  if (mode === 'deep' && !ancient()) {
    const peak = clamp(1 - Math.abs(year + 21000) / (year < -21000 ? 110000 : 15000), 0, 1)
    if (peak > 0)
      for (const [group, color, visible] of [[iceFields, '#cff4ff', layers.ice]]) {
        if (!visible) continue
        for (const ring of group) {
          let avg = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length], [0, 0])
          let pts = ring.map((p) => p.map((v, i) => avg[i] + (v - avg[i]) * Math.sqrt(peak)))
          // Round schematic edges without implying survey precision.
          for (let j = 0; j < 3; j++)
            pts = pts.flatMap((p, k) =>
              [0.25, 0.75].map((t) => p.map((v, i) => v * (1 - t) + pts[(k + 1) % pts.length][i] * t)),
            )
          paint(polygon([pts]), color, 0.62 * peak, true)
        }
      }
  }
  if (layers.grid && mode !== 'human') {
    ink.strokeStyle = '#d2eaff44'
    ink.lineWidth = 0.7
    ink.beginPath()
    for (let i = 0; i < 24; i++) {
      let a = (W * i) / 24
      ink.moveTo(a, 0)
      ink.lineTo(a, H)
      ink.moveTo(0, a)
      ink.lineTo(W, a)
    }
    ink.stroke()
  }
  texture.needsUpdate = true
}
function project([x, y]) {
  let a = (x - lon) * rad,
    b = y * rad,
    c = lat * rad,
    z = Math.cos(a) * Math.cos(b)
  return [
    cx + r * Math.sin(a) * Math.cos(b),
    cy - r * (Math.sin(b) * Math.cos(c) - z * Math.sin(c)),
    Math.sin(b) * Math.sin(c) + z * Math.cos(c),
  ]
}
function invert(x, y) {
  let a = (x - cx) / r,
    b = (cy - y) / r,
    c = lat * rad,
    z = Math.sqrt(1 - a * a - b * b)
  if (!Number.isFinite(z)) return
  return [
    ((lon + Math.atan2(a, z * Math.cos(c) - b * Math.sin(c)) / rad + 540) % 360) - 180,
    Math.asin(b * Math.cos(c) + z * Math.sin(c)) / rad,
  ]
}
const colors = { cities: '#ffdb93', events: '#ff896f', wars: '#ff8277', people: '#baadff' }
let selectedLife = null
// Project each link on the sphere and stop at the horizon.
function lifeLine(points, color, dashed = false) {
  ctx.save()
  ctx.beginPath()
  let pen = false,
    prev
  for (const [x, y] of points) {
    const v = new THREE.Vector3().setFromSphericalCoords(1, (90 - y) * rad, x * rad)
    const steps = prev ? Math.max(1, Math.ceil(prev.angleTo(v) / rad)) : 1
    for (let j = 1; j <= steps; j++) {
      const u = prev
        ? prev
            .clone()
            .lerp(v, j / steps)
            .normalize()
        : v
      const [a, b, z] = project([Math.atan2(u.x, u.z) / rad, Math.asin(clamp(u.y, -1, 1)) / rad])
      if (z > 0) ctx[pen ? 'lineTo' : 'moveTo'](a, b)
      pen = z > 0
    }
    prev = v
  }
  if (dashed) {
    ctx.setLineDash([5, 6])
    ctx.globalAlpha = 0.72
  }
  ctx.strokeStyle = '#17122899'
  ctx.lineWidth = 4
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.restore()
}
function drawLife(f, color) {
  const past = f.track ? f.track.filter((p) => p.startTime <= year).map((p) => p.position) : f.path(year)
  lifeLine(past, color)
  if (selectedLife !== f) return
  lifeLine(
    [
      past.at(-1),
      ...(f.track ?? f.coordinates).filter((p) => p.startTime > year).map((p) => p.position),
    ],
    color,
    true,
  )
  for (const { point } of f.stops) {
    const [x, y, z] = project(point.position)
    if (z <= 0) continue
    ctx.beginPath()
    ctx.arc(x, y, 3.5, 0, Math.PI * 2)
    ctx.fillStyle = point.startTime <= year ? color : '#202031'
    ctx.strokeStyle = '#f0e9ff'
    ctx.lineWidth = 1.3
    ctx.fill()
    ctx.stroke()
  }
}
function draw() {
  if (!r) return
  updateMap()
  r = Math.min((innerHeight - (innerWidth < 761 ? 260 : 291)) * 0.49, innerWidth * 0.45) * zoom
  r = Math.max(95 * zoom, r)
  uniforms.center.value.set(cx * dpr, (innerHeight - cy) * dpr)
  uniforms.angle.value.set(lon * rad, lat * rad)
  uniforms.radius.value = r * dpr
  uniforms.cartography.value = layers.terrain ? terrainMap : baseMap
  uniforms.satellite.value = layers.satellite
  uniforms.deep.value = ancient()
  uniforms.political.value = mode === 'human' && layers.borders
  uniforms.humanGrid.value = mode === 'human' && layers.grid
  uniforms.drop.value = mode === 'deep' && !ancient() && layers.shelf ? seaDrop(-year) : 0
  renderer.render(scene, camera)
  ctx.clearRect(0, 0, innerWidth, innerHeight)
  hits = []
  const occupied = []
  function label(name, x, y, font, color, space = 0, force = false) {
    ctx.font = font
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.letterSpacing = space + 'px'
    let w = ctx.measureText(name).width / 2
    if (x - w < 4 || x + w > innerWidth - 4) return false
    if (!force && occupied.some(([a, b, c]) => Math.abs(x - a) < w + c + 14 && Math.abs(y - b) < 21))
      return false
    occupied.push([x, y, w])
    ctx.shadowColor = '#030812'
    ctx.shadowBlur = 5
    ctx.lineWidth = 2.3
    ctx.strokeStyle = '#10162288'
    ctx.strokeText(name, x, y)
    ctx.fillStyle = color
    ctx.fillText(name, x, y)
    ctx.shadowBlur = 0
    return true
  }
  if (mode === 'human') {
    let active = features.filter((f) => layers[f.layer] && f.visible(year)).reverse()
    for (let f of active) {
      let [x, y, z] = project(f.anchor(year)),
        color = colors[f.layer]
      if (f.shape === 'route') drawLife(f, color)
      if (f.shape === 'area') {
        ctx.beginPath()
        let pen = false
        for (let p of f.path(year)) {
          let [u, v, w] = project(p)
          if (w > 0) ctx[pen ? 'lineTo' : 'moveTo'](u, v)
          pen = w > 0
        }
        ctx.closePath()
        ctx.strokeStyle = color
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.fillStyle = color + '66'
        ctx.fill()
      }
      if (z < 0.17) continue
      let city = f.layer === 'cities'
      ctx.fillStyle = color
      ctx.strokeStyle = '#201c17'
      ctx.lineWidth = 1.3
      ctx.beginPath()
      ctx.arc(x, y, city ? 3.5 : 6, 0, Math.PI * 2)
      ctx.stroke()
      if (f.location(year).status === 'last known') {
        ctx.strokeStyle = color
        ctx.stroke()
      } else ctx.fill()
      if (!city) {
        ctx.strokeStyle = color
        ctx.beginPath()
        ctx.arc(x, y, 10, 0, Math.PI * 2)
        ctx.stroke()
      }
      hits.push({ x, y, f })
    }
    for (const area of regions
      .filter((a) => a.major && a.primary)
      .sort((a, b) => Number(b.name === 'Roman Empire') - Number(a.name === 'Roman Empire'))) {
      let [x, y, z] = project(
        polityKey(area.name) === 'Rome' && shown >= -100 && shown <= 100 ? [14, 35] : area.point,
      )
      ctx.globalAlpha = area.alpha
      if (z > 0.38 && layers.labels)
        label(
          area.displayName.toUpperCase(),
          x,
          y,
          r < 225 ? 'bold 10px Georgia' : 'bold 12px Georgia',
          '#fff1d8',
          r < 225 ? 1 : 1.75,
        )
    }
    ctx.globalAlpha = 1
    for (let { f, x, y } of hits) {
      if (layers.labels) label(f.name, x, y - 14, '500 12px sans-serif', '#fff7e6', 0.2)
    }
    if (layers.labels)
      for (let a of regions) {
        if (!a.primary || a.major || a.culture || a.name.length > 26 || (r < 360 && a.name.length > 10))
          continue
        let [x, y, z] = project(a.point)
        ctx.globalAlpha = a.alpha
        if (z > 0.48 && r > 230)
          label(a.displayName.toUpperCase(), x, y, '11px Georgia', '#ffefd7', 1.45)
      }
  }
  ctx.globalAlpha = 1
  if (mode === 'deep' && !ancient() && layers.labels && zoom > 3) {
    for (const [name, x, y] of [
      ['Britain', -3, 55],
      ['Continental Europe', 6, 50],
      [year <= -8750 && layers.shelf ? 'Doggerland' : 'North Sea', 3, 53.8],
    ]) {
      const [u, v, z] = project([x, y])
      if (z > 0) label(name, u, v, 'italic 16px Georgia', '#fff3d4', 1)
    }
  }
  if (layers.labels && !ancient()) {
    for (let [name, x, y] of [
      ['Atlantic Ocean', -32, 14],
      ['Indian Ocean', 69, -15],
      ['Pacific Ocean', -146, 0],
      ['Pacific Ocean', 164, 22],
      ['Arctic Ocean', 5, 82],
      ['South Atlantic', -13, -31],
    ]) {
      let [a, b, z] = project([x, y])
      if (z > 0.55 && r > 220) label(name, a, b, 'italic 14px Georgia', '#c3d9eecc', 1.6)
    }
  }
  $('#coords').textContent =
    Math.abs(lat).toFixed(2) +
    '° ' +
    (lat < 0 ? 'S' : 'N') +
    '   ·   ' +
    Math.abs(lon).toFixed(2) +
    '° ' +
    (lon < 0 ? 'W' : 'E')
}
function fit() {
  dpr = Math.min(devicePixelRatio, 2)
  cx = innerWidth / 2
  cy = (innerHeight - (innerWidth < 761 ? 20 : 92)) / 2
  r = 1
  renderer.setPixelRatio(dpr)
  renderer.setSize(innerWidth, innerHeight, false)
  const stars = $('#stars'),
    s = stars.getContext('2d')
  for (const c of [canvas, stars]) {
    c.width = innerWidth * dpr
    c.height = innerHeight * dpr
    c.getContext('2d').scale(dpr, dpr)
  }
  let bg = s.createRadialGradient(cx, cy, 20, cx, cy, innerWidth * 0.68)
  bg.addColorStop(0, '#14283d')
  bg.addColorStop(0.7, '#070e19')
  bg.addColorStop(1, '#04080f')
  s.fillStyle = bg
  s.fillRect(0, 0, innerWidth, innerHeight)
  let seed = 13,
    rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < (innerWidth * innerHeight) / 530; i++) {
    let size = rand() ** 5 * 1.35 + 0.4
    s.fillStyle = 'rgba(195,218,250,' + (0.14 + rand() * 0.53) + ')'
    s.fillRect(rand() * innerWidth, rand() * innerHeight, size, size)
  }
  draw()
  timeline()
}
