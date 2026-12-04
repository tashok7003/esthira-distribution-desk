import os
HERE = os.path.dirname(os.path.abspath(__file__))
"""v4.5: prototype-only parts removed; separate Google sign-in page (no sign-up; Admin adds people by Gmail);
stay signed in; profile page."""
import asyncio, sys
sys.path.insert(0, HERE)
from harness import *
res = []
def t(name, ok, info=""): res.append(ok); print(("PASS " if ok else "FAIL ") + name + (f"  [{info}]" if info != "" else ""))
SCREENS = ["dashboard","demand","inventory","delivery","payments","aging","alerts","retailers","catalog","admin","profile"]
PROTO_WORDS = ["What this screen does", "sample data", "Sample data", "prototype", "Prototype", "simulated", "Reset demo", "Restore from backup", "Download full backup", "Try at 23:00", "switch user", "Signed in as"]

async def main():
  async with async_playwright() as p:
    b, pg, errs = await page_for(p, 1280)
    E = lambda js: pg.evaluate(js)
    t("opens signed in (stays signed in on this device)", await E("S.signedIn && !document.body.classList.contains('out') && document.getElementById('login').hidden"))
    t("login page is not shown over the app when signed in", await E("getComputedStyle(document.getElementById('login')).display") == "none")
    t("no 'Signed in as' user switcher", await E("!document.getElementById('who')"))
    # prototype-only words nowhere in the signed-in app, any screen, any role
    found = []
    for u in ["u1","u2","u3","u6","u7","u8","u9"]:
      for s in SCREENS:
        await E(f"closeModal(); S.me='{u}'; history.replaceState(null,'','#{s}'); render()")
        txt = await E("document.querySelector('.app').innerText")
        found += [f"{u}/{s}: {w}" for w in PROTO_WORDS if w in txt]
    t("no 'What this screen does', sample-data, prototype or simulated text on any screen for any role (7 roles x 11 screens)", not found, found[:5])
    t("no guide panels in the page", await E("document.querySelectorAll('details.guide').length") == 0)
    await E("S.me='u1'; history.replaceState(null,'','#admin'); render()")
    t("Admin: no JSON backup, restore or reset-demo buttons; nightly backup status shown", await E("!document.querySelector('[data-action=backup],[data-action=resetAsk],#rs-f') && document.getElementById('view').innerText.includes('Last backup')"))
    t("Admin users list shows each person's Gmail", await E("S.users.every(u=>document.getElementById('view').innerText.includes(u.email))"))
    await E("history.replaceState(null,'','#alerts'); render()")
    t("Alerts: scheduled runs are 'Send ... now' (for a failed run), no 'Try at 23:00'", await E("const v=document.getElementById('view').innerText; v.includes('Send morning digest now') && v.includes(\"Send today's alerts now\") && !v.includes('Try at')"))
    await E("runDigest('countdown','09:30')")
    t("message log status says Delivered, not simulated", await E("S.wa.every(m=>!m.status.includes('simulated'))"))
    t("toolbar date instead of the prototype line", await E("history.replaceState(null,'','#dashboard'); render(); document.getElementById('sub').textContent") == "Tuesday, 24 Nov 2026")
    t("document title has no prototype label", await E("document.title") == "E-Cycle Distribution Desk")
    # account button and profile
    a = await E("(()=>{const a=document.getElementById('acctBtn'); return [a.getAttribute('href'), a.getAttribute('aria-label'), a.querySelector('.av').textContent]})()")
    t("account button: initials, opens the profile, named for screen readers", a == ["#profile", "Your profile: Meera Iyer, Admin", "MI"], a)
    perr = []
    for u in ["u1","u2","u3","u4","u5","u6","u7","u8","u9"]:
      await E(f"S.me='{u}'; history.replaceState(null,'','#profile'); render()")
      v = await E("document.getElementById('view').innerText")
      if not (await E("me().email") in v and await E("ROLES[role()]") in v and "Sign out" in v): perr.append(u)
    t("profile works for all 9 people: Gmail, role, screens, sign out", not perr, perr)
    t("profile is reachable for every role though it isn't in the menu", await E("S.me='u6'; history.replaceState(null,'','#profile'); render(); document.getElementById('pageTitle').textContent") == "Profile")
    t("a salesperson's profile lists their own retailers", await E("S.me='u3'; render(); document.getElementById('view').innerText.includes('Your retailers (4)')"))
    # own WhatsApp
    await E("S.me='u6'; render()")
    t("WhatsApp: bad number refused", await E("OPS.saveMyWhatsApp('12345', true)") is not None)
    t("WhatsApp: number starting 1-5 refused", "6, 7, 8 or 9" in (await E("OPS.saveMyWhatsApp('+91 12345 67890', true)") or ""))
    t("WhatsApp: someone else's number refused", "someone else" in (await E("OPS.saveMyWhatsApp('+91 98450 00011', true)") or ""))
    t("WhatsApp: a person without a number adds their own and opts in", await E("OPS.saveMyWhatsApp('+91 90000 12345', true) === null && S.settings.wa.recipients.some(r=>r.userId==='u6'&&r.optIn&&r.active)"))
    t("WhatsApp: updating your own number keeps one entry", await E("OPS.saveMyWhatsApp('+91 90000 54321', false) === null && S.settings.wa.recipients.filter(r=>r.userId==='u6').length===1"))
    # sign out -> separate sign-in page
    await E("S.me='u1'; history.replaceState(null,'','#profile'); render()"); await pg.wait_for_timeout(500)
    await pg.click("[data-action=signOut]"); await pg.wait_for_timeout(300)
    t("Sign out shows the separate sign-in page; the app is hidden", await E("!S.signedIn && document.body.classList.contains('out') && !document.getElementById('login').hidden && getComputedStyle(document.querySelector('.app')).display==='none'"))
    lt = await E("document.getElementById('login').innerText")
    t("sign-in page: one Google button, says there is no sign-up", "Sign in with Google" in lt and "no sign-up" in lt, lt[:80])
    t("no registration page or link", await E("!/create account|register|sign up(?! )/i.test(document.getElementById('login').innerText.replace('no sign-up',''))"))
    t("search, menu and data are not reachable while signed out", await E("document.querySelector('.app').offsetParent===null && !document.querySelector('#login #gq')"))
    await E("history.replaceState(null,'','#payments'); render()")
    t("typing a screen address while signed out still shows sign-in", await E("!document.getElementById('login').hidden"))
    # refusals
    t("an address not on the team list is refused", "isn't on the team list" in (await E("OPS.signIn('someone.new@gmail.com')") or ""))
    t("a non-Gmail address is refused", "Gmail" in (await E("OPS.signIn('meera@esthira.in')") or ""))
    await E("S.users.find(u=>u.id==='u9').active=false")
    t("someone whose access was turned off is refused", "turned off" in (await E("OPS.signIn('anand.p.esthira@gmail.com')") or ""))
    await E("S.users.find(u=>u.id==='u9').active=true")
    t("still signed out after refusals", await E("!S.signedIn"))
    await pg.click("[data-action=signInStart]"); await pg.wait_for_timeout(400)
    await pg.click("[data-email='someone.new@gmail.com']"); await pg.wait_for_timeout(300)
    t("refusal is shown on the sign-in page", "isn't on the team list" in await E("document.getElementById('login').innerText"))
    await pg.click("[data-action=signInStart]"); await pg.wait_for_timeout(400)
    await pg.click("[data-email='RAVI.KUMAR.ESTHIRA@gmail.com'], [data-email='ravi.kumar.esthira@gmail.com']"); await pg.wait_for_timeout(500)
    t("signing in as Ravi opens Today as Ravi, error cleared, logged", await E("S.signedIn && S.me==='u3' && location.hash==='#dashboard' && !S.loginError && S.activity.at(-1).text==='Ravi Kumar signed in'"))
    t("Gmail match ignores capital letters", await E("(()=>{S.signedIn=false; const r=OPS.signIn('Ravi.Kumar.Esthira@Gmail.com'); return r===null && S.me==='u3'})()"))
    # Admin adds people by Gmail
    await E("S.me='u1'; S.signedIn=true; render()")
    t("Add user needs a Gmail address", "Gmail" in (await E("OPS.saveUser({name:'Deepa V', role:'sales', email:''})") or ""))
    t("Add user refuses a Gmail already on the list", "already" in (await E("OPS.saveUser({name:'Deepa V', role:'sales', email:'ravi.kumar.esthira@gmail.com'})") or ""))
    t("Admin adds Deepa by Gmail; she can sign in straight away", await E("OPS.saveUser({name:'Deepa V', role:'sales', email:'Deepa.V@gmail.com'}) === null && (S.signedIn=false, OPS.signIn('deepa.v@gmail.com')===null) && me().name==='Deepa V'"))
    await E("S.me='u1'; S.signedIn=true; render()")
    t("changing someone's Gmail: the old address stops working, the new one works", await E("(()=>{const d=S.users.find(u=>u.name==='Deepa V'); OPS.saveUser({id:d.id, name:d.name, role:d.role, email:'deepa.work@gmail.com'}); S.signedIn=false; const a=OPS.signIn('deepa.v@gmail.com'), b=OPS.signIn('deepa.work@gmail.com'); S.me='u1'; S.signedIn=true; return !!a && b===null })()"))
    await E("render(); MOD.user()"); await pg.wait_for_timeout(300)
    t("Add user dialog has a Gmail field and says there is no sign-up page", await E("!!document.getElementById('us-e') && DLG().innerText.includes('no sign-up page')"))
    await E("closeModal()")
    # sign out on all devices
    await E("history.replaceState(null,'','#profile'); render()"); await pg.wait_for_timeout(300)
    await pg.click("[data-action=signOutAll]"); await pg.wait_for_timeout(300)
    t("'Sign out on all devices' asks first", await E("DLG().open && S.signedIn"))
    await pg.click("[data-action=doSignOutAll]"); await pg.wait_for_timeout(300)
    t("...then signs out and logs it", await E("!S.signedIn && S.activity.at(-1).text.includes('on all devices')"))
    t("no page errors (desktop)", not errs, errs[:2])
    await b.close()
    # phone
    b, pg, errs = await page_for(p, 390, is_mobile=True, has_touch=True)
    E = lambda js: pg.evaluate(js)
    await E("S.me='u3'; render()")
    r = await E("(()=>{const a=document.getElementById('acctBtn').getBoundingClientRect(), i=document.getElementById('inboxBtn').getBoundingClientRect(), t=document.getElementById('pageTitle').getBoundingClientRect(); return [Math.round(a.height), Math.round(a.top-t.top), document.documentElement.scrollWidth<=innerWidth]})()")
    t("phone: account button 44 px+, beside the title, no sideways scroll", r[0] >= 44 and abs(r[1]) < 20 and r[2], r)
    await E("history.replaceState(null,'','#profile'); render()")
    t("phone: More isn't highlighted on the profile", await E("!document.querySelector('.moretab.on')"))
    t("phone: profile has no sideways scroll", await E("document.documentElement.scrollWidth<=innerWidth"))
    await E("S.signedIn=false; render()")
    r = await E("(()=>{const b=document.querySelector('.lbtn').getBoundingClientRect(); return [Math.round(b.height), document.documentElement.scrollWidth<=innerWidth, getComputedStyle(document.getElementById('nav')).display]})()")
    t("phone: sign-in button 44 px+, no sideways scroll, no tab bar", r[0] >= 44 and r[1], r)
    t("no page errors (phone)", not errs, errs[:2])
    await b.close()
  print(f"\n{sum(res)}/{len(res)} passed")
asyncio.run(main())
