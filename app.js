const icons = {
  camera:
    'M3 6.5h4L9 3.5h6l2 3h4a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 19V8A1.5 1.5 0 0 1 3 6.5ZM16.3 13a4.3 4.3 0 1 1-8.6 0 4.3 4.3 0 1 1 8.6 0Z',
  down: 'M6 9l6 6 6-6',
  copy: 'M8 8h13v13H8zM15 5V3H3v12h2',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  share:
    'M8 11l8-5M8 13l8 5M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  river:
    'M3 5C8 2 10 8 15 5S22 5 22 5M3 12C8 9 10 15 15 12S22 12 22 12M3 19C8 16 10 22 15 19S22 19 22 19',
  mountain: 'M2 19L10 4l5 9 2-4 5 10z M7 10l3 2 3-2',
  snow: 'M12 2v20M3 7l18 10M3 17L21 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l3-1-1-4M18 19l-1-4 3-1M4 14l3 1-1 4M18 5l-1 4 3 1',
  temple: 'M2 9l10-6 10 6zM5 11v7m5-7v7m4-7v7m5-7v7M2 21h20',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.5',
  layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  up: 'M6 15l6-6 6 6',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
  x: 'M5 5l14 14M5 19L19 5',
  target: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5',
  full: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  play: 'M7 4l12 8-12 8z',
  pause: 'M7 5h3v14H7zM14 5h3v14h-3z',
  borders: 'M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2zM9 3v15M15 6v15',
  cities: 'M4 21V8h7v13m0-16V3h8v18M2 21h20M7 12v1m0 3v1M15 7v1m0 3v1m0 3v1',
  events: 'M5 22V3q4-2 8 0t8 0v11q-4 2-8 0t-8 0',
  wars: 'M3 3l4 1 13 14-2 2L4 7zM14 20l6-6M3 21l6-6M4 14l6 6M14 9l4-5 3-1-1 4-4 5',
  people: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 1 1 16 0',
  grid: 'M4 4h16v16H4zM4 12h16M12 4v16',
}
function icon(n) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="' +
    (['play', 'pause'].includes(n) ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[n] +
    '"/></svg>'
  )
}
document.querySelectorAll('i').forEach((el) => (el.innerHTML = icon(el.textContent)))
document.querySelectorAll('button[title]').forEach((b) => b.setAttribute('aria-label', b.title))
const configs = {
  human: {
    start: -10000,
    end: new Date().getFullYear(),
    value: 100,
    steps: [1, 5, 10, 25, 50, 100, 200, 500, 1000, 2000],
    level: 5,
    home: [26, 32],
    list: [
      'terrain',
      'borders',
      'rivers',
      'cities',
      'events',
      'wars',
      'people',
      'metro',
      'canals',
      'labels',
      'grid',
      'satellite',
    ],
  },
  deep: {
    start: -250000000,
    end: 0,
    value: -12000,
    steps: [0.25, 0.5, 1, 2, 5],
    level: 2,
    home: [2, 53],
    list: ['terrain', 'shelf', 'ice', 'labels', 'grid', 'satellite'],
  },
}
const titles = {
  satellite: ['Satellite', 'target', '#9db6d2'],
  metro: ['Metro areas', 'cities', '#adb2bc'],
  canals: ['Canals', 'river', '#47aaff'],
  rivers: ['Rivers', 'river', '#6abeff'],
  terrain: ['Terrain', 'mountain', '#94cba4'],
  borders: ['Borders', 'borders', '#ed967b'],
  cities: ['Cities', 'cities', '#f6ca7b'],
  events: ['Events', 'events', '#fd9981'],
  wars: ['Wars', 'wars', '#e87e84'],
  people: ['People', 'people', '#c8aeff'],
  labels: ['Labels', 'temple', '#9abfee'],
  grid: ['Grid', 'grid', '#9aaec3'],
  land: ['Continents', 'mountain', '#94cba4'],
  ice: ['Ice sheets', 'snow', '#b8e3ff'],
  shelf: ['Sea level', 'borders', '#e3c293'],
}
let config = configs.human
const dialog = $('dialog')
function change(v, animate = false) {
  const n = boundedDate(v, mode, config)
  const before = ancient()
  animateBorders(n, animate)
  config.value = year = n
  if (before !== ancient()) {
    blendGeology()
    renderLayers()
  }
  refreshDetails()
  draw()
  timeline()
}
function renderLayers() {
  $('#layers').replaceChildren()
  if (mode === 'deep') {
    const b = document.createElement('button')
    b.textContent = '↗  Doggerland'
    b.style.color = 'var(--gold)'
    b.onclick = visitDoggerland
    $('#layers').append(b)
  }
  for (let key of ancient() ? ['land', 'grid'] : config.list) {
    if (key === 'metro' || key === 'labels') {
      const h = document.createElement('h3')
      h.textContent = key === 'metro' ? 'Infrastructure' : 'Display'
      $('#layers').append(h)
    }
    const b = document.createElement('button'),
      [title, symbol, color] = titles[key]
    b.innerHTML = '<i style="color:' + color + '">' + icon(symbol) + '</i>' + title + '<b></b>'
    if (key === 'metro') b.insertAdjacentHTML('beforeend', '<small>2002–03 reference</small>')
    if (key === 'canals') b.insertAdjacentHTML('beforeend', '<small>From opening year</small>')
    b.setAttribute('aria-pressed', layers[key])
    b.onclick = () => {
      layers[key] = !layers[key]
      if (key === 'satellite' || key === 'terrain') {
        if (layers[key]) layers[key === 'terrain' ? 'satellite' : 'terrain'] = false
        renderLayers()
      }
      b.setAttribute('aria-pressed', layers[key])
      closeDetails(false)
      draw()
      timeline()
    }
    $('#layers').append(b)
  }
}
function resetView({ center, magnification } = {}) {
  ;[lon, lat] = center ?? (ancient() ? [12, 5] : config.home)
  zoom = magnification ?? (mode === 'deep' && !ancient() ? 6 : 1)
  closeDetails(false)
  draw()
  timeline()
}

