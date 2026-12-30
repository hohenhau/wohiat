// Occupation is a dated overlay. The state's outline remains visible.
function controlYear(v) {
  return Math.round(v)
}
function controlCaption(y) {
  if (y >= 1861 && y <= 1866)
    return (
      'American Civil War · 1 Jan ' +
      y +
      (y === 1861 ? ' · secession' : y === 1866 ? ' · war ended' : ' · estimated control')
    )
  if (y >= 2015 && y <= 2026) return 'Ukraine · 1 Jan ' + y + (y < 2023 ? ' · estimate' : ' · VIINA')
  if ((y >= 1915 && y <= 1918) || (y >= 1940 && y <= 1945))
    return 'Selected fronts · 1 Jan ' + y + ' · estimate'
  if (y >= 1923 && y <= 1939) return '1 Jan ' + y + ' · European regimes'
  return ''
}
function controlAreas(y) {
  const result = []
  function zone(id, name, power, point, note, occupied = true, parts = fronts[id]) {
    result.push({
      id,
      name,
      displayName: name,
      power,
      point,
      note,
      occupied,
      parts,
      primary: !!point,
      alpha: 1,
    })
  }
  if (y >= 1861 && y <= 1865) {
    const notes = {
      1861: 'South Carolina had seceded in December 1860. The Confederacy had yet to form and Fort Sumter remained under federal control.',
      1862: 'Eleven states had seceded. Union forces held much of northwestern Virginia and a few coastal positions.',
      1863: 'Union forces had taken Nashville, Memphis and New Orleans. Vicksburg remained in Confederate hands.',
      1864: 'The fall of Vicksburg and Port Hudson gave the Union control of the Mississippi, splitting Confederate territory.',
      1865: 'Union forces had taken Savannah and repelled the Confederate advance on Nashville. The main Confederate armies surrendered that spring.',
    }
    const name = y === 1861 ? 'South Carolina' : 'Confederate States'
    zone(
      'civil' + y,
      name,
      name,
      y === 1861 ? [-80.9, 34] : [-84.4, 32.7],
      notes[y] +
        ' The shaded extent is schematic. Border-state campaigns and small garrisons are omitted.',
      y !== 1861,
      civilWar[y],
    )
  }
  const germany = 'Germany',
    ussr = 'USSR'
  if (y >= 1915 && y <= 1918)
    zone(
      'west' + y,
      'German occupation',
      'German Empire',
      null,
      'Approximate Western Front in France, Belgium and Luxembourg.',
    )
  if (y >= 1940 && y <= 1945) {
    const polish = 'Poland remained a state under occupation, with a government in exile.'
    if (y <= 1941) {
      zone('polandWest', 'German occupation of Poland', germany, [19.25, 52.4], polish)
      zone('polandEast', 'Soviet occupation of Poland', ussr, [25.1, 51.25], polish)
      zone(
        'vilnius',
        'Vilnius region',
        y === 1940 ? 'Lithuania' : ussr,
        null,
        'Vilnius was transferred to Lithuania in 1939. The USSR occupied Lithuania in 1940.',
        y !== 1940,
      )
    } else if (y < 1945) zone('poland', 'German occupation of Poland', germany, [21.6, 52], polish)
    else {
      zone('poland45west', 'German occupation of Poland', germany, [18.8, 52], polish)
      zone(
        'poland45east',
        'Soviet-held eastern front',
        ussr,
        [25, 51.4],
        'A simplified front before Soviet forces entered Warsaw in January 1945.',
      )
    }
    zone(
      'czech',
      'Protectorate of Bohemia and Moravia',
      germany,
      null,
      'German occupation from March 1939.',
    )
    if (y >= 1941 && y <= 1944) {
      zone(
        'lowCountries',
        'German occupation',
        germany,
        null,
        'German occupation of Belgium, Luxembourg and the Netherlands.',
      )
      const note =
        'The Vichy regime governed under the armistice. Axis forces also occupied the southern zone in November 1942.'
      if (y <= 1942) {
        zone('northFrance', 'German occupation of France', germany, [1.15, 48.55], note)
        zone('southFrance', 'Vichy France', 'Vichy France', [3.43, 45.55], note, false)
      } else {
        zone(
          y === 1943 ? 'france43' : 'france44',
          'German occupation of France',
          germany,
          [1.15, 48.55],
          note,
        )
        if (y === 1943) zone('italianZone', 'Italian occupation of France', 'Italy', null, note)
      }
    }
    if (y >= 1944)
      zone(
        y === 1944 ? 'italy44' : 'italy45',
        'Italian Social Republic',
        'Italian Social Republic',
        [10.1, 45.1],
        "Mussolini's German-backed regime in northern Italy. The military front is approximate.",
      )
  }
  if (y >= 2015 && y <= 2026) {
    const key = y === 2015 ? 2015 : Math.max(2022, y)
    zone(
      'ua' + key,
      'Ukraine · occupied areas',
      'Russia',
      null,
      'Hatching shows estimated Russian or Russian-backed control within Ukraine. The international boundary remains visible. ' +
        (y < 2023
          ? 'Approximation from the pre-invasion line on 23 February 2022, with a separate 2015 estimate around Debaltseve.'
          : 'VIINA settlement estimates for 1 January ' + y + '. Local front lines are generalized.'),
      true,
      ukraineControl[key],
    )
  }
  return result
}
function controlLabels(entries, y) {
  for (const area of entries) {
    if (y >= 1862 && y <= 1865 && /^United States( of America)?$/.test(area.name)) {
      area.point = [-89, 40.5]
      area.displayName = 'Union'
    }
    if (y >= 1940 && y <= 1945 && area.name === 'Poland') area.primary = false
    if (
      y >= 1941 &&
      y <= 1944 &&
      ['Belgium', 'Netherlands', 'Luxembourg', 'France'].includes(area.name)
    ) {
      area.primary = area.name === 'France' && y >= 1943
      if (area.primary) {
        area.displayName = 'Vichy France'
        area.point = [3.43, 46.13]
      }
    }
    if (y >= 1940 && y <= 1945 && area.name === 'Czechoslovakia') {
      area.displayName = 'Slovakia'
      area.point = [19.2, 48.7]
    }
    if (y >= 1923 && y <= 1945 && area.name === 'Italy') {
      if (area.point[0] > 20) area.primary = false
      else if (y >= 1944) area.point = [15.1, 40.5]
    }
    if (y >= 1915 && y <= 1918 && ['Belgium', 'Luxembourg'].includes(area.name)) area.primary = false
  }
}
let controlHits = [],
  controlView = ''
