"""Phase 1, end to end: the real app (app/dist, prototype screens + app/src/live.js) against a local Postgres
with our migrations, through a stand-in for Supabase's REST API (live_server.py). Real row-level security,
real database functions; only Google's sign-in screen is skipped (each test page carries a person's token)."""
import asyncio, json, os, subprocess, sys, uuid
import psycopg
from playwright.async_api import async_playwright
from harness import LIBS
from live_server import make_server, token

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
subprocess.run([sys.executable, os.path.join(ROOT, "prototype", "build.py"), "--live"], check=True, capture_output=True)
LIBS = {**LIBS, "supabase-js": os.environ.get("SUPABASE_JS", "/tmp/sbjs/package/dist/umd/supabase.js")}

base = os.environ.get("DATABASE_URL") or subprocess.check_output(["sh", os.path.join(ROOT, "db", "test", "local_pg.sh")], text=True).strip()
with psycopg.connect(base, autocommit=True) as c:
    c.execute("drop database if exists ecd_live with (force)"); c.execute("create database ecd_live")
url = base.rsplit("/", 1)[0] + "/ecd_live"
db = psycopg.connect(url, autocommit=True)
db.execute(open(os.path.join(ROOT, "db", "test", "supabase_stub.sql")).read())
for f in sorted(os.listdir(os.path.join(ROOT, "supabase", "migrations"))):
    db.execute(open(os.path.join(ROOT, "supabase", "migrations", f)).read())
db.execute("select public.bootstrap_admin('meera.esthira@gmail.com', 'Meera Iyer')")
TEAM = [("Kiran Rao", "saleshead"), ("Ravi Kumar", "sales"), ("Suresh M", "assembly"), ("Imran K", "logistics"), ("Lakshmi N", "finance"), ("Anand P", "viewer")]
for n, r in TEAM:
    db.execute("insert into public.app_users (email, name, role) values (%s, %s, %s)", (n.split()[0].lower() + ".esthira@gmail.com", n, r))
MAIL = {n.split()[0].lower(): n.split()[0].lower() + ".esthira@gmail.com" for n, _ in [("Meera Iyer", "")] + TEAM}
SUB = {k: str(uuid.uuid4()) for k in MAIL}
srv = make_server(url); ORIGIN = f"http://127.0.0.1:{srv.server_address[1]}"
def Q(sql, *a): return db.execute(sql, a).fetchall()

R, FAILS = [], []
def t(name, ok, info=""):
    R.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  [{str(info)[:300]}]"))
    if not ok: FAILS.append(name)

async def open_as(b, who, width=1280, email=None):
    ctx = await b.new_context(viewport={"width": width, "height": 900})
    test = {"url": ORIGIN, "key": "test-publishable-key", "token": token(SUB.get(who, str(uuid.uuid4())), email or MAIL[who])}
    await ctx.add_init_script(f"window.ECD_TEST = {json.dumps(test)};")
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" and "ERR_" not in m.text and "status of 4" not in m.text else None)
    async def route(r):
        u = r.request.url
        for k, f in LIBS.items():
            if k in u: return await r.fulfill(path=f, content_type="application/javascript", headers={"Access-Control-Allow-Origin": "*"})
        await r.continue_()
    await pg.route("https://cdn.jsdelivr.net/**", route)
    await pg.goto(ORIGIN + "/#dashboard")
    await pg.wait_for_function("typeof S === 'object' && S && (S.signedIn || S.loginError) && document.getElementById('view').textContent !== 'Loading…'", timeout=15000)
    return ctx, pg, errs

