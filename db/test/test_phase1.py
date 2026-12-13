"""Phase 1 database tests: sign-in by Gmail, roles, row-level security, users, WhatsApp, catalog,
maker-checker, retailers, inbox, activity, heartbeat. Same rules and sentences as the prototype (ops.js).

Run: python3 db/test/test_phase1.py            (starts a local Postgres via local_pg.sh)
     DATABASE_URL=postgres://... python3 ...   (CI: a Postgres service container)
"""
import json, os, subprocess, sys, uuid
import psycopg

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
MIGS = sorted(os.path.join(ROOT, "supabase", "migrations", f) for f in os.listdir(os.path.join(ROOT, "supabase", "migrations")) if f.endswith(".sql"))

base = os.environ.get("DATABASE_URL") or subprocess.check_output(["sh", os.path.join(HERE, "local_pg.sh")], text=True).strip()
DB = "ecd_test"
with psycopg.connect(base, autocommit=True) as c:
    c.execute(f"drop database if exists {DB} with (force)"); c.execute(f"create database {DB}")
url = base.rsplit("/", 1)[0] + "/" + DB
root = psycopg.connect(url, autocommit=True)
root.execute(open(os.path.join(HERE, "supabase_stub.sql")).read())
for m in MIGS: root.execute(open(m).read())

R, FAILS = [], []
def t(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  [{info}]"))
    if not ok: FAILS.append(name)

AUTH = {}  # email -> auth uid (a Google account)
def call(email, sql, *args, role="authenticated"):
    """Run sql as a signed-in Google account (email) through the API role. Returns (value, error, sqlstate)."""
    claims = {} if email is None else {"sub": AUTH.setdefault(email, str(uuid.uuid4())), "email": email}
    with psycopg.connect(url) as c:
        try:
            with c.transaction():
                c.execute(f"set local role {role}")
                c.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps(claims),))
                cur = c.execute(sql, args)
                v = cur.fetchall() if cur.description else None
            return (v, None, None)
        except psycopg.Error as e:
            return (None, e.diag.message_primary, e.sqlstate)

def ok(email, sql, *a):
    v, err, _ = call(email, sql, *a)
    return err is None
def err(email, sql, *a):
    return call(email, sql, *a)[1]
def one(email, sql, *a):
    v, e, _ = call(email, sql, *a)
    if e: raise AssertionError(e)
    return v[0][0] if v else None
def q(sql, *a):
    return root.execute(sql, a).fetchall()

# ---------- the sample team (prototype seed users) ----------
TEAM = [("Meera Iyer", "admin"), ("Kiran Rao", "saleshead"), ("Ravi Kumar", "sales"), ("Priya S", "sales"), ("Arjun Reddy", "sales"),
        ("Suresh M", "assembly"), ("Imran K", "logistics"), ("Lakshmi N", "finance"), ("Anand P", "viewer")]
E = {n.split()[0].lower(): n.split()[0].lower() + ".esthira@gmail.com" for n, _ in TEAM}
admin, head, ravi, priya, suresh, imran, fin, anand = E["meera"], E["kiran"], E["ravi"], E["priya"], E["suresh"], E["imran"], E["lakshmi"], E["anand"]

# bootstrap: only the first Admin, from the SQL editor (not the app)
t("bootstrap_admin is not callable from the app", err(admin, "select public.bootstrap_admin('x.y@gmail.com','X Y')") is not None)
root.execute("select public.bootstrap_admin(%s, 'Meera Iyer')", (admin.upper(),))
t("first Admin added, Gmail stored lower-case", q("select email, role from public.app_users") == [(admin, "admin")])
try: root.execute("select public.bootstrap_admin('other.one@gmail.com','Other One')"); t("a second bootstrap is refused", False)
except psycopg.Error as e: t("a second bootstrap is refused", "An active Admin already exists" in str(e), e)

# ---------- sign-in ----------
t("not a Gmail address", err("meera@esthira.in", "select public.link_me()") == "Sign in with a Gmail account.")
t("not on the list", err("someone.new@gmail.com", "select public.link_me()") == "someone.new@gmail.com isn't on the team list. Ask your Admin to add this Gmail address.")
AUTH["MEERA.ESTHIRA@GMAIL.COM"] = AUTH.setdefault(admin, str(uuid.uuid4()))
p = one("MEERA.ESTHIRA@GMAIL.COM", "select public.link_me()")
t("sign in ignores case and returns the profile", p["role"] == "admin" and p["name"] == "Meera Iyer", p)
t("sign-in is logged", q("select text from public.activity order by id desc limit 1") == [("Meera Iyer signed in",)])
t("a Google account not linked to the team sees nothing", one("someone.new@gmail.com", "select count(*) from public.retailers") == 0
  and one("someone.new@gmail.com", "select count(*) from public.settings") == 0)
