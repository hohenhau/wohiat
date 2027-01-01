// The fifth field is optional editorial metadata. Precision alone never proves
// a border is historically correct. Preserve dissenting sources as separate rows.
function territoryRecord([name, precision, point, parts, evidence = {}]) {
  const disputed = !!evidence.disputed || /\b(disputed|contested|claimed)\b/i.test(name)
  const independent = precision !== 3 || disputed || !!(evidence.independent || evidence.uncertain)
  return {
    name,
    precision: evidence.uncertain && precision === 3 ? 2 : precision,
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
function buildTerritories(rows, date) {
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
    if (!vertices.has(key)) vertices.set(key, Object.freeze([...point]))
    return vertices.get(key)
  }
  for (const [key, edge] of edges) {
    if (!edge?.other) continue
    const coordinates = Object.freeze([vertex(edge.a), vertex(edge.b)])
    const segment = Object.freeze({ id: date + '/' + key, coordinates })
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

function territoryStore(dates, readRows, readIslands, prepareRows) {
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
        records = buildTerritories(rows, date)
      }
      cache.delete(date)
      cache.set(date, records)
      if (cache.size > 4) cache.delete(cache.keys().next().value)
      return records
    },
  }
}
