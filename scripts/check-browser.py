"""Optional offline UI regression check. Requires Playwright and Chromium."""
from pathlib import Path

from playwright.sync_api import sync_playwright

ATLAS = (Path(__file__).resolve().parents[1] / 'index.html').as_uri()


def check(page):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(60000)
    page.goto(ATLAS, wait_until='domcontentloaded')
    ruler = page.locator('#ruler')
    date = lambda: int(ruler.get_attribute('aria-valuenow'))

    def search(term):
        page.locator('#search').click()
        page.get_by_label('Search atlas', exact=True).fill(term)
        page.locator('#results button').first.click()

    assert not page.evaluate('layers.terrain')
    scale = page.locator('#scale').inner_text()
    search('Charles Darwin')
    assert page.locator('#scale').inner_text() == scale
    assert page.locator('.route-key').is_visible()
    assert page.locator('.life-stop').evaluate_all('els=>new Set(els.map(e=>e.style.getPropertyValue("--stop"))).size') > 2
    assert date() == 1842
    assert 'Charles Darwin' in page.locator('#timelinePeople').text_content()
    page.locator('.life-stop').filter(has_text='Rio de Janeiro').click()
    assert date() == 1832
    page.locator('#next').click()
    assert date() == 1833
    page.locator('#detail button').first.click()

    person = page.locator('#timelinePeople [data-person=darwin]')
    scale = page.locator('#scale').inner_text()
    person.focus()
    page.keyboard.press('Enter')
    assert date() == 1833 and person.get_attribute('aria-pressed') == 'true'
    assert page.locator('#scale').inner_text() == scale
    assert page.locator('#detail h2').text_content() == 'Charles Darwin'
    assert person.evaluate('el => el.style.getPropertyValue("--person") === personColor(selectedLife)')
    page.locator('#share').click()
    code = page.locator('dialog input').input_value()
    assert code.startswith('#v=1&') and 'person=darwin' in code and 'file:' not in code
    page.locator('#close').click()
    person.click()
    assert person.get_attribute('aria-pressed') == 'false'
    search('Doggerland')
    page.locator('#share').click()
    page.locator('dialog input').fill(code)
    page.get_by_role('button', name='Open view →').click()
    assert date() == 1833 and person.get_attribute('aria-pressed') == 'true'
    page.goto(ATLAS + code)
    page.reload()
    assert date() == 1833 and person.get_attribute('aria-pressed') == 'true'
    person.click()

    # Tablets once clipped the bottom of the canvas.
    for width, height in [(320, 680), (768, 900), (896, 414), (1280, 800)]:
        page.set_viewport_size(dict(width=width, height=height))
        assert ruler.evaluate("""el => el.getBoundingClientRect().bottom
            <= el.parentElement.getBoundingClientRect().bottom""")
    people = page.locator('#layers button').filter(has_text='People')
    people.click()
    assert not page.locator('#timelinePeople').text_content()
    people.click()
    assert 'Charles Darwin' in page.locator('#timelinePeople').text_content()

    search('Doggerland')
    assert date() == -11000 and not page.locator('#timelinePeople').text_content()
    search('Pangaea')
    assert date() == -200000000
    search('American Civil War')
    assert date() == 1861
    assert 'American Civil War' in page.locator('#detail h2').text_content()

    page.locator('#date').click()
    page.get_by_label('Year', exact=True).fill('-1')
    page.locator('dialog form button').click()
    assert date() == -1
    page.keyboard.press('ArrowRight')
    assert date() == 1
    page.locator('#play').click()
    page.wait_for_function("Number(document.querySelector('#ruler').ariaValueNow) > 1", polling=100)
    page.locator('#play').click()
    assert page.locator('#play').get_attribute('aria-label') == 'Play timeline'
    # City names appear only at regional zoom. Their markers remain interactive.
    page.evaluate("switchTo('human',{date:100,center:[12.49,41.9],magnification:1})")
    assert page.evaluate("hits.some(h=>h.f.name==='Rome' && h.f.layer==='cities')")
    assert not page.evaluate("hits.some(h=>h.f.layer==='cities' && h.labelled)")
    page.evaluate("magnify(5)")
    assert page.evaluate("hits.some(h=>h.f.layer==='cities' && h.labelled)")

    search('South Sudan')
    assert date() == 2012
    assert page.locator('#detail h2').text_content() == 'South Sudan'
    page.locator('#prev').click()
    assert date() == 2011 and not page.evaluate("regions.some(r=>r.name==='South Sudan')")
    page.locator('#next').click()
    assert page.evaluate("regions.some(r=>r.name==='South Sudan')")
    # The largest blank rings in Severnaya Zemlya should be clickable even on
    # the derived Sudan frame. Test the actual projected paths, not just IDs.
    for year, owner in [(1960, 'USSR'), (2012, 'Russia')]:
        page.evaluate("""date=>switchTo('human',{date,center:[97,79.5],magnification:30})""", year)
        assert page.evaluate("""owner=>[[97,79.48],[95,80.63],[102.81,78.69]].every(point=>{
            const [x,y]=project(point)
            return islandHits.some(h=>h.name===owner && politicalInk.isPointInPath(
                h.path,x*dpr,y*dpr,'evenodd'))
        })""", owner)

    # Click inside Russia on the derived frame. The map and the state have different dates.
    page.evaluate("switchTo('human',{date:2026,center:[68,58],magnification:4})")
    page.mouse.click(*page.evaluate('[cx,cy]'))
    assert page.locator('#detail h2').text_content() == 'Russia'
    assert page.locator('#detail small').text_content() == '1991 – present'
    page.locator('.map-source').click()
    assert page.locator('.map-references a[href$="world_2010.geojson"]').is_visible()
    assert page.locator('.map-references a[href*="un.org"]').is_visible()
    page.locator('#close').click()

    page.evaluate("switchTo('human',{date:1834,center:[-38,-15],magnification:1.55,level:5})")
    marker = page.evaluate("() => {const {x,y}=hits.find(h=>h.f.id==='darwin');return {x,y}}")
    page.mouse.click(marker['x'], marker['y'])
    assert page.evaluate("selectedLife?.id === 'darwin' && config.level === 5")
    assert page.locator('.route-key').is_visible()
    page.locator('#detail button').first.click()

    page.evaluate("switchTo('human',{date:1914,center:[79,20],magnification:5})")
    page.mouse.click(*page.evaluate('[cx,cy]'))
    assert page.locator('#detail h2').text_content() == 'British Raj'
    assert 'United Kingdom' in page.locator('#detail p').text_content()
    # Sample the mask along the Raj's northern edge. The fill has stripes,
    # but no centreline pixel should retain them under the outline.
    edge = page.evaluate('''() => {
        const mask = patternMask()
        const area = regions.find(a => a.name === 'British Raj')
        const x = Math.floor(cx), h = Math.floor(cy)
        const pixels = mask.getImageData(x, 0, 1, h).data
        for (let y = h - 10; y > 0; y--) {
            if (mask.isPointInStroke(area.path, x + .5, y + .5) && onMapLand(x,y))
                return [pixels[4*y], pixels[4*(y+8)]]
        }
    }''')
    assert edge and edge[0] < 10 and edge[1] > 240, edge

    # Move the camera by half a stripe. The pattern should correlate with the
    # projected ground sample much more strongly than with a fixed screen row.
    pixels = page.evaluate('''() => {
    const gl = renderer.getContext()
    const sample = () => {
        draw()
        const [x,y] = project([79,20])
        const row = new Uint8Array(160*4)
        gl.readPixels(Math.floor(cx)-80, Math.floor(innerHeight-y),160,1,gl.RGBA,gl.UNSIGNED_BYTE,row)
        const offset = Math.floor(x)-Math.floor(cx)
        const green = (delta) => Array.from({length:80}, (_,i) => row[(40+i+delta)*4+1])
        return {offset,land:green(offset),screen:green(0)}
    }
    const before = sample()
    navigating = true
    lon += 360 / (2 * 2 ** Math.round(Math.log2(uniforms.stripeScale.value/8)))
    const after = sample()
    navigating = false
    draw()
    const error = key => after[key].reduce((sum,v,i) => sum + Math.abs(v-before[key][i]),0)/80
    return {motion:after.offset,land:error('land'),screen:error('screen'),range:Math.max(...before.land)-Math.min(...before.land)}
}''')
    assert abs(pixels['motion']) >= 3 and pixels['range'] > 10, pixels
    assert pixels['land'] < pixels['screen'] * .5, pixels

    for y in [1922, 1927, 1934]:
        page.evaluate("y=>switchTo('human',{date:y,center:[21,54],magnification:15})", y)
        assert page.evaluate('''() => {
            const region = name => regions.find(r => r.name === name)
            return region('Germany').color === region('East Prussia').color
                && !region('East Prussia').colonyOf
        }''')
        page.mouse.click(*page.evaluate('[cx,cy]'))
        assert page.locator('#detail h2').text_content() == 'East Prussia'
        assert 'German province' in page.locator('#detail p').text_content()
        page.locator('#detail button').first.click()

    # 1919 uses the postwar 1920 map. These exposed land points used to
    # fall between the simplified political polygons and the SVG shoreline.
    for center, name, points in [
        ([115, 31], 'Chinese Warlords', [[121.20461,32.2941], [122.4726,37.246],
            [119.00256,37.83144], [121.3191,30.2061], [121.71131,31.01857],
            [120.49433,30.16474], [121.68054,29.40923]]),
        ([-41, 74], 'Greenland', [[-41,74], [-26.388,70.752], [-23.088,72.51],
            [-22.812,72.887], [-24.807,73.225]]),
    ]:
        missed = page.evaluate('''([center,name,points]) => {
            switchTo('human',{date:1919,center,magnification:2})
            const owners = name === 'Greenland'
                ? islandHits.filter(a => a.colonyOf === 'Denmark') : regions
            return points.filter(point => {
                const [x,y] = project(point)
                return !onMapLand(x,y) || !owners.some(a => a.name === name &&
                    politicalInk.isPointInPath(a.path, x*dpr, y*dpr, 'evenodd'))
            })
        }''', [center, name, points])
        assert not missed, (name, missed)

    # Compare indexed culling against the projector near seams and poles.
    missed = page.evaluate("""() => {
        const missed = []
        const records = atlasData.territories.snapshot(2010)
        for (const center of [[8,43],[-179,0],[172,68],[0,85],[-63,-24]]) {
            switchTo('human',{date:2010,center,magnification:11})
            const candidates=visibleRecords(records)
            if(!candidates || candidates.size===records.length) throw Error('Expected a close view')
            for (const record of records)
                if(!candidates.has(record) && projectRings(politicalGeometry(record.parts)).length)
                    missed.push([center,record.name])
        }
        return missed
    }""")
    assert not missed, missed
    search('Nagasaki')
    assert date() == 1945
    assert page.locator('#detail h2').text_content() == 'Atomic bombing of Nagasaki'
    assert '9 August 1945' in page.locator('#detail').text_content()
    page.locator('#detail button').first.click()
    check_river_borders(page)
    check_pan(page)
    check_historical_edges(page)
    check_capture(page)
    assert not errors, errors


