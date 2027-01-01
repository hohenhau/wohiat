// Axis units are calendar years in human history and adaptive intervals in
// geological time. Drawing, dragging and clicking use the same conversion.
function rulerScale(mode, config, year, width) {
  const geological = mode === 'deep'
  const step = config.steps[config.level]
  const unitsPerPixel = step / Math.max(88, width / 12)
  const position = geological ? geoConvert(year) : calendarIndex(year)
  const x = (value) =>
    width / 2 + ((geological ? value : calendarIndex(value)) - position) / unitsPerPixel
  const shift = (distance) =>
    geological
      ? geoConvert(Math.min(0, position + distance * unitsPerPixel), true)
      : shiftYear(year, Math.round(distance * unitsPerPixel))
  return { x, shift, step, width, position, unitsPerPixel, geological }
}

// Keep the first and last dates, coalescing intermediate stops at broad scales.
// The visible span anchors the name even when both endpoints are off screen.
function lifeSpans(features, { x, width }) {
  const spans = []
  for (const life of features) {
    if (life.layer !== 'people' || !life.stops?.length) continue
    const start = x(life.startTime)
    const end = x(life.endTime ?? life.stops.at(-1).point.startTime)
    if (start > width || end < 0) continue
    const points = [start]
    for (const { point } of life.stops) {
      const px = x(point.startTime)
      if (px - points.at(-1) >= 6 && end - px >= 6) points.push(px)
    }
    if (end > start) points.push(end)
    const anchor = (Math.max(0, start) + Math.min(width, end)) / 2
    spans.push({ life, points, anchor })
  }
  return spans.sort((a, b) => a.anchor - b.anchor)
}

// Pack adjacent names together, leaving isolated names centred above their arcs.
// A second row is useful on phones when centuries fit into a few pixels.
function lifeLabels(spans, width, measure) {
  const gap = 12
  const labels = spans.map(({ life, anchor }) => ({
    life,
    name: life.name,
    anchor,
    width: measure(life.name),
  }))
  const total = labels.reduce((sum, item) => sum + item.width + gap, 0)
  const rows =
    total <= width
      ? [labels]
      : [labels.filter((_, i) => i % 2 === 0), labels.filter((_, i) => i % 2 === 1)]
  const placed = []
  for (const [row, items] of rows.entries()) {
    const groups = []
    for (const item of items) {
      if (item.width + gap > width) continue
      let group = { items: [item], left: item.anchor - item.width / 2, width: item.width }
      while (groups.length && groups.at(-1).left + groups.at(-1).width + gap > group.left) {
        const prev = groups.pop()
        const overlap = prev.left + prev.width + gap - group.left
        group = {
          items: prev.items.concat(group.items),
          left: prev.left - (overlap * group.items.length) / (prev.items.length + group.items.length),
          width: prev.width + gap + group.width,
        }
      }
      groups.push(group)
    }
    let right = width - gap / 2
    for (const group of groups.slice().reverse()) {
      group.left = Math.min(group.left, right - group.width)
      right = group.left - gap
    }
    let left = gap / 2
    for (const group of groups) {
      left = Math.max(left, group.left)
      for (const item of group.items) {
        if (left + item.width > width - gap / 2) break
        placed.push({ ...item, row, x: left + item.width / 2 })
        left += item.width + gap
      }
    }
  }
  return placed
}

function drawLives(g, spans, width, height) {
  if (!spans.length) return { baseline: 0, labels: [] }
  g.save()
  const compact = width < 600 || height < 70
  g.font = '500 ' + (compact ? 11 : 12) + 'px system-ui, sans-serif'
  g.textAlign = 'center'
  const labels = lifeLabels(spans, width, (name) => g.measureText(name).width)
  const labelHeight = labels.some((label) => label.row === 1) ? 28 : 15
  const baseline = labelHeight + Math.min(15, Math.max(8, height - labelHeight - 40))
  for (const label of labels) {
    const y = 11 + label.row * 13
    g.strokeStyle = personColor(label.life)
    if (Math.abs(label.anchor - label.x) > label.width / 2) {
      g.globalAlpha = 0.4
      g.beginPath()
      g.moveTo(label.x, y + 2)
      g.lineTo(label.anchor, baseline - 3)
      g.stroke()
      g.globalAlpha = 1
    }
  }
  g.lineWidth = 1.15
  for (const { points, life, gradient } of spans) {
    g.fillStyle = g.strokeStyle = gradient ?? personColor(life)
    g.globalAlpha = gradient ? 1 : 0.55
    g.beginPath()
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i]
      if (b < 0 || a > width) continue
      const rise = Math.min(baseline - labelHeight - 1, (b - a) * 0.34)
      g.moveTo(a, baseline)
      g.quadraticCurveTo((a + b) / 2, baseline - 2 * rise, b, baseline)
    }
    g.stroke()
    g.globalAlpha = 0.85
    for (const px of points) {
      if (px < 0 || px > width) continue
      g.beginPath()
      g.arc(px, baseline, px === points[0] || px === points.at(-1) ? 2.2 : 1.5, 0, Math.PI * 2)
      g.fill()
    }
  }
  g.restore()
  return { baseline, labels }
}

