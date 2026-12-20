# Browser checks with faked server answers. Run from the repo root: python3 tests/browser_check.py
# Needs: a local server on port 8767 serving this folder, Playwright and Chrome.
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = 'http://localhost:8767'
plan = {"name":"South London Shine Squad","oneLiner":"Doorstep car valeting.","whatYouSell":"x","whoBuys":"y","prices":[{"item":"Full valet","price":"£25","note":"n"}],"unitsNeeded":"190 paying members (about 170 Standard and 20 Plus)","maths":"m","target":9000,"ramp":[{"m":"Month 1","v":400}],"days":["a","b","c","d","e","f","g"],"week":"w","tools":["Canva"],"straightAnswer":"s","cur":"GBP","calc":{"hoursAvailable":66,"hourlyNeeded":136,"price":25,"salesNeeded":360,"hoursPerSale":1.5,"hoursNeeded":540,"fits":False}}
evil = "<img src=x onerror=\"window.__pwned=1\"><script>window.__pwned=1</script>"
kit = {"name":evil,"tagline":evil,"summary":evil,"weeks":[{"week":"W1","goal":evil,"tasks":[evil]},{"week":"W2","goal":"g","tasks":["t"]}],"outreach":[{"label":evil,"subject":evil,"message":evil}],"prices":[{"item":evil,"price":evil,"detail":evil}],"priceNote":evil,"site":{"headline":evil,"subheadline":evil,"services":[{"name":evil,"desc":evil,"price":evil}],"about":evil,"cta":evil,"contact":evil},"posts":[{"platform":evil,"text":evil}],"firstTen":[evil],"tools":[evil],"registration":evil,"straightAnswer":evil}
results, errs = [], []
def check(name, ok): results.append((name, bool(ok))); print(('PASS ' if ok else 'FAIL ') + name)
async def page_for(b, vw, lang='en', look='bold', source='claude'):
    pg = await b.new_page(viewport=vw, is_mobile=vw['width'] < 500, has_touch=vw['width'] < 500)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('**/api/price', lambda r: r.fulfill(json={"full":2500,"now":2500,"enabled":True,"test":False,"clientToken":"x","env":"production"}))
    await pg.route('**/api/ideas*', lambda r: r.fulfill(json={"ideas":[{"name":f"Idea {i}","line":"l","who":"w"} for i in range(8)],"translated": lang=='en'}))
    await pg.route('**/api/plan', lambda r: r.fulfill(json={"plan":plan,"source":source}))
    await pg.add_init_script(f"localStorage.clear();localStorage.setItem('shb-look','{look}');localStorage.setItem('shb-lang','{lang}')")
    await pg.goto(BASE + '/index.html'); await pg.wait_for_timeout(1200)
    return pg
async def make_plan(pg):
    await pg.fill('#money','0'); await pg.fill('#hours','3'); await pg.fill('#target','9000')
    await pg.click('#go'); await pg.wait_for_timeout(2500)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        phone = {'width':390,'height':844}; desk = {'width':1280,'height':900}
        for look in ['cheque','bold','premium']:
            pg = await page_for(b, phone, look=look)
            hdr = await pg.evaluate("document.querySelector('header').getBoundingClientRect().height")
            check(f'phone header compact ({look}: {int(hdr)}px)', hdr < 200)
            sw = await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
            check(f'phone no sideways scrolling ({look})', sw)
            await pg.screenshot(path=f'/tmp/b_phone_{look}.png'); await pg.close()
        pg = await page_for(b, phone)
        await pg.focus('#skills'); await pg.wait_for_timeout(400)
        op = await pg.evaluate("getComputedStyle(document.getElementById('helpBtn')).opacity")
        check('Help button hides while typing', op == '0')
        await pg.fill('#skills', 'Interested in: Handmade crafts and gifts for weddings and birthdays'); await pg.wait_for_timeout(200)
        h = await pg.evaluate("document.getElementById('skills').scrollHeight <= document.getElementById('skills').clientHeight + 2")
        check('long "good at" text is fully visible (box grows)', h)
        await make_plan(pg)
        check('sums box shows SHB figures', '360' in await pg.inner_text('.calc') and '540' in await pg.inner_text('.calc'))
        check('sums warning shown when hours do not fit', await pg.locator('.calc .warn').count() == 1)
        check('AI figures labelled as estimate', await pg.locator('.tag').count() >= 2)
        fw = await pg.evaluate("[...document.querySelectorAll('#plan .figs b')].every(b=>b.scrollWidth<=b.parentElement.clientWidth+2)")
        check('headline figures fit their boxes on a phone', fw)
        check('duplicate "Build it for me" box hidden after a plan', await pg.locator('#teaser').is_hidden())
        await pg.close()
        pg = await page_for(b, desk, source='library'); await make_plan(pg)
        check('library plan shows a Retry button', await pg.locator('#retryPlan').count() == 1)
        await pg.close()
        pg = await page_for(b, phone, lang='ar'); await make_plan(pg)
        check('Arabic is right-to-left', await pg.evaluate("document.documentElement.dir") == 'rtl')
        check('Arabic phone: no sideways scrolling', await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
        check('English-fallback note shown for untranslated ideas', len(await pg.inner_text('#dNote')) > 5)
        await pg.screenshot(path='/tmp/b_phone_ar.png', full_page=False); await pg.close()
        pg = await page_for(b, desk, lang='es'); await make_plan(pg)
        check('Spanish sums box translated', 'Calculado por SHB' in await pg.inner_text('.calc'))
        await pg.close()
        # Kit page with hostile AI output: nothing may execute
        pg = await b.new_page(viewport=phone); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/api/build', lambda r: r.fulfill(json={"kit":kit,"saved":True}))
        await pg.goto(BASE + '/build.html?txn=txn_01testtesttesttest'); await pg.wait_for_timeout(2500)
        check('kit page: hostile AI text does not run', await pg.evaluate("!window.__pwned"))
        check('kit page: hostile text shown as plain text', '<script>' in await pg.inner_text('#out'))
        async with pg.expect_download() as d: await pg.click('#dl')
        site = open(await (await d.value).path()).read()
        check('downloaded website: hostile text escaped', '<script>window.__pwned' not in site and '&lt;script&gt;' in site)
        await pg.route('**/api/build', lambda r: r.fulfill(json={"kit":dict(kit, name="Saved kit"),"saved":False}))
        await pg.evaluate("localStorage.clear()"); await pg.goto(BASE + '/build.html?txn=txn_01testtesttesttesu'); await pg.wait_for_timeout(2000)
        check('kit page warns when backup copy failed', 'backup' in (await pg.inner_text('#out')).lower())
        await pg.close(); await b.close()
    check('no JavaScript errors', not errs)
    if errs: print(errs[:3])
    print(f"{sum(r[1] for r in results)}/{len(results)} passed"); sys.exit(0 if all(r[1] for r in results) else 1)
asyncio.run(main())
