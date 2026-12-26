// Match nearby components by name and extent. Resample both perimeters by
// arc length and align direction and cyclic offset before blending vertices.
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
function samples(shape, count) {
  const { ring, length, distances } = shape
  let j = 0
  return Array.from({ length: count }, (_, i) => {
    const d = (length * i) / count
    while (j < ring.length - 1 && distances[j + 1] < d) j++
    const t = (d - distances[j]) / (distances[j + 1] - distances[j] || 1)
    const a = ring[j],
      b = ring[(j + 1) % ring.length]
    return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]
  })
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
function tween(a, b) {
  if (sameFootprint(a, b)) return () => a.ring
  const n = Math.min(1600, Math.max(20, a.ring.length, b.ring.length) * 2)
  const p = samples(a, n),
    q = samples(b, n)
  if (a.area * b.area < 0) q.reverse()
  let best = Infinity,
    offset = 0
  for (let k = 0; k < n; k++) {
    let cost = 0
    for (let i = 0; i < n; i += Math.ceil(n / 40)) {
      const v = q[(i + k) % n]
      cost += (v[0] - p[i][0]) ** 2 + (v[1] - p[i][1]) ** 2
      if (cost > best) break
    }
    if (cost < best) {
      best = cost
      offset = k
    }
  }
  return (t) =>
    p.map(([x, y], i) => {
      const v = q[(i + offset) % n]
      return [x + (v[0] - x) * t, y + (v[1] - y) * t]
    })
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
function pairRings(from, to) {
  const leaving = []
  const remaining = to.map(describe)
  const pairs = from
    .map(describe)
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
        leaving.push(a.ring)
        return null
      }
      return tween(a, remaining.splice(index, 1)[0])
    })
  return { matched: pairs.filter(Boolean), leaving, entering: remaining.map((b) => b.ring) }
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
function boundaryCaption() {
  const [a, b] = adjacent(year)
  return a === b ? 'Boundary map · ' + format(a) : 'Interpolated · ' + format(a) + ' – ' + format(b)
}
// A political change has its own date, independent of geometry snapshots.
// A source label can change without a constitutional change.
function polityKey(name) {
  return ['Rome', 'Roman Republic', 'Roman Empire'].includes(name) ? 'Rome' : name
}
const politicalChanges = [
  { zone: 'Rome', start: -27, end: 300, label: 'Roman Empire', color: '#ff785e' },
  { zone: 'Germany', start: 1933, end: 1945, label: 'Nazi Germany', color: '#b95960' },
  { zone: 'East Prussia', start: 1933, end: 1945, label: 'East Prussia', color: '#b95960' },
]
function appearance(zone, v, base) {
  const key = polityKey(zone)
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
    const names = new Map()
    for (const date of [a, b])
      for (const entry of snapshotAt(date)) {
        const [name, , , parts] = entry
        const key = polityKey(name)
        if (!names.has(key)) names.set(key, { entry, from: [], to: [] })
        names.get(key)[date === a ? 'from' : 'to'].push(...parts.flat())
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
      original: from,
      entry,
      ...pairRings(from, to),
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
      matched.map((f) => f(t)),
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
