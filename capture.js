// Take one synchronous copy of the map layers before encoding the PNG.
// WebGL's drawing buffer can be discarded between animation frames.
function captureMap() {
  const shot = document.createElement('canvas')
  shot.width = canvas.width
  shot.height = canvas.height
  const ink = shot.getContext('2d')
  ink.drawImage($('#stars'), 0, 0)
  renderer.render(scene, camera)
  ink.drawImage(renderer.domElement, 0, 0)
  const infrastructure = $('#infrastructure')
  if (infrastructure.style.display !== 'none') ink.drawImage(infrastructure, 0, 0)
  if (riverLayer.style.display !== 'none') {
    ink.save()
    ink.scale(dpr, dpr)
    ink.lineJoin = ink.lineCap = 'round'
    ink.strokeStyle = riverLayer.style.stroke
    for (const { path } of rivers) {
      const curve = path.getAttribute('d')
      if (!curve) continue
      ink.lineWidth = Number(path.getAttribute('stroke-width'))
      ink.stroke(new Path2D(curve))
    }
    ink.restore()
  }
  ink.drawImage(canvas, 0, 0)
  return shot
}

// Freeze only the visible interface. Computed styles work when opened from
// file://, where access to the linked stylesheet's cssRules can be blocked.
function captureHud(width, height) {
  const root = document.createElement('div')
  const css = document.createElement('style')
  const rules = []
  const properties = (
    'display position box-sizing width height min-width min-height max-width max-height ' +
    'left right top bottom z-index margin padding overflow border-top border-right border-bottom border-left border-radius box-shadow background ' +
    'transform transform-origin flex-direction flex-grow flex-shrink flex-basis flex-wrap gap align-items ' +
    'justify-content grid-template-columns grid-template-rows color opacity font-family font-weight font-style ' +
    'font-size line-height font-variant-numeric letter-spacing white-space text-align text-transform text-shadow ' +
    'text-decoration text-overflow vertical-align visibility appearance'
  ).split(' ')
  function styleText(style) {
    return properties.map((key) => key + ':' + style.getPropertyValue(key)).join(';')
  }
  function clone(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.cloneNode()
    if (node.nodeType !== Node.ELEMENT_NODE || node.id === 'captureMenu') return
    const style = getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden') return
    const svg = node instanceof SVGElement
    const el = node instanceof HTMLCanvasElement ? document.createElement('img') : node.cloneNode(svg)
    if (node instanceof HTMLCanvasElement) el.src = node.toDataURL()
    el.style.cssText = styleText(style)
    if (style.position === 'fixed') el.style.position = 'absolute'
    if (node.classList.contains('panel')) el.style.backgroundColor = '#101a28'
    if (style.overflowY === 'auto') el.style.overflowY = 'hidden'
    if (svg) return el
    for (const pseudo of ['::before', '::after']) {
      const part = getComputedStyle(node, pseudo)
      if (part.content !== 'none' && part.content !== 'normal') {
        el.dataset.hud ??= String(rules.length)
        rules.push(
          '[data-hud="' +
            el.dataset.hud +
            '"]' +
            pseudo +
            '{content:' +
            part.content +
            ';' +
            styleText(part) +
            '}',
        )
      }
    }
    for (const child of node.childNodes) {
      const copy = clone(child)
      if (!copy) continue
      if (copy.style && (node.scrollTop || node.scrollLeft)) {
        copy.style.translate = -node.scrollLeft + 'px ' + -node.scrollTop + 'px'
      }
      el.append(copy)
    }
    return el
  }
  for (const node of document.querySelectorAll('header,aside,#controls,#detail,#meta,footer')) {
    const copy = clone(node)
    if (copy) root.append(copy)
  }
  css.textContent = rules.join('\n')
  root.prepend(css)
  const body = new XMLSerializer().serializeToString(root)
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    width +
    '" height="' +
    height +
    '" viewBox="0 0 ' +
    innerWidth +
    ' ' +
    innerHeight +
    '"><foreignObject width="100%" height="100%">' +
    body +
    '</foreignObject></svg>'
  const image = new Image()
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  return image.decode().then(() => image)
}

async function screenshot(withHud) {
  const shot = captureMap()
  if (withHud) {
    const hud = await captureHud(shot.width, shot.height)
    shot.getContext('2d').drawImage(hud, 0, 0)
  }
  return new Promise((resolve, reject) =>
    shot.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))),
      'image/png',
    ),
  )
}

function downloadShot(blob, name) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

function bindCapture() {
  // Start playback in the click gesture. A blocked or missing sound must
  // never delay or prevent a clipboard write.
  const shutter = new Audio('data/shutter.wav')
  shutter.preload = 'auto'
  function playShutter() {
    try {
      shutter.currentTime = 0
      shutter.play()?.catch(() => {})
    } catch {
      // Screenshots still work when media playback is unavailable.
    }
  }
  const cameraButton = $('#capture')
  const arrow = $('#captureOptions')
  const menu = $('#captureMenu')
  const status = $('#captureStatus')
  const group = $('.capture')
  let timeout
  let busy = false
  function notify(message) {
    clearTimeout(timeout)
    status.textContent = message
    status.hidden = false
    timeout = setTimeout(() => (status.hidden = true), 2500)
  }
  function expand(open) {
    if (open) status.hidden = true
    menu.hidden = !open
    arrow.setAttribute('aria-expanded', String(open))
  }
  async function take(output, withHud) {
    if (busy) return
    busy = true
    playShutter()
    if (!menu.hidden) arrow.focus()
    expand(false)
    const name = 'WoHiAt-' + format(year, mode).replace(/[, ]/g, '') + (withHud ? '' : '-map') + '.png'
    try {
      const png = screenshot(withHud)
      if (output === 'download') {
        downloadShot(await png, name)
        notify('PNG download started')
      } else {
        try {
          // Start the write in the original click gesture, including on WebKit.
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
          notify('Screenshot copied')
        } catch {
          const image = await png
          modal(
            '<h2>Screenshot ready</h2><p>The browser blocked clipboard access. You can save the same image instead.</p><button class="panel" id="saveShot">Download PNG</button>',
          )
          $('#saveShot').onclick = () => {
            downloadShot(image, name)
            dialog.close()
          }
        }
      }
    } catch (error) {
      console.error(error)
      notify('Could not create the screenshot')
    } finally {
      busy = false
    }
  }
  cameraButton.onclick = () => take('copy', true)
  arrow.onclick = () => expand(menu.hidden)
  menu.onclick = (event) => {
    const button = event.target.closest('button')
    if (button) take(button.dataset.output, button.dataset.hud === 'yes')
  }
  document.addEventListener('pointerdown', (e) => {
    if (!group.contains(e.target)) expand(false)
  })
  group.addEventListener('focusout', (e) => {
    if (!group.contains(e.relatedTarget)) expand(false)
  })
  group.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      e.stopPropagation()
      expand(false)
      arrow.focus()
    } else if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault()
      expand(true)
      const items = [...menu.querySelectorAll('button')]
      const index = items.indexOf(e.target)
      items[
        index < 0
          ? e.key === 'ArrowDown'
            ? 0
            : items.length - 1
          : (index + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
      ].focus()
    }
  })
}
bindCapture()