const controlPaths = new Map()
function renderControl(c, v) {
  if (controlView !== viewKey) {
    controlPaths.clear()
    controlView = viewKey
  }
  const y = controlYear(v)
  controlLabels(regions, y)
  controlHits = []
  const start = Math.floor(v),
    t = v - start
  const frames = t
    ? [
        [start, 1 - t],
        [start + 1, t],
      ]
    : [[start, 1]]
  // Keep unchanged occupations at full intensity during fractional years.
  const byZone = new Map()
  for (const [date, weight] of frames)
    for (const area of controlAreas(date)) {
      const key = area.id + ':' + area.power
      const previous = byZone.get(key)
      if (previous) {
        previous.weight += weight
        if (date === y) previous.date = date
      } else byZone.set(key, { ...area, date, weight })
    }
  const visible = [...byZone.values()]
  if (!visible.length) return
  c.save()
  c.setLineDash([])
  for (const area of visible) {
    const { id, parts, power, date, weight } = area
    if (!controlPaths.has(id))
      controlPaths.set(
        id,
        ringPath(
          projectRings({
            type: 'MultiPolygon',
            coordinates: parts.flat().map(sphericalRing).filter(Boolean),
          }),
        ),
      )
    const path = controlPaths.get(id)
    const color = Territory.forRegion(power, date).colorAt(date)
    if (date === y) controlHits.push({ ...area, path, color })
    c.save()
    c.clip(path, 'evenodd')

    c.globalAlpha = weight
    c.globalCompositeOperation = 'destination-out'
    c.fillRect(0, 0, innerWidth, innerHeight)
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 0.65 * weight
    c.fillStyle = color
    c.fillRect(0, 0, innerWidth, innerHeight)
    if (area.occupied) {
      c.globalAlpha = 0.32 * weight
      c.strokeStyle = mixColor(color, '#192136', 0.55)
      c.lineWidth = 1.2
      c.beginPath()
      for (let x = -innerHeight; x < innerWidth; x += 8) {
        c.moveTo(x, innerHeight)
        c.lineTo(x + innerHeight, 0)
      }
      c.stroke()
    }
    c.restore()
    c.globalAlpha = 0.85 * weight
    c.strokeStyle = mixColor(color, '#172335', 0.53)
    c.lineWidth = 1.15
    c.stroke(path)
  }
  c.restore()
}
