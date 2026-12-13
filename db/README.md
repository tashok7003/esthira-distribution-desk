# Database (Supabase Postgres)

- `supabase/migrations/` — the database, in order. Applied to **staging** by `.github/workflows/database.yml` on every push to `main` or a `phase-*` branch, and to **production** only when someone runs that workflow by hand (the `production` environment asks for approval).
- `db/test/` — tests against a real Postgres: `python3 db/test/test_phase1.py` (starts a local one with `local_pg.sh`; CI uses a Postgres service). `supabase_stub.sql` imitates the few Supabase pieces we use (`auth.uid()`, `auth.jwt()`, the API roles) and is **never** applied to a real project.

## Rules for every migration
1. Tables only in `public`; helpers in `app` (not exposed by the API).
2. Every table: `enable row level security` + read policies; **no** insert/update/delete grants for `anon` / `authenticated` (re-run the `revoke` lines: Supabase grants new tables to the API roles by default).
3. Every change of data goes through a `security definer` function with `set search_path = ''` that starts with `app.guard('<perm>')`, validates everything itself and fails with the prototype's sentence (`app.fail`, SQLSTATE P0001; not allowed = 42501).
4. Money in whole paise (`bigint`). Days are IST calendar days (`app.today()`).
5. An index on every foreign key (a test checks it). Every state change writes `app.log(...)`.
6. A test for every new rule, in the same words as the prototype.
