"""Exercise the shipped entry point, both renderers and return navigation."""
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
        page.screenshot(path=str(out/f"school-{'lite' if lite else '3d'}.png"))
        page.locator("#practice-fly").click()
        page.wait_for_selector(".practice-active #practice-strip")
        page.wait_for_function("document.getElementById('clock').textContent==='00:01' || parseInt(document.getElementById('clock').textContent.split(':')[1])>1")
        assert "RING" in page.locator("#practice-tag").inner_text()
        assert not page.locator("#match-hud").is_visible()
        assert not page.locator("#weapon-rack").is_visible()
        assert page.locator("#level-flight").get_attribute("aria-pressed") == "true"
        page.screenshot(path=str(out/f"ring-{'lite' if lite else '3d'}.png"))
        page.keyboard.down("a")
        page.wait_for_selector('#level-flight[aria-pressed="false"]')
        page.keyboard.up("a")
        page.keyboard.press("p")
        page.wait_for_selector("#practice-stats")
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
        assert not errors, errors
        results.append("instruments" if lite else "webgl")
        ctx.close()
    return results