t("anonymous visitors can't read tables", call(None, "select count(*) from public.retailers", role="anon")[2] == "42501")

# Admin adds the team by Gmail (no sign-up)
for n, r in TEAM[1:]:
    ok(admin, "select public.save_user(null, %s, %s, %s)", n, r, E[n.split()[0].lower()])
t("Admin added 8 people", q("select count(*) from public.app_users")[0][0] == 9)
for e in E.values(): one(e, "select public.link_me()")
t("everyone can sign in once added", q("select count(*) from public.app_users where auth_id is not null")[0][0] == 9)

# ---------- roles ----------
t("Sales can't add people; message names who can", err(ravi, "select public.save_user(null,'New Person','sales','new.person@gmail.com')") == "Ravi Kumar (Sales) can't do this. Ask Admin.")
t("Assembly can't approve changes; message names Finance or Admin", err(suresh, "select public.decide_change(gen_random_uuid(), true, '')") == "Suresh M (Assembly) can't do this. Ask Finance or Admin.")
t("not-allowed uses SQLSTATE 42501", call(ravi, "select public.toggle_model(gen_random_uuid())")[2] == "42501")
t("tables can't be written directly, even by Admin", call(admin, "insert into public.heartbeat(source) values ('x')")[2] == "42501"
  and call(admin, "update public.app_users set role='admin'")[2] == "42501")
t("Sales sees only their own row of the user list (no other Gmails)", one(ravi, "select count(*) from public.app_users") == 1)
t("everyone sees the team's names through public.team", one(ravi, "select count(*) from public.team") == 9)

# ---------- users ----------
t("Gmail required", err(admin, "select public.save_user(null,'Abc Def','sales','abc@yahoo.com')") == "Gmail address: enter the person's Gmail, e.g. name@gmail.com.")
t("Gmail unique (any case)", err(admin, "select public.save_user(null,'Abc Def','sales',%s)", ravi.upper()) == "That Gmail address is already on the team list.")
t("name 3+ characters", err(admin, "select public.save_user(null,'Ab','sales','ab.cd@gmail.com')") == "Name: 3+ characters.")
t("role required", err(admin, "select public.save_user(null,'Abc Def','boss','ab.cd@gmail.com')") == "Choose a role.")
meera_id = q("select id from public.app_users where email=%s", admin)[0][0]
t("the only Admin can't drop their own Admin role", err(admin, "select public.save_user(%s,'Meera Iyer','finance',%s)", meera_id, admin) == "You are the only Admin; you can't remove your own Admin role.")
t("save is logged with who did it", q("select text from public.activity where text like 'Meera Iyer (Admin) saved user Anand P%%'") != [])
anand_id = q("select id from public.app_users where email=%s", anand)[0][0]
one(admin, "select public.save_user(%s,'Anand P','viewer','anand.p.new@gmail.com')", anand_id)
t("changing a Gmail stops the old one at once", err(anand, "select public.mark_inbox_read()") is None and one(anand, "select count(*) from public.retailers") == 0
  and err(anand, "select public.link_me()").endswith("isn't on the team list. Ask your Admin to add this Gmail address."))
one("anand.p.new@gmail.com", "select public.link_me()")
t("the new Gmail signs in", one("anand.p.new@gmail.com", "select count(*) from public.team") == 9)
t("you can't deactivate yourself", err(admin, "select public.toggle_user(%s)", meera_id) == "You can't deactivate yourself.")

# ---------- own WhatsApp ----------
t("WhatsApp: valid number", err(ravi, "select public.save_my_whatsapp('12345', true)") == "Enter a valid number, e.g. +91 98450 12345.")
t("WhatsApp: Indian mobile", err(ravi, "select public.save_my_whatsapp('+91 58450 11201', true)") == "An Indian mobile number starts with 6, 7, 8 or 9.")
ok(ravi, "select public.save_my_whatsapp('+91 98450 11111', true)")
t("WhatsApp saved with the opt-in time", q("select opt_in, opt_in_at is not null from public.wa_recipients")[0] == (True, True))
t("someone else's number refused", err(priya, "select public.save_my_whatsapp('098450 11111', false)") == "That number belongs to someone else on the list.")
t("people see only their own WhatsApp entry; Admin sees all", one(priya, "select count(*) from public.wa_recipients") == 0 and one(admin, "select count(*) from public.wa_recipients") == 1)

