// Signed calendar years. Undefined inherits, null means no declared end.
// Intersect with the parent at read time: a shared border can have two parents.
class Temporal {
  constructor({ startTime, endTime } = {}) {
    if (
      (startTime !== undefined && !Number.isFinite(startTime)) ||
      (endTime !== undefined && endTime !== null && !Number.isFinite(endTime)) ||
      (endTime != null && startTime > endTime)
    )
      throw new RangeError('Invalid time interval')
    this.startTime = startTime
    this.endTime = endTime
  }
  interval(parent) {
    const startTime = Math.max(this.startTime ?? -Infinity, parent?.startTime ?? -Infinity)
    const end = Math.min(this.endTime ?? Infinity, parent?.endTime ?? Infinity)
    if (startTime > end) return null
    return { startTime, endTime: end === Infinity ? null : end }
  }
  visible(time, parent) {
    return (
      Number.isFinite(time) &&
      time >= (this.startTime ?? -Infinity) &&
      time <= (this.endTime ?? Infinity) &&
      time >= (parent?.startTime ?? -Infinity) &&
      time <= (parent?.endTime ?? Infinity)
    )
  }
}
class SpaceTimeCoordinate extends Temporal {
  constructor({ longitude, latitude, uncertaintyKm = 0, ...dates }) {
    super(dates)
    if (
      !Number.isFinite(longitude) ||
      Math.abs(longitude) > 180 ||
      !Number.isFinite(latitude) ||
      Math.abs(latitude) > 90 ||
      !Number.isFinite(uncertaintyKm) ||
      uncertaintyKm < 0
    )
      throw new RangeError('Invalid geographic coordinate')
    Object.assign(this, { longitude, latitude, uncertaintyKm })
  }
  get position() {
    return [this.longitude, this.latitude]
  }
  static from(value) {
    if (value instanceof SpaceTimeCoordinate) return value
    if (!Array.isArray(value)) return new SpaceTimeCoordinate(value)
    const [longitude, latitude, startTime, endTime = startTime, uncertaintyKm] = value
    return new SpaceTimeCoordinate({ longitude, latitude, startTime, endTime, uncertaintyKm })
  }
}
// River vertices and border vertices can have the same location. Only
// share undated points, keeping dates on the containing segment or region.
const riverVertices = new Map()
function boundaryPoint(value) {
  if (Array.isArray(value) && value.length === 2) {
    const shared = riverVertices.get(value.join(','))
    if (shared) return shared
  }
  return SpaceTimeCoordinate.from(value)
}
class BoundarySegment extends Temporal {
  constructor({ id, coordinates, type = 'custom', ...dates }) {
    super(dates)
    if (coordinates.length < 2) throw new RangeError('A segment needs at least two coordinates')
    this.id = id
    this.type = type
    this.coordinates = coordinates.map(boundaryPoint)
  }
  pointsAt(time, parent) {
    if (!this.visible(time, parent)) return []
    const interval = this.interval(parent)
    return this.coordinates.filter((p) => p.visible(time, interval)).map((p) => p.position)
  }
}
function samePosition(a, b) {
  return a[0] === b[0] && a[1] === b[1]
}
class Border extends Temporal {
  constructor({ id, segments, ...dates }) {
    super(dates)
    this.id = id
    this.segments = segments
  }
  ringAt(time, parent) {
    if (!this.visible(time, parent)) return []
    const interval = this.interval(parent),
      ring = []
    for (const { segment, reversed } of this.segments) {
      if (!segment.visible(time, interval)) continue
      const points = segment.pointsAt(time, interval)
      if (reversed) points.reverse()
      if (points.length < 2 || (ring.length && !samePosition(ring.at(-1), points[0]))) return []
      for (let i = ring.length ? 1 : 0; i < points.length; i++) ring.push(points[i])
    }
    if (ring.length < 4 || !samePosition(ring[0], ring.at(-1))) return []
    ring.pop()
    return ring
  }
  static fromRing(id, vertices) {
    const coordinates = vertices.map(boundaryPoint)
    if (!samePosition(coordinates[0].position, coordinates.at(-1).position))
      coordinates.push(coordinates[0])
    return new Border({ id, segments: [{ segment: new BoundarySegment({ id, coordinates }) }] })
  }
}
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
function zoneColor(name) {
  let hash = 0
  for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) >>> 0
  return name === 'Roman Empire'
    ? '#ff785e'
    : name === 'Parthian Empire'
      ? '#efb753'
      : palette[hash % palette.length]
}
const powerColors = new Map(
  Object.entries({
    'United Kingdom': '#d87582',
    'England and Ireland': '#d87582',
    France: '#638dcc',
    'German Empire': '#827497',
    Germany: '#827497',
    Prussia: '#6997b5',
    Thuringia: '#bc8a77',
    Hanover: '#7caf8c',
    Bavaria: '#8395c4',
    Belgium: '#e6bb54',
    Portugal: '#539d80',
    Spain: '#db9147',
    Netherlands: '#dd7946',
    Italy: '#8dbb66',
    'Italian Social Republic': '#596d3f',
    'Vichy France': '#8c75aa',
    Ukraine: '#e4b54c',
    Russia: '#b57683',
    'South Sudan': '#4786aa',
    'United States': '#51999f',
    'Empire of Japan': '#2676ad',
    'Imperial Japan': '#2676ad',
    Japan: '#2676ad',
    'Confederate States': '#b6663d',
    'South Carolina': '#b6663d',
    Denmark: '#95527b',
  }),
)

