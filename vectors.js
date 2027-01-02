// SVG coordinates are equirectangular. Reproject the actual rings whenever
// the camera changes, so one display pixel stays one pixel at any zoom.
const physical = document.createElement('canvas')
const physicalInk = physical.getContext('2d')
const physicalTexture = screenTexture(physical)
const political = document.createElement('canvas')
const politicalInk = political.getContext('2d')
const politicalTexture = screenTexture(political)
const approximate = document.createElement('canvas')
const haze = approximate.getContext('2d')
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
  const svg = new DOMParser().parseFromString(atlasData.geography.svg, 'image/svg+xml')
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
let dryLand, joinLimit, framePaths, projectedLand
let navigating = false,
  terrainVisible
// Simplify only the moving preview. Retain all original source vertices
// for the final orthographic projection and hit testing.
const previews = new WeakMap()
function motionGeometry(shape) {
  if (!navigating || (shape === physicalData.shore && joinLimit >= 8)) return shape
  if (!previews.has(shape)) {
    const coordinates = []
    for (const [ring] of shape.coordinates) {
      if (shape === physicalData.shore && ring.length < 60) {
        coordinates.push([ring])
        continue
      }
      const result = [ring[0]]
      for (const pt of ring.slice(1, -1)) {
        const last = result.at(-1)
        if (Math.abs(last[0] - pt[0]) + Math.abs(last[1] - pt[1]) > 0.16) result.push(pt)
      }
      if (result.length >= 3) coordinates.push([[...result, result[0]]])
    }
    previews.set(shape, { type: 'MultiPolygon', coordinates })
  }
  return previews.get(shape)
}
let viewKey = '',
  shorePath,
  lakePath