def check_river_borders(page):
    # Check the final SVG and both actual canvas outlines, including after
    # a short pan. Hiding the blue stroke must not change the political line.
    for reach, river, banks in [
        ('upper', 'Rhine', ['France', 'Germany']),
        ('silistra', 'Danube', ['Romania', 'Bulgaria']),
        ('laredo', 'Rio Grande', ['United States', 'Mexico']),
    ]:
        result = page.evaluate('''([reach,river,banks]) => {
            const arc = waterways.paths.get(reach)
            const center = arc[Math.floor(arc.length/2)]
            layers.borders = layers.rivers = true
            switchTo('human',{date:2010,center,magnification:32})
            const svg = rivers.find(r => r.name===river).path
            const checks = []
            function check() {
                const borders = banks.map(name => regions.find(a=>a.name===name))
                let count = 0, missed = 0
                for(const p of arc.slice(1,-1)) {
                    const [x,y] = projection(p)
                    if(x<10 || y<10 || x>innerWidth-10 || y>innerHeight-10) continue
                    count++
                    if(layers.rivers && !svg.isPointInStroke(new DOMPoint(x,y))) missed++
                    if(!borders.every(a => politicalInk.isPointInStroke(a.path,x*dpr,y*dpr))) missed++
                }
                checks.push([count,missed])
            }
            check()
            navigating = true
            lon += .12
            draw()
            check()
            navigating = false
            layers.rivers = false
            draw()
            check()
            layers.rivers = true
            draw()
            return checks
        }''', [reach,river,banks])
        assert all(count>10 and missed==0 for count,missed in result), (river,result)