// Regions share one palette entry even when their borders and names differ.
class Territory {
  static registry = new Map()
  static forRegion(name, date) {
    const owner =
      typeof affiliations === 'undefined' ? name : (affiliations[baseMapYear(date)]?.[name] ?? name)
    const id =
      owner === 'Dutch Republic'
        ? 'Netherlands'
        : owner === 'United States of America'
          ? 'United States'
          : owner
    if (!this.registry.has(id))
      this.registry.set(
        id,
        new Territory(
          id,
          powerColors.get(id) ??
            (typeof neighbourColors !== 'undefined' && Object.hasOwn(neighbourColors, id)
              ? neighbourColors[id]
              : zoneColor(id)),
        ),
      )
    return this.registry.get(id)
  }
  constructor(id, color) {
    this.id = id
    this.color = color
  }
  colorAt(year) {
    return appearance(this.id, year, this.color).color
  }
}
class Region extends Temporal {
  constructor({ id, name, borders, control = 1, affiliation, ...dates }) {
    super(dates)
    if (!Number.isFinite(control) || control < 0 || control > 1)
      throw new RangeError('Control must be between 0 and 1')
    Object.assign(this, {
      id,
      name,
      borders,
      control,
      affiliation: affiliation ?? (name ? Territory.forRegion(name, dates.startTime) : null),
    })
  }
  ringsAt(time, parent) {
    if (!this.visible(time, parent)) return []
    const interval = this.interval(parent)
    return this.borders.map((b) => b.ringAt(time, interval)).filter((r) => r.length)
  }
}

// Keep the raw source immutable. Rendering and search share one normalized
// set of rows per snapshot, including the expensive 1920 duplicate check.
const correctedSnapshots = new Map()
// Derived frames inherit all unaffected geography and affiliations.
function baseMapYear(date) {
  return date === 2012 ? 2010 : date
}
function snapshotDates() {
  return [...Object.keys(boundaries).map(Number), 2012].sort((a, b) => a - b)
}
function snapshotRows(time) {
  if (!correctedSnapshots.has(time)) correctedSnapshots.set(time, normalizeSnapshot(time))
  return correctedSnapshots.get(time)
}
function normalizeSnapshot(time) {
  if (time === 2012)
    return snapshotRows(baseMapYear(time)).flatMap((row) => (row[0] === 'Sudan' ? sudanSplit : [row]))
  const corrected = typeof interwar !== 'undefined' && interwar[time]
  const sourceRows = corrected
    ? [...boundaries[time].filter(([name]) => !corrected.some(([n]) => name === n)), ...corrected]
    : boundaries[time]
  const rows = sourceRows.map((row) =>
    row[0] === 'Burgandy'
      ? ['Burgundy', ...row.slice(1)]
      : row[0] === 'Congo' && time <= 1900
        ? ['Kingdom of Kongo', ...row.slice(1)]
        : row,
  )
  if (
    [1994, 2000, 2010].includes(time) &&
    typeof swissMainland !== 'undefined' &&
    !rows.some((row) => row[0] === 'Switzerland')
  )
    return [...rows, swissMainland]
  if (time === 1815) {
    const corrections = [
      ...(typeof central1815 === 'undefined' ? [] : central1815),
      ...(typeof restored1815 === 'undefined' ? [] : restored1815),
    ]
    const replaced = new Set(corrections.map((row) => row[0]))
    return [...rows.filter((row) => !replaced.has(row[0])), ...corrections]
  }
  if (![1914, 1920, 1930].includes(time)) return rows
  const source = time === 1914 ? 'Russian Empire' : time === 1920 ? 'USSR' : 'White Russia'
  // The 1920 source also includes a mainland copied from the 1938 map.
  const duplicate =
    time === 1920 ? JSON.stringify(boundaries[1938]?.find((row) => row[0] === 'USSR')?.[3]) : null
  const members = rows.filter(
    (row) => row[0] === source && (!duplicate || JSON.stringify(row[3]) !== duplicate),
  )
  if (!members.length) return rows
  const merged = [
    time === 1914 ? source : 'USSR',
    members[0][1],
    [79.4, 56.43],
    members.flatMap((row) => row[3]),
  ]
  return rows.flatMap((row) => (row === members[0] ? [merged] : row[0] === source ? [] : [row]))
}
// Expand only the historical frames currently needed by the renderer.
const temporalFrames = new Map()
function snapshotAt(time) {
  if (!temporalFrames.has(time)) {
    const records = snapshotRows(time).map(([name, precision, label, parts], i) => {
      const shapes = parts.map((rings, j) => {
        const id = time + '/' + i + '/' + j
        return new Region({
          id,
          name,
          startTime: time,
          endTime: time,
          borders: rings
            .filter((r) => r.length >= 3)
            .map((ring, k) => Border.fromRing(id + '/' + k, ring)),
        })
      })
      return [name, precision, label, shapes.map((region) => region.ringsAt(time))]
    })
    if (temporalFrames.size >= 3) temporalFrames.delete(temporalFrames.keys().next().value)
    temporalFrames.set(time, records)
  }
  return temporalFrames.get(time)
}
