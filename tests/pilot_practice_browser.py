"""Exercise the shipped entry point, both renderers and return navigation."""
import json


def check_book(page, out, lite):
    page.locator("#practice-track").select_option("waves")
    page.locator("#plan-pin").click()
    assert page.locator("#plan-pin").get_attribute("aria-pressed")=="true"
    page.locator("#practice-track").select_option("classic")
    page.locator("#plan-book").click()
    assert page.locator("#book-dialog").evaluate("d=>d.scrollWidth<=d.clientWidth+1")
    page.locator("#book-type").select_option("0")
    assert page.locator(".book-row").count()==0
    page.locator("#book-type").select_option("16")
    assert page.locator(".book-row").count()==1
    page.screenshot(path=str(out/f"book-{'lite' if lite else '3d'}.png"))
    with page.expect_download() as download:
        page.locator("#book-save").click()
    data=json.loads(download.value.path().read_text())
    assert data["pins"][0]["track"]=="waves" and not data["records"]
    page.locator(".book-row").click()
    assert page.locator("#practice-track").input_value()=="waves"
    page.locator("#plan-pin").click()
    page.locator("#plan-book").click()
    assert page.locator(".book-row").count()==0
    page.locator("#book-file").set_input_files({
        "name":"practice.json","mimeType":"application/json","buffer":json.dumps(data).encode()})
    page.wait_for_selector(".book-row")
    assert "+1" in page.locator("#book-status").inner_text()
    page.locator("#book-close").click()
    page.locator("#practice-track").select_option("classic")


def short_course(route):
    """Only space the test gates closer. Keep the app, physics, scoring and storage real."""
    response = route.fetch()
    source = response.text()
    marker = 'this.rivals=buildField(this.plan,setup);'
    assert source.count(marker) == 1
    source = source.replace(marker, marker + """
      this.plan.route.forEach((g,i)=>Object.assign(g, {
        x:this.plan.x, y:this.plan.y, z:this.plan.z-210-i*110, gold:null
      }));
    """)
    route.fulfill(response=response, body=source)


def check_league(page, base, out, lite):
    page.locator('#gp-quick').click()
    lobby = page.locator('#gp-dialog[open]')
    assert lobby.evaluate('d=>d.scrollWidth<=d.clientWidth+1')
    assert page.locator('#gp-type option').count() == 17
    assert page.locator('#gp-tiers button:disabled').count() == 2
    page.locator('#gp-stages button').nth(2).click()
    assert '호라이즌' in page.locator('#gp-name').inner_text()
    assert '블루 코스트' in page.locator('#gp-launch').inner_text()
    page.locator('#gp-type').select_option('16')
    page.screenshot(path=str(out/f"gp-{'lite' if lite else '3d'}.png"))
    page.locator('#gp-launch').click()
    page.wait_for_selector('#gp-hud')
    page.wait_for_selector('#gp-focus:enabled')
    assert page.locator('#gp-dots i').count() == 9
    if lite:
        page.locator('#gp-focus').tap()
    else:
        page.keyboard.press('F4')
    page.wait_for_selector('#gp-focus.engaged')
    page.screenshot(path=str(out/f"race-{'lite' if lite else '3d'}.png"))
    page.keyboard.press('p')
    page.wait_for_selector('#gp-lobby')
    assert not page.locator('#practice-slow').is_visible()
    assert not page.locator('#practice-time-tools').is_visible()
    page.locator('#gp-lobby').click()
    assert page.locator('#gp-type').is_disabled()
    page.locator('#gp-restart').click()
    page.locator('#gp-cancel').click()
    assert page.locator('#gp-type').is_disabled()
    if not lite:
        return
    # New document loads the season stored by the unmodified game above.
    page.route('**/league-core.js*', short_course)
    url = base+'/?screen=league&aircraft=0&lite=1'
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_selector('#gp-dialog[open]')
    assert page.locator('#gp-type').input_value() == '16'
    page.locator('#gp-launch').click()
    for i, name in enumerate(['블루 코스트', '리버 밸리', '호라이즌']):
        page.wait_for_selector('#gp-result[open]')
        assert name in page.locator('#gp-event').inner_text()
        assert page.locator('#gp-classification .gp-line').count() == 6
        assert 'XP' in page.locator('#gp-earned').inner_text()
        assert page.locator('#gp-result').evaluate('d=>d.scrollWidth<=d.clientWidth+1')
        if i == 0:
            page.reload(wait_until='domcontentloaded')
            page.wait_for_selector('#gp-dialog[open]')
            assert 'R02' in page.locator('#gp-launch').inner_text()
            assert '135 /' in page.locator('#gp-xp').inner_text()
            page.locator('#gp-launch').click()
        elif i == 1:
            page.locator('#gp-next').click()
        else:
            page.screenshot(path=str(out/'gp-podium.png'))
            assert '마스터' in page.locator('#gp-earned').inner_text()
            page.locator('#gp-exit').click()
    page.wait_for_selector('#gp-dialog[open]')
    assert not page.locator('#gp-type').is_disabled()
    assert '시즌 1회' in page.locator('#gp-record').inner_text()
    assert '505 /' in page.locator('#gp-xp').inner_text()
    assert page.locator('#gp-tiers button:disabled').count() == 1


