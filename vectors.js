// SVG coordinates are equirectangular. Reproject the actual rings whenever
// the camera changes, so one display pixel stays one pixel at any zoom.
const physical = document.createElement('canvas')
const physicalInk = physical.getContext('2d')
const physicalTexture = screenTexture(physical)
const political = document.createElement('canvas')
const politicalInk = political.getContext('2d')
const politicalTexture = screenTexture(political)
const staging = document.createElement('canvas')
const stage = staging.getContext('2d')
function screenTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas)
  tex.generateMipmaps = false
  tex.minFilter = tex.magFilter = THREE.NearestFilter
  return tex
}

function sphericalRing(points) {
  const ring = points.slice()
  if (ring.length < 3) return null
  if (!samePosition(ring[0], ring.at(-1))) ring.push(ring[0])
  const poly = { type: 'Polygon', coordinates: [ring] }
  // D3 uses clockwise winding for exteriors. Holes are composed by even-odd fill.
  if (d3.geoArea(poly) > 2 * Math.PI) ring.reverse()
  return [ring]
}
function parseAtlas() {
  const svg = new DOMParser().parseFromString(atlasSVG, 'image/svg+xml')
  const width = svg.documentElement.viewBox.baseVal.width
  function geometry(node) {
    const coordinates = node
      .getAttribute('d')
      .split('Z')
      .filter(Boolean)
      .map((data) => {
        const points = data
          .slice(1)
          .trim()
          .split(/\s+/)
          .map((pair) => {
            const [x, y] = pair.split(',').map(Number)
            return [(360 * x) / width - 180, 90 - (360 * y) / width]
          })
        return sphericalRing(points)
      })
      .filter(Boolean)
    return { type: 'MultiPolygon', coordinates }
  }
  const color = (id) => svg.getElementById(id).getAttribute('fill')
  return {
    sea: color('sea'),
    land: color('land'),
    low: color('lowlands'),
    water: color('lakes'),
    shore: geometry(svg.getElementById('shore')),
    lakes: geometry(svg.getElementById('lakes')),
    terrain: [...svg.querySelectorAll('#terrain path')].map((node) => ({
      shape: geometry(node),
      color: color(node.id),
      opacity: Number(node.getAttribute('opacity') || 1),
    })),
  }
}
const physicalData = parseAtlas()
const projection = d3.geoOrthographic().precision(0.25)
const trace = d3.geoPath(projection)
function projectedPath(geometry) {
  const path = new Path2D()
  trace.context(path)(geometry)
  return path
}
let dryLand, joinLimit, framePaths
let viewKey = '',
  shorePath,
  lakePath