function projectAtlas() {
  const key = [lon, lat, r, cx, cy, dpr, canvas.width, canvas.height, navigating].join('/')
  if (key === viewKey) {
    if (terrainVisible !== layers.terrain) paintPhysical()
    return
  }
  viewKey = key
  // Three allocates immutable WebGL storage for each canvas size.
  if (physical.width !== canvas.width || physical.height !== canvas.height) {
    physicalTexture.dispose()
    politicalTexture.dispose()
    politicalTexture.needsUpdate = true
  }
  for (const surface of [physical, political, staging, approximate]) {
    if (surface.width !== canvas.width || surface.height !== canvas.height) {
      surface.width = canvas.width
      surface.height = canvas.height
    }
  }
  joinLimit = ((r * Math.PI) / 180) * 0.22
  const pad = Math.max(joinLimit >= 4 ? 160 : 12, joinLimit * 2)
  projection
    .translate([cx, cy])
    .scale(r)
    .rotate([-lon, -lat])
    .clipExtent([
      [-pad, -pad],
      [innerWidth + pad, innerHeight + pad],
    ])
  framePaths = new WeakMap()
  islandViews.clear()
  dryLand = null
  const previous = panGeometry(physicalData)
  const shore = previous ? reproject(previous[0]) : projectRings(motionGeometry(physicalData.shore))
  const lakes = previous ? reproject(previous[1]) : projectRings(motionGeometry(physicalData.lakes))
  if (!previous && joinLimit >= 4) rememberView(physicalData, [shore, lakes])
  shorePath = ringPath(shore)
  lakePath = ringPath(lakes)
  projectedLand = { shore, lakes }
  paintPhysical()
}
function visibleLand() {
  if (!dryLand && joinLimit >= 4) {
    const { shore, lakes } = projectedLand
    const working = ClipperLib.Clipper.CleanPolygons(shore, units * (navigating ? 0.6 : 0.12))
    dryLand = combine(working, lakes, 'Difference', true)
  }
  return dryLand
}
function paintPhysical() {
  terrainVisible = layers.terrain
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
      c.fill(projectedPath(motionGeometry(layer.shape)), 'evenodd')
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
const politicalShapes = new WeakMap()
function politicalGeometry(parts) {
  if (!politicalShapes.has(parts))
    politicalShapes.set(parts, {
      type: 'MultiPolygon',
      coordinates: parts.flat().map(sphericalRing).filter(Boolean),
    })
  return politicalShapes.get(parts)
}
const regionGrids = new WeakMap()
function visibleRecords(records) {
  const bounds = viewBounds(
    lon,
    lat,
    r,
    cx,
    Math.max(cy, innerHeight - cy),
    Math.max(160, joinLimit * 2),
  )
  if (!bounds) return null
  if (!regionGrids.has(records)) {
    regionGrids.set(
      records,
      new RegionGrid(records, (record) => d3.geoBounds(politicalGeometry(record.parts))),
    )
  }
  return regionGrids.get(records).query(bounds)
}
// Retain the joined geometry in geographic coordinates with a 160px gutter.
// Only reuse it while the whole viewport stays inside that footprint and
// well away from the globe limb. Always refresh on release or scale change.
const joinedViews = new WeakMap()
function panGeometry(records) {
  const view = joinedViews.get(records)
  if (!navigating || !view || view.r !== r || view.w !== innerWidth || view.h !== innerHeight) return
  const movement = Math.abs(lat - view.lat) + Math.abs(((lon - view.lon + 540) % 360) - 180)
  if (((movement * Math.PI) / 180) * r > 112) return
  return view.polygons
}
function reproject(rings) {
  return rings.map((ring) =>
    ring.map((point) => {
      const [x, y] = projection(point)
      return { X: Math.round(x * units), Y: Math.round(y * units) }
    }),
  )
}
function rememberView(records, groups) {
  if (Math.hypot(cx + 160, Math.max(cy, innerHeight - cy) + 160) >= r * 0.9) return
  const polygons = groups.map((rings) =>
    rings.map((ring) => ring.map((p) => projection.invert([p.X / units, p.Y / units]))),
  )
  joinedViews.set(records, { lon, lat, r, w: innerWidth, h: innerHeight, polygons })
}
function regionPaths(records, date) {
  const cached = framePaths.get(records)
  const joined = !cached && panGeometry(records)
  const entries = []
  const visible = cached || joined ? null : visibleRecords(records)
  for (const record of records) {
    const { name, precision, point, parts, independent } = record
    const { color, displayName, colonyOf } = territoryStyle(name, shown, date)
    const rings = cached
      ? null
      : joined
        ? reproject(joined[entries.length])
        : visible && !visible.has(record)
          ? []
          : projectRings(politicalGeometry(parts))
    const culture =
      /hunter|gather|tribe|forest|paleo|mesolithic|neolithic|australian|pastoral|taiga|shellfish|finn[o]|pampas|plain bison|cereal farmers/i.test(
        name,
      )
    const major = polityKey(name) === 'Rome' || /Roman Empire|Parthian Empire|^Han$/.test(name)
    entries.push({
      name,
      displayName,
      colonyOf,
      date,
      point,
      rings,
      color,
      culture,
      major,
      precision,
      independent,
      disputed: record.disputed,
      evidence: record.evidence,
      alpha: 1,
      primary: true,
    })
  }
  if (cached) {
    entries.forEach((entry, i) => (entry.path = cached[i]))
    return entries
  }
  if (!joined && visibleLand()) {
    const dense = navigating || joinLimit < 5 || dryLand.reduce((n, r) => n + r.length, 0) > 5000
    const coastLimit = date >= 1878 ? joinLimit * 2.35 : dense ? joinLimit : 0
    joinGaps(entries, dryLand, joinLimit, coastLimit)
    rememberView(
      records,
      entries.map((entry) => entry.rings),
    )
  }
  const bends = !navigating && joinLimit >= 2 ? sharedBends(entries, (r * Math.PI) / 180) : null
  // The river is already a spline. Don't round its bends a second time.
  if (bends?.size) {
    for (const record of records) {
      if (!record.riverPoints || (visible && !visible.has(record))) continue
      for (const point of record.riverPoints) {
        const [x, y] = projection(point)
        bends.delete(Math.round(x * units) + ',' + Math.round(y * units))
      }
    }
  }
  for (const entry of entries) {
    entry.path = ringPath(entry.rings, entry.culture || entry.independent ? null : bends)
    delete entry.rings
    delete entry.shape
  }
  framePaths.set(
    records,
    entries.map((entry) => entry.path),
  )
  return entries
}
// Blur the combined premultiplied colours so neighbouring areas blend
// without a transparent seam. The final shoreline clip remains sharp.
let blurBuffer
function featherFill(precision) {
  const sigma =
    dpr *
    (precision === 'homeland'
      ? clamp(r * 0.009, 4, 18)
      : clamp(r * 0.0025, 1.6, 10) * (precision === 1 ? 1 : 0.5))
  stage.save()
  stage.resetTransform()
  stage.globalAlpha = 1
  if ('filter' in stage) {
    stage.filter = 'blur(' + sigma + 'px)'
    stage.drawImage(approximate, 0, 0)
  } else {
    // Separable box filter for browsers without Canvas filter support.
    blurBuffer ??= document.createElement('canvas')
    if (blurBuffer.width !== staging.width || blurBuffer.height !== staging.height) {
      blurBuffer.width = staging.width
      blurBuffer.height = staging.height
    }
    const passes = [
      [blurBuffer.getContext('2d'), approximate, 1, 0],
      [haze, blurBuffer, 0, 1],
    ]
    for (const [ctx, source, x, y] of passes) {
      ctx.save()
      ctx.resetTransform()
      ctx.clearRect(0, 0, source.width, source.height)
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 1 / 13
      for (let i = -6; i <= 6; i++) ctx.drawImage(source, i * x * sigma * 0.25, i * y * sigma * 0.25)
      ctx.restore()
    }
    stage.drawImage(approximate, 0, 0)
  }
  stage.restore()
}
function territoryOpacity(a) {
  return a.alpha * (a.culture ? 0.12 : a.major ? 0.83 : 0.65)
}
function drawTerritories() {
  const c = politicalInk
  c.resetTransform()
  c.clearRect(0, 0, political.width, political.height)
  const { frames, selected, outline } = transitionPlan(shown)
  // Composite completed fills, not individual translucent polygons. This
  // keeps unchanged areas at constant opacity and avoids doubled strokes.
  patterns.active = false
  for (const { date, weight } of frames) {
    const entries = regionPaths(atlasData.territories.snapshot(date), date)
    const islands = islandAreas(date, entries)
    if (date === selected) {
      regions = entries
      islandHits = islands
    }
    stage.setTransform(dpr, 0, 0, dpr, 0, 0)
    stage.clearRect(0, 0, innerWidth + 1, innerHeight + 1)
    for (const precision of [1, 'homeland', 2, 3]) {
      const group = entries.filter(
        (a) => (a.evidence?.homeland ? 'homeland' : a.precision) === precision,
      )
      if (!group.length) continue
      const ink = precision === 3 ? stage : haze
      if (ink === haze) {
        haze.setTransform(dpr, 0, 0, dpr, 0, 0)
        haze.clearRect(0, 0, innerWidth + 1, innerHeight + 1)
      }
      for (const a of group) {
        ink.globalAlpha = territoryOpacity(a)
        ink.fillStyle = a.color
        ink.fill(a.path, 'evenodd')
      }
      if (ink === haze) featherFill(precision)
    }
    paintIslands(islands)
    maskColonies(entries, islands, weight)
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha = weight
    c.drawImage(staging, 0, 0)
  }
  c.globalCompositeOperation = 'source-over'
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.save()
  // Suppress simplified inland outlines on a whole affiliated island.
  let outside
  if (islandHits.length) {
    outside = new Path2D()
    outside.rect(0, 0, innerWidth, innerHeight)
    for (const a of islandHits) outside.addPath(a.path)
    c.clip(outside, 'evenodd')
  }
  c.lineJoin = 'round'
  c.lineWidth = 1.15
  for (const a of regions) {
    if (a.culture || a.precision < 3) continue
    c.setLineDash(a.disputed ? [4, 3] : [])
    c.globalAlpha = outline * a.alpha * 0.78
    c.strokeStyle = layers.satellite ? a.color : mixColor(a.color, '#302938', 0.55)
    c.stroke(a.path)
  }
  c.restore()
  renderControl(c, shown)
  c.globalAlpha = 1
  c.globalCompositeOperation = 'destination-in'
  c.fill(shorePath, 'evenodd')
  c.globalCompositeOperation = 'destination-out'
  c.fill(lakePath, 'evenodd')
  c.globalCompositeOperation = 'source-over'
  politicalTexture.needsUpdate = true
  if (patterns.active) {
    clearBorderHatching(outside)
    patterns.texture.needsUpdate = true
  }
}

// Only coverage lives in screen space. The shader draws the stripes in
// geographic coordinates. Allocate one CSS pixel per mask sample, even on
// high-DPI screens, and skip clearing/uploading on maps without patterns.
const patterns = {
  canvas: document.createElement('canvas'),
  active: false,
}
patterns.texture = screenTexture(patterns.canvas)
function patternMask() {
  const { canvas, texture } = patterns
  const ink = canvas.getContext('2d')
  if (!patterns.active) {
    if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
      texture.dispose()
      canvas.width = innerWidth
      canvas.height = innerHeight
    }
    ink.fillStyle = '#000'
    ink.fillRect(0, 0, innerWidth, innerHeight)
    patterns.active = true
  }
  return ink
}

