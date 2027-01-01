// A view describes a camera and selection. It never contains executable URLs or map data.
function encodeView({ mode, year, lon, lat, zoom, level, layers, person, record }) {
  const values = new URLSearchParams({
    v: 1,
    mode,
    year,
    lon: +lon.toFixed(5),
    lat: +lat.toFixed(5),
    zoom: +zoom.toFixed(4),
    level,
    layers: Object.keys(layers)
      .filter((key) => layers[key])
      .join(','),
  })
  if (person) values.set('person', person)
  if (record) values.set('record', record)
  return '#' + values
}
function decodeView(text, configs, layerKeys) {
  const start = text.indexOf('#')
  if (start < 0 || text.length > 4096) return null
  const p = new URLSearchParams(text.slice(start + 1).trim())
  const mode = p.get('mode')
  if (p.get('v') !== '1' || !['human', 'deep'].includes(mode) || !p.has('layers')) return null
  const numbers = ['year', 'lon', 'lat', 'zoom', 'level'].map((key) =>
    p.get(key)?.trim() ? Number(p.get(key)) : NaN,
  )
  if (!numbers.every(Number.isFinite)) return null
  const [date, lon, lat, magnification, level] = numbers
  if (
    !Number.isInteger(level) ||
    level < 0 ||
    level >= configs[mode].steps.length ||
    Math.abs(lat) > 90 ||
    magnification < 0.6 ||
    magnification > 100 ||
    Math.abs(lon) > 1e6
  )
    return null
  const enabled = new Set(p.get('layers').split(','))
  const layers = Object.fromEntries(layerKeys.map((key) => [key, enabled.has(key)]))
  if (layers.terrain && layers.satellite) return null
  return {
    mode,
    date: boundedDate(date, mode, configs[mode]),
    center: [(((lon % 360) + 540) % 360) - 180, lat],
    magnification,
    level,
    layers,
    person: p.get('person'),
    record: p.get('record'),
  }
}

function restoreView(text) {
  const view = decodeView(text, configs, Object.keys(layers))
  if (!view) return false
  Object.assign(layers, view.layers)
  switchTo(view.mode, view)
  if (mode === 'human') {
    const life = atlasData.people.find((f) => f.id === view.person)
    const record = chronicles.get(view.record)
    if (layers.people && life?.visible(year)) showFeature(life)
    else if (record?.visible(year) && layers[record.layer]) renderRecord(record)
  }
  return true
}
function shareView() {
  const hash = encodeView({
    mode,
    year,
    lon,
    lat,
    zoom,
    level: config.level,
    layers,
    person: selectedLife?.id,
    record: selectedRecord?.id,
  })
  const hosted = ['https:', 'http:'].includes(location.protocol)
  const value = hosted ? location.origin + location.pathname + hash : hash
  modal(`<h2>Share view</h2>
    <p>${hosted ? 'Copy this link to reopen the same map, date and layers.' : 'Copy this code to share the same map, date and layers. In another copy of WoHiAt, open Share view, paste the code here and choose Open view.'}</p>
    <form><input aria-label="View link or code" required autocomplete="off" spellcheck="false">
    <button id="copyView" type="button">Copy ${hosted ? 'link' : 'code'}</button>
    <button>Open view →</button></form><p role="status"></p>`)
  const input = $('#content input')
  const status = $('#content [role=status]')
  input.value = value
  input.select()
  $('#copyView').onclick = async () => {
    input.select()
    try {
      await navigator.clipboard.writeText(input.value)
      status.textContent = 'Copied'
    } catch {
      status.textContent = 'Press ⌘C or Ctrl+C to copy the selection.'
    }
  }
  input.oninput = () => {
    input.setCustomValidity('')
    status.textContent = ''
  }
  input.form.onsubmit = (e) => {
    e.preventDefault()
    if (!restoreView(input.value)) {
      input.setCustomValidity('Enter a valid WoHiAt view link or code.')
      return input.reportValidity()
    }
    dialog.close()
  }
}
