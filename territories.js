function isCulturalRegion(name) {
  return /hunter|gather|tribe|forest|paleo|mesolithic|neolithic|australian aboriginal|pastoral|taiga|shellfish|finn[o]|pampas|plain bison|cereal farmers/i.test(
    name,
  )
}

// The fifth field is optional editorial metadata. Precision alone never proves
// a border is historically correct. Preserve dissenting sources as separate rows.
function territoryRecord([name, precision, point, parts, evidence = {}]) {
  const disputed = !!evidence.disputed || /\b(disputed|contested|claimed)\b/i.test(name)
  const territoryType = evidence.territoryType ?? (isCulturalRegion(name) ? 'culture' : 'polity')
  const broad = territoryType === 'homeland' || territoryType === 'culture'
  const confidence =
    evidence.boundaryPrecision ?? (broad ? 1 : evidence.uncertain ? Math.min(precision, 2) : precision)
  const edgeStyle = confidence === 3 ? 'sharp' : broad && confidence === 1 ? 'diffuse' : 'soft'
  const independent = edgeStyle !== 'sharp' || disputed || !!(evidence.independent || evidence.uncertain)
  return {
    name,
    territoryType,
    edgeStyle,
    precision: confidence,
    point,
    parts,
    evidence,
    disputed,
    independent,
    shared: [],
  }
}

// Match exact exterior edges within one date. Don't weld nearby vertices.
// Count all occurrences first so a third claim cannot be paired by input order.
function buildTerritories(rows, date, riverPoints) {
  const records = rows.map(territoryRecord)
  if (records.every((record) => record.independent)) return records
  const edges = new Map()
  for (const record of records) {
    for (const [part, [ring]] of record.parts.entries()) {
      const n = ring.length
      for (let i = 0; i < n; i++) {
        const a = ring[i],
          b = ring[(i + 1) % n]
        if (samePosition(a, b)) continue
        const first = String(a),
          last = String(b)
        const key = first < last ? first + ';' + last : last + ';' + first
        const match = edges.get(key)
        if (match === null) continue
        if (record.independent || match?.other) edges.set(key, null)
        else if (!match) edges.set(key, { record, part, i, a, b })
        else if (match.record === record || !samePosition(match.a, b)) edges.set(key, null)
        else match.other = { record, part, i }
      }
    }
  }
  // Reuse immutable endpoints even at junctions. Keep the original data intact.
  const vertices = new Map()
  function vertex(point) {
    const key = String(point)
    if (!vertices.has(key)) vertices.set(key, riverPoints?.get(key) ?? Object.freeze([...point]))
    return vertices.get(key)
  }
  for (const [key, edge] of edges) {
    if (!edge?.other) continue
    const coordinates = Object.freeze([vertex(edge.a), vertex(edge.b)])
    const segment = Object.freeze({ id: date + '/' + key, coordinates })
    // Only the first traversal needs to protect a shared bend. The path
    // renderer uses one table of screen positions for the entire snapshot.
    if (riverPoints) {
      for (const point of coordinates) {
        if (riverPoints.get(String(point)) !== point) continue
        edge.record.riverPoints ??= new Set()
        edge.record.riverPoints.add(point)
      }
    }
    edge.record.shared.push({ part: edge.part, index: edge.i, segment, reversed: false })
    edge.other.record.shared.push({
      part: edge.other.part,
      index: edge.other.i,
      segment,
      reversed: true,
    })
  }
  for (const record of records) {
    if (!record.shared.length) continue
    const parts = record.parts.slice()
    for (const { part, index, segment, reversed } of record.shared) {
      const source = record.parts[part]
      if (parts[part] === source) parts[part] = [source[0].slice(), ...source.slice(1)]
      const ring = parts[part][0]
      ring[index] = segment.coordinates[reversed ? 1 : 0]
      ring[(index + 1) % ring.length] = segment.coordinates[reversed ? 0 : 1]
    }
    record.parts = parts
  }
  return records
}

// When the source places the governing territory's only label on an
// offshore dependency, preserve both names without splitting the geometry.
function islandLabelRows(rows, date, groups) {
  let result = rows
  for (const { name, owner, from, through, localPoint, ownerPoint } of groups) {
    if (date < from || date > through || rows.some(([label]) => label === name)) continue
    const index = rows.findIndex(
      ([label, , point]) => label === owner && samePosition(point, localPoint),
    )
    if (index < 0) continue
    if (result === rows) result = rows.slice()
    const row = result[index].slice()
    row[2] = ownerPoint
    row[4] = { ...row[4], extraLabels: [[name, localPoint]] }
    result[index] = row
  }
  return result
}

// Apply precomputed coastal edits once per cached snapshot. Only copy the
// changed outer rings. Keep shared borders and any interior holes intact.
function coastRows(rows, date) {
  const patches = shoreFrames[date]
  if (!patches) return rows
  const corrected = rows.slice()
  for (const [index, name, part, length, edit] of patches) {
    const row = corrected[index]
    const original = row?.[3][part]
    if (row?.[0] !== name || original?.[0].length !== length) continue
    const ring = original[0].slice()
    const operations = shoreEdits[edit]
    for (let i = operations.length - 1; i >= 0; i--) {
      const [start, count, span] = operations[i]
      ring.splice(start, count, ...shoreSpans[span])
    }
    const parts = row[3].slice()
    parts[part] = [ring, ...original.slice(1)]
    corrected[index] = [...row.slice(0, 3), parts, ...row.slice(4)]
  }
  return corrected
}

function territoryStore(dates, readRows, readIslands, prepareRows, riverPoints) {
  const cache = new Map()
  return {
    dates,
    readRows,
    readIslands,
    snapshot(date) {
      let records = cache.get(date)
      if (!records) {
        const source = readRows(date)
        const prepared = prepareRows(source, date)
        const rows = prepared.map((row, i) =>
          row !== source[i] && territoryRecord(source[i]).independent ? source[i] : row,
        )
        records = buildTerritories(rows, date, riverPoints)
      }
      cache.delete(date)
      cache.set(date, records)
      if (cache.size > 4) cache.delete(cache.keys().next().value)
      return records
    },
  }
}
