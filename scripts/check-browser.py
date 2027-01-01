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

    search('Charles Darwin')
    assert date() == 1842
    assert 'Charles Darwin' in page.locator('#timelinePeople').text_content()
    page.locator('.life-stop').filter(has_text='Rio de Janeiro').click()
    assert date() == 1832
    page.locator('#next').click()
    assert date() == 1833
    page.locator('#detail button').first.click()

    person = page.locator('#timelinePeople [data-person=darwin]')
    person.focus()
    page.keyboard.press('Enter')
    assert date() == 1833 and person.get_attribute('aria-pressed') == 'true'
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
    assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chromium', args=['--enable-unsafe-swiftshader'])
        try:
            check(browser.new_page(viewport=dict(width=768, height=900), reduced_motion='reduce'))
            print('WoHiAt browser checks passed')
        finally:
            browser.close()