function drawTicks(g, scale, config, top, h) {
  const { step, x, width, position, unitsPerPixel, geological } = scale
  const count = geological ? 10 : step === 1 ? 1 : step % 10 ? 5 : 10
  const start = geological ? geoConvert(config.start) : config.start
  const first = Math.floor((position - (width * unitsPerPixel) / 2) / step) * step
  const labelY = Math.min(top + 47, h - 7)
  const major = Math.max(6, Math.min(25, labelY - top - 14))
  g.font = '12px sans-serif'
  g.textAlign = 'center'
  for (let v = first; x(v) < width; v += step) {
    for (let j = 0; j < count; j++) {
      const value = v + (j * step) / count
      if (value < start || (geological && value > config.end)) continue
      // At the era boundary mark 1 once, even when it is also a minor tick.
      if (!geological && ((value === 0 && step === 1) || (value === 1 && j > 0))) continue
      const date = !geological && value === 0 ? 1 : value
      const px = x(date)
      g.globalAlpha = date > config.end ? 0.42 : 1
      g.fillStyle = j ? '#516071' : '#a2adbd'
      g.fillRect(px, top, 1, j === 0 ? major : major * (j === 5 ? 0.68 : 0.4))
      if (j !== 0) continue
      const label = format(geological ? geoConvert(date, true) : date, geological ? 'deep' : 'human')
      const half = g.measureText(label).width / 2
      if (px < half || px > width - half) continue
      g.fillStyle = '#bdc7d5'
      g.fillText(label, px, labelY)
    }
  }
  g.globalAlpha = 1
  return top + major + 3
}

function drawRuler(g, scale, config, height, accent, lives, dates) {
  const { width, x } = scale
  const { baseline, labels } = drawLives(g, lives, width, height)
  const markerY = baseline || 4
  const bottom = drawTicks(g, scale, config, markerY + 5, height)
  g.fillStyle = accent
  for (const date of dates) {
    const px = x(date)
    if (px < 0 || px > width) continue
    g.beginPath()
    g.arc(px, markerY, 2.4, 0, 2 * Math.PI)
    g.fill()
  }
  // Start the playhead below the names. It should never bisect a label.
  const top = Math.max(0, markerY - 9)
  g.fillRect(width / 2 - 1, top + 2, 2, bottom - top - 2)
  g.beginPath()
  g.moveTo(width / 2 - 6, top)
  g.lineTo(width / 2 + 6, top)
  g.lineTo(width / 2, top + 9)
  g.fill()
  return labels
}

function timelineCaption() {
  if (mode === 'human') return layers.borders ? boundaryCaption() : 'Modern coastline reference'
  if (ancient()) return 'GPlates · ' + format(-snapshot * 1e6)
  return layers.shelf
    ? 'Estimated sea level · ' + (-seaDrop(-year)).toFixed(1) + ' m'
    : 'Modern coastline reference'
}

function timeline() {
  if (!dpr) return // fit() supplies canvas dimensions on first load.
  const width = ruler.clientWidth,
    height = ruler.clientHeight
  const scale = rulerScale(mode, config, year, width)
  const g = ruler.getContext('2d')
  if (ruler.width !== Math.round(width * dpr)) ruler.width = Math.round(width * dpr)
  if (ruler.height !== Math.round(height * dpr)) ruler.height = Math.round(height * dpr)
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, width, height)
  const accent = getComputedStyle(ruler).getPropertyValue('--accent').trim()
  const lives = mode === 'human' && layers.people ? lifeSpans(atlasData.people, scale) : []
  for (const span of lives) {
    const life = span.life
    if (life !== selectedLife || life.stops.length < 2) continue
    const start = scale.x(life.startTime)
    const end = scale.x(life.stops.at(-1).point.startTime)
    if (end <= start) continue
    const gradient = g.createLinearGradient(start, 0, end, 0)
    life.stops.forEach(({ point }, i) =>
      gradient.addColorStop((scale.x(point.startTime) - start) / (end - start), routeColor(life, i)),
    )
    span.gradient = gradient
  }
  const dates = new Set()
  if (mode === 'human') {
    const threshold = eventThreshold(zoom, scale.step)
    for (const entry of chronicles.values())
      if (layers[entry.layer] && entry.significance >= threshold) dates.add(entry.startTime)
  }
  const labels = drawRuler(g, scale, config, height, accent, lives, dates)
  renderLifeButtons(labels, width, height)
  const date = format(year)
  $('#date').innerHTML = date.replace(/ (.+)/, ' <span>$1</span>')
  $('#scale').textContent =
    mode === 'deep'
      ? 'Scale'
      : scale.step.toLocaleString('en-US') + (scale.step === 1 ? ' year' : ' years')
  for (const [key, value] of Object.entries({
    min: config.start,
    max: config.end,
    now: year,
    text: date,
  }))
    ruler.setAttribute('aria-value' + key, value)
  $('#source').textContent = timelineCaption()
}

// Reuse buttons while scrubbing so keyboard focus survives a redraw.
function markSelectedPerson() {
  for (const button of $('#timelinePeople').children)
    button.setAttribute('aria-pressed', selectedLife?.id === button.dataset.person)
}
function renderLifeButtons(labels, width, height) {
  const container = $('#timelinePeople')
  const existing = new Map([...container.children].map((b) => [b.dataset.person, b]))
  for (const { life, x, row } of labels) {
    let button = existing.get(life.id)
    if (!button) {
      button = document.createElement('button')
      button.type = 'button'
      button.dataset.person = life.id
      button.textContent = life.name
      button.style.setProperty('--person', personColor(life))
      button.title = life.name + ' · ' + format(life.startTime) + ' – ' + format(life.endTime)
      button.onclick = () => {
        stopPlayback()
        if (selectedLife === life) return closeDetails()
        const target = featureDestination(life, year)
        ;[lon, lat] = target.center
        zoom = Math.min(zoom, 4)
        change(target.date)
        showFeature(life)
      }
    }
    existing.delete(life.id)
    button.style.left = x + 'px'
    button.style.top = row * 13 + 'px'
    button.style.fontSize = width < 600 || height < 70 ? '11px' : '12px'
    if (!button.isConnected) container.append(button)
  }
  for (const stale of existing.values()) stale.remove()
  markSelectedPerson()
}
