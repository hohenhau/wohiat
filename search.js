// Preserve the current date whenever a feature is already visible.
function featureDestination(feature, current) {
  const route = feature.shape === 'route'
  let date = current
  if (!feature.visible(current))
    date = route
      ? (feature.residences[0]?.period.startTime ??
        feature.stops[Math.floor(feature.stops.length / 2)].point.startTime)
      : feature.startTime
  const center = feature.anchor(date)
  if (route) return { date, center, magnification: 1 }
  if (feature.layer === 'cities') return { date, center, magnification: 5 }
  const magnification =
    feature.shape === 'area'
      ? Math.min(96, Math.max(4, 4 / Math.abs(feature.coordinates[1].longitude - center[0])))
      : 1.55
  return { date, center, magnification }
}

function openSearch() {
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
          switchTo('human', {
            center: canal.point,
            date: Math.max(configs.human.value, canal.opened),
            magnification: canal.name === 'Erie Canal' ? 11 : canal.name === 'Corinth Canal' ? 100 : 30,
          })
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
    const matches = atlasData.features
      .filter((f) => !f.id || !chronicles.has(f.id))
      .filter((f) =>
        q
          ? f.name.toLowerCase().includes(q)
          : [
              'Battle of the Somme',
              'Charles Darwin',
              'Atomic bombing of Hiroshima',
              'Atomic bombing of Nagasaki',
              'Assassination of Franz Ferdinand',
              'Rome',
            ].includes(f.name),
      )
    for (const f of matches) {
      const target = featureDestination(f, configs.human.value)
      row(f.name, format(target.date, 'human'), () => {
        layers[f.layer] = true
        switchTo('human', target)
        showFeature(f)
      })
    }
    function regionResult(name, date, center, magnification, find) {
      row(name, format(date, 'human'), () => {
        layers.borders = true
        switchTo('human', { center, date, magnification })
        showArea(find())
      })
    }
    if (q && 'augustus roman republic roman empire rome'.includes(q))
      regionResult('Augustus · Rome becomes an empire', -27, [15, 39], 2.2, () =>
        regions.find((a) => polityKey(a.name) === 'Rome'),
      )
    if (q && 'nazi germany'.includes(q))
      regionResult('Nazi Germany', 1933, [12, 51], 5, () => regions.find((a) => a.name === 'Germany'))
    for (const [name, date, center, id] of [
      ['Vichy France', 1941, [3.43, 46.13], 'southFrance'],
      ['Fascist Italy', 1923, [12, 43], null],
      ['Occupied Poland', 1940, [21, 52], 'polandWest'],
      ['Ukraine · occupied areas', 2026, [35, 47.5], 'ua2026'],
    ])
      if (q && name.toLowerCase().includes(q))
        regionResult(name, date, center, 7, () =>
          id ? controlHits.find((a) => a.id === id) : regions.find((a) => a.name === 'Italy'),
        )
    const seen = new Set()
    for (let t of [...years].sort(
      (a, b) => Math.abs(a - configs.human.value) - Math.abs(b - configs.human.value),
    )) {
      for (let [sourceName, , p] of atlasData.territories.readRows(t)) {
        const n = territoryLabel(sourceName, t)
        const matchesQuery =
          n.toLowerCase().includes(q) ||
          (n === 'Dutch East Indies' &&
            ['netherlands indies', 'netherlands east indies'].some((alias) => alias.includes(q))) ||
          (n === 'Kingdom of Kongo' && 'kingdom of congo'.includes(q))
        if (seen.has(n) || !(q ? matchesQuery : n === 'Roman Empire')) continue
        seen.add(n)
        const date = t === 1938 || t === 1945 ? t + 1 : t
        if (t === 2012 && (n === 'Sudan' || n === 'South Sudan')) {
          regionResult(n, Math.max(date, configs.human.value), [30, 12], 5, () =>
            regions.find((a) => a.name === sourceName),
          )
        } else
          regionResult(
            n,
            date,
            p,
            1.45,
            () => regions.find((a) => a.name === sourceName) ?? regions.find((a) => a.displayName === n),
          )
        if (seen.size === 30) return
      }
    }
    if ('doggerland britain north sea'.includes(q)) row('Doggerland', '11,000 BP', visitDoggerland)
    if ('last glacial maximum ice age'.includes(q))
      row('Last Glacial Maximum', '21,000 BP', () =>
        switchTo('deep', { date: -21000, center: [-56, 60], magnification: 1 }),
      )
    if ('pangaea pangea deep time'.includes(q))
      row('Pangaea', '200 Ma', () => switchTo('deep', { date: -200000000 }))
    if (!results.children.length) results.textContent = 'No matches in this collection.'
  }
  input.oninput()
}
