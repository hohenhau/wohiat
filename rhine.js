// Sample once in geographic space so the SVG and both adjoining fills
// take the same bends even when the river layer is hidden.
const rhineSource = riverData
  .find(([name]) => name === 'Rhine')[2]
  .find((line) => line.some(([x, y]) => x === 7.59 && y === 47.61))
const rhineCurve = smoothLeg(rhineSource, 6)
function rhineRows(rows, date) {
  if (date < 1945) return rows
  const index = (line, p) => line.findIndex(([x, y]) => x === p[0] && y === p[1])
  const river = (a, b) => rhineCurve.slice(index(rhineCurve, a), index(rhineCurve, b) + 1)
  const reverse = (line) => line.slice().reverse()
  const upper = river([7.59, 47.61], [8.18, 48.94])
  const high = river([8.32, 47.59], [7.68, 47.54])
  const alpine = river([9.48, 47.07], [9.65, 47.45])
  const lake = [9.58, 47.54]
  // Generalised land detours at Schaffhausen and Basel.
  const north = [
    lake,
    [9.04, 47.68],
    [8.8, 47.7],
    [8.68, 47.78],
    [8.56, 47.81],
    [8.4, 47.67],
    [8.48, 47.66],
    [8.45, 47.59],
    ...high,
    [7.68, 47.59],
    [7.63, 47.57],
    [7.59, 47.59],
  ]
  const west = [
    [7.52, 47.51],
    [7.38, 47.43],
    [7.2, 47.45],
    [7.05, 47.5],
    [6.88, 47.35],
    [7, 47.3],
    [6.44, 46.94],
    [6.12, 46.57],
    [6.1, 46.32],
    [5.97, 46.21],
    [6.13, 46.14],
    [6.31, 46.25],
    [6.2, 46.35],
    [6.59, 46.45],
    [6.82, 46.4],
    [6.79, 46.15],
  ]
  const south = [
    [7.04, 45.93],
    [7.79, 45.93],
    [8.37, 46.47],
    [8.38, 46.28],
    [8.89, 45.87],
    [9.21, 46.5],
    [9.99, 46.25],
    [10.02, 46.62],
    [10.37, 46.57],
    [10.47, 46.87],
  ]
  const east = [
    [10.05, 46.87],
    [9.6, 47.06],
  ]
  const liechtenstein = [
    [9.63, 47.1],
    [9.56, 47.25],
  ]
  const split = index(alpine, [9.49, 47.21])
  const alsace = [
    [6.37, 49.47],
    [6.78, 49.18],
    [7.32, 49.19],
    [7.47, 49.1],
  ]
  const saar = [
    [6.41, 49.55],
    [7.05, 49.6],
  ]
  const lux = [
    [5.82, 49.51],
    [5.74, 49.9],
    [6.01, 50.15],
    [6.53, 49.8],
  ]
  const belgium = [
    [6.3, 50.29],
    [6.15, 50.66],
    [5.7, 50.73],
  ]
  const border = [...north, ...upper]
  const whole = {
    Switzerland: [...north, upper[0], ...west, ...south, ...east, ...alpine],
    Luxembourg: [...lux, saar[0], alsace[0]],
    'Saar Protectorate': [...saar, ...reverse(alsace.slice(0, 3))],
    Liechtenstein: [...alpine.slice(0, split + 1), ...reverse(liechtenstein)],
  }
  // Keep unrelated coastline, islands, holes and the rest of each ring.
  const edits = {
    Belgium: [lux[1], belgium[2], [...reverse(belgium.slice(0, 2)), lux[2]]],
    France: [
      [6.67, 45.8],
      [5.48, 49.48],
      [lux[0], ...alsace, ...reverse(upper), ...west, south[0]],
    ],
    Italy: [[10.95, 46.79], [6.67, 45.8], south],
    Austria: [
      [10.1, 47.3],
      [10.95, 46.79],
      [
        south.at(-1),
        ...east,
        ...(date >= 1994 ? [...liechtenstein, ...alpine.slice(split)] : alpine),
        lake,
        [9.73, 47.61],
      ],
    ],
    Germany: [
      [6.22, 51.39],
      [10.1, 47.3],
      [[9.73, 47.61], ...border, ...reverse(alsace), saar[0], lux[3], lux[2], ...belgium],
    ],
    'Germany (UK)': [
      [6.22, 51.39],
      [8.35, 50.33],
      [[8.01, 50.59], lux[2], ...belgium],
    ],
  }
  edits['West Germany'] = edits.Germany
  const zone = [
    [8.35, 50.33],
    ...reverse(river([8.26, 48.99], [8.34, 49.96])),
    [8.44, 48.99],
    [8.67, 48.61],
    [9.54, 48.23],
  ]
  whole['Germany (France)'] = [
    saar[0],
    lux[3],
    lux[2],
    [8.01, 50.59],
    ...zone,
    [9.73, 47.61],
    ...border,
    alsace[3],
    alsace[2],
    saar[1],
  ]
  edits['Germany (USA)'] = [
    [8.35, 50.33],
    [10.1, 47.3],
    [[9.73, 47.61], ...reverse(zone.slice(1))],
  ]
  return rows.map((row) => {
    const [name, , , parts] = row
    if (Object.hasOwn(whole, name))
      return [...row.slice(0, 3), [[whole[name], ...parts[0].slice(1)]], ...row.slice(4)]
    if (!Object.hasOwn(edits, name)) return row
    const [start, end, tail] = edits[name]
    const updated = parts.map(([ring, ...holes]) => {
      const i = index(ring, start),
        j = index(ring, end)
      if (i < 0 || j < 0) return [ring, ...holes]
      const kept = i <= j ? ring.slice(i, j + 1) : ring.slice(i).concat(ring.slice(0, j + 1))
      return [[...kept, ...tail], ...holes]
    })
    return [...row.slice(0, 3), updated, ...row.slice(4)]
  })
}