# ---------- catalog ----------
SP = json.dumps([["With Gear", "7-Speed", "Single-Speed"], ["Without Gear", "N/A", "Multi-Speed"]])
t("model name rule", err(admin, "select public.add_model('E', 'EVC', 3200000, 'Red', '#cc0000', %s)", SP) == "Model name: 2-20 letters, digits, spaces or hyphens.")
t("serial prefix: 3 capitals", err(admin, "select public.add_model('E-City', 'EV', 3200000, 'Red', '#cc0000', %s)", SP) == "Serial prefix: exactly 3 capital letters.")
t("price range", err(admin, "select public.add_model('E-City', 'EVC', 499999, 'Red', '#cc0000', %s)", SP) == "Unit price: ₹5,000 to ₹3,00,000.")
t("at least one spec", err(admin, "select public.add_model('E-City', 'EVC', 3200000, 'Red', '#cc0000', '[]')") == "Tick at least one allowed spec.")
t("a bad first colour undoes the whole model", err(admin, "select public.add_model('E-City', 'evc', 3200000, 'R3d', '#cc0000', %s)", SP) == "Colour name: letters and spaces only (2-25 characters)."
  and q("select count(*) from public.models")[0][0] == 0)
mid = one(admin, "select public.add_model('E-City', 'evc', 3200000, 'matte black', '#222222', %s)", SP)["id"]
t("model saved: prefix upper-cased, colour title-cased, price history, specs",
  q("select code from public.models") == [("EVC",)] and q("select name from public.model_colours") == [("Matte Black",)]
  and q("select reason, approved_by_name from public.price_history") == [("New model", "-")] and q("select count(*) from public.model_specs")[0][0] == 2)
t("duplicate model name (any case)", err(admin, "select public.add_model('e-city', 'EVX', 3200000, 'Red', '#cc0000', %s)", SP) == "That model already exists.")
t("duplicate prefix", err(admin, "select public.add_model('E-Town', 'EVC', 3200000, 'Red', '#cc0000', %s)", SP) == "That prefix is used by another model.")
t("colour already there (any case)", err(admin, "select public.add_colour(%s, 'MATTE BLACK', '#111111')", mid) == "E-City already has MATTE BLACK.")
t("colour needs a swatch", err(admin, "select public.add_colour(%s, 'Blue', 'blue')", mid) == "Pick a swatch colour.")
ok(admin, "select public.add_colour(%s, '  sky   blue ', '#3366ff')", mid)
t("colour spaces squeezed", q("select name from public.model_colours where hex='#3366ff'") == [("Sky Blue",)])
t("an unused colour is removed", one(admin, "select public.toggle_colour(%s, 'Sky Blue')", mid) == "removed" and q("select count(*) from public.model_colours")[0][0] == 1)
t("specs: at least one", err(admin, "select public.save_specs(%s, '[]')", mid) == "A model needs at least one allowed spec.")
t("specs: a gearless bike has no speeds", call(admin, "select public.save_specs(%s, %s)", mid, json.dumps([["Without Gear", "7-Speed", "Single-Speed"]]))[2] == "23514")
ok(admin, "select public.toggle_model(%s)", mid)
t("retire and re-activate a model", q("select active from public.models")[0][0] is False and ok(admin, "select public.toggle_model(%s)", mid) and q("select active from public.models")[0][0] is True)

# ---------- price changes (maker-checker) ----------
t("price change: reason 5+", err(admin, "select public.request_change('price', %s, 3300000, 'x')", mid) == "Give a reason (5+ characters).")
t("price change: that's the current price", err(admin, "select public.request_change('price', %s, 3200000, 'Steel costs')", mid) == "That's the current price.")
t("price change: more than 30%", err(admin, "select public.request_change('price', %s, 4200000, 'Steel costs')", mid).startswith("That's more than a 30% change."))
t("price change: range", err(admin, "select public.request_change('price', %s, 30000100, 'Steel costs')", mid) == "Unit price must be between ₹5,000 and ₹3,00,000.")
t("only Admin requests price changes", err(fin, "select public.request_change('price', %s, 3300000, 'Steel costs')", mid) == "Lakshmi N (Finance) can't do this. Ask Admin.")
ch = one(admin, "select public.request_change('price', %s, 3350050, 'Steel costs up')", mid)
t("price change waiting, numbered CH-1", ch["no"] == "CH-1")
t("one pending price change per model", err(admin, "select public.request_change('price', %s, 3300000, 'Steel costs up')", mid) == "A price change for this model is already waiting for approval.")
t("Finance is told, with the price in rupees and paise", one(fin, "select text from public.inbox order by id desc limit 1") == "Price change waiting for approval: E-City → ₹33,500.50 (by Meera Iyer).")
t("Admin can't approve their own request", err(admin, "select public.decide_change(%s, true, '')", ch["id"]) == "You requested this change. Someone else must approve it.")
t("rejecting needs a reason", err(fin, "select public.decide_change(%s, false, 'no')", ch["id"]) == "Give a reason for rejecting.")
ok(fin, "select public.decide_change(%s, true, '')", ch["id"])
t("approval changes the price and the history", q("select price_paise from public.models")[0][0] == 3350050
  and q("select price_paise, by_name, approved_by_name from public.price_history order by id desc limit 1") == [(3350050, "Meera Iyer", "Lakshmi N")])