def check_pan(page):
    # Drag across several old cache boundaries, then release. Settling
    # must leave both the shoreline and political geometry untouched.
    page.evaluate("switchTo('human',{date:1919,center:[10,49],magnification:10})")
    x, y = page.evaluate('[cx, cy]')
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 265, y + 15, steps=9)
    page.wait_for_function('!cameraFrame')
    page.evaluate('window.beforeRelease = [lon,lat,shorePath,regions.map(a=>a.path)]')
    page.mouse.up()
    page.wait_for_function('!navigating && !cameraFrame')
    assert page.evaluate('''() => {
        const [x,y,shore,paths] = window.beforeRelease
        return x<9 && y>49 && x===lon && y===lat && shore===shorePath &&
            paths.length===regions.length && paths.every((path,i)=>path===regions[i].path)
    }''')
    # Compare indexed shores with full-detail D3 around the limb, at
    # high latitude, over open water, and on a continental close-up.
    for zoom, center in [(1,[10,48]), (2,[-41,74]), (5,[175,60]), (32,[7.88,48.2])]:
        misses = page.evaluate('''([magnification,center]) => {
            switchTo('human',{date:2010,center,magnification})
            const full = projectedPath(physicalData.shore)
            let missed=0
            for(let x=10;x<innerWidth;x+=37) for(let y=10;y<innerHeight;y+=41) {
                if(!invert(x,y)) continue
                const inside = path=>physicalInk.isPointInPath(path,x*dpr,y*dpr,'evenodd')
                if(inside(full)!==inside(shorePath)) missed++
            }
            return missed
        }''', [zoom,center])
        assert misses <= 4, (zoom, center, misses)


