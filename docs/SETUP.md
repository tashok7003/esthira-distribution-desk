# Phase 0 setup checklist (Ashok)

About 3-4 hours in total, best done in this order. **Never paste a password, key, token or secret into the Claude chat or into a file in the repo.** When a step says "save", put it in a password manager. Claude only ever needs the names and IDs marked **→ tell Claude**.

Use one work Google account for every sign-up below (a shared company Gmail is better than a personal one, so the setup doesn't depend on one person), and turn on two-factor sign-in for each service.

---

## 1. GitHub repository (10 min) — do this first

1. On github.com, create a new repository named `esthira-distribution-desk`. **Private.** No README (Claude pushes the first commit).
2. In the Claude chat, say the repo name. Claude attaches it and pushes everything prepared so far (prototype, tests, PRD, these docs).

**→ tell Claude:** the repo's full name, e.g. `tashok7003/esthira-distribution-desk`.

## 2. Supabase: two projects (20 min)

1. Sign up at supabase.com with the work Google account. Create an organisation **eSthira Mobility** on the **Free** plan.
2. Create project **`ecd-staging`**: region **South Asia (Mumbai)**, a long database password (save it).
3. Create project **`ecd-prod`** the same way, with a different password (save it).
4. For each project, note the **Project ref** (the short ID in the project's URL / Settings → General).
5. Account → Access Tokens → create a token named `github-actions` (save it; you'll paste it into GitHub in Phase 1, not here).

**→ tell Claude:** the two project refs. Nothing else.

## 3. Google sign-in (20 min)

The app signs people in with Google; only Gmail addresses the Admin added can get in.

1. console.cloud.google.com → create a project **eSthira Distribution Desk**.
2. **OAuth consent screen**: *External*; app name *E-Cycle Distribution Desk*; support email = the work account; scopes: only the default email and profile. Publish the app (*In production*); with only these basic scopes no Google review is needed.
3. **Credentials → Create credentials → OAuth client ID** → type *Web application*.
   - Authorised redirect URIs: add **both** callback URLs, copied from Supabase → Authentication → Sign In / Providers → Google in each project. They look like `https://<project-ref>.supabase.co/auth/v1/callback`.
4. Save the **Client ID** and **Client secret**.
5. In **each** Supabase project: Authentication → Providers → Google → enable, paste the Client ID and Client secret, save.
6. In **each** Supabase project: Authentication → **URL Configuration**: Site URL = the `pages.dev` address; Redirect URLs: add `https://*.ecd.pages.dev/**` (branch previews) and the `pages.dev` address with `/**` (use your real Pages address if it isn't `ecd`).
7. In each project: Settings → API Keys → copy the **Publishable key** (starts `sb_publishable_`). It is public by design (the database's own rules protect the data), so you may send these two to Claude. **Never** send the *secret* / `service_role` key.

**→ tell Claude:** "Google sign-in is on in both projects". Don't send the ID or secret.

## 4. Cloudflare: hosting + staff-only gate (30 min)

1. Sign up at cloudflare.com with the work account (Free plan).
2. **Workers & Pages → Create → Pages → Connect to Git** → pick `esthira-distribution-desk`.
   - Production branch: `main`. Build command: *(leave empty)*. Build output directory: **`app/dist`** (the real app; the prototype is beside it at `/prototype.html`).
   - Project name: `ecd` → the site appears at `ecd.pages.dev` (or similar) once Claude has pushed.
3. **Zero Trust** (free for up to 50 users) → pick a team name (e.g. `esthira`) → choose the Free plan.
4. Zero Trust → **Access → Applications → Add an application → Self-hosted**:
   - Name `E-Cycle Distribution Desk`; domain = the `pages.dev` address from step 2.
   - Policy: **Allow**, include **Emails** = your own email for now (the team list is added in Phase 1).
   - Login method: *One-time PIN* (a code by email) is enough.
5. Open the site in a private window: you should get the Cloudflare code screen first, then the prototype.

**→ tell Claude:** the `pages.dev` address and "Access is on".

## 5. Meta / WhatsApp (40 min now; verification takes days)

Start today — Meta's checks are the slowest part of the whole project.

1. business.facebook.com → create a **business portfolio** with the company's legal name, address and website.
2. developers.facebook.com → register as a developer → **Create app** → use case **WhatsApp** → connect it to the business portfolio.
3. In the app: **WhatsApp → API Setup** → **Add phone number**.
   - Use a number the company owns that is **not** active on the normal WhatsApp or WhatsApp Business app (a number in use there must be deleted from that app first). It must receive an SMS or call for the code.
   - Display name: **eSthira Mobility** (Meta reviews it).
4. **Business verification:** business portfolio → Security Centre → *Start verification*. Keep ready: GST certificate (or certificate of incorporation), a company utility bill or bank statement with the address, and a company email / website domain. Submit.
5. WhatsApp Manager → add a **payment method** (messages are paid by Meta's per-message price; at our volume it's a few hundred rupees a month at most).
6. Do **not** create message templates yet: Claude drafts them (`docs/whatsapp-templates.md`); you approve the wording; they're submitted by **4 Jan**.

**→ tell Claude:** "verification submitted on <date>", and the display-name status when Meta answers.

## 6. Monitoring accounts (10 min)

1. **Sentry** (sentry.io, free Developer plan): create an organisation and a *Browser JavaScript* project named `ecd`. Note the **DSN** (it's public by design; still, paste it into GitHub secrets in Phase 1, not chat).
2. **UptimeRobot** (free): just sign up. Claude gives you the two URLs to watch in Phase 1.

---

## Answer the week-1 decisions

See `docs/DECISIONS.md`. The four marked **4 Dec** block Phase 1.

## Send the data templates

Send `data-templates/team.csv` and `catalog.csv` to whoever holds that information. Both are needed by **11 Dec**. The other four are due **20 Jan** (see `data-templates/README.md`).

---

## 7. Phase 1: connect GitHub to Supabase, Cloudflare and the backup store (about 45 min)

Do this after §2 (Supabase) and §4 (Cloudflare). Everything below is pasted into **GitHub**, never into the chat. GitHub keeps secrets hidden; Claude's code only reads them by name.

### 7a. Two GitHub environments
GitHub → the repo → **Settings → Environments** → create **`staging`** and **`production`**. On `production`, tick **Required reviewers** and add yourself (so nothing reaches production without your click).

| Where | Name | Kind | Value (where to find it) |
|---|---|---|---|
| Repo → Settings → Secrets and variables → Actions → **Secrets** | `SUPABASE_ACCESS_TOKEN` | secret | the `github-actions` token from §2 step 5 |
| Environment **staging** | `SUPABASE_PROJECT_REF` | **variable** | the `ecd-staging` project ref |
| Environment **staging** | `SUPABASE_DB_PASSWORD` | secret | the `ecd-staging` database password |
| Environment **production** | `SUPABASE_PROJECT_REF` | **variable** | the `ecd-prod` project ref |
| Environment **production** | `SUPABASE_DB_PASSWORD` | secret | the `ecd-prod` database password |
| Environment **production** | `PROD_DB_URL` | secret | `ecd-prod` → **Connect** → **Session pooler** URI (port 5432), with the password filled in. Not the "Direct connection" one: GitHub can't reach it |
| Environment **production** | `BACKUP_PASSPHRASE` | secret | make a long random phrase and **also keep it in your password manager**: without it no backup can be opened |
| Environment **production** | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | secrets | from 7b |
| Environment **production** | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | secrets | from 7c |

### 7b. Backup store (Cloudflare R2, free up to 10 GB)
1. Cloudflare → **R2** → enable it (free plan; it asks for a card but charges nothing within the free amount) → **Create bucket** `ecd-backups`, location *Asia-Pacific*.
2. R2 → **Manage API tokens** → *Create API token* → permission **Object Read & Write**, only bucket `ecd-backups`. Copy the **Access Key ID**, **Secret Access Key** and your **Account ID** into the GitHub secrets above.

### 7c. Heartbeat Worker (keeps the free database awake)
1. Cloudflare → My Profile → **API Tokens** → *Create token* → template **Edit Cloudflare Workers** → your account → create. Put it in `CLOUDFLARE_API_TOKEN`; the Account ID (right side of the Cloudflare home page) in `CLOUDFLARE_ACCOUNT_ID`.
2. After Claude's Phase 1 work is merged, the Worker deploys itself. Then: Workers & Pages → **ecd-heartbeat** → Settings → **Variables and Secrets** → add, as *Secret*: `SUPABASE_URL_STAGING`, `SUPABASE_SERVICE_KEY_STAGING`, `SUPABASE_URL_PROD`, `SUPABASE_SERVICE_KEY_PROD` (each project → Settings → API: the Project URL and the **service_role** key).

### 7d. The first Admin (you), once
When the staging database has been set up by the workflow (GitHub → Actions → *database* shows green), open `ecd-staging` → **SQL Editor** and run, with your own Gmail:
```sql
select public.bootstrap_admin('your.name@gmail.com', 'Ashok T');
```
It works only while there is no Admin; everyone else is added from the app's Admin screen. Do the same in `ecd-prod` before go-live.

**→ tell Claude:** "secrets are in" (no values). Claude then checks the workflow runs.