t("decided twice is refused", err(fin, "select public.decide_change(%s, false, 'changed my mind')", ch["id"]) == "Already decided.")
t("the requester is told", one(admin, "select text from public.inbox order by id desc limit 1") == "CH-1 approved by Lakshmi N.")
t("each person sees only their own notices", one(ravi, "select count(*) from public.inbox") == 0)
ok(fin, "select public.mark_inbox_read()")
t("mark all read", q("select bool_and(read) from public.inbox i join public.app_users u on u.id=i.to_id where u.email=%s", fin)[0][0] is True)

# ---------- retailers ----------
ravi_id = q("select id from public.app_users where email=%s", ravi)[0][0]
def R1(**k):
    d = {"name": "Speedway Cycles", "city": "Bengaluru", "owner": "Mahesh K", "wa": "+91 98450 11201", "gstin": "29abcpk1234d1z5",
         "sales_id": str(ravi_id), "limit_paise": 120000000, "opt_in": True}
    d.update(k); return json.dumps(d)
t("Sales can't add retailers", err(ravi, "select public.save_retailer(%s)", R1()) == "Ravi Kumar (Sales) can't do this. Ask Sales Head or Admin.")
t("GSTIN format", err(head, "select public.save_retailer(%s)", R1(gstin="29ABCPK1234D1Z")) == "GSTIN must be 15 characters, e.g. 29ABCPK1234D1Z5.")
t("WhatsApp format", err(head, "select public.save_retailer(%s)", R1(wa="98450")) == "WhatsApp number: 10-16 digits, e.g. +91 98450 12345.")
t("city required", err(head, "select public.save_retailer(%s)", R1(city=" ")) == "City is required.")
t("sales owner must be Sales or Sales Head", err(head, "select public.save_retailer(%s)", R1(sales_id=str(meera_id))) == "Choose the sales owner.")
res = one(head, "select public.save_retailer(%s)", R1(name="  Speedway   Cycles "))
r1 = res["id"]
t("new retailer: 3-day terms by default, 45-day holding, GSTIN upper-cased, name squeezed",
  q("select name, gstin, terms, hold_days, opt_in_at is not null from public.retailers") == [("Speedway Cycles", "29ABCPK1234D1Z5", 3, 45, True)])
t("new retailer: limit starts at ₹3 L, the rest waits for Finance", res["termsPending"] is True
  and q("select limit_paise from public.retailers")[0][0] == 30000000 and q("select kind, value, reason from public.change_requests where status='Pending'") == [("limit", 120000000, "Requested at onboarding")])
t("Finance told about the limit in lakh", one(fin, "select text from public.inbox order by id desc limit 1") == "Credit limit change waiting for approval: Speedway Cycles → ₹12.00 L (by Kiran Rao).")
t("duplicate name (any case, spaces)", err(head, "select public.save_retailer(%s)", R1(name="speedway cycles", gstin="29AAKFG5521Q1Z2")) == "A retailer with that name exists.")
t("duplicate GSTIN names the owner", err(head, "select public.save_retailer(%s)", R1(name="Green Wheels")) == "GSTIN 29ABCPK1234D1Z5 belongs to Speedway Cycles.")
res2 = one(head, "select public.save_retailer(%s)", R1(name="Ride Hub", gstin="36AAHFR3320K1Z1", terms=10, limit_paise=7000000))
t("a retailer with its own terms (10 days)", q("select terms from public.retailers where name='Ride Hub'")[0][0] == 10 and res2["termsPending"] is False)
t("terms out of range", err(head, "select public.save_retailer(%s)", R1(name="Cycle World", gstin="29AAEFC7781M1Z4", terms=121)) == "Payment terms: whole days from 0 to 120.")
t("holding out of range", err(head, "select public.save_retailer(%s)", R1(name="Cycle World", gstin="29AAEFC7781M1Z4", hold_days=6)) == "Holding period: 7 to 180 days.")
edit = one(head, "select public.save_retailer(%s)", R1(id=r1, owner="Mahesh Kumar", terms=7, limit_paise=30000000))
t("editing terms asks Finance; other fields save at once", edit["termsPending"] is True
  and q("select owner, terms from public.retailers where id=%s", r1) == [("Mahesh Kumar", 3)])
