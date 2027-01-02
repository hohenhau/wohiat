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
  if (redraw && redrawMap) {
    draw()
    timeline()
  }
}
function inspect(title, kind, note, keepPlaying = false) {
  if (!keepPlaying) stopPlayback()
  if (selectedLife) closeDetails()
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
  const key = document.createElement('div')
  key.className = 'route-key'
  key.style.setProperty('--route', 'linear-gradient(to right,' + routePalette.join(',') + ')')
  for (const i of new Set([0, Math.floor((f.stops.length - 1) / 2), f.stops.length - 1])) {
    const tick = document.createElement('span')
    tick.textContent = periodYear(f.stops[i].point.startTime)
    if (i > 0 && i < f.stops.length - 1) tick.style.left = (i / (f.stops.length - 1)) * 100 + '%'
    tick.style.color = routeColor(f, i)
    key.append(tick)
  }
  detail.append(key)
  const list = document.createElement('div')
  list.className = 'life-stops'
  for (const [i, { point, label }] of f.stops.entries()) {
    const button = document.createElement('button')
    button.className = 'life-stop'
    button.style.setProperty('--stop', routeColor(f, i))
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
  timeline()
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
  if (a.note) {
    const period = historicalPeriods[a.displayName]
      ? territoryPeriod(a, year, atlasData.territories)
      : { range: '1 January ' + a.date, sources: [] }
    inspect(
      a.displayName,
      period.range + ' · ' + (a.occupied ? 'Military control' : 'Administration'),
      a.note,
    )
    sourceField(
      {
        maps:
          a.id === 'upperSilesia'
            ? [dateReferences.upperSilesia, dateReferences.katowice]
            : [['WoHiAt · Annual control maps', 'data/control-sources.md']],
        dates: period.sources.map((key) => dateReferences[key]),
      },
      a,
      period,
    )
    return
  }

  const plan = transitionPlan(shown)
  const period = territoryPeriod(a, year, atlasData.territories)
  const sources = mapSources(a, period, plan)
  const notes = []
  if (period.milestone) notes.push(period.milestone)
  if (colonialSuccessors[a.name] === a.displayName) {
    notes.push(
      'Approximate extent. The ' +
        periodYear(a.date) +
        ' outline for ' +
        a.name +
        ' may include land held by several successor states.',
    )
  }
  if (a.colonyOf) notes.push('Colonial administration · ' + a.colonyOf)
  else if (a.island)
    notes.push((a.estimated ? 'Estimated affiliation · ' : 'Island affiliation · ') + a.affiliation.id)
  if (a.name === 'East Prussia')
    notes.push('German province separated from the rest of Germany by the Polish Corridor.')
  if (a.name === 'Danzig' && year >= 1921 && year < 1940)
    notes.push('Free City under League of Nations protection.')
  if (territoryName(a.name) === 'Dutch East Indies')
    notes.push(
      'These maps generalise colonial claims. Control varied across the islands. Britain administered Java from 1811 to 1816.',
    )
  if (a.disputed) notes.push('Disputed boundary. Other claims may overlap.')
  if (a.territoryType === 'homeland' && a.precision < 3)
    notes.push(
      'Approximate homeland. Areas of settlement, travel and seasonal use could overlap and change over time.',
    )
  else if (a.precision < 3) notes.push('Approximate extent with uncertain boundaries.')
  if (a.name === 'South Sudan' || (a.name === 'Sudan' && year >= 2010))
    notes.push(
      'South Sudan became independent on 9 July 2011 and joined the United Nations on 14 July. WoHiAt shows the split from 1 January 2012. The status of Abyei remains disputed.',
    )
  if (a.name === 'Kingdom of Kongo')
    notes.push(
      'This kingdom centred on Mbanza Kongo is distinct from the later French and Belgian colonies.',
    )
  if (a.displayName === 'Roman Empire')
    notes.push('The end date refers to the western empire. The eastern empire continued until 1453.')
  inspect(a.displayName, (period.coverage ? 'Map coverage · ' : '') + period.range, notes.join(' · '))
  if (!notes.length) detail.querySelector('p').hidden = true
  sourceField(sources, a, period)
}

function sourceField(sources, area, period) {
  const button = document.createElement('button')
  button.className = 'map-source'
  button.type = 'button'
  button.innerHTML = '<span>Source</span><strong></strong>' + icon('right')
  button.querySelector('strong').textContent = area.note
    ? 'Control maps'
    : area.island
      ? 'Island affiliations'
      : 'Historical Basemaps'
  detail.append(button)
  button.onclick = () => {
    modal('<div class="map-references"></div>')
    const panel = $('.map-references')
    function add(tag, text) {
      const el = document.createElement(tag)
      el.textContent = text
      panel.append(el)
      return el
    }
    function link([title, url]) {
      const el = add('a', title + ' ↗')
      el.href = url
      el.target = '_blank'
      el.rel = 'noopener noreferrer'
    }
    add('h2', area.displayName)
    add('h3', 'Map sources · ' + periodYear(year))
    if (area.note)
      add(
        'p',
        'The annual overlay shows estimated control on 1 January. The accompanying notes list the sources for each reconstruction.',
      )
    else
      add(
        'p',
        'André Ourednik and contributors · Historical Basemaps · GPL-3.0. ' +
          (sources.maps.filter(([title]) => title.startsWith('Historical Basemaps')).length > 1
            ? 'The display blends the two dated maps. '
            : '') +
          'WoHiAt simplifies the outlines and aligns them with the coastline.',
      )
    if (sources.maps.includes(dateReferences.eastPrussia))
      add(
        'p',
        'WoHiAt uses a shared German–Polish frontier based on the 1930 outline, with the Upper Silesian partition drawn from the League of Nations map.',
      )
    sources.maps.forEach(link)
    if (area.island)
      add(
        'p',
        area.estimated
          ? 'The island’s affiliation is inferred from nearby geography or surrounding dates.'
          : 'WoHiAt matches land outlines to dated territories using its island affiliation table.',
      )
    if (area.colonyOf)
      add(
        'p',
        'The stripes use the colour of ' +
          area.colonyOf +
          '. WoHiAt combines the source’s dependency records with dated editorial corrections.',
      )
    if (area.territoryType === 'homeland' && area.precision < 3)
      add(
        'p',
        'WoHiAt softens the source polygon because the map alone cannot establish an exact boundary. Blank areas can reflect gaps in the records.',
      )
    if (area.name === 'Kingdom of Kongo')
      add('p', 'WoHiAt corrects the French affiliation in the 1878 and 1880 records for this kingdom.')
    if (area.note && !sources.dates.length) return
    add('h3', (period.coverage ? 'Map coverage' : 'Period') + ' · ' + period.range)
    if (period.coverage)
      add(
        'p',
        'These are the available consecutive map records for this name. The founding and end dates are unverified.',
      )
    else {
      if (period.sources.includes('factbook'))
        add(
          'p',
          'The start year follows a state formation, independence or constitutional milestone. Earlier states may have used the same name.',
        )
      sources.dates.forEach(link)
    }
  }
}