function projectAtlas() {
  const key = [lon, lat, r, cx, cy, dpr, canvas.width, canvas.height, layers.terrain].join('/')
  if (key === viewKey) return
  viewKey = key
  // Three allocates immutable WebGL storage for each canvas size.
  if (physical.width !== canvas.width || physical.height !== canvas.height) {
    physicalTexture.dispose()
    politicalTexture.dispose()
    politicalTexture.needsUpdate = true
  }
  for (const surface of [physical, political, staging]) {
    if (surface.width !== canvas.width || surface.height !== canvas.height) {
      surface.width = canvas.width
      surface.height = canvas.height
    }
  }
  joinLimit = ((r * Math.PI) / 180) * 0.22
  const pad = Math.max(12, joinLimit * 2)
  projection
    .translate([cx, cy])
    .scale(r)
    .rotate([-lon, -lat])
    .clipExtent([
      [-pad, -pad],
      [innerWidth + pad, innerHeight + pad],
    ])
  framePaths = new WeakMap()
  dryLand = null
  const shore = projectRings(physicalData.shore)
  const lakes = projectRings(physicalData.lakes)
  shorePath = ringPath(shore)
  lakePath = ringPath(lakes)
  // Avoid expensive offsets for wide views and dense archipelagos.
  if (joinLimit >= 8 && shore.reduce((sum, ring) => sum + ring.length, 0) <= 3500)
    dryLand = combine(shore, lakes, 'Difference', true)
  const c = physicalInk
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.fillStyle = physicalData.sea
  c.fillRect(0, 0, innerWidth + 1, innerHeight + 1)
  c.strokeStyle = '#396783'
  c.lineJoin = 'round'
  c.lineWidth = 3
  c.stroke(shorePath)
  c.fillStyle = layers.terrain ? physicalData.low : physicalData.land
  c.fill(shorePath, 'evenodd')
  if (layers.terrain) {
    c.save()
    c.clip(shorePath, 'evenodd')
    for (const layer of physicalData.terrain) {
      c.globalAlpha = layer.opacity
      c.fillStyle = layer.color
      c.fill(projectedPath(layer.shape), 'evenodd')
    }
    c.restore()
  }
  c.fillStyle = physicalData.water
  c.fill(lakePath, 'evenodd')
  physicalTexture.needsUpdate = true
}
function onMapLand(x, y) {
  return (
    physicalInk.isPointInPath(shorePath, x * dpr, y * dpr, 'evenodd') &&
    !physicalInk.isPointInPath(lakePath, x * dpr, y * dpr, 'evenodd')
  )
}
function regionPaths(records) {
  const cached = framePaths.get(records)
  const entries = []
  for (const [
    name,
    precision,
    point,
    parts,
    alpha = 1,
    primary = true,
    successor,
    fraction,
  ] of records) {
    const base = zoneColor(name)
    const style = appearance(name, shown, base)
    const color = successor ? mixColor(base, zoneColor(successor), fraction) : style.color
    const displayName = successor && fraction >= 0.5 ? successor : style.label
    const rings = cached
      ? null
      : projectRings({
          type: 'MultiPolygon',
          coordinates: parts.flat().map(sphericalRing).filter(Boolean),
        })
    const culture =
      /hunter|gather|tribe|forest|paleo|mesolithic|neolithic|australian|pastoral|taiga|shellfish|finn[o]|pampas|plain bison|cereal farmers/i.test(
        name,
      )
    const major = polityKey(name) === 'Rome' || /Roman Empire|Parthian Empire|^Han$/.test(name)
    entries.push({ name, displayName, point, rings, color, culture, major, precision, alpha, primary })
  }
  if (cached) {
    entries.forEach((entry, i) => (entry.path = cached[i]))
    return entries
  }
  if (dryLand) joinGaps(entries, dryLand, joinLimit)
  for (const entry of entries) {
    entry.path = ringPath(entry.rings)
    delete entry.rings
    delete entry.shape
  }
  framePaths.set(
    records,
    entries.map((entry) => entry.path),
  )
  return entries
}
function drawTerritories() {
  const c = politicalInk
  c.resetTransform()
  c.clearRect(0, 0, political.width, political.height)
  const { frames, selected, outline } = transitionPlan(shown)
  // Composite completed fills, not individual translucent polygons. This
  // keeps unchanged areas at constant opacity and avoids doubled strokes.
  for (const { date, weight } of frames) {
    const entries = regionPaths(date === null ? interpolateRegions(shown) : snapshotAt(date))
    if (date === selected) regions = entries
    stage.setTransform(dpr, 0, 0, dpr, 0, 0)
    stage.clearRect(0, 0, innerWidth + 1, innerHeight + 1)
    for (const a of entries) {
      stage.globalAlpha = a.alpha * (a.culture ? 0.12 : a.major ? 0.78 : 0.58)
      stage.fillStyle = a.color
      stage.fill(a.path, 'evenodd')
    }
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha = weight
    c.drawImage(staging, 0, 0)
  }
  c.globalCompositeOperation = 'source-over'
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.lineJoin = 'round'
  c.lineWidth = 1.15
  for (const a of regions) {
    if (a.culture) continue
    c.globalAlpha = outline * a.alpha * (a.precision < 3 ? 0.56 : 0.78)
    c.strokeStyle = layers.satellite ? a.color : mixColor(a.color, '#302938', 0.55)
    c.stroke(a.path)
  }
  c.globalAlpha = 1
  c.globalCompositeOperation = 'destination-in'
  c.fill(shorePath, 'evenodd')
  c.globalCompositeOperation = 'destination-out'
  c.fill(lakePath, 'evenodd')
  c.globalCompositeOperation = 'source-over'
  politicalTexture.needsUpdate = true
}
