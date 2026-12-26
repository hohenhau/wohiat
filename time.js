// The geological ruler has equal screen distances per interval within each band.
// Each successive band uses smaller steps toward the present.
const bands = [
  [0, 1000],
  [20000, 10000],
  [100000, 9900000],
  [10000000, 10000000],
  [250000000, 10000000],
]
function geoConvert(value, inverse = false) {
  let remaining = Math.abs(value),
    total = 0
  for (let i = 0; i < bands.length - 1; i++) {
    const [start, size] = bands[i],
      span = bands[i + 1][0] - start
    const interval = size
    const take = Math.min(remaining, inverse ? span / interval : span)
    total += inverse ? take * interval : take / interval
    remaining -= take
  }
  return -total
}
function shiftYear(value, delta) {
  const axis = value > 0 ? value - 1 : value
  return axis + delta + (axis + delta >= 0 ? 1 : 0)
}
// Illustrative meters below present. North Sea timing is calibrated to the
// modern bathymetric sill, not a local glacial isostatic adjustment model.
const seaCurve = [
  [0, 0],
  [3000, 0],
  [6000, 5],
  [8000, 18],
  [8750, 30],
  [10000, 42],
  [12000, 60],
  [14000, 83],
  [16000, 108],
  [19000, 128],
  [21000, 134],
  [27000, 115],
  [40000, 80],
  [60000, 90],
  [80000, 35],
  [100000, 50],
]
function seaDrop(bp) {
  for (let i = 1; i < seaCurve.length; i++) {
    const [a, x] = seaCurve[i - 1],
      [b, y] = seaCurve[i]
    if (bp <= b) return x + ((y - x) * (bp - a)) / (b - a)
  }
  return 0
}