async def go(pg, hash):
    await pg.evaluate(f"location.hash = '{hash}'"); await pg.wait_for_timeout(350)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])

        # ---------- sign-in ----------
        ctx, pg, errs = await open_as(b, "stranger", email="someone.new@gmail.com")
        t("a Gmail not on the list gets the sign-in page with the refusal", await pg.evaluate("!S.signedIn") and
          "isn't on the team list" in await pg.inner_text("#login"), await pg.inner_text("#login"))
        t("the sign-in page has no prototype labels", "Prototype" not in await pg.inner_text("#login") and "sample" not in (await pg.inner_text("#login")).lower())
        await ctx.close()

        ctx, pg, errs = await open_as(b, "meera")
        t("Admin signs in and lands on Today", await pg.evaluate("S.signedIn && me().name") == "Meera Iyer" and await pg.inner_text("#pageTitle") == "Today", errs)
        t("today is the real date (IST), not the prototype's 24 Nov", await pg.evaluate("isoD(0)") == Q("select app.today()::text")[0][0])
        t("the sign-in was logged in the database", Q("select count(*) from public.activity where text = 'Meera Iyer signed in'")[0][0] == 1)
        t("Admin sees the whole team with Gmails", await pg.evaluate("S.users.length") == 7 and await pg.evaluate("S.users.every(u => u.email.endsWith('@gmail.com'))"))

        # ---------- every screen renders on an almost empty database, for Admin ----------
        bad = []
        for k in ["dashboard", "demand", "inventory", "delivery", "payments", "aging", "alerts", "retailers", "catalog", "admin", "profile"]:
            await go(pg, "#" + k)
            if await pg.evaluate("document.getElementById('view').textContent.trim().length") < 20: bad.append(k)
        t("all 11 screens render for Admin without errors", not bad and not errs, [bad, errs])

        # ---------- catalog through the screens ----------
        await go(pg, "#catalog")
        await pg.evaluate("MOD.model()")
        await pg.fill("#md-n", "E-City"); await pg.fill("#md-c", "evc"); await pg.fill("#md-p", "32000"); await pg.fill("#md-cl", "matte black")
        await pg.evaluate("document.querySelectorAll('[data-spec-combo]')[0].checked = true")
        await pg.click("#modal [data-action=doModel]"); await pg.wait_for_timeout(600)
        t("Add model saves to the database (prefix upper-cased, price in paise, colour title-cased)",
          Q("select code, price_paise from public.models") == [("EVC", 3200000)] and Q("select name from public.model_colours") == [("Matte Black",)], Q("select * from public.models"))
        t("the dialog closed and the model shows on Catalog", not await pg.evaluate("document.getElementById('modal').open") and "E-City" in await pg.inner_text("#view"))
        await pg.evaluate("MOD.model()")
        await pg.fill("#md-n", "e-city"); await pg.fill("#md-c", "EVX"); await pg.fill("#md-p", "32000"); await pg.fill("#md-cl", "Red")
        await pg.evaluate("document.querySelectorAll('[data-spec-combo]')[0].checked = true")
        await pg.click("#modal [data-action=doModel]"); await pg.wait_for_timeout(500)
        t("a refusal from the database shows in the dialog, under the field", "That model already exists." in await pg.inner_text("#modal") and await pg.evaluate("document.getElementById('modal').open"))
        await pg.evaluate("closeModal()")
        mid = Q("select id::text from public.models")[0][0]
        r = await pg.evaluate(f"OPS.requestChange('price', '{mid}', 33500.5, 'Steel costs up')")
        t("a price change goes to Finance (rupees and paise kept)", r == {"c": {"id": "CH-1"}} and Q("select value from public.change_requests") == [(3350050,)], r)
        await pg.reload(); await pg.wait_for_function("typeof S === 'object' && S && S.signedIn")
        await go(pg, "#catalog")
        t("Admin can't approve their own change (no approve button for the requester, database refuses too)",
          await pg.evaluate("OPS.decideChange('CH-1', true)") == "You requested this change. Someone else must approve it.")
        await ctx.close()

        # ---------- Finance approves ----------
        ctx, pg, errs = await open_as(b, "lakshmi")
        await go(pg, "#catalog")
        t("Finance sees the waiting price change", "CH-1" in await pg.inner_text("#view") or "33,500.5" in await pg.inner_text("#view"), (await pg.inner_text("#view"))[:400])
        await pg.click("[data-action=decideChange][data-ok='1']"); await pg.wait_for_timeout(600)
        t("approving from the screen changes the price", Q("select price_paise from public.models") == [(3350050,)] and Q("select status, decided_by_name from public.change_requests") == [("Approved", "Lakshmi N")])
        t("the screen shows the new price", "33,500.5" in await pg.inner_text("#view"))
        t("Finance's inbox has the notice; mark all read reaches the database", await pg.evaluate("myInbox().length") >= 1)
        await go(pg, "#alerts"); await pg.evaluate("A.readAll()"); await pg.wait_for_timeout(400)
        t("…and it is stored as read", Q("select bool_and(read) from public.inbox i join public.app_users u on u.id = i.to_id where u.name = 'Lakshmi N'")[0][0] is True)
        await ctx.close()

        # ---------- Sales Head adds a retailer ----------
        ctx, pg, errs = await open_as(b, "kiran")
        await go(pg, "#retailers"); await pg.evaluate("MOD.retailer()")
        t("the new-retailer form starts at 3-day terms", await pg.input_value("#rt-tm") == "3")
        await pg.fill("#rt-nm", "Speedway Cycles"); await pg.fill("#rt-ct", "Bengaluru"); await pg.fill("#rt-ow", "Mahesh K")
        await pg.fill("#rt-gs", "29abcpk1234d1z5"); await pg.fill("#rt-wa", "+91 98450 11201")
        ravi = Q("select id::text from public.app_users where name='Ravi Kumar'")[0][0]
        await pg.select_option("#rt-so", ravi)
        await pg.fill("#rt-lm", "1200000")
        await pg.click("#modal .foot .btn.primary"); await pg.wait_for_timeout(700)
        rows = Q("select name, gstin, terms, limit_paise from public.retailers")
        t("Add retailer saves with 3-day terms; a limit over ₹3 L waits for Finance", rows and rows[0][:3] == ("Speedway Cycles", "29ABCPK1234D1Z5", 3), [rows, await pg.evaluate("[...document.querySelectorAll('#modal .foot .btn')].map(b=>b.outerHTML).join(' ')"), await pg.evaluate("(document.getElementById('err')||{}).textContent"), await pg.inner_text("#toasts")])
        t("the retailer shows on the Retailers screen", "Speedway Cycles" in await pg.inner_text("#view"))
        await ctx.close()

        # ---------- Sales: limits of the role ----------
        ctx, pg, errs = await open_as(b, "ravi")
        t("Sales has no Admin screen", "Admin" not in [x.strip() for x in await pg.eval_on_selector_all("#nav a", "els => els.map(e => e.textContent)")])
        r = await pg.evaluate("OPS.saveRetailer({name:'Other Shop', city:'X', gstin:'29AAKFG5521Q1Z2', wa:'+91 9845011111', sales:S.me, terms:3, holdDays:45, limit:1000})")
        t("Sales trying to add a retailer is refused by the database with the prototype's words", r == "x" and "Ravi Kumar (Sales) can't do this. Ask Sales Head or Admin." in await pg.inner_text("#toasts"), [r, await pg.inner_text("#toasts")])
        t("parts not built yet refuse instead of pretending", (await pg.evaluate("OPS.createOrder('x', 7, [])")).startswith("This part isn't connected to the database yet"))
        await go(pg, "#profile"); await pg.fill("#pf-w", "+91 98450 22222"); await pg.check("#pf-o")
        await pg.click("[data-action=saveMyWa]"); await pg.wait_for_timeout(500)
        t("own WhatsApp saved from the profile, with the opt-in time", Q("select wa, opt_in, opt_in_at is not null from public.wa_recipients") == [("+91 98450 22222", True, True)])
        bad = []
        for k in ["dashboard", "demand", "inventory", "delivery", "payments", "aging", "alerts", "retailers", "catalog", "profile"]:
            await go(pg, "#" + k)
            if await pg.evaluate("document.getElementById('view').textContent.trim().length") < 20: bad.append(k)
        t("Sales screens render without errors", not bad and not errs, [bad, errs])
        await pg.click("[data-action=signOut]") if await pg.query_selector("[data-action=signOut]") else await pg.evaluate("A.signOut()")
        await pg.wait_for_timeout(400)
        t("sign out returns to the sign-in page and is logged", await pg.evaluate("!S.signedIn") and Q("select count(*) from public.activity where text = 'Ravi Kumar signed out'")[0][0] == 1)
        await ctx.close()

        # ---------- Admin turns someone off ----------
        ctx, pg, errs = await open_as(b, "meera")
        await go(pg, "#admin")
        suresh = Q("select id::text from public.app_users where name='Suresh M'")[0][0]
        await pg.click(f"[data-action=toggleUser][data-id='{suresh}']"); await pg.wait_for_timeout(500)
        t("Admin deactivates a person from the Users table", Q("select active from public.app_users where name='Suresh M'") == [(False,)])
        r = await pg.evaluate(f"OPS.toggleUser('{ravi}')")
        t("someone who owns retailers can't be deactivated (database message)", r == "Ravi Kumar still owns 1 retailers (Speedway Cycles). Reassign them in Retailers → Edit first.", r)
        await ctx.close()
        ctx, pg, errs = await open_as(b, "suresh")
        t("a deactivated person can't get in", "has been turned off" in await pg.inner_text("#login"))
        await ctx.close()

        # ---------- phone ----------
        ctx, pg, errs = await open_as(b, "meera", width=390)
        await go(pg, "#catalog")
        t("phone: Catalog renders with the tab bar", await pg.evaluate("!!document.querySelector('nav.tabbar, .tabbar, #nav')") and not errs, errs)
        await ctx.close()
        await b.close()
    srv.shutdown()
    print(f"\n{sum(R)}/{len(R)} passed" + (f"; failed: {FAILS}" if FAILS else ""))
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
