const icons = {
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
let config = configs.human,
  step,
  tick,
  speed = 1,
  timer
const ruler = $('#ruler'),
  dialog = $('dialog'),
  detail = $('#detail')
function format(v, m = mode) {
  if (m === 'deep')
    return !v
      ? 'Present'
      : Math.abs(v) >= 1000000
        ? +(Math.abs(v) / 1e6).toFixed(2) + ' Ma'
        : Math.abs(Math.round(v)).toLocaleString('en-US') + ' BP'
  return Math.abs(v).toLocaleString('en-US') + (v < 0 ? ' BCE' : '')
}
let selectedRecord = null
// Keep the endpoints of each life when stops crowd together at broad scales.
// Draw the full curve even if only part of its interval is visible.
function drawLifeArches(g, lives, x, width, baseline, accent) {
  g.save()
  g.strokeStyle = g.fillStyle = accent
  g.lineWidth = 1.15
  for (const life of lives) {
    if (life.layer !== 'people' || !life.stops) continue
    const start = x(life.startTime)
    const end = x(life.endTime ?? life.stops.at(-1).point.startTime)
    if (start > width || end < 0) continue
    const points = [start]
    for (const { point } of life.stops) {
      const px = x(point.startTime)
      if (px - points.at(-1) >= 6 && end - px >= 6) points.push(px)
    }
    if (end > start) points.push(end)
    g.globalAlpha = 0.55
    g.beginPath()
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i]
      if (b < 0 || a > width) continue
      const rise = Math.min(baseline - 2, (b - a) * 0.34)
      g.moveTo(a, baseline)
      g.quadraticCurveTo((a + b) / 2, baseline - 2 * rise, b, baseline)
    }
    g.stroke()
    g.globalAlpha = 0.85
    for (const px of points) {
      if (px < 0 || px > width) continue
      g.beginPath()
      g.arc(px, baseline, px === start || px === end ? 2.2 : 1.5, 0, 2 * Math.PI)
      g.fill()
    }
  }
  g.restore()
}
function timeline() {
  step = config.steps[config.level]
  const w = ruler.clientWidth,
    h = ruler.clientHeight,
    g = ruler.getContext('2d')
  ruler.width = w * dpr
  ruler.height = h * dpr
  g.scale(dpr, dpr)
  const accent = getComputedStyle(ruler).getPropertyValue('--accent').trim()
  const lives = mode === 'human' && layers.people
  const offset = lives ? Math.min(15, Math.max(8, h - 53)) : 0
  tick = Math.max(88, w / 12)
  const position = mode === 'deep' ? geoConvert(year) : year
  const x = (v) => w / 2 + ((v - position) * tick) / step
  if (lives) drawLifeArches(g, features, x, w, offset + 3, accent)
  g.font = '12px sans-serif'
  g.textAlign = 'center'
  let count = mode === 'deep' ? 10 : step === 1 ? 1 : step % 10 ? 5 : 10
  for (let v = Math.floor((position - (w * step) / tick / 2) / step) * step; x(v) < w; v += step) {
    for (let j = 0; j < count; j++) {
      let a = v + (j * step) / count
      if (
        a < (mode === 'deep' ? geoConvert(config.start) : config.start) ||
        (mode === 'deep' && a > config.end)
      )
        continue
      g.globalAlpha = a > config.end ? 0.42 : 1
      g.fillStyle = j ? '#516071' : '#a2adbd'
      g.fillRect(x(a), 7 + offset, 1, j ? (j === 5 ? 17 : 10) : Math.min(25, h - 30 - offset))
    }
    if (
      v < (mode === 'deep' ? geoConvert(config.start) : config.start) ||
      (mode === 'deep' && v > config.end) ||
      x(v) < 36 ||
      x(v) > w - 36 ||
      (!v && mode === 'human' && step === 1)
    )
      continue
    g.globalAlpha = v > config.end ? 0.42 : 1
    g.fillStyle = '#bdc7d5'
    g.fillText(
      !v && mode === 'human' ? '1' : format(mode === 'deep' ? geoConvert(v, true) : v),
      x(!v && mode === 'human' ? 1 : v),
      Math.min(54 + offset, h - 6),
    )
  }
  g.globalAlpha = 1
  if (mode === 'human') {
    const dates = new Set()
    for (const entry of chronicles.values())
      if (layers[entry.layer] && entry.significance >= eventThreshold(zoom, step))
        dates.add(entry.startTime)
    g.fillStyle = accent
    for (const date of dates) {
      if (x(date) < 0 || x(date) > w) continue
      g.beginPath()
      g.arc(x(date), 4 + offset, 2.4, 0, Math.PI * 2)
      g.fill()
    }
  }
  g.fillStyle = accent
  g.fillRect(w / 2 - 1, 2, 2, Math.min(35 + offset, h - 20))
  g.beginPath()
  g.moveTo(w / 2 - 6, 0)
  g.lineTo(w / 2 + 6, 0)
  g.lineTo(w / 2, 9)
  g.fill()
  $('#date').innerHTML = format(year).replace(/ (.+)/, ' <span>$1</span>')
  $('#scale').textContent =
    mode === 'deep' ? 'Scale' : step.toLocaleString('en-US') + (step === 1 ? ' year' : ' years')
  for (let [k, v] of Object.entries({
    min: config.start,
    max: config.end,
    now: year,
    text: format(year),
  }))
    ruler.setAttribute('aria-value' + k, v)
  $('#source').textContent =
    mode === 'human'
      ? layers.borders
        ? boundaryCaption()
        : 'Modern coastline reference'
      : ancient()
        ? 'GPlates · ' + format(-snapshot * 1e6)
        : layers.shelf
          ? 'Estimated sea level · ' + (-seaDrop(-year)).toFixed(1) + ' m'
          : 'Modern coastline reference'
}
function change(v, animate = false) {
  let n = clamp(Math.round(v), config.start, config.end)
  if (mode === 'deep')
    n = n < -100000 ? Math.min(-100000, Math.round(n / 1e7) * 1e7) : Math.round(n / 10) * 10
  if (mode === 'human' && n === 0) n = v < 0 ? -1 : 1
  let before = ancient()
  animateBorders(n, animate)
  config.value = year = n
  if (before !== ancient()) {
    blendGeology()
    renderLayers()
  }
  if (selectedLife && selectedLife.visible(year)) refreshLife()
  else if (selectedRecord && mode === 'human' && conflictOf(selectedRecord).visible(year)) {
    if (!selectedRecord.visible(year)) selectedRecord = conflictOf(selectedRecord)
    renderRecord(selectedRecord)
  } else closeDetails()
  draw()
  timeline()
}
function renderLayers() {
  $('#layers').replaceChildren()
  if (mode === 'deep') {
    const b = document.createElement('button')
    b.textContent = '↗  Doggerland'
    b.style.color = 'var(--gold)'
    b.onclick = () => {
      stop()
      layers.shelf = true
      config.level = 2
      change(-11000)
      lon = 2
      lat = 53
      zoom = 9
      renderLayers()
      draw()
    }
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
      closeDetails()
      draw()
      timeline()
    }
    $('#layers').append(b)
  }
}
function home() {
  ;[lon, lat] = ancient() ? [12, 5] : config.home
  zoom = mode === 'deep' && !ancient() ? 6 : 1
  closeDetails()
  draw()
}
function switchTo(m) {
  stop()
  cancelAnimationFrame(transitionFrame)
  uniforms.progress.value = 1
  mode = m
  config = configs[m]
  document.querySelectorAll('nav button').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === m)
    b.setAttribute('aria-pressed', b.dataset.mode === m)
  })
  year = config.value
  animateBorders(year, false)
  document.body.classList.toggle('geological', mode === 'deep')
  renderLayers()
  home()
  timeline()
}
document.querySelectorAll('nav button').forEach((b) => (b.onclick = () => switchTo(b.dataset.mode)))
$('#fold').onclick = () => $('aside').classList.toggle('folded')
if (innerWidth < 761 || innerHeight < 680) $('aside').classList.add('folded')
$('#reset').onclick = home
// Coalesce input to one preview per display frame. The settled frame restores
// full coast detail and clipping before any point selection.
let cameraFrame = 0,
  cameraTimer
