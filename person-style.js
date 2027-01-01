// Presentation colours are keyed by stable biography IDs, separate from the records.
const lifeColors = new Map([
  ['darwin', '#62e1c4'],
  ['leonardo', '#ffb676'],
  ['einstein', '#cfadff'],
  ['alexander', '#ff91b3'],
])
function personColor(life) {
  if (lifeColors.has(life.id)) return lifeColors.get(life.id)
  let hash = 0
  for (const char of life.id ?? life.name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return 'hsl(' + (hash % 360) + ' 80% 75%)'
}

// Give each recorded stop a colour. Equal spacing keeps short, well-documented
// trips distinct even when there are decades between other observations.
const routePalette = ['#89aaff', '#54e4ed', '#7ceaaa', '#ffdf77', '#ff8876']
function routeColor(life, stopIndex) {
  const progress = stopIndex / Math.max(1, life.stops.length - 1)
  const offset = progress * (routePalette.length - 1)
  const left = Math.min(routePalette.length - 2, Math.floor(offset))
  return mixColor(routePalette[left], routePalette[left + 1], offset - left)
}