t("one pending limit change per retailer", err(head, "select public.save_retailer(%s)", R1(id=r1, owner="Mahesh Kumar", limit_paise=50000000)) == "A credit limit change for this retailer is already waiting.")
t("a failed edit changes nothing", q("select owner from public.retailers where id=%s", r1) == [("Mahesh Kumar",)]
  and q("select count(*) from public.change_requests where retailer_id=%s and status='Pending'", r1)[0][0] == 2)
tch = q("select id from public.change_requests where kind='terms'")[0][0]
t("Sales Head can't approve; Finance does", err(head, "select public.decide_change(%s, true, '')", tch) == "Kiran Rao (Sales Head) can't do this. Ask Finance or Admin.")
ok(fin, "select public.decide_change(%s, true, '')", tch)
t("approved terms change: retailer and history updated", q("select terms from public.retailers where id=%s", r1) == [(7,)]
  and q("select kind, from_value, to_value, by_name, approved_by_name from public.retailer_history") == [("terms", 3, 7, "Kiran Rao", "Lakshmi N")])
t("Sales can read every retailer (view only for others')", one(priya, "select count(*) from public.retailers") == 2)
t("a user who owns retailers can't be deactivated", err(admin, "select public.toggle_user(%s)", ravi_id) == "Ravi Kumar still owns 2 retailers (Ride Hub, Speedway Cycles). Reassign them in Retailers → Edit first.")
ok(head, "select public.toggle_retailer(%s)", r1)
t("deactivate / re-activate a retailer", q("select active from public.retailers where id=%s", r1) == [(False,)] and ok(head, "select public.toggle_retailer(%s)", r1))
imran_id = q("select id from public.app_users where email=%s", imran)[0][0]
ok(imran, "select public.save_my_whatsapp('+91 90000 12345', true)")
ok(admin, "select public.toggle_user(%s)", imran_id)
t("deactivated: WhatsApp entry off, sees nothing, sign-in refused", q("select active from public.wa_recipients where user_id=%s", imran_id) == [(False,)]
  and one(imran, "select count(*) from public.retailers") == 0 and err(imran, "select public.link_me()") == f"Access for {imran} has been turned off. Ask your Admin if this is a mistake.")
t("a deactivated person's action is refused", err(imran, "select public.mark_inbox_read()") is None and call(imran, "select public.toggle_model(%s)", mid)[1] == "Sign in first.")

# ---------- heartbeat, formatting, sign-out log ----------
t("the app can't write the heartbeat", call(admin, "select public.heartbeat_ping('x')")[2] == "42501")
t("the Worker (service role) can", call(None, "select public.heartbeat_ping('cf-worker')", role="service_role")[1] is None and q("select source from public.heartbeat") == [("cf-worker",)])
t("rupees like rs(): Indian grouping, paise only when present",
  q("select app.rs(3200000), app.rs(12345678901), app.rs(5), app.lakh(120000000), app.lakh(9999999)") == [("₹32,000", "₹12,34,56,789.01", "₹0.05", "₹12.00 L", "₹99,999.99")])
ok(ravi, "select public.log_sign_out(true)")
t("sign-out on all devices is logged", q("select text from public.activity order by id desc limit 1") == [("Ravi Kumar signed out on all devices",)])
t("every row of the activity log names a person", q("select count(*) from public.activity where by_name is null or by_name = ''")[0][0] == 0)
t("no table lets the app roles write", q("""select count(*) from information_schema.role_table_grants where table_schema='public'
  and grantee in ('anon','authenticated') and privilege_type in ('INSERT','UPDATE','DELETE','TRUNCATE')""")[0][0] == 0)
t("every public table has row-level security", q("select count(*) from pg_tables where schemaname='public' and not rowsecurity")[0][0] == 0)
t("every foreign key has an index", q("""select count(*) from pg_constraint c where c.contype='f' and c.connamespace='public'::regnamespace
  and not exists (select 1 from pg_index i where i.indrelid=c.conrelid and (i.indkey::int2[])[0] = c.conkey[1])""")[0][0] == 0)

print(f"\n{sum(R)}/{len(R)} passed" + (f"; failed: {FAILS}" if FAILS else ""))
sys.exit(0 if not FAILS else 1)
