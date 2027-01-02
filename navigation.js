// Camera and time input share the same drawing and playback controls.
const ruler = $('#ruler')
let speed = 1,
  timer
// Coalesce input to one draw per display frame. A drag and its final
// position always use the same geography and the same projection.
let navigating = false,
  cameraFrame = 0,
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
  navigating = false
  if (cameraFrame) {
    cancelAnimationFrame(cameraFrame)
    cameraFrame = 0
    draw()
  }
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
function stopPlayback() {
  clearInterval(timer)
  timer = null
  $('#play i').innerHTML = icon('play')
  $('#play').setAttribute('aria-label', 'Play timeline')
}
function togglePlayback() {
  if (timer) return stopPlayback()
  if (year === config.end) change(mode === 'deep' ? -21000 : config.start)
  $('#play i').innerHTML = icon('pause')
  $('#play').setAttribute('aria-label', 'Pause timeline')
  timer = setInterval(
    () => {
      if (mode === 'deep') advanceGeo(1)
      else change(shiftYear(year, Math.max(1, Math.round(config.steps[config.level] / 10))), true)
      if (year === config.end) stopPlayback()
    },
    (ancient() ? 680 : 240) / speed,
  )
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
  stopPlayback()
  if (mode === 'deep') advanceGeo(dir)
  else change(shiftYear(year, dir), true)
}
function bindNavigation() {
  bindRuler()
  bindCamera()
  window.onkeydown = (e) => {
    if (dialog.open) return
    if (e.key === 'Escape') closeDetails()
    if (e.key === ' ' && e.target.tagName !== 'BUTTON') {
      e.preventDefault()
      togglePlayback()
    }
    if (e.key === '/') {
      e.preventDefault()
      $('#search').click()
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') advance(e.key === 'ArrowLeft' ? -1 : 1)
    if (e.key === '+' || e.key === '-') magnify(e.key === '+' ? 1.3 : 1 / 1.3)
  }
}

function bindRuler() {
  function scaleBy(dir) {
    config.level = clamp(config.level + dir, 0, config.steps.length - 1)
    timeline()
    draw()
  }
  $('#less').onclick = () => scaleBy(1)
  $('#more').onclick = () => scaleBy(-1)
  $('#play').onclick = togglePlayback
  $('#speed').onclick = () => {
    speed = speed === 4 ? 0.5 : speed * 2
    $('#speed').textContent = speed + '×'
    if (timer) {
      stopPlayback()
      togglePlayback()
    }
  }

  for (const button of document.querySelectorAll('#prev,#next,.jump')) {
    const delta = Number(button.dataset.jump) || (button.id === 'prev' ? -1 : 1)
    if (button.dataset.jump) {
      button.innerHTML = ('<i>' + icon(delta < 0 ? 'left' : 'right') + '</i>').repeat(
        Math.abs(delta) === 10 ? 2 : 3,
      )
    }
    let delay,
      repeat,
      held = false
    function release() {
      clearTimeout(delay)
      clearInterval(repeat)
    }
    button.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return
      release()
      held = false
      button.setPointerCapture(e.pointerId)
      delay = setTimeout(() => {
        held = true
        advance(delta)
        repeat = setInterval(() => advance(delta), 350)
      }, 420)
    }
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = release
    window.addEventListener('blur', release)
    button.onclick = (e) => {
      if (!held || !e.detail) advance(delta)
      held = false
    }
  }
  let scrub
  ruler.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    stopPlayback()
    ruler.setPointerCapture(e.pointerId)
    scrub = {
      id: e.pointerId,
      start: e.clientX,
      scale: rulerScale(mode, config, year, ruler.clientWidth),
    }
  }
  ruler.onpointermove = (e) => {
    if (scrub?.id !== e.pointerId) return
    const dx = scrub.start - e.clientX
    if (!scrub.dragged && Math.abs(dx) < 4) return
    scrub.dragged = true
    const next = scrub.scale.shift(dx)
    if (next !== year) change(next, mode === 'human')
  }
  ruler.onpointerup = (e) => {
    if (scrub?.id !== e.pointerId) return
    if (!scrub.dragged) {
      const bounds = ruler.getBoundingClientRect()
      change(scrub.scale.shift(e.clientX - bounds.left - bounds.width / 2), mode === 'human')
    }
    scrub = null
  }
  ruler.onpointercancel = ruler.onlostpointercapture = (e) => {
    if (scrub?.id === e.pointerId) scrub = null
  }
  $('footer').onwheel = (e) => {
    e.preventDefault()
    stopPlayback()
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    if (!delta) return
    if (e.ctrlKey) scaleBy(Math.sign(delta))
    else if (mode === 'deep') advanceGeo(Math.sign(delta))
    else {
      const scale = rulerScale(mode, config, year, ruler.clientWidth)
      const amount = Math.max(1, Math.round(Math.abs(delta) * scale.unitsPerPixel))
      change(shiftYear(year, Math.sign(delta) * amount), true)
    }
  }
}
function bindCamera() {
  $('#plus').onclick = () => magnify(1.45)
  $('#minus').onclick = () => magnify(1 / 1.45)
  $('#full').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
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
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId)
    distance = null
    if (!drag || moved) return
    settleCamera()
    drag = null
    closeDetails()
    pickAt(e.clientX, e.clientY)
  }
  function pickAt(x, y) {
    let hit =
      hits.find((h) => Math.hypot(h.x - x, h.y - y) < 11) ||
      hits.find(
        (h) => h.labelled && Math.abs(h.y - y - 14) < 8 && Math.abs(h.x - x) < h.f.name.length * 3.4,
      )
    if (hit) return showFeature(hit.f)
    if (mode !== 'human' || !layers.borders || !invert(x, y) || !onMapLand(x, y)) return
    const contains = (area) => politicalInk.isPointInPath(area.path, x * dpr, y * dpr, 'evenodd')
    showArea(
      controlHits.find(contains) ??
        islandHits.find(contains) ??
        regions.find((area) => area.alpha > 0.1 && contains(area)),
    )
  }
  canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId)
    drag = null
    distance = null
  }
}
