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
function tween(a, b) {
  if (!a || !b) {
    const item = a || b
    return (t) =>
      item.ring.map(([x, y]) => [
        item.x + (x - item.x) * (a ? 1 - t : t),
        item.y + (y - item.y) * (a ? 1 - t : t),
      ])
  }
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
function pairRings(from, to) {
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
        if (distance < 0.65 * Math.max(a.size, b.size) && score < best) {
          index = i
          best = score
        }
      })
      return tween(a, index < 0 ? null : remaining.splice(index, 1)[0])
    })
  return pairs.concat(remaining.map((b) => tween(null, b)))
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
function interpolateRegions(v) {
  const [a, b] = adjacent(v)
  if (a === b) return boundaries[a]
  if (morphKey !== a + '/' + b) {
    morphKey = a + '/' + b
    const names = new Map()
    for (const date of [a, b])
      for (const entry of boundaries[date]) {
        const [name, , , parts] = entry
        if (!names.has(name)) names.set(name, { entry, from: [], to: [] })
        names.get(name)[date === a ? 'from' : 'to'].push(...parts.flat())
      }
    morphs = Array.from(names.values(), ({ entry, from, to }) => ({
      entry,
      rings: pairRings(from, to),
      added: !from.length,
      removed: !to.length,
    }))
  }
  const t = (v - a) / (b - a)
  return morphs.map(({ entry, rings, added, removed }) => [
    ...entry.slice(0, 3),
    [rings.map((f) => f(t))],
    added ? t : removed ? 1 - t : 1,
  ])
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
