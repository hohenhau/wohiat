// Lines are keyed by opening year. Subsequent rebuilding and temporary
// closures are not modelled. Suez and Panama use Natural Earth centre lines.
const canals = Object.entries({
  ...shipCanals,
  'Erie Canal': [
    1825,
    [-76.15, 43.04],
    [
      [
        [-78.88, 42.89],
        [-78.88, 43.03],
        [-78.69, 43.17],
        [-78.19, 43.22],
        [-77.61, 43.15],
        [-76.82, 43.07],
        [-76.15, 43.04],
        [-75.23, 43.1],
        [-74.5, 42.9],
        [-73.94, 42.82],
        [-73.75, 42.65],
      ],
    ],
  ],
  'Kiel Canal': [
    1895,
    [9.66, 54.29],
    [
      [
        [9.13, 53.89],
        [9.21, 53.93],
        [9.27, 54.01],
        [9.34, 54.12],
        [9.45, 54.19],
        [9.64, 54.29],
        [9.76, 54.31],
        [9.93, 54.33],
        [10.02, 54.37],
        [10.15, 54.37],
      ],
    ],
  ],
  'Corinth Canal': [
    1893,
    [22.987, 37.934],
    [
      [
        [22.959, 37.953],
        [22.986, 37.935],
        [23.009, 37.918],
      ],
    ],
  ],
}).map(([name, [opened, point, coordinates]]) => ({
  name,
  opened,
  point,
  geometry: { type: 'MultiLineString', coordinates },
}))
function canalsAt(date) {
  return canals.filter((c) => date >= c.opened)
}
function urbanGeometry() {
  const bytes = atob(urbanData)
  let cursor = 0
  const word = () => bytes.charCodeAt(cursor++) + 256 * bytes.charCodeAt(cursor++)
  const coordinates = []
  while (cursor < bytes.length) {
    const ring = []
    for (let n = word(); n; n--) ring.push([word() / 180 - 180, 90 - word() / 180])
    const polygon = sphericalRing(ring)
    if (polygon) coordinates.push(polygon)
  }
  return { type: 'MultiPolygon', coordinates }
}
let metroShape, infrastructureKey
function drawInfrastructure() {
  const surface = document.querySelector('#infrastructure')
  const visible = mode === 'human' && (layers.metro || layers.canals)
  surface.style.display = visible ? '' : 'none'
  if (!visible) return
  const active = layers.canals ? canalsAt(year) : []
  const key = [viewKey, layers.metro, active.length].join('/')
  if (key === infrastructureKey) return
  infrastructureKey = key
  if (surface.width !== canvas.width || surface.height !== canvas.height) {
    surface.width = canvas.width
    surface.height = canvas.height
  }
  const ink = surface.getContext('2d')
  ink.setTransform(dpr, 0, 0, dpr, 0, 0)
  ink.clearRect(0, 0, innerWidth + 1, innerHeight + 1)
  if (layers.metro) {
    metroShape ??= urbanGeometry()
    ink.save()
    clipSurface(ink, 'land')
    ink.fillStyle = 'rgba(78,83,91,.76)'
    ink.fill(projectedPath(metroShape), 'evenodd')
    ink.restore()
  }
  ink.lineCap = ink.lineJoin = 'round'
  for (const canal of active) {
    const path = projectedPath(canal.geometry)
    ink.strokeStyle = '#e4f5ffb0'
    ink.lineWidth = 4
    ink.stroke(path)
    ink.strokeStyle = '#0073ce'
    ink.lineWidth = 2.3
    ink.stroke(path)
  }
}