def check_school(browser, base, out):
    results = []
    for lite in (False, True):
        ctx = browser.new_context(
            viewport={"width": 390, "height": 844} if lite else {"width": 1366, "height": 900},
            is_mobile=lite, has_touch=lite, device_scale_factor=1, reduced_motion="reduce")
        ctx.route("**/api/account/session", lambda r: r.fulfill(json={"user": None}))
        errors = []
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(90000)
        page.goto(base+"/?screen=practice&aircraft=16"+("&lite=1" if lite else ""), wait_until="domcontentloaded")
        page.wait_for_selector("#practice-dialog[open]")
        assert page.locator("#practice-type").input_value() == "16"
        assert page.locator("#practice-type option").count() == 17
        assert page.locator("body").evaluate("b=>b.classList.contains('apex-lite')") == lite
        assert page.locator("#practice-dialog").evaluate("d=>d.scrollWidth<=d.clientWidth+1")
        page.locator("[data-course=slalom]").click()
        assert page.locator("#practice-track option").count()==3
        assert page.locator("#practice-ghost").is_checked()
        check_book(page,out,lite)
        page.screenshot(path=str(out/f"school-{'lite' if lite else '3d'}.png"))
        page.locator("#practice-fly").click()
        page.wait_for_selector(".practice-active #practice-strip")
        page.wait_for_function("document.getElementById('clock').textContent==='00:01' || parseInt(document.getElementById('clock').textContent.split(':')[1])>1")
        assert "RING" in page.locator("#practice-tag").inner_text()
        assert not page.locator("#match-hud").is_visible()
        assert not page.locator("#weapon-rack").is_visible()
        assert page.locator("#level-flight").get_attribute("aria-pressed") == "true"
        page.screenshot(path=str(out/f"ring-{'lite' if lite else '3d'}.png"))
        if lite:
            for width,height in [(320,640),(844,390),(390,844)]:
                page.set_viewport_size({"width":width,"height":height})
                page.wait_for_function("innerWidth==="+str(width))
                assert page.evaluate("""()=>{
                    const boxes=['stick','touch-brake','flight-controls-toggle','level-flight'].map(id=>document.getElementById(id).getBoundingClientRect());
                    return boxes.every((a,i)=>a.width>=40 && boxes.slice(i+1).every(b=>a.right<=b.left || b.right<=a.left || a.top>=b.bottom || b.top>=a.bottom))
                }"""), width
            page.wait_for_function("document.getElementById('practice-tag').textContent.includes('2 / 8')")
        page.keyboard.press("F3")
        page.wait_for_selector("#pilot-fine-indicator")
        assert "35%" in page.locator("#pilot-fine-indicator").inner_text()
        page.keyboard.press("F3")
        assert not page.locator("#pilot-fine-indicator").is_visible()
        page.keyboard.down("a")
        page.wait_for_selector('#level-flight[aria-pressed="false"]')
        page.keyboard.up("a")
        page.keyboard.press("0")
        page.wait_for_selector('#level-flight[aria-pressed="true"]')
        page.keyboard.press("p")
        page.wait_for_selector("#practice-stats")
        page.locator("#practice-pin").click()
        load=page.locator("#paused [data-time-load]")
        assert load.is_enabled()
        pin_time=load.inner_text().split()[-1]
        page.locator("#paused [data-flight-review]").click()
        page.wait_for_selector("#review-dialog[open]")
        page.locator("#review-metric").select_option("3")
        page.locator("#review-seek").focus()
        page.keyboard.press("Home")
        assert page.locator("#review-time").inner_text()==page.locator("#review-start").inner_text()
        assert page.locator("#review-values b").count()==7
        assert page.locator("#review-chart").evaluate("c=>c.width>180 && c.height>80")
        assert page.locator("#review-dialog").evaluate("d=>d.scrollWidth<=d.clientWidth+1")
        assert page.locator("#review-max").inner_text().endswith(" G")
        assert page.locator("#review-track").evaluate("c=>c.width>180 && c.height>80")
        page.locator("#review-view").click()
        assert page.locator("#review-view").get_attribute("aria-pressed")=="true"
        page.locator("#review-play").click()
        page.wait_for_function("Number(document.querySelector('#review-seek').value)>0")
        page.locator("#review-before").click()
        assert page.locator("#review-play").get_attribute("aria-pressed")=="false"
        page.screenshot(path=str(out/f"review-{'lite' if lite else '3d'}.png"))
        if lite:
            page.locator("#review-splits summary").click()
            assert page.locator("#review-laps tr").count()>=1
            assert page.locator("#review-dialog").evaluate("d=>d.scrollWidth<=d.clientWidth+1")
        with page.expect_download() as dl:
            page.locator("#review-export").click()
        rows=dl.value.path().read_text().splitlines()
        assert len(rows)>=5 and rows[0].startswith("time_s,altitude_m") and len(rows[1].split(","))==8
        page.locator("#review-seek").focus()
        page.keyboard.press("Home")
        page.locator("#review-restore").click()
        page.wait_for_selector("#paused")
        assert "0:00.00" in page.locator("#paused h2").inner_text()
        assert "기록에서 제외" in page.locator("#practice-time-note").inner_text()
        load.click()
        assert pin_time in page.locator("#paused h2").inner_text()
        page.locator("#paused [data-flight-review]").click()
        assert page.locator("#review-start").inner_text()=="0:00.00"
        assert page.locator("#review-end").inner_text()==pin_time
        page.locator("#review-dialog [data-close]").click()
        assert page.locator("#paused").is_visible()
        page.locator("#practice-slow").click()
        assert page.locator("#practice-slow").get_attribute("aria-pressed") == "true"
        page.locator("#practice-edit").click()
        page.locator("#practice-type").select_option("7")
        assert page.locator("[data-course=runway]").is_disabled()
        page.locator("#practice-type").select_option("0")
        page.locator("#practice-map").select_option("stalingrad")
        page.locator("[data-course=landing]").click()
        page.locator("#practice-fly").click()
        page.wait_for_selector("#practice-strip")
        assert "착륙" in page.locator("#practice-tag").inner_text()
        page.keyboard.press("p")
        page.locator("#exit-flight").click()
        page.wait_for_selector(".preflight #practice-quick")
        assert not page.locator("#practice-strip").is_visible()
        check_league(page, base, out, lite)
        assert not errors, errors
        results.append("instruments" if lite else "webgl")
        ctx.close()
    return results