// Apply the destination before drawing, so a search result never renders an
// intermediate frame at the previous date or default camera position.
function switchTo(m, destination = {}) {
  stopPlayback()
  cancelAnimationFrame(transitionFrame)
  uniforms.progress.value = 1
  mode = m
  config = configs[m]
  config.level = destination.level ?? config.level
  year = config.value = boundedDate(destination.date ?? config.value, mode, config)
  animateBorders(year, false)
  document.querySelectorAll('nav button').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === m)
    b.setAttribute('aria-pressed', b.dataset.mode === m)
  })
  document.body.classList.toggle('geological', mode === 'deep')
  renderLayers()
  resetView(destination)
}
function visitDoggerland() {
  layers.shelf = true
  switchTo('deep', { date: -11000, center: [2, 53], magnification: 9, level: 2 })
}
document.querySelectorAll('nav button').forEach((b) => (b.onclick = () => switchTo(b.dataset.mode)))
$('#fold').onclick = () => $('aside').classList.toggle('folded')
if (innerWidth < 761 || innerHeight < 680) $('aside').classList.add('folded')
$('#reset').onclick = () => resetView()
function modal(html) {
  stopPlayback()
  $('#content').innerHTML = html
  dialog.showModal()
}
$('#close').onclick = () => dialog.close()
$('#info').onclick = $('#source').onclick = () =>
  modal(`
<h2>World Historic Atlas</h2>
<p>Drag the globe to rotate. Scroll or pinch to zoom. Double-click to centre and zoom in. Drag or scroll the ruler to travel through time. Click the date to jump. In the Human Epoch, click or hold one, two or three chevrons to move 1, 10 or 100 years in either direction.</p>
<p><b>Human Epoch</b> uses 53 <a href="https://github.com/aourednik/historical-basemaps" target="_blank">Historical Basemaps</a> by André Ourednik and contributors (GPL-3.0). Tints distinguish regions and cultures. Maps fade between source dates. Diagonal stripes running from top left to bottom right mark colonies in the governing power’s colour. The opposite diagonal marks estimated military control on 1 January. Selected fronts are approximate. <a href="data/control-sources.md">Map sources</a>. Ukraine contains information from <a href="https://github.com/zhukovyuri/VIINA">VIINA</a>, made available under <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>.</p>
<p>Search for Gallic Wars, American Civil War or WWI. Blue dots mark event years. With People enabled, select a coloured name above the timeline to follow that person on the map. Share view saves the date, camera, layers and selected person or campaign. Zoom in and narrow the time scale to reveal more events. Significance is editorial, from 1 (individual) to 5 (global). Evidence labels distinguish recorded events, estimated areas and interpolated base maps. <a href="data/campaign-sources.md">Coverage notes</a>.</p>
<p><b>Geological Time</b> uses years before present (BP) and millions of years ago (Ma). The last 100,000 years use an illustrative sea-level curve over modern Mapzen seabed depths. Ice outlines are schematic. <a href="data/terrain-credits.md">Terrain credits</a></p>
<p>The older view shows present-day coastlines rotated at 10 million year intervals (Ma) using <a href="https://www.earthbyte.org/update-to-the-muller-et-al-2019-plate-reconstructions/" target="_blank">Müller et al. 2019</a> via GPlates, simplified under CC BY-SA 4.0. Ancient shorelines differed.</p>
<p>Atlas · Natural Earth land, water and physical regions with Mapzen elevation bands. The Rivers layer shows modern courses of 100 rivers ranked by mapped length in <a href="https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/" target="_blank">Natural Earth</a>. Infrastructure shows modern <a href="https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-urban-areas/">Natural Earth urban areas</a> from 2002–03 for comparison at any date. Canals appear from their opening year. Optional satellite imagery · NASA Blue Marble, July 2004. Events, city dates and life routes are selected examples. Search with /.</p>`)
$('#date').onclick = () => {
  const human = mode === 'human'
  modal(
    '<h2>Go to date</h2><form><p>' +
      (human
        ? 'Enter a year from −10000 to ' + config.end + '. Use negative years for BCE.'
        : 'Years before present, 0 to 250,000,000. Above 100,000 BP the map snaps to the closest available frame.') +
      '</p><input required aria-label="Year" type="number" min="' +
      (human ? config.start : 0) +
      '" max="' +
      (human ? config.end : -config.start) +
      '" step="' +
      (human ? 1 : 10) +
      '" value="' +
      (human ? year : -year) +
      '"><button>Go to date →</button></form>',
  )
  const input = $('input')
  input.select()
  input.oninput = () => input.setCustomValidity(human && +input.value === 0 ? 'Use 1 or −1.' : '')
  $('form').onsubmit = (e) => {
    e.preventDefault()
    change(+input.value * (human ? 1 : -1), human && Math.abs(+input.value - year) <= 200)
    dialog.close()
  }
}
$('#search').onclick = openSearch
bindNavigation()
window.onresize = fit
$('#share').onclick = shareView
window.addEventListener('hashchange', () => restoreView(location.hash))
if (!restoreView(location.hash)) switchTo('human')
fit()