def check_historical_edges(page):
    assert page.evaluate("""() => {
        switchTo('human',{date:1838, center:[127,-25],magnification:2.4})
        const mardu = regions.find(r => r.name === 'Mardu')
        showArea(mardu)
        return mardu.edgeStyle === 'diffuse' && mardu.independent &&
            regions.find(r => r.name === 'New South Wales').edgeStyle === 'sharp'
    }""")
    assert 'Approximate homeland' in page.locator('#detail p').text_content()
    page.locator('#detail button').first.click()
    assert page.evaluate("""() => {
        switchTo('human',{date:1847,center:[6,6],magnification:3})
        return ['Dendi Kingdom','Mossi States','Kingdom of Kongo','Kanem-Bornu']
            .every(name => regions.find(r => r.name === name)?.edgeStyle === 'soft')
    }""")
    # Probe the same dry-land slivers in BOTH maps behind the 1847 fade.
    missed = page.evaluate("""() => {
        switchTo('human',{date:1847,center:[-51.65,-7.78],magnification:4})
        const points = [[-35.0735,-6.4379],[-38.5098,-3.8146],[-48.6593,-1.5683],
                        [-34.8867,-7.9435],[-39.0548,-14.2959],[-50.9263,-1.0339]]
        return transitionPlan(1847).frames.flatMap(({date}) => {
            const entries = regionPaths(atlasData.territories.snapshot(date),date)
            const brazil = entries.find(a => a.name.endsWith('of Brazil'))
            return points.filter(point => {
                const [x,y] = project(point)
                return !onMapLand(x,y) || !politicalInk.isPointInPath(brazil.path,x*dpr,y*dpr,'evenodd')
            }).map(point=>[date,point])
        })
    }""")
    assert not missed, missed
    for year, owner in [(1811,'Netherlands'), (1812,'United Kingdom'),
                        (1815,'United Kingdom'), (1816,'United Kingdom'),
                        (1817,'Netherlands'), (1878,'Netherlands')]:
        assert page.evaluate("""([date,owner]) => {
            switchTo('human',{date,center:[110,-7],magnification:5})
            const [x,y] = project([110,-7.3])
            return transitionPlan(date).frames.every(frame => {
                const entries=regionPaths(atlasData.territories.snapshot(frame.date),frame.date)
                const island = islandAreas(frame.date,entries).find(a =>
                    politicalInk.isPointInPath(a.path,x*dpr,y*dpr,'evenodd'))
                return island?.colonyOf === owner &&
                    island.displayName === (owner === 'Netherlands' ? 'Dutch East Indies' : 'Java')
            })
        }""", [year, owner]), year