function previewCamera() {
  clearTimeout(cameraTimer)
  if (!cameraFrame)
    cameraFrame = requestAnimationFrame(() => {
      cameraFrame = 0
      navigating = true
      draw()
      cameraTimer = setTimeout(settleCamera, 140)
    })
}
function settleCamera() {
  clearTimeout(cameraTimer)
  if (!cameraFrame && !navigating) return
  cancelAnimationFrame(cameraFrame)
  cameraFrame = 0
  navigating = false
  draw()
  timeline()
}
function magnify(factor, continuous = false) {
  zoom = clamp(zoom * factor, 0.6, 100)
  if (continuous) previewCamera()
  else {
    draw()
    timeline()
  }
}
$('#plus').onclick = () => magnify(1.45)
$('#minus').onclick = () => magnify(1 / 1.45)
$('#full').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
function scaleBy(dir) {
  config.level = clamp(config.level + dir, 0, config.steps.length - 1)
  timeline()
  draw()
}
$('#less').onclick = () => scaleBy(1)
$('#more').onclick = () => scaleBy(-1)
function stop() {
  clearInterval(timer)
  timer = null
  $('#play i').innerHTML = icon('play')
  $('#play').setAttribute('aria-label', 'Play timeline')
}
function play() {
  if (timer) return stop()
  if (year === config.end) change(mode === 'deep' ? -21000 : config.start)
  $('#play i').innerHTML = icon('pause')
  $('#play').setAttribute('aria-label', 'Pause timeline')
  timer = setInterval(
    () => {
      if (mode === 'deep') advanceGeo(1)
      else change(shiftYear(year, Math.max(1, Math.round(step / 10))), true)
      if (year === config.end) stop()
    },
    (ancient() ? 680 : 240) / speed,
  )
}
$('#play').onclick = play
$('#speed').onclick = () => {
  speed = speed === 4 ? 0.5 : speed * 2
  $('#speed').textContent = speed + '×'
  if (timer) {
    stop()
    play()
  }
}
function advanceGeo(dir) {
  let bp = -year
  const amount =
    bp > 100000 || (bp === 100000 && dir < 0)
      ? 1e7
      : bp > 20000 || (bp === 20000 && dir < 0)
        ? 1000
        : bp > 10000 || (bp === 10000 && dir < 0)
          ? 100
          : 10
  change(amount === 1e7 && bp === 1e7 && dir > 0 ? -100000 : year + dir * amount)
}
function advance(dir) {
  stop()
  if (mode === 'deep') advanceGeo(dir)
  else change(shiftYear(year, dir), true)
}
for (const button of document.querySelectorAll('.jump')) {
  const delta = Number(button.dataset.jump)
  button.innerHTML = ('<i>' + icon(delta < 0 ? 'left' : 'right') + '</i>').repeat(
    Math.abs(delta) === 10 ? 2 : 3,
  )
  button.onclick = () => advance(delta)
}
function moveRuler(origin, by) {
  if (mode === 'human') change(shiftYear(origin, Math.round(by)), true)
  else change(geoConvert(Math.min(0, geoConvert(origin) + by), true))
}
for (const button of document.querySelectorAll('#prev,#next,.jump')) {
  const delta = Number(button.dataset.jump) || (button.id === 'prev' ? -1 : 1)
  let delay,
    repeat,
    held = false
  function release() {
    clearTimeout(delay)
    clearInterval(repeat)
  }
  button.onpointerdown = (e) => {
    if (e.button !== 0) return
    held = false
    button.setPointerCapture(e.pointerId)
    delay = setTimeout(() => {
      held = true
      advance(delta)
      repeat = setInterval(() => advance(delta), 350)
    }, 420)
  }
  button.onpointerup = button.onpointercancel = button.onlostpointercapture = release
  button.addEventListener(
    'click',
    (e) => {
      if (held && e.detail) {
        e.stopImmediatePropagation()
        held = false
      }
    },
    true,
  )
}
$('#next').onclick = () => advance(1)
$('#prev').onclick = () => advance(-1)
let scrub
ruler.onpointerdown = (e) => {
  stop()
  ruler.setPointerCapture(e.pointerId)
  scrub = [year, e.clientX]
}
ruler.onpointermove = (e) => {
  if (scrub) moveRuler(scrub[0], ((scrub[1] - e.clientX) * step) / tick)
}
ruler.onpointerup = (e) => {
  if (scrub && Math.abs(e.clientX - scrub[1]) < 4)
    moveRuler(scrub[0], ((e.clientX - innerWidth / 2) * step) / tick)
  scrub = null
}
ruler.onpointercancel = () => (scrub = null)
$('footer').onwheel = (e) => {
  e.preventDefault()
  stop()
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
  if (e.ctrlKey) scaleBy(Math.sign(d))
  else if (d) {
    if (mode === 'deep') advanceGeo(Math.sign(d))
    else moveRuler(year, Math.sign(d) * Math.max(1, (Math.abs(d) * step) / tick))
  }
}
canvas.ondblclick = (e) => {
  if (moved || e.button !== 0) return
  const target = invert(e.clientX, e.clientY)
  if (!target) return
  e.preventDefault()
  closeDetails()
  ;[lon, lat] = target
  magnify(2)
}
canvas.onwheel = (e) => {
  e.preventDefault()
  magnify(Math.exp(-e.deltaY * 0.0017), true)
}
let drag,
  moved,
  pointers = new Map(),
  distance
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, e)
  drag = [e.clientX, e.clientY, lon, lat, r]
  moved = false
}
canvas.onpointermove = (e) => {
  if (!pointers.has(e.pointerId)) return
  pointers.set(e.pointerId, e)
  if (pointers.size === 2) {
    let [a, b] = pointers.values(),
      d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
    if (distance && d) magnify(d / distance, true)
    distance = d
    drag = null
    moved = true
    return
  }
  if (!drag) return
  const [x, y, a, b, size] = drag,
    dx = e.clientX - x,
    dy = e.clientY - y
  if (Math.hypot(dx, dy) > 3) moved = true
  if (!moved) return
  lon = ((((a - dx / (size * rad * Math.max(0.28, Math.cos(b * rad))) + 180) % 360) + 360) % 360) - 180
  lat = clamp(b + dy / (size * rad), -90, 90)
  previewCamera()
}
function closeDetails() {
  const redraw = !!selectedLife
  selectedLife = null
  selectedRecord = null
  detail.hidden = true
  if (redraw) draw()
}
function inspect(title, kind, note, keepPlaying = false) {
  if (!keepPlaying) stop()
  selectedRecord = null
  detail.scrollTop = 0
  detail.hidden = false
  detail.innerHTML =
    '<button aria-label="Close details"><i>' + icon('x') + '</i></button><small></small><h2></h2><p></p>'
  for (let [sel, text] of [
    ['small', kind],
    ['h2', title],
    ['p', note],
  ])
    detail.querySelector(sel).textContent = text
  detail.querySelector('button').onclick = () => closeDetails()
}
function refreshLife() {
  const f = selectedLife
  const index = f.coordinates.findLastIndex((p) => p.startTime <= year)
  const home = f.residences.find((h) => h.period.visible(year))
  const known = f.location(year).status === 'last known'
  detail.querySelector('p').textContent =
    (home
      ? home.place + ' · home base ' + home.period.startTime + '–' + home.period.endTime + '. '
      : '') +
    (known
      ? 'Schematic links · dotted toward later stops. Hollow marker shows the last recorded location before ' +
        format(year) +
        '.'
      : f.note)
  const rows = detail.querySelectorAll('.life-stop')
  rows.forEach((b, i) => {
    b.setAttribute('aria-current', i === index ? 'step' : 'false')
    b.classList.toggle('later', i > index)
  })
  const current = rows[index]
  const list = current.parentElement
  list.scrollTop = current.offsetTop - list.clientHeight / 2 + current.offsetHeight / 2
}
function recordButton(parent, title, action, current = false) {
  const b = document.createElement('button')
  b.textContent = title
  b.onclick = action
  if (current) b.setAttribute('aria-current', 'date')
  parent.append(b)
  return b
}
function jumpRecord(item, date = item.startTime) {
  stop()
  closeDetails()
  layers.borders = layers.wars = layers[item.layer] = true
  configs.human.level = 0
  if (mode !== 'human') switchTo('human')
  else renderLayers()
  ;[lon, lat] = item.focus
  zoom =
    item.id === 'ww1'
      ? 3.1
      : item.id === 'civil'
        ? 4.4
        : item.id === 'gaul'
          ? 7
          : item.kind === 'Theatre'
            ? 5
            : item.kind === 'Campaign'
              ? 7
              : 12
  change(date)
  renderRecord(item)
}
function renderRecord(item) {
  const root = conflictOf(item)
  const range =
    item.when ??
    format(item.startTime) + (item.endTime === item.startTime ? '' : ' – ' + format(item.endTime))
  inspect(item.name, item.kind + ' · ' + range, item.note, true)
  selectedRecord = item
  const panel = document.createElement('div')
  panel.className = 'chronicle'
  detail.append(panel)
  if (item.parentId) {
    const parent = chronicles.get(item.parentId)
    recordButton(panel, '↑ ' + parent.name, () => jumpRecord(parent, year))
  }
  const meta = document.createElement('p')
  meta.textContent =
    item.coverage +
    ' · ' +
    item.temporalPrecision +
    ' precision · significance ' +
    item.significance +
    '/5'
  const coverage = document.createElement('p')
  coverage.className = 'coverage-note'
  const local = ledger.at(year).filter((area) => conflictOf(chronicles.get(area.eventId)) === root)
  const hasControl = local.some((a) => a.occupied)
  coverage.textContent = !layers.borders
    ? 'Control layer hidden'
    : root.id === 'gaul'
      ? 'Approximate sectors · 1 January'
      : item.id === 'africa' || item.parentId === 'africa'
        ? 'Control unknown · event locations only'
        : root.id === 'civil' && year === 1861
          ? 'Secession · 1 January'
          : hasControl
            ? 'Selected fronts · estimated on 1 January'
            : 'Reference map · 1 January'
  panel.append(coverage)
  panel.append(meta)
  const years = document.createElement('div')
  years.className = 'year-strip'
  panel.append(years)
  for (let y = root.startTime; y <= root.endTime; y++) {
    const button = recordButton(
      years,
      String(Math.abs(y)),
      () => {
        stop()
        selectedRecord = root
        change(y, true)
      },
      year === y,
    )
    button.setAttribute('aria-label', format(y))
  }
  const items = [...chronicles.values()].filter(
    (e) => conflictOf(e) === root && e.visible(year) && e !== item && e !== root && e.kind !== 'Theatre',
  )
  const links = new Set([
    ...items.filter((e) => item === root || item.children.includes(e.id)).map((e) => e.id),
    ...item.children,
    ...item.consequences,
  ])
  if (links.size) {
    const heading = document.createElement('strong')
    heading.textContent = 'Explore · ' + format(year)
    panel.append(heading)
    for (const id of links) {
      const child = chronicles.get(id)
      const b = recordButton(panel, child.name, () =>
        jumpRecord(child, child.visible(year) ? year : child.startTime),
      )
      const tag = document.createElement('span')
      tag.textContent = child.visible(year) ? child.kind : format(child.startTime)
      b.append(tag)
    }
  }
  const parties = document.createElement('p')
  parties.textContent = item.participants.join(' · ')
  panel.append(parties)
  for (const key of item.sources) {
    const link = document.createElement('a')
    ;[link.textContent, link.href] = evidence[key]
    link.target = '_blank'
    link.rel = 'noopener'
    panel.append(link)
  }
}
function showFeature(f) {
  if (f.id && chronicles.has(f.id)) {
    stop()
    return renderRecord(f)
  }
  const range =
    format(f.startTime) +
    (f.endTime === null ? ' – ongoing' : f.endTime !== f.startTime ? ' – ' + format(f.endTime) : '')
  inspect(f.name, f.kind + ' · ' + range, f.note)
  if (f.shape !== 'route') return
  selectedLife = f
  const list = document.createElement('div')
  list.className = 'life-stops'
  for (const { point, label } of f.stops) {
    const button = document.createElement('button')
    button.className = 'life-stop'
    const date = document.createElement('span')
    date.textContent = point.startTime < 0 ? -point.startTime + ' BCE' : point.startTime
    button.append(date, label)
    button.onclick = () => {
      stop()
      ;[lon, lat] = point.position
      change(point.startTime)
    }
    list.append(button)
  }
  detail.append(list)
  refreshLife()
  draw()
}
function showArea(a) {
  if (!a) return
  if (a.eventId) {
    const item = chronicles.get(a.eventId)
    inspect(a.displayName, '1 Jan ' + format(a.date) + ' · ' + a.coverage, a.note)
    const nav = document.createElement('div')
    nav.className = 'chronicle'
    detail.append(nav)
    recordButton(nav, 'Explore ' + item.name, () =>
      jumpRecord(item, item.visible(year) ? year : item.startTime),
    )
    return
  }
  if (a.note)
    return inspect(
      a.displayName,
      '1 January ' + a.date + ' · ' + (a.occupied ? 'Military control' : 'Administration'),
      a.note,
    )

  inspect(
    a.displayName,
    boundaryCaption(),
    (polityKey(a.name) === 'Rome'
      ? 'Julius Caesar was assassinated in 44 BCE. The atlas marks the start of imperial rule in 27 BCE, when the Senate gave Octavian the title Augustus. '
      : '') +
      (a.island
        ? (a.estimated ? 'Estimated island affiliation · ' : 'Island affiliation · ') +
          a.affiliation.id +
          '. '
        : 'Historical Basemaps · ') +
      (a.precision < 3
        ? 'Approximate extent. The colour fades where the boundary is uncertain.'
        : 'Generalized outline.') +
      ' The selected year is ' +
      format(year) +
      '.',
  )
}
canvas.onpointerup = (e) => {
  pointers.delete(e.pointerId)
  distance = null
  if (!drag || moved) return
  settleCamera()
  drag = null
  closeDetails()
  let x = e.clientX,
    y = e.clientY
  let hit =
    hits.find((h) => Math.hypot(h.x - x, h.y - y) < 11) ||
    hits.find((h) => Math.abs(h.y - y - 14) < 8 && Math.abs(h.x - x) < h.f.name.length * 3.4)
  if (hit) return showFeature(hit.f)
  let p = invert(x, y)
  if (p && onMapLand(x, y)) {
    let a =
      controlHits.find((a) => politicalInk.isPointInPath(a.path, x * dpr, y * dpr, 'evenodd')) ??
      islandHits.find((a) => politicalInk.isPointInPath(a.path, x * dpr, y * dpr, 'evenodd')) ??
      regions.find(
        (a) => a.alpha > 0.1 && politicalInk.isPointInPath(a.path, x * dpr, y * dpr, 'evenodd'),
      )
    if (a) showArea(a)
  }
}
canvas.onpointercancel = (e) => {
  pointers.delete(e.pointerId)
  drag = null
  distance = null
}
function modal(html) {
  stop()
  $('#content').innerHTML = html
  dialog.showModal()
}
$('#close').onclick = () => dialog.close()
$('#info').onclick = $('#source').onclick = () =>
  modal(`
<h2>World Historic Atlas</h2>
<p>Drag the globe to rotate. Scroll or pinch to zoom. Double-click to centre and zoom in. Drag or scroll the ruler to travel through time. Click the date to jump. In the Human Epoch, click or hold one, two or three chevrons to move 1, 10 or 100 years in either direction.</p>
<p><b>Human Epoch</b> uses 53 <a href="https://github.com/aourednik/historical-basemaps" target="_blank">Historical Basemaps</a> by André Ourednik and contributors (GPL-3.0). Tints distinguish regions and cultures. Maps fade between source dates. Hatching indicates estimated military control on 1 January. Selected fronts are approximate. <a href="data/control-sources.md">Map sources</a>. Ukraine contains information from <a href="https://github.com/zhukovyuri/VIINA">VIINA</a>, made available under <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>.</p>
<p>Search for Gallic Wars, American Civil War or WWI. Blue dots mark event years. With People enabled, thin arcs connect the dated stops in each life. Zoom in and narrow the time scale to reveal more events. Significance is editorial, from 1 (individual) to 5 (global). Evidence labels distinguish recorded events, estimated areas and interpolated base maps. <a href="data/campaign-sources.md">Coverage notes</a>.</p>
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
$('#search').onclick = () => {
  modal(
    '<h2>Search atlas</h2><input placeholder="Places, people, events or regions" aria-label="Search atlas"><div id="results"></div>',
  )
  const input = $('input')
  input.focus()
  input.oninput = () => {
    const q = input.value.toLowerCase().trim(),
      results = $('#results')
    results.replaceChildren()
    function row(name, date, go) {
      let b = document.createElement('button')
      b.textContent = name
      let s = document.createElement('span')
      s.textContent = date
      b.append(s)
      b.onclick = () => {
        dialog.close()
        go()
      }
      results.append(b)
    }
    for (const canal of canals)
      if (q && canal.name.toLowerCase().includes(q)) {
        row(canal.name, format(canal.opened, 'human'), () => {
          layers.canals = true
          switchTo('human')
          ;[lon, lat] = canal.point
          zoom = canal.name === 'Erie Canal' ? 11 : canal.name === 'Corinth Canal' ? 100 : 30
          change(Math.max(config.value, canal.opened))
          inspect(
            canal.name,
            'Infrastructure · ' + canal.opened,
            'Opened in ' +
              canal.opened +
              '. The blue line shows the approximate canal corridor. Temporary closures and rebuilds are omitted.',
          )
        })
      }
    for (const item of matchingEvents(q)) {
      row(item.name, item.kind + ' · ' + format(item.startTime, 'human'), () => jumpRecord(item))
    }
    const matches = features
      .filter((f) => !f.id || !chronicles.has(f.id))
      .filter((f) =>
        q
          ? f.name.toLowerCase().includes(q)
          : [
              'Battle of the Somme',
              'Charles Darwin',
              'Atomic bombing of Hiroshima',
              'Assassination of Franz Ferdinand',
              'Rome',
            ].includes(f.name),
      )
    for (let f of matches) {
      const t =
        f.shape === 'route'
          ? f.visible(configs.human.value)
            ? configs.human.value
            : (f.residences[0]?.period.startTime ?? f.endTime ?? configs.human.end)
          : f.visible(configs.human.value)
            ? configs.human.value
            : f.startTime
      row(f.name, format(t, 'human'), () => {
        layers[f.layer] = true
        switchTo('human')
        ;[lon, lat] = f.anchor(t)
        zoom =
          f.shape === 'area'
            ? Math.min(96, Math.max(4, 4 / Math.abs(f.coordinates[1].longitude - lon)))
            : 1.55
        if (f.shape === 'route') {
          zoom = 1
          config.level = 1
        }
        change(t)
        showFeature(f)
      })
    }
    if (q && 'augustus roman republic roman empire rome'.includes(q))
      row('Augustus · Rome becomes an empire', '27 BCE', () => {
        layers.borders = true
        switchTo('human')
        lon = 15
        lat = 39
        zoom = 2.2
        change(-27)
        showArea(regions.find((a) => polityKey(a.name) === 'Rome'))
      })
    if (q && 'nazi germany'.includes(q))
      row('Nazi Germany', '1933', () => {
        layers.borders = true
        switchTo('human')
        lon = 12
        lat = 51
        zoom = 5
        change(1933)
        showArea(regions.find((a) => a.name === 'Germany'))
      })
    for (const [name, date, x, y, id] of [
      ['Vichy France', 1941, 3.43, 46.13, 'southFrance'],
      ['Fascist Italy', 1923, 12, 43, null],
      ['Occupied Poland', 1940, 21, 52, 'polandWest'],
      ['Ukraine · occupied areas', 2026, 35, 47.5, 'ua2026'],
    ])
      if (q && name.toLowerCase().includes(q))
        row(name, format(date, 'human'), () => {
          layers.borders = true
          switchTo('human')
          lon = x
          lat = y
          zoom = 7
          change(date)
          showArea(id ? controlHits.find((a) => a.id === id) : regions.find((a) => a.name === 'Italy'))
        })
    const seen = new Set()
    for (let t of [...years].sort(
      (a, b) => Math.abs(a - configs.human.value) - Math.abs(b - configs.human.value),
    )) {
      for (let [sourceName, , p] of snapshotRows(t)) {
        const n = sourceName === 'USSR' ? appearance(sourceName, t, '#000000').label : sourceName
        if (seen.has(n) || !(q ? n.toLowerCase().includes(q) : n === 'Roman Empire')) continue
        seen.add(n)
        const date = t === 1938 || t === 1945 ? t + 1 : t
        row(n, format(date, 'human'), () => {
          layers.borders = true
          switchTo('human')
          ;[lon, lat] = p
          zoom = 1.45
          change(date)
          showArea(regions.find((a) => a.name === sourceName))
        })
        if (seen.size === 30) return
      }
    }
    if ('doggerland britain north sea'.includes(q))
      row('Doggerland', '11,000 BP', () => {
        switchTo('deep')
        $('#layers button').click()
      })
    if ('last glacial maximum ice age'.includes(q))
      row('Last Glacial Maximum', '21,000 BP', () => {
        switchTo('deep')
        change(-21000)
        lon = -56
        lat = 60
        zoom = 1
        draw()
      })
    if ('pangaea pangea deep time'.includes(q))
      row('Pangaea', '200 Ma', () => {
        switchTo('deep')
        change(-200000000)
        home()
      })
    if (!results.children.length) results.textContent = 'No matches in this collection.'
  }
  input.oninput()
}
window.onkeydown = (e) => {
  if (dialog.open) return
  if (e.key === 'Escape') closeDetails()
  if (e.key === ' ' && e.target.tagName !== 'BUTTON') {
    e.preventDefault()
    play()
  }
  if (e.key === '/') {
    e.preventDefault()
    $('#search').click()
  }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') advance(e.key === 'ArrowLeft' ? -1 : 1)
  if (e.key === '+' || e.key === '-') magnify(e.key === '+' ? 1.3 : 1 / 1.3)
}
window.onresize = fit
switchTo('human')
fit()
