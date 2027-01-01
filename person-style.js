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
