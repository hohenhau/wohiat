// Match related polygons by name and shared land. Keep holes with their own exterior.
function describe(ring) {
  let x = Infinity,
    y = Infinity,
    X = -Infinity,
    Y = -Infinity,
    length = 0,
    area = 0
  const distances = [0]
  ring.forEach(([u, v], i) => {
    const [a, b] = ring[(i + 1) % ring.length]
    x = Math.min(x, u)
    y = Math.min(y, v)
    X = Math.max(X, u)
    Y = Math.max(Y, v)
    length += Math.hypot(a - u, b - v)
    distances.push(length)
    area += u * b - v * a
  })
  return {
    ring,
    bounds: [x, y, X, Y],
    distances,
    length,
    area,
    x: (x + X) / 2,
    y: (y + Y) / 2,
    size: Math.hypot(X - x, Y - y),
  }
}
// Ignore vertex order, re-sampling, and movement below source simplification precision.
function sameFootprint(a, b) {
  const tolerance = Math.min(0.11, Math.min(a.size, b.size) * 0.015)
  if (
    Math.abs(a.x - b.x) > tolerance ||
    Math.abs(a.y - b.y) > tolerance ||
    Math.abs(Math.abs(a.area) - Math.abs(b.area)) > Math.max(Math.abs(a.area), Math.abs(b.area)) * 0.015
  )
    return false
  function follows(points, ring) {
    return points.every(([x, y]) =>
      ring.some(([u, v], i) => {
        const [endX, endY] = ring[(i + 1) % ring.length],
          dx = endX - u,
          dy = endY - v
        const t = Math.max(0, Math.min(1, ((x - u) * dx + (y - v) * dy) / (dx * dx + dy * dy || 1)))
        return (x - u - dx * t) ** 2 + (y - v - dy * t) ** 2 <= tolerance * tolerance
      }),
    )
  }
  return follows(a.ring, b.ring) && follows(b.ring, a.ring)
}
// Signed distances keep the intersection inside and the exterior outside for
// the entire transition. Work on a local grid, cached per snapshot pair.
function distanceField(rings, x0, y0, scale, w, h) {
  const mask = new Uint8Array(w * h),
    rows = Array.from({ length: h }, () => [])
  for (const ring of rings)
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length]
      const y1 = (a[1] - y0) * scale,
        y2 = (b[1] - y0) * scale
      for (let y = Math.ceil(Math.min(y1, y2)); y < Math.max(y1, y2); y++)
        rows[y].push((a[0] - x0 + ((b[0] - a[0]) * (y - y1)) / (y2 - y1)) * scale)
    }
  rows.forEach((xs, y) => {
    xs.sort((a, b) => a - b)
    for (let i = 1; i < xs.length; i += 2)
      mask.fill(1, y * w + Math.ceil(xs[i - 1]), y * w + Math.ceil(xs[i]))
  })
  const d = new Float32Array(w * h).fill(w + h)
  for (let i = w + 1; i < d.length - w - 1; i++) {
    if (
      mask[i] !== mask[i - 1] ||
      mask[i] !== mask[i + 1] ||
      mask[i] !== mask[i - w] ||
      mask[i] !== mask[i + w]
    )
      d[i] = 0.5
    else
      d[i] = Math.min(d[i - 1] + 1, d[i - w] + 1, d[i - w - 1] + Math.SQRT2, d[i - w + 1] + Math.SQRT2)
  }
  for (let i = d.length - w - 2; i > w; i--)
    d[i] = Math.min(
      d[i],
      d[i + 1] + 1,
      d[i + w] + 1,
      d[i + w - 1] + Math.SQRT2,
      d[i + w + 1] + Math.SQRT2,
    )
  for (let i = 0; i < d.length; i++) if (!mask[i]) d[i] = -d[i]
  return d
}
function fieldTween(a, b) {
  const start = [a.ring, ...a.holes],
    end = [b.ring, ...b.holes]
  if (!a.holes.length && !b.holes.length && sameFootprint(a, b)) return () => start
  const left = Math.min(a.bounds[0], b.bounds[0]),
    bottom = Math.min(a.bounds[1], b.bounds[1])
  const width = Math.max(a.bounds[2], b.bounds[2]) - left,
    height = Math.max(a.bounds[3], b.bounds[3]) - bottom
  const scale = Math.min(1000 / Math.max(width, height), Math.max(9, 40 / Math.max(width, height)))
  const x0 = left - 3 / scale,
    y0 = bottom - 3 / scale,
    w = Math.ceil(width * scale) + 7,
    h = Math.ceil(height * scale) + 7
  const f = distanceField(start, x0, y0, scale, w, h),
    g = distanceField(end, x0, y0, scale, w, h)
  const values = new Float32Array(w * h)
  // Only cells touching a moving or existing frontier need contour extraction.
  const cells = []
  for (let i = 0; i < f.length - w - 1; i++) {
    if (i % w === w - 1) continue
    if (f[i] > 0 !== g[i] > 0 || Math.abs(f[i]) < 2 || Math.abs(g[i]) < 2) cells.push(i)
  }
  return (t) => {
    if (t <= 0) return start
    if (t >= 1) return end
    for (let i = 0; i < f.length; i++) values[i] = f[i] * (1 - t) + g[i] * t
    const links = new Map()
    function link(a, b) {
      for (const [x, y] of [
        [a, b],
        [b, a],
      ]) {
        if (!links.has(x)) links.set(x, [])
        links.get(x).push(y)
      }
    }
    // Marching squares. Identify each crossing by its shared grid edge.
    for (const i of cells) {
      const a = values[i] > 0,
        b = values[i + 1] > 0,
        c = values[i + w + 1] > 0,
        d = values[i + w] > 0
      if (a === b && b === c && c === d) continue
      const edges = []
      if (a !== b) edges.push(2 * i)
      if (b !== c) edges.push(2 * i + 3)
      if (c !== d) edges.push(2 * (i + w))
      if (d !== a) edges.push(2 * i + 1)
      if (edges.length === 4) {
        if (a) edges.push(edges.shift())
        link(edges[2], edges[3])
      }
      link(edges[0], edges[1])
    }
    const rings = []
    for (const root of links.keys()) {
      const ring = []
      let edge = root
      while (links.has(edge)) {
        const i = edge >> 1,
          vertical = edge % 2,
          j = i + (vertical ? w : 1)
        const p = values[i] / (values[i] - values[j])
        ring.push([
          x0 + ((i % w) + (vertical ? 0 : p)) / scale,
          y0 + (Math.floor(i / w) + (vertical ? p : 0)) / scale,
        ])
        const neighbors = links.get(edge)
        links.delete(edge)
        edge = links.has(neighbors[0]) ? neighbors[0] : neighbors[1]
      }
      if (ring.length >= 3) rings.push(ring)
    }
    return rings
  }
}
function containsPoint(ring, x, y) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [u, v] = ring[i],
      [a, b] = ring[j]
    if (v > y !== b > y && x < u + ((a - u) * (y - v)) / (b - v)) inside = !inside
  }
  return inside
}
// Fail closed: islands and disconnected holdings fade at their original coordinates.
// Test the intersection rather than bounding-box centers, which can fall offshore.
function sharedGround(a, b) {
  const left = Math.max(a.bounds[0], b.bounds[0]),
    right = Math.min(a.bounds[2], b.bounds[2])
  const bottom = Math.max(a.bounds[1], b.bounds[1]),
    top = Math.min(a.bounds[3], b.bounds[3])
  if (left >= right || bottom >= top) return false
  if (sameFootprint(a, b)) return true
  for (let j = 0; j < 11; j++)
    for (let i = 0; i < 11; i++) {
      const x = left + ((i + 0.5) * (right - left)) / 11,
        y = bottom + ((j + 0.5) * (top - bottom)) / 11
      if (containsPoint(a.ring, x, y) && containsPoint(b.ring, x, y) && isLand(x, y)) return true
    }
  return false
}
function pairRings(from, to, holes = new Map()) {
  const component = (ring) => ({ ...describe(ring), holes: holes.get(ring) ?? [] })
  const leaving = []
  const remaining = to.map(component)
  const pairs = from
    .map(component)
    .sort((a, b) => b.size - a.size)
    .map((a) => {
      let best = Infinity,
        index = -1
      remaining.forEach((b, i) => {
        const distance = Math.hypot(a.x - b.x, a.y - b.y)
        const score = distance + Math.abs(a.size - b.size) * 0.6
        if (distance < 0.65 * Math.max(a.size, b.size) && score < best && sharedGround(a, b)) {
          index = i
          best = score
        }
      })
      if (index < 0) {
        leaving.push(a.ring, ...a.holes)
        return null
      }
      return fieldTween(a, remaining.splice(index, 1)[0])
    })
  return {
    matched: pairs.filter(Boolean),
    leaving,
    entering: remaining.flatMap((b) => [b.ring, ...b.holes]),
  }
}
let morphKey = '',
  morphs = [],
  shown = 100,
  frame
