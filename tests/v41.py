import os
HERE = os.path.dirname(os.path.abspath(__file__))
"""v4.1: Liquid Glass, motion and Apple accessibility settings."""
import asyncio, sys
sys.path.insert(0, HERE)
from harness import *
res = []
def t(name, ok, info=""): res.append((ok, name)); print(("PASS " if ok else "FAIL ") + name + (f"  [{info}]" if info != "" else ""))

async def media(pg, cdp, **feat):
  await cdp.send("Emulation.setEmulatedMedia", {"features": [{"name": k.replace("_", "-"), "value": v} for k, v in feat.items()]})
  await pg.wait_for_timeout(60)

async def main():
  async with async_playwright() as p:
    b, pg, errs = await page_for(p, 1280); cdp = await pg.context.new_cdp_session(pg)
    await pg.evaluate("S.me='u1'; history.replaceState(null,'','#dashboard'); render()")
    # 2. View Transitions
    await pg.evaluate("window.__vt=[]; const o=document.startViewTransition.bind(document); document.startViewTransition=a=>{ window.__vt.push(typeof a==='object'&&a.types?[...a.types]:['none']); return o(a); }; 0")
    await pg.click("#nav a[href='#payments']"); await pg.wait_for_timeout(700)
    await pg.click("#nav a[href='#demand']"); await pg.wait_for_timeout(700)
    vt = await pg.evaluate("window.__vt"); t("screen changes run a View Transition with a direction (forward, then back)", vt == [["forward"], ["back"]], vt)
    t("after a menu click, focus lands on the new page title", await pg.evaluate("document.activeElement.id") == "pageTitle")
    await pg.evaluate("window.__vt=[]"); await media(pg, cdp, prefers_reduced_motion="reduce")
    await pg.click("#nav a[href='#delivery']"); await pg.wait_for_timeout(100)
    t("Reduce Motion: no screen transition, page still changes", await pg.evaluate("window.__vt.length") == 0 and await pg.evaluate("document.getElementById('pageTitle').textContent") == "Delivery")
    await media(pg, cdp, prefers_reduced_motion="no-preference")
    await pg.evaluate("location.hash='#payments'"); await pg.evaluate("location.hash='#retailers'"); await pg.wait_for_timeout(800)
    t("two quick navigations: no errors (the first transition is skipped quietly)", not errs, errs[:2])
    # 3. springs
    tf = await pg.evaluate("(MOD.receipt(S.retailers[0].id), getComputedStyle(document.getElementById('modal')).transitionTimingFunction)")
    t("dialogs open on an ease that never overshoots (v4.6 taste: no bounce)", tf.replace(" ","") == "cubic-bezier(0.22,1,0.36,1)", tf[:40])
    # 4. exit animations
    await pg.wait_for_timeout(500); await pg.evaluate("closeModal()"); await pg.wait_for_timeout(60)
    mid = await pg.evaluate("[getComputedStyle(document.getElementById('modal')).display, !!document.getElementById('mt')]")
    await pg.wait_for_timeout(400); end = await pg.evaluate("[getComputedStyle(document.getElementById('modal')).display, document.getElementById('modal').children.length]")
    t("dialog fades out with its content, then clears", mid == ["block", True] and end == ["none", 0], [mid, end])
    await pg.fill("#gq", "ORD"); await pg.dispatch_event("#gq", "input"); await pg.wait_for_timeout(400)
    await pg.evaluate("gHide()"); await pg.wait_for_timeout(50); g1 = await pg.evaluate("getComputedStyle(document.getElementById('gres')).display")
    await pg.wait_for_timeout(300); g2 = await pg.evaluate("getComputedStyle(document.getElementById('gres')).display")
    t("search results animate out before hiding", g1 == "block" and g2 == "none", [g1, g2])
    await pg.evaluate("toast('Test', 'exit animation')"); await pg.wait_for_timeout(300); await pg.click("#toasts .toast:last-child .tclose"); await pg.wait_for_timeout(60)
    still = await pg.locator("#toasts .toast").count(); await pg.wait_for_timeout(300); gone = await pg.locator("#toasts .toast").count()
    t("toasts fade out before removal", still >= 1 and gone == still - 1, [still, gone])
    await media(pg, cdp, prefers_reduced_motion="reduce"); await pg.evaluate("toast('Test', 'no motion')"); await pg.click("#toasts .toast:last-child .tclose")
    t("Reduce Motion: toast removed at once", await pg.evaluate("[...document.querySelectorAll('#toasts .toast')].every(x=>!x.textContent.includes('no motion'))"))
    await media(pg, cdp, prefers_reduced_motion="no-preference")
    # 5. collapsing large title + scroll-edge bar
    await pg.evaluate("history.replaceState(null,'','#delivery'); render(); window.scrollTo(0,0)"); await pg.wait_for_timeout(100)
    top = await pg.evaluate("[+getComputedStyle(document.getElementById('pageTitle')).opacity, +getComputedStyle(document.querySelector('.edgebar > div')).opacity]")
    await pg.evaluate("window.scrollTo(0, 300)"); await pg.wait_for_timeout(200)
    down = await pg.evaluate("[+getComputedStyle(document.getElementById('pageTitle')).opacity, +getComputedStyle(document.querySelector('.edgebar > div')).opacity, document.getElementById('edgeTitle').textContent]")
    t("large title collapses into the glass bar on scroll", top[0] > .95 and top[1] < .05 and down[0] < .05 and down[1] > .95 and down[2] == "Delivery", [top, down])
    await pg.evaluate("window.scrollTo(0,0)")
    # 1. Liquid Glass
    bf = await pg.evaluate("getComputedStyle(document.getElementById('nav')).backdropFilter")
    t("sidebar is a glass panel (blur + saturation, rounded, floating)", "blur" in bf and await pg.evaluate("parseFloat(getComputedStyle(document.getElementById('nav')).borderTopLeftRadius) >= 20"), bf)
    # 6. Reduce Transparency / Increase Contrast / forced colours / text scale
    await media(pg, cdp, prefers_reduced_transparency="reduce")
    t("Reduce Transparency: glass becomes solid", await pg.evaluate("['nav','gq'].every(id=>getComputedStyle(document.getElementById(id)).backdropFilter==='none')"))
    await media(pg, cdp, prefers_reduced_transparency="no-preference", prefers_contrast="more")
    hc = await pg.evaluate("(()=>{const i=document.createElement('i');i.style.color='var(--muted)';document.body.append(i);const c=getComputedStyle(i).color;i.remove();return c})()")
    t("Increase Contrast: darker secondary text and outlined buttons", hc == "rgb(58, 58, 60)" and await pg.evaluate("getComputedStyle(document.querySelector('.btn:not(.primary)')).boxShadow.includes('inset')"), hc)
    await media(pg, cdp, prefers_contrast="no-preference", forced_colors="active")
    t("forced colours: buttons keep a visible border", await pg.evaluate("getComputedStyle(document.querySelector('.btn')).borderTopStyle") == "solid")
    await media(pg, cdp, forced_colors="none")
    html = await pg.content(); t("text-scale opt-in present; root font size never set by CSS", 'name="text-scale"' in html and await pg.evaluate("getComputedStyle(document.documentElement).fontSize") == "16px")
    await pg.evaluate("document.documentElement.style.fontSize='32px'"); await pg.wait_for_timeout(80)
    big = await pg.evaluate("[parseFloat(getComputedStyle(document.body).fontSize), parseFloat(getComputedStyle(document.getElementById('pageTitle')).fontSize)]")
    over = []
    for page in ["dashboard", "demand", "delivery", "payments", "aging"]:
      await pg.evaluate(f"history.replaceState(null,'','#{page}'); render()")
      if await pg.evaluate("document.documentElement.scrollWidth > innerWidth + 1"): over.append(page)
    t("text at 200%: sizes scale, no page-level sideways scroll at 1280 px", big == [28, 60] and not over, [big, over])
    await pg.evaluate("document.documentElement.style.fontSize=''")
    # phone: floating tab bar minimises
    await pg.set_viewport_size({"width": 390, "height": 844}); await pg.evaluate("S.me='u3'; history.replaceState(null,'','#aging'); render(); window.scrollTo(0,0)"); await pg.wait_for_timeout(100)
    for y in (200, 400, 600): await pg.evaluate(f"window.scrollTo(0,{y})"); await pg.wait_for_timeout(60)
    mini = await pg.evaluate("document.getElementById('nav').classList.contains('mini')")
    hmin = await pg.evaluate("Math.min(...[...document.querySelectorAll('#nav > a.tab, #nav > .moretab')].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect().height))")
    names = await pg.evaluate("[...document.querySelectorAll('#nav > a.tab')].filter(e=>e.offsetWidth).map(e=>e.textContent.trim())")
    await pg.evaluate("window.scrollTo(0,300)"); await pg.wait_for_timeout(80)
    back = await pg.evaluate("!document.getElementById('nav').classList.contains('mini')")
    t("phone: tab bar minimises scrolling down, returns scrolling up, keeps 44 px and its names", mini and back and hmin >= 44 and all(names), [mini, back, hmin, names])
    print(f"\n{sum(1 for r in res if r[0])}/{len(res)} passed; errors {errs[:3]}")
    await b.close()
asyncio.run(main())
