// Compile declarations once. The SVG course and either direction of a
// boundary arc reference the same immutable geographic samples.
function riverTopology(rivers, { reaches, arcs, groups }) {
  const curves = new Map()
  const points = new Map()
  const paths = new Map()
  const riverNames = new WeakMap()
  const index = (line, point) => line.findIndex((p) => samePosition(p, point))
  function vertex(p) {
    const key = String(p)
    if (!points.has(key)) points.set(key, Object.freeze([...p]))
    return points.get(key)
  }
  for (const [id, [name, start, end]] of Object.entries(reaches)) {
    const lines = rivers.find(([title]) => title === name)?.[2] ?? []
    const matches = lines.filter((line) => index(line, start) >= 0 && index(line, end) >= 0)
    if (matches.length !== 1) throw Error('Missing or ambiguous river reach ' + id)
    const source = matches[0]
    if (!curves.has(source)) curves.set(source, Object.freeze(smoothLeg(source, 6).map(vertex)))
    const curve = curves.get(source)
    const first = index(curve, start),
      last = index(curve, end)
    if (first < 0 || last <= first) throw Error('Invalid river reach ' + id)
    const reach = curve.slice(first, last + 1)
    for (const point of reach) riverNames.set(point, name)
    paths.set(id, reach)
  }
  function expand(parts) {
    const line = []
    for (const part of parts) {
      if (Array.isArray(part)) {
        line.push(points.get(String(part)) ?? part)
        continue
      }
      const path = paths.get(part.replace(/^-/, ''))
      if (!path) throw Error('Unknown boundary arc ' + part)
      const span = part.startsWith('-') ? path.slice().reverse() : path
      const skip = line.length && samePosition(line.at(-1), span[0])
      line.push(...(skip ? span.slice(1) : span))
    }
    return line
  }
  for (const [id, parts] of Object.entries(arcs)) paths.set(id, expand(parts))
  const rules = groups.map((group) => ({
    ...group,
    edits: group.edits.map((edit) => ({ ...edit, path: expand(edit.path) })),
  }))
  function apply(rows, date) {
    let result = rows
    for (const group of rules) {
      if (date < group.from || date > (group.through ?? Infinity)) continue
      const changes = []
      for (const edit of group.edits) {
        if (date < (edit.from ?? -Infinity) || date > (edit.through ?? Infinity)) continue
        const names = Array.isArray(edit.name) ? edit.name : [edit.name]
        const i = result.findIndex(([name]) => names.includes(name))
        if (i < 0 || territoryRecord(result[i]).independent) continue
        const row = result[i]
        const parts = row[3].slice()
        const part = edit.keep
          ? parts.findIndex(([ring]) => edit.keep.every((p) => index(ring, p) >= 0))
          : 0
        if (part < 0 || !parts[part]) continue
        const [ring, ...holes] = parts[part]
        let kept = []
        if (edit.keep) {
          const [a, b] = edit.keep.map((p) => index(ring, p))
          kept = a <= b ? ring.slice(a, b + 1) : ring.slice(a).concat(ring.slice(0, b + 1))
        }
        parts[part] = [[...kept, ...edit.path], ...holes]
        const updated = row.slice()
        updated[3] = parts
        const river = riverNames.get(edit.path.find((p) => riverNames.has(p)))
        if (river) updated[4] = { ...row[4], river }
        changes.push([i, updated])
      }
      // Never pull one bank away from its neighbour if a source changes.
      if (group.paired && changes.length !== group.edits.length) continue
      if (changes.length && result === rows) result = rows.slice()
      for (const [i, row] of changes) result[i] = row
    }
    return result
  }
  return { curves, paths, points, apply }
}