def check_capture(page):
    page.evaluate("""() => {
        switchTo('human',{date:1727,center:[-97,46],magnification:2.55})
        showArea(regions.find(r => r.name === 'Osage'))
        window.shutterCount = 0
        const play = HTMLMediaElement.prototype.play
        HTMLMediaElement.prototype.play = function() {
            if (this.src.endsWith('/shutter.wav')) {
                window.shutterCount++
                this.addEventListener('playing', () => window.shutterPlayed = true, {once:true})
            }
            return play.call(this)
        }
        // Exercise ClipboardItem without changing the developer's clipboard.
        navigator.clipboard.write = async ([item]) => {
            const blob = await item.getType('image/png')
            const image = await createImageBitmap(blob)
            window.lastCapture = [image.width,image.height,blob.size]
            image.close()
        }
    }""")
    assert 'Approximate homeland' in page.locator('#detail p').text_content()
    assert page.evaluate("regions.find(r=>r.name==='Osage').independent")
    options = page.locator('#captureOptions')
    menu = page.locator('#captureMenu')
    options.click()
    assert menu.locator('button').count() == 4
    page.keyboard.press('Escape')
    assert not menu.is_visible() and page.locator('#detail').is_visible()

    def copy(button):
        page.evaluate('window.lastCapture=null')
        button.click()
        page.wait_for_function('!!window.lastCapture')
        width, height, size = page.evaluate('window.lastCapture')
        assert [width, height] == page.evaluate('[canvas.width,canvas.height]')
        return size

    assert page.evaluate('window.shutterCount') == 0
    full = copy(page.locator('#capture'))
    page.wait_for_function('window.shutterPlayed')
    assert page.evaluate('window.shutterCount') == 1
    options.click()
    bare = copy(menu.locator('[data-output="copy"][data-hud="no"]'))
    assert full != bare
    for value, suffix in [('yes','1727.png'),('no','1727-map.png')]:
        options.click()
        with page.expect_download() as download:
            menu.locator(f'[data-output="download"][data-hud="{value}"]').click()
        assert download.value.suggested_filename.endswith(suffix)
        assert download.value.path().read_bytes().startswith(b'\x89PNG')
        assert not menu.is_visible()
    assert page.evaluate('window.shutterCount') == 4
    page.evaluate("() => { HTMLMediaElement.prototype.play = () => Promise.reject(new Error('Muted')) }")
    page.evaluate("() => { navigator.clipboard.write = async () => { throw new Error('Denied') } }")
    page.locator('#capture').click()
    with page.expect_download() as download:
        page.locator('#saveShot').click()
    assert download.value.suggested_filename.endswith('1727.png')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chromium', args=['--enable-unsafe-swiftshader'])
        try:
            check(browser.new_page(viewport=dict(width=768, height=900), reduced_motion='reduce'))
            print('WoHiAt browser checks passed')
        finally:
            browser.close()
