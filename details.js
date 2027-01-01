// The detail panel follows one selected life or conflict as time changes.
const detail = $('#detail')
let selectedLife = null
let selectedRecord = null
function refreshDetails() {
  if (selectedLife && selectedLife.visible(year)) refreshLife()
  else if (selectedRecord && mode === 'human' && conflictOf(selectedRecord).visible(year)) {
    if (!selectedRecord.visible(year)) selectedRecord = conflictOf(selectedRecord)
    renderRecord(selectedRecord)
  } else closeDetails(false)
}
function closeDetails(redrawMap = true) {
  const redraw = !!selectedLife
  selectedLife = null
  selectedRecord = null
  detail.hidden = true
  if (redraw) markSelectedPerson()
  if (redraw && redrawMap) draw()
}
function inspect(title, kind, note, keepPlaying = false) {
  if (!keepPlaying) stopPlayback()
  selectedLife = null
  selectedRecord = null
  markSelectedPerson()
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
  const index = f.stopIndex(year)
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
  if (!current) return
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
  layers.borders = layers.wars = layers[item.layer] = true
  const magnification =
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
  switchTo('human', { date, center: item.focus, magnification, level: 0 })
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
        stopPlayback()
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
    stopPlayback()
    return renderRecord(f)
  }
  const range =
    format(f.startTime) +
    (f.endTime === null ? ' – ongoing' : f.endTime !== f.startTime ? ' – ' + format(f.endTime) : '')
  inspect(f.name, f.kind + ' · ' + range, f.note)
  if (f.shape !== 'route') return
  selectedLife = f
  markSelectedPerson()
  detail.style.setProperty('--person', personColor(f))
  const list = document.createElement('div')
  list.className = 'life-stops'
  for (const { point, label } of f.stops) {
    const button = document.createElement('button')
    button.className = 'life-stop'
    const date = document.createElement('span')
    date.textContent = point.startTime < 0 ? -point.startTime + ' BCE' : point.startTime
    button.append(date, label)
    button.onclick = () => {
      stopPlayback()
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

  if (a.name === 'South Sudan' || (a.name === 'Sudan' && year >= 2010)) {
    const current =
      year < 2012
        ? 'The 1 January map still shows a united Sudan. '
        : 'The boundary is approximate. The status of Abyei remains disputed. '
    return inspect(
      a.displayName,
      '1 January ' + format(year) + ' · Political boundary',
      'South Sudan became independent on 9 July 2011 and joined the United Nations on 14 July. ' +
        current +
        'WoHiAt shows the split from 1 January 2012.',
    )
  }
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
        : (a.evidence?.source || 'Historical Basemaps') + ' · ') +
      (a.disputed ? 'Disputed boundary. Other claims may overlap. ' : '') +
      (a.precision < 3
        ? 'Approximate extent. The colour fades where the boundary is uncertain.'
        : 'Generalized outline.') +
      ' The selected year is ' +
      format(year) +
      '.',
  )
}