function maskColonies(entries, islands, weight) {
  if (!entries.some((a) => a.colonyOf) && !islands.some((a) => a.colonyOf)) return
  const mask = patternMask()
  mask.save()
  mask.globalCompositeOperation = 'lighter'
  mask.globalAlpha = weight
  mask.fillStyle = '#f00'
  // Whole-island fills supersede partial mainland coverage.
  if (islands.length) {
    const mainland = new Path2D()
    mainland.rect(0, 0, innerWidth, innerHeight)
    for (const island of islands) mainland.addPath(island.path)
    mask.save()
    mask.clip(mainland, 'evenodd')
  }
  for (const area of entries) if (area.colonyOf) mask.fill(area.path, 'evenodd')
  if (islands.length) mask.restore()
  for (const island of islands) if (island.colonyOf) mask.fill(island.path, 'evenodd')
  mask.restore()
}

// Hatching is applied by the globe shader after the map has been drawn.
// Knock out both mask channels along the exact paths used for the outlines.
function clearBorderHatching(outside) {
  const mask = patternMask()
  mask.save()
  mask.strokeStyle = '#000'
  mask.lineWidth = 3
  mask.lineJoin = 'round'
  mask.save()
  if (outside) mask.clip(outside, 'evenodd')
  for (const area of regions) if (!area.culture && area.precision === 3) mask.stroke(area.path)
  mask.restore()
  for (const area of controlHits) mask.stroke(area.path)
  mask.lineWidth = 2
  mask.stroke(shorePath)
  mask.stroke(lakePath)
  mask.restore()
}