function adjacent(v) {
  const j = years.findIndex((t) => t >= v)
  if (j < 0) return [years.at(-1), years.at(-1)]
  return [j === 0 || years[j] === v ? years[j] : years[j - 1], years[j]]
}
// Long gaps have no evidence for year-by-year frontier movement.
function transitionPlan(v) {
  const [a, b] = adjacent(v)
  if (a === b || b - a < 20) return { frames: [{ date: null, weight: 1 }], selected: null, outline: 1 }
  const t = territorialFraction('Rome', a, b, v)
  const weight = t * t * (3 - 2 * t)
  return {
    frames: [
      { date: a, weight: 1 - weight },
      { date: b, weight },
    ],
    selected: weight <= 0.5 ? a : b,
    outline: 0.25 + 0.75 * Math.abs(2 * weight - 1),
  }
}
function boundaryCaption() {
  const [a, b] = adjacent(year)
  if (a === b) return 'Boundary map · ' + format(a)
  const { selected } = transitionPlan(year)
  return (selected === null ? 'Interpolated' : 'Color blend') + ' · ' + format(a) + ' – ' + format(b)
}
// A political change has its own date, independent of geometry snapshots.
// A source label can change without a constitutional change.
function polityKey(name) {
  if (name === 'Russian Empire' || name === 'USSR') return 'Imperial and Soviet Russia'
  return ['Rome', 'Roman Republic', 'Roman Empire'].includes(name) ? 'Rome' : name
}
const politicalChanges = [
  { zone: 'Rome', start: -27, end: 300, label: 'Roman Empire', color: '#ff785e' },
  { zone: 'Germany', start: 1933, end: 1945, label: 'Nazi Germany', color: '#b95960' },
  { zone: 'East Prussia', start: 1933, end: 1945, label: 'East Prussia', color: '#b95960' },
]
function appearance(zone, v, base) {
  const key = polityKey(zone)
  if (key === 'Imperial and Soviet Russia') {
    const label = v < 1917 ? 'Russian Empire' : v < 1918 ? 'Russia' : v < 1922 ? 'Soviet Russia' : 'USSR'
    const t = Math.max(0, Math.min(1, (v - 1916) / 2))
    return { label, color: mixColor('#779c80', '#c95857', t * t * (3 - 2 * t)) }
  }
  if (key === 'Rome') {
    zone = 'Rome'
    base = '#ad93df'
  }
  const ordinaryLabel = key === 'Rome' ? 'Roman Republic' : zone
  const era = politicalChanges.find((e) => e.zone === zone && v > e.start - 1 && v < e.end)
  if (!era) return { label: ordinaryLabel, color: base }
  return {
    label: v >= era.start ? era.label : ordinaryLabel,
    color: mixColor(base, era.color, Math.min(1, v - era.start + 1)),
  }
}
function mixColor(a, b, t) {
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
// Keep Central European geometry fixed until the 1938 territorial changes.
// The next available German occupation map is dated 1945.
function territorialFraction(name, a, b, v) {
  // Reserve the 28–27 BCE step for the political transition alone.
  if (polityKey(name) === 'Rome' && a === -100 && b === -1) {
    return (v - a - Math.min(1, Math.max(0, v + 28))) / (b - a - 1)
  }
  if (
    a === 1930 &&
    b === 1938 &&
    ['Germany', 'Austria', 'East Prussia', 'Czechoslovakia'].includes(name)
  )
    return Math.max(0, v - 1937)
  if (a === 1938 && b === 1945 && /^(Germany( |$)|Austria$)/.test(name)) return Math.max(0, v - 1944)
  return (v - a) / (b - a)
}
function interpolateRegions(v) {
  const [a, b] = adjacent(v)
  if (a === b) return snapshotAt(a)
  if (morphKey !== a + '/' + b) {
    morphKey = a + '/' + b
    const names = new Map(),
      holes = new Map()
    for (const date of [a, b])
      for (const entry of snapshotAt(date)) {
        const [name, , , parts] = entry
        const key = polityKey(name)
        if (!names.has(key)) names.set(key, { entry, from: [], to: [] })
        for (const [outer, ...inner] of parts) {
          if (!outer) continue
          holes.set(outer, inner)
          names.get(key)[date === a ? 'from' : 'to'].push(outer)
        }
      }
    // A one-to-one rename with the same footprint needs one fill, not two overlapping fades.
    const incoming = [...names.values()].filter((z) => !z.from.length)
    for (const old of names.values()) {
      if (old.to.length) continue
      const candidates = incoming.filter(
        (next) =>
          names.has(polityKey(next.entry[0])) &&
          next.to.length === old.from.length &&
          old.from.every((ring, i) => sameFootprint(describe(ring), describe(next.to[i]))),
      )
      if (candidates.length !== 1) continue
      const next = candidates[0]
      old.to = old.from
      old.successor = next.entry[0]
      names.delete(polityKey(old.successor))
    }
    morphs = Array.from(names.values(), ({ entry, from, to, successor }) => ({
      successor,
      original: from.flatMap((r) => [r, ...holes.get(r)]),
      entry,
      ...pairRings(from, to, holes),
    }))
  }
  return morphs.flatMap(({ entry, matched, entering, leaving, successor, original }) => {
    const t = territorialFraction(entry[0], a, b, v)
    if (t === 0) return original.length ? [[...entry.slice(0, 3), [original], 1, true]] : []

    const groups = []
    const add = (rings, alpha) => {
      if (rings.length)
        groups.push([...entry.slice(0, 3), [rings], alpha, groups.length === 0, successor, t])
    }
    add(
      matched.flatMap((f) => f(t)),
      1,
    )
    add(leaving, 1 - t)
    add(entering, t)
    return groups
  })
}
function animateBorders(target, animated) {
  cancelAnimationFrame(frame)
  if (
    !animated ||
    mode !== 'human' ||
    !layers.borders ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    shown = target
    return
  }
  const start = performance.now(),
    from = shown
  function update(now) {
    const t = clamp((now - start) / (timer ? 210 / speed : 420), 0, 1)
    shown = t === 1 ? target : from + (target - from) * (timer ? t : t * t * (3 - 2 * t))
    draw()
    if (t < 1) frame = requestAnimationFrame(update)
  }
  frame = requestAnimationFrame(update)
}

// Resolve the sovereign's palette without changing the colony's name,
// geometry or click target. Each snapshot in a colour blend has its own ties.
const powerColors = new Map(
  Object.entries({
    'United Kingdom': '#d87582',
    'England and Ireland': '#d87582',
    France: '#638dcc',
    'German Empire': '#827497',
    Germany: '#827497',
    Belgium: '#e6bb54',
    Portugal: '#539d80',
    Spain: '#db9147',
    Netherlands: '#dd7946',
    Italy: '#8dbb66',
    'United States': '#51999f',
    'Empire of Japan': '#c95a59',
    Denmark: '#95527b',
  }),
)
function mapColor(name, v, date) {
  const colorAt = (year) => {
    const owner = affiliations[year]?.[name] ?? name
    const key =
      owner === 'Dutch Republic'
        ? 'Netherlands'
        : owner === 'United States of America'
          ? 'United States'
          : owner
    return appearance(key, v, powerColors.get(key) ?? zoneColor(key)).color
  }
  if (date != null) return colorAt(date)
  const [a, b] = adjacent(v)
  if (a === b) return colorAt(a)
  const first = boundaries[a].some((row) => row[0] === name)
  const last = boundaries[b].some((row) => row[0] === name)
  if (!first || !last) return colorAt(first ? a : b)
  const left = colorAt(a),
    right = colorAt(b)
  return left === right ? left : mixColor(left, right, territorialFraction(name, a, b, v))
}
