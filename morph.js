// Political colours and dates for the two-snapshot renderer.
let shown = 100,
  frame
function adjacent(v) {
  const j = years.findIndex((t) => t >= v)
  if (j < 0) return [years.at(-1), years.at(-1)]
  return [j === 0 || years[j] === v ? years[j] : years[j - 1], years[j]]
}
// Blend two complete, immutable snapshots. Regime dates and fronts are
// independent of the sparse base maps. The 1945 source is post-surrender.
function transitionPlan(v) {
  let [a, b] = adjacent(v)
  let t = a === b ? 0 : territorialFraction('Rome', a, b, v)
  // The secession on 9 July 2011 first appears on the 1 January 2012 map.
  if (a === 2010 && b === 2012) t = Math.max(0, v - 2011)
  if (v >= 1914 && v < 1920) t = Math.max(0, Math.min(1, v - 1918))
  if (v >= 1930 && v < 1946) {
    if (v < 1939) {
      a = 1930
      b = 1938
      t = Math.max(0, v - 1938)
    } else {
      a = 1938
      b = 1945
      t = Math.max(0, v - 1945)
    }
  }
  if (v >= 1946 && v < 1960) t = (v - 1946) / 14
  const weight = t * t * (3 - 2 * t)
  const selected = weight <= 0.5 ? a : b
  const frames = [
    { date: a, weight: 1 - weight },
    { date: b, weight },
  ].filter((f) => f.weight > 0)
  return { frames, selected, outline: 0.25 + 0.75 * Math.abs(2 * weight - 1) }
}
function boundaryCaption() {
  const annual = controlCaption(year)
  if (annual) return annual
  const { frames, selected } = transitionPlan(year)
  if (selected === 2012) return '2010 map · Sudan split from 1 Jan 2012'
  if (frames.length === 1) return 'Boundary map · ' + format(selected)
  return 'Colour fade · ' + format(frames[0].date) + ' – ' + format(frames[1].date)
}
// A political change has its own date, independent of geometry snapshots.
// A source label can change without a constitutional change.
function polityKey(name) {
  if (name === 'Russian Empire' || name === 'USSR') return 'Imperial and Soviet Russia'
  return ['Rome', 'Roman Republic', 'Roman Empire'].includes(name) ? 'Rome' : name
}
const politicalChanges = [
  { zone: 'Rome', start: -27, end: 300, label: 'Roman Empire', color: '#ff785e' },
  { zone: 'Italy', start: 1923, end: 1944, label: 'Fascist Italy', color: '#596d3f' },
  { zone: 'Germany', start: 1933, end: 1946, label: 'Nazi Germany', color: '#5e6379' },
  { zone: 'East Prussia', start: 1933, end: 1945, label: 'East Prussia', color: '#5e6379' },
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
  // Keep the duration stable if playback is paused mid-transition.
  const playing = Boolean(timer)
  const duration = playing ? 210 / speed : 420
  const start = performance.now(),
    from = shown
  function update(now) {
    const t = clamp((now - start) / duration, 0, 1)
    shown = t === 1 ? target : from + (target - from) * (playing ? t : t * t * (3 - 2 * t))
    draw()
    if (t < 1) frame = requestAnimationFrame(update)
  }
  frame = requestAnimationFrame(update)
}

// Resolve the sovereign's palette without changing the colony's name,
// geometry or click target. Each snapshot in a colour blend has its own ties.
function mapColor(name, v, date) {
  const colorAt = (year) => Territory.forRegion(name, year).colorAt(v)
  if (date != null) return colorAt(date)
  const [a, b] = adjacent(v)
  if (a === b) return colorAt(a)
  const first = snapshotRows(a).some((row) => row[0] === name)
  const last = snapshotRows(b).some((row) => row[0] === name)
  if (!first || !last) return colorAt(first ? a : b)
  const left = colorAt(a),
    right = colorAt(b)
  return left === right ? left : mixColor(left, right, territorialFraction(name, a, b, v))
}
