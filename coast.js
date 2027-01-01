// Retained for the field-morph comparison tests. The browser uses vector shorelines.
function decodeCoast() {
  const spans = atob(coastSpans)
  const word = (i) => spans.charCodeAt(2 * i) | (spans.charCodeAt(2 * i + 1) << 8)
  const pixels = new Uint8Array(coastWidth * coastHeight)
  let cursor = coastHeight
  for (let row = 0; row < coastHeight; row++) {
    const end = cursor + word(row)
    const start = row * coastWidth
    while (cursor < end) pixels.fill(255, start + word(cursor++), start + word(cursor++))
  }
  return pixels
}
const landPixels = decodeCoast()
function isLand(lon, lat) {
  const x = Math.min(coastWidth - 1, Math.floor(((lon + 180) * coastWidth) / 360))
  const y = Math.min(coastHeight - 1, Math.floor(((90 - lat) * coastHeight) / 180))
  return landPixels[y * coastWidth + x] === 255
}
