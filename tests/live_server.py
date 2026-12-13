"""Test server for the real app (app/dist): serves the page and a small stand-in for Supabase's REST API
(PostgREST) on top of a local Postgres with our migrations. Only what supabase-js calls in our app:
GET /rest/v1/<table>?select=*&order=col.asc|desc&limit=n and POST /rest/v1/rpc/<function>.
The caller's identity comes from the bearer token (base64 JSON {sub, email}); every query runs as the
`authenticated` role with those claims, so row-level security and the functions' checks are the real ones."""
import base64, json, os, re, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
import psycopg
from psycopg.types.json import Jsonb

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
IDENT = re.compile(r"^[a-z_][a-z0-9_]*$")

def token(sub, email):
    return base64.urlsafe_b64encode(json.dumps({"sub": sub, "email": email}).encode()).decode().rstrip("=")

def claims_of(auth):
    if not auth or not auth.startswith("Bearer "): return {}
    t = auth[7:]; t += "=" * (-len(t) % 4)
    try: return json.loads(base64.urlsafe_b64decode(t))
    except Exception: return {}

def make_server(db_url, port=0):
    page = open(os.path.join(ROOT, "app", "dist", "index.html")).read()

    class H(BaseHTTPRequestHandler):
        def log_message(self, *a): pass
        def send(self, code, body, ctype="application/json"):
            b = body.encode() if isinstance(body, str) else body
            self.send_response(code); self.send_header("Content-Type", ctype); self.send_header("Content-Length", str(len(b)))
            self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers(); self.wfile.write(b)
        def do_OPTIONS(self):
            self.send_response(204)
            for k, v in (("Access-Control-Allow-Origin", "*"), ("Access-Control-Allow-Headers", "*"), ("Access-Control-Allow-Methods", "GET,POST,OPTIONS")):
                self.send_header(k, v)
            self.end_headers()
        def run(self, sql, args=()):
            claims = claims_of(self.headers.get("Authorization"))
            with psycopg.connect(db_url) as c:
                with c.transaction():
                    c.execute("set local role authenticated")
                    c.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps(claims),))
                    cur = c.execute(sql, args)
                    return cur.fetchall() if cur.description else []
        def fail(self, e):
            st = 403 if e.sqlstate == "42501" else 400
            self.send(st, json.dumps({"code": e.sqlstate, "message": e.diag.message_primary, "details": None, "hint": None}))
        def do_GET(self):
            u = urlparse(self.path)
            if not u.path.startswith("/rest/v1/"):
                return self.send(200, page, "text/html; charset=utf-8")
            table = u.path[len("/rest/v1/"):]
            if not IDENT.match(table): return self.send(404, "{}")
            qs = parse_qs(u.query); sql = f"select coalesce(json_agg(t), '[]'::json) from (select * from public.{table}"
            if "order" in qs:
                col, _, d = qs["order"][0].partition(".")
                if IDENT.match(col): sql += f" order by {col} {'desc' if d.startswith('desc') else 'asc'}"
            if "limit" in qs and qs["limit"][0].isdigit(): sql += f" limit {int(qs['limit'][0])}"
            sql += ") t"
            try: self.send(200, json.dumps(self.run(sql)[0][0], default=str))
            except psycopg.Error as e: self.fail(e)
        def do_POST(self):
            u = urlparse(self.path)
            if not u.path.startswith("/rest/v1/rpc/"): return self.send(404, "{}")
            fn = u.path[len("/rest/v1/rpc/"):]
            if not IDENT.match(fn): return self.send(404, "{}")
            n = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(n) or b"{}") if n else {}
            names = [k for k in body if IDENT.match(k)]
            vals = [Jsonb(body[k]) if isinstance(body[k], (dict, list)) else body[k] for k in names]
            sql = f"select (public.{fn}({', '.join(f'{k} => %s' for k in names)}))"
            try:
                r = self.run(sql, vals)
                v = r[0][0] if r else None
                self.send(200, json.dumps(None if v == '' else v, default=str))   # a void function comes back as ''
            except psycopg.Error as e: self.fail(e)

    srv = ThreadingHTTPServer(("127.0.0.1", port), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv
