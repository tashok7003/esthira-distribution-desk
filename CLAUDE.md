# CLAUDE.md: E-Cycle Distribution Desk

Read this file in full before you change anything. It describes **prototype v4.8** (matching **PRD v2.7**, `docs/PRD_v2.7.pdf`; premium / Impeccable / taste passes in §10g-10i; accounts in §10f; v4.3 stock and payment alerts in §12a; v4.2 form system in §10e; the v3.8 upgrades are in §10a, the v3.9 standards pass in §10b, the v4.0 Apple design system in §10c and v4.1 Liquid Glass, motion and Apple accessibility settings in §10d) of an internal web tool. The tool tracks electric cycles from the factory floor to retailers' stores and back as cash. Every rule below exists in the code today and has been tested. If a request contradicts a rule, ask before you change the rule.

---

## 1. What this is

- **Product:** *E-Cycle Distribution Desk*, an internal dashboard at eSthira Mobility, Bengaluru. Working name in the PRD: "Electric Cycle Distribution Dashboard".
- **What it does:**
  - Tracks every finished cycle by its serial number, from assembly to the warehouse to retailer orders to dispatch.
  - Tracks cycles held **on consignment in retailers' stores** until the store sells them.
  - Records each sale and the payment for it.
  - Grades retailers by how fast they sell and how fast they pay.
- **Users:** about 9 internal staff in 7 roles. Retailers never log in.
- **Constraint:** the production stack, backend and database **must be free to run** (see §17).
- **Owner:** Ashok (APM). He decides business rules and gives the final word on the PRD.

### Prototype vs. production
The prototype is a **single self-contained HTML page**: vanilla JS with in-memory state and sample data. It has no backend. Its job is to prove every rule and screen before the real build. Treat its business logic (`core.js`, `ops.js`) as the **executable specification** for the production app.

---

## 2. Files and build

**Repo layout (since 4 Dec, `tashok7003/esthira-distribution-desk`):** `prototype/src/css/01..08-*.css` (the six-plus-two style files in load order), `prototype/src/js/*.js`, `prototype/src/head-base.html` + `shell.html` (the page shell; edit `shell.html`, never `dist/`), `prototype/build.py` (relative paths) → `prototype/dist/index.html`; tests in `tests/` (`tests/run_all.sh`; `harness.py` loads `$PROTO` or `prototype/dist/index.html`; v38-v40 compare with `tests/baseline/v3.7.html`); status in `PROGRESS.md`; setup, decisions and WhatsApp drafts in `docs/`. The tree below is the old working layout, kept for reference.

```
proto3/
  core.js     helpers, constants, roles/permissions, lookups, matching, money, closure, retailer class
  seed.js     seed(): all sample data (fictional), deterministic random (seed 11)
  ops.js      OPS: every business action, validated; returns an error string, "x" (blocked by role), null, or a result object
  comms.js    WhatsApp digests (sent through the outbox in production), weekly store report, downloads, CSV exports, PDFs, CSV import (whole-state backup/restore removed in v4.5)
  views.js    the 10 screens (pure functions returning HTML strings) + dashboard helpers + Demand filters
  modals.js   native <dialog> handling, toasts, all dialogs (MOD.*), all click/change/input handlers (A.*), render()
  taste.css   v4.6 taste pass, loaded LAST (after liquid.css): no-overshoot eases, button hover/press, focus, field errors, 13px floor, rose --alt, msgtext, table cell sides, .lastby wraps
  impeccable.css v4.7 Impeccable polish, loaded LAST (after taste.css): drawn-icon sizing, chip chevron mask, tinted callout text, selection / caret / scrollbar / accent-color, ≤250 ms motion
  account.js  v4.5: sign-in page (loginView), OPS.signIn / signOut / saveMyWhatsApp, Gmail on users (wraps OPS.saveUser, MOD.user), profile page (vProfile); loaded last
  v3.css      v3 styles (contrast, mobile, chips, filters, dialog, toasts, container queries)
  apple.css   v4.0 Apple design system layer (tokens, components, phone tab bar)
  liquid.css  v4.1 Liquid Glass, springs, entry/exit + screen transitions, collapsing title, Reduce Transparency / Increase Contrast / forced colours; loaded last
  build.py    concatenates CSS + JS into index.html
  index.html  BUILD OUTPUT: the single-file prototype (do not hand-edit except the shell markup, see below)
```

**Build:** `python3 build.py`. The build:
- reads the base CSS from `../prototype/style.css`, `../prototype/extra.css` and `../proto2/extra2.css`, then `v3.css`, `apple.css` (v4.0) and `liquid.css` (v4.1), last so they win; converts every font size to `rem` and the 820 px breakpoint to `51.25em` (text scaling), and adds `<meta name="text-scale" content="scale">`;
- takes the `<head>` start from `../proto2/index.html` (title replaced, plus `color-scheme`, `referrer` and v4.0 `theme-color` meta tags; v4.0 removes the Google Fonts links and sets `viewport-fit=cover`); normalises the type scale and font weights;
- keeps the **shell markup** between `</style>` and the first `<script src=` from the *current* `index.html`;
- appends the three CDN scripts with SRI, then all JS in this order: `core, seed, ops, comms, views, modals`;
- ends with `seed(); render();`.

> When you move this into a repo, **vendor those three external CSS files** into `proto3/` and fix the paths in `build.py`. Today the build depends on sibling folders.

**Shell markup in `index.html`** (keep these IDs; the JS depends on them):
- `#nav` is the side menu.
- `#pageTitle`, `#sub` (today's date; role + Gmail on the profile), the search, `#inboxBtn` and `#acctBtn` (account button → `#profile`) sit in the topbar; `#login` (the sign-in page) sits outside `.app` (v4.5).
- `#view` holds the current screen.
- `<dialog class="modal" id="modal" closedby="any" aria-labelledby="mt">` is the single native modal.
- `<div class="toasts" id="toasts" role="region" aria-label="Notifications" popover="manual">` holds toasts.
- `<div id="announce" class="sr" aria-live="polite">` is the live-region fallback for `ariaNotify`.

**CDN libraries** (pinned, with integrity hashes computed from the published npm files):
- `xlsx@0.18.5/dist/xlsx.full.min.js`: `sha384-vtjasyidUo0kW94K5MXDXntzOJpQgBKXmE7e2Ga4LG0skTTLeBi97eFAXsqewJjw`
- `jspdf@2.5.1/dist/jspdf.umd.min.js`: `sha384-JcnsjUPPylna1s1fvi1u12X5qjY5OL56iySh75FdtrwhO/SWXgMjoVqcKyIIWOLk`
- `jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js`: `sha384-fCAW/rDWORTbQXSiB7mOg0QtQ5c+r0f544y6XoKjuVva0nMBlCpNUjiFeG5iMdS3`

Each script tag carries `crossorigin="anonymous"` and `referrerpolicy="no-referrer"`. If you bump a version, recompute the hash from the exact package file: `npm pack <pkg>@<ver>`, then `openssl dgst -sha384 -binary <file> | openssl base64 -A`.

**Downloads.** The prototype is published as a Claude artifact with the `downloads` capability declared, and calls `claude.use("downloads").save({filename, data})`. Outside claude.ai, `saveFile()` falls back to a dialog that shows the text (CSV/JSON); PDFs need the published page.

**Published pages:**
- Original artifact `944e59da-e2f7-414f-9859-df24681ccd15`: public, still on v3.4. Updating a public page needs Ashok's explicit go-ahead.
- `861577be-6618-4f2f-a09d-81871e3e1473`: was v3.4; Ashok has since made it public, so the same go-ahead rule applies.
- The latest build (v4.4) has been handed to Ashok only as the `index.html` file. v3.7, v3.8 and v3.9 are kept as `../proto3_v37_backup/`, `../proto3_v38_backup/` and `../proto3_v39_backup/` for before/after tests.

---

## 3. Golden rules for working on this code

1. **Business logic goes in `OPS` (ops.js) or `core.js`, never in a view or a click handler.**
   - Every `OPS.*` action starts with `if (guard("<perm>")) return "x";`.
   - Each action validates *everything itself*, even when the UI already checks it. Imports, double-clicks and the future API must hit the same rules.
   - Return a human sentence on failure, `null` or an object on success.
2. **Escape all user text** with `esc()` before it reaches HTML. Colour names, retailer names, notes and CSV values are all user input (QA-06 was an XSS through a colour name).
3. **Parse numbers strictly.**
   - Money: `parseMoney()` accepts digits, optional commas, up to 2 decimals, max 9 digits. `1e4`, `-5`, `₹500`, `.5`, `12.` and `0.001` are rejected.
   - Quantities and days: `parseIntIn(v, min, max)` accepts whole digits only. `3.0` and `+3` are rejected; `07` = 7.
   - Never use `parseFloat`/`parseInt` on raw input.
4. **Reservations are sticky.** Never write code that takes a reserved cycle from one order to give to another, except the explicit, logged and notified `moveReservation`.
5. **Nothing is edited or deleted in money.**
   - Receipts are reversed, never edited or deleted.
   - Write-offs and credit applications are adjustment rows.
   - Every change of state writes `log()` (activity) and usually `unitEvent()` (per-cycle history).
6. **Separation of duties holds everywhere.**
   - Nobody approves an order they created.
   - Nobody reverses a receipt they recorded.
   - Nobody approves a change they requested.
7. **One vocabulary.** The line-state words in `lineState()` are used on screen *and* in WhatsApp (QA-22). Don't invent synonyms. "Matched" and "Shortage" were deliberately retired.
8. **Plain, specific copy.**
   - Errors say what is wrong and how to fix it, e.g. "Enter the UTR (6+ characters)."
   - Reasons are required (5+ characters) for: cancel, short-close, edit, reject, reverse, write-off, correct, hold, return refusal, undo sale, move reservation, reopen.
9. **Accessibility is not optional.**
   - Native `<dialog>`, labelled inputs, focus never lost, 44 px touch targets on phones, WCAG AA contrast tokens.
   - Status is never shown by colour alone; the text always says it too.
10. **Modern web platform** (Chrome "Modern Web Guidance", see §16): no hand-written focus traps, no `innerHTML = ""` (use `replaceChildren()`), `toSorted`/`toReversed`/`findLast`, `Object.groupBy`, IME-safe Enter handlers, SRI on CDN scripts.
11. **Rebuild and run the test suites after every change** (§18). Keep all suites green; add a test for every new rule or edge.
12. **Don't add Stock count back** (removed at Ashok's request). **Don't add a dark-mode toggle** (the panel rated it "Won't"; the page follows the system theme).

---

## 4. Time and money conventions

- **Day numbers:** every date is an integer day relative to `BASE = 24 Nov 2026` (day 0 = "today"; negative = past).
  - Helpers: `fmtD(d)` gives "24 Nov"; `isoD(d)` gives "2026-11-24"; `dayOfIso(iso)` converts back.
  - Production will use real timestamps (IST); keep the same relative logic.
- **Money:** rupees with paise, rounded with `r2()`.
  - Display with `rs()` (Indian grouping, ₹) or `lakh()` (₹x.xx L for ≥ 1 lakh).
  - PDFs replace "₹" with "Rs " (font limitation).
- **IDs:**
  - Orders: `ORD-<n>` (history from 120, open orders from 150).
  - Opening-import orders: `OPEN-<n>`.
  - Deliveries: `DEL-<n>` (from 300). Receipts: `RCP-<n>` (from 500).
  - Invoices: `INV/26-27/<n>` (from 2101). Changes: `CH-<n>`. Returns: `RT-<n>`.
  - Return requests: `RQ<n>`. Visits: `V<n>`.
  - Serials: model prefix + "26" + batch letter + 4 digits, e.g. `EVC26E0401`.

---

## 5. The business model (confirmed decisions)

### Consignment (D1, confirmed by Ashok on 26 Nov; replaces "billed on delivery")
- A store **holds our cycles until it sells them.** Nothing is owed for unsold stock.
- When a cycle **sells**, payment is due **within that retailer's payment terms counted from the sale date** (`due = soldDay + terms`).
- Each retailer has a **holding period**: the days a store may keep an unsold cycle. We set it per retailer, 7-180 days, default **45**.
  - **Past the holding period, the cycle is only highlighted** on screens and in reports. Nothing happens automatically: no billing, no forced return.
- **The 15-day mark is a store-performance signal** (slow to sell), not a payment date. Amber at `settings.aging.amber` = 15.
- **We learn of sales two ways:**
  1. The store tells its salesperson; Sales records the serials and the sale date.
  2. A **store visit**: Sales scans what is on the floor; missing cycles are offered as sold for confirmation.

### Retailers do not use the tool (confirmed by Ashok, 29 Nov)
Only our team logs in. Everything about a retailer is entered by our people: sales and consent to a colour switch (Sales, from calls, WhatsApp or store visits), handovers and returns (Logistics), receipts (Finance). Retailers only **receive** things: the opted-in owner's WhatsApp alerts (send-only; replies are answered by hand), and statements / store reports that a salesperson shares. Do not add retailer logins, retailer-facing screens or actions a retailer must take in the app (also a PRD non-goal).

### Other decisions (D2-D6 and later)

| # | Decision |
|---|---|
| D2 | **Sticky reservations.** Once reserved for an order, a cycle stays there. New stock fills gaps by earliest delivery date. Moving one is manual (Admin), logged, and notifies the salesperson. |
| D3 | **Order approval** by Admin or Sales Head, plus an **auto-approve rule**: auto on, stock covers every line, no payment more than 15 days late, and within the credit limit. |
| D4 | **Receipts per retailer**, allocated **oldest due first** (editable split); leftover = unapplied credit; reversals, never edits. |
| D5 | **Another colour only with recorded retailer consent** (who agreed + channel); nothing pre-selected. |
| D6 | **Tally references:** invoice / challan number per delivery, credit note / return challan number per return; both unique (case-insensitive). |
| v2.3 | Role-scoped screens; Sales works on own retailers; separation of duties; credit-limit changes need Finance approval; people who own retailers can't be deactivated. |
| v2.5 | Stock count removed. One row per order in Demand. Colour grid in the order form. Demand filters. Pipeline funnel. Friction fixes. Modern Web Guidance. |

---

## 6. Roles, screens and permissions

### Roles (`ROLES`)
`admin` Admin · `saleshead` Sales Head · `sales` Sales · `assembly` Assembly · `logistics` Logistics · `finance` Finance · `viewer` Management (view only).

### Screens (`PAGES`) and who sees them (`NAV`)
There are 10 screens: Today (route `#dashboard`; called Dashboard before v3.8), Demand, Inventory, Delivery, Payments, **Stock at stores** (route `#aging`), Alerts, Retailers, Catalog, Admin.

| Role | Screens |
|---|---|
| Admin | all |
| Sales Head | all except Admin |
| Sales | all except Admin |
| Assembly | Today, Demand, Inventory, Delivery, Alerts, Catalog |
| Logistics | Today, Demand, Inventory, Delivery, Stock at stores, Alerts, Retailers |
| Finance | Today, Demand, Delivery, Payments, Stock at stores, Alerts, Retailers, Catalog |
| Management | all except Admin (read only) |

Opening a hidden screen by URL sends the user back to `#dashboard` with a toast.

### Permissions (`PERMS`: action → roles)
```
addUnits, correctUnit, holdUnit:        admin, assembly
writeOff (unit lost/scrapped):          admin
inspect:                                admin, assembly, logistics
order, approveAlt, cancelOrder, editOrder: admin, saleshead, sales
approveOrder:                           admin, saleshead
shortClose:                             admin, saleshead
reopen, reprioritise (move reservation): admin
deliver, handover:                      admin, logistics
voidDelivery, swapSerial:               admin
ret (take a return):                    admin, logistics
approveReturn:                          admin, saleshead
pay, reverse, writeoffMoney:            admin, finance
exportMoney:                            admin, finance, saleshead, viewer
catalog, requestChange (price):         admin
approveChange:                          admin, finance
retailers (add/edit/deactivate, terms/limit/hold requests): admin, saleshead
sale, visit:                            admin, saleshead, sales
undoSale:                               admin, saleshead
alerts, users, importData, backup, reset, settings: admin
```
- `guard(p)` re-checks the role inside every action. If the user lacks the permission, it shows a toast naming who can do it, closes any dialog, and returns `true`.
- `btn(perm, …)` hides buttons the user can't use; `lock(perm)` shows "X / Y only" where a control is missing.

### Ownership (Sales)
- `owns(rid)` is true for everyone except a salesperson looking at another salesperson's retailer.
- **Sales can edit, cancel or switch colour only on their own retailers' orders.** On someone else's, `ownerMsg()` returns "<Retailer> belongs to <owner>. Ask them or the Sales Head to change it."
- **Creating an order for a colleague's retailer is allowed;** the owner gets an inbox notice.
- Sales screens show **their own retailers by default.** A `#scope` select offers "All retailers (view only)" (`S.scopeAll`), and `inScope()` filters lists by it.
- Statements are only offered for their own retailers.

### Separation of duties (enforced in OPS)
- `approveOrder` refuses if `o.createdById === S.me`. The dashboard doesn't list one's own orders as needing approval.
- `reverseReceipt` refuses if `r.byId === S.me`.
- `decideChange` refuses if `c.byId === S.me`.
- `saveUser` refuses to remove the **last active Admin's** own Admin role.
- `toggleUser` refuses to deactivate yourself, or a user who **still owns active retailers** (reassign first). Deactivating a user also removes them from WhatsApp recipients.
- `toggleRetailer` refuses to deactivate a retailer that has live orders.

### Maker-checker (`S.changes`)
- **Price changes:** Admin requests, Finance (or another Admin) approves.
  - Price must be ₹5,000-₹3,00,000 and within ±30% of the current price.
  - One pending change per model.
  - Approval appends `priceHistory`.
- **Retailer payment terms** (0-120 days), **holding period** (7-180 days) and **credit limit** (₹0-₹50,00,000; one pending per retailer):
  - Requested by Admin or Sales Head (through the retailer edit), approved by Finance or Admin.
  - Approval writes `termsHistory`, `holdHistory` or `limitHistory`.
- **New retailers start at a credit limit of at most ₹3,00,000.** Anything higher becomes a pending limit change.
- Finance gets an inbox notice for every request; the requester gets one when it's decided.

---

## 7. Data model (`S`)

`S` is one plain object. Production maps it to Postgres tables (§17).

```
me                       current user id (set at sign-in); signedIn, signedInAt, loginError (v4.5)
users[]                  {id, name, role, active}
models[]                 {id, name, code (3-letter serial prefix), price, active, colours[{name, hex, active}],
                          specs[[gear, speed, motor]], priceHistory[{day, price, reason, by, approvedBy}]}
retailers[]              {id, name, city, owner, wa, gstin, sales (user id), terms, holdDays, limit, active, optIn, onboarded,
                          termsHistory?, holdHistory?, limitHistory?}
units[]                  one per cycle: {serial, mid, colour, g, s, m, status, lineId, deliveryId, readyDay, deliveredDay,
                          soldDay, paidDay, price (locked at dispatch), due, allocated, grn, bay, saleHow, saleBy,
                          events[{day, seq, text, by}]}
orders[]                 {id, no, rid, date (aligned delivery day), created, status, closedDay, approval (Pending|Approved|Rejected),
                          approvedBy, approvedAt, approvalNote, rejectReason, cancelReason, manualOpen, dateHistory[{from,to,reason,by,day}],
                          createdBy, createdById, lines[]}
  lines[]                {id, oid, mid, colour, g, s, m, qty, requested, shortClosed, returned, altFrom, consent{who, channel, day, by},
                          movedFrom?, movedOut?, droppedAtApproval?}
deliveries[]             {id, no, oid, rid, status (dispatched|handed|failed|void), dispatchDay, handoverDay, invoiceNo, uids[serials],
                          photos[{name, src (data URL), kb, origKb}], noPhotoReason, lateReason, failNote, voidReason, by,
                          transport{mode, ref, cost, paidBy (Us|Retailer), note, shared}}
receipts[]               {id, no, rid, amount, tds, discount, discountReason, mode (NEFT / RTGS|UPI|Cheque|Cash), ref, bank, valueDay,
                          day, by, byId, reversed{by, reason, day}|null, allocs[{lineId, amount}]}
adjust[]                 {id, rid, lineId, type (apply|writeoff|opening), amount, reason, by, day, reversed}
returns[]                {id, sn, rid, ono, lineId, day, reason, note, replace, creditNote, by, price, paidPart}
returnRequests[]         {id, sn, reason, note, replace, creditNote, by, day, status (Pending|Approved|Refused), decidedBy, why}
changes[]                {id, kind (price|terms|hold|limit), target, value, reason, by, byId, day, status, decidedBy, why}
visits[]                 {id, rid, day, by, held, present, sold, unexplained[serials], extra[{sn, why}], note}
stockLog[]               corrections / holds / inspections {day, sn, what, detail, reason, by}
inbox[]                  {id, day, seq, to (user id or role key), text, kind (info|good|warn|bad), read}
wa[]                     WhatsApp log {day, seq, time, kind (countdown|aging), to, wa, text, status}
activity[]               {day, seq, text, by}: the audit trail shown on the dashboard
next{mid: n}, oN, dN, rN, invN, cnN, chN, retN   counters
settings                 see §13
flash                    ids to highlight once after a save
scopeAll, guidesOpen, lastUndo {oid, no, snap, at}   UI state
```

### Statuses
**Unit:** `ready` → `reserved` → `intransit` → `delivered` (*at the store, unsold*) → `sold` (*payment due*) → `paid`.
- Side states: `inspection` (returned), `hold`, `damaged`, `lost`, `scrapped`.
- Only `ready` units are matched to orders.
- Words for each status: `UNIT_WORD` and `UNITP` (pills; v3.8 tones: ready green; reserved / in transit / at store / sold neutral; paid and scrapped grey; inspection / hold amber; damaged / lost red).

**Order:**
- `Waiting for approval` → `Open` → `Part delivered` → `Delivered` → `Closed`. Also `Rejected` and `Cancelled`.
- `manualOpen` marks a reopened order (pill shows "· reopened").
- `checkClosure()` is **one rule**: Closed when every line has nothing left to send, every billable cycle is paid, **no cycle is still unsold at the store**, nothing is in transit, and the order isn't manually reopened. Otherwise the status is Open (nothing sent), Delivered (all sent, none in transit) or Part delivered.
- Closing and reopening are logged. Reopening (e.g. a reversed receipt) notifies the salesperson.

**Line state** (`lineState()`, the single vocabulary):
- Before or outside matching: `Waiting for approval`, `Rejected`, `Cancelled`.
- Nothing left to send: `All returned` (qty 0), `In transit`, `Short-closed` or `Delivered`.
- Otherwise:
  - `Ready to ship` when reserved ≥ still to send;
  - `Part ready` or `Part ready · other colour available`;
  - `Other colour available`;
  - `Out of stock`.
- **On screen (v3.8)** a line shows one **main state** plus a **detail line**: `lineMain()` folds `Part ready · other colour available` → `Part ready` and `Other colour available` → `Out of stock`; `lineDetail()` adds "Other colour in stock". Keep `lineState()` unchanged for logic, filters, tests and WhatsApp.
- **Four tones only:** red = act now (out of stock, late, overdue, past holding period, failed, damaged); amber = partly there or waiting (part ready, waiting for approval, in transit awaiting handover, inspection, hold, 15+ d unsold, due in ≤ 2 d); green = ready; grey = normal flow or closed. Normal-flow values with no urgency (e.g. "5 d left", "8 d unsold") are plain `.calm` text, not pills.

**Delivery:** `dispatched` (in transit) → `handed`, or `failed` (cycles back in the warehouse, still reserved), or `void` (entered by mistake).

**Payment badge** (`payBadge`, per line): `-` (nothing billable), `Paid`, `Late N d`, `Due today`, `Part paid`, `Not due`.

---

## 8. Core algorithms (core.js)

### Quantities per line
- `committedOf(l)`: units in `intransit`, `delivered`, `sold` or `paid`.
- `delivOf(l)`: **billable** units (`sold`, `paid`).
- `heldOf(l)`: unsold at the store (`delivered`).
- `resOf(l)`: reserved.
- `needOf(l) = max(0, qty − shortClosed − committed)`: still to send.
- `gapOf(l) = max(0, need − reserved)`: still to find.
- `freeOf(spec)`: `ready` units of that exact spec.

### Matching: `fillGaps()` (sticky)
1. For each live line, release any reservations **beyond** `needOf` (newest first).
2. Sort live lines by order delivery date, then order creation, then line id. Fill each line's gap from free Ready units of the **exact spec** (model + colour + gear + speed + motor), oldest `readyDay` first, then serial.
3. **Existing reservations are never moved.**

It runs after stock is logged, orders are approved or edited, cancels, short-closes, returns, inspections, holds, corrections and voids.

### One line per exact spec
- An order's lines are each one exact spec; the same spec entered twice is **merged** (`createOrder` reduces duplicates).
- Same model in another colour is another line. Lines never borrow from each other.
- **Other colour:** `altOptions(l)` lists active colours of the same model/gear/speed/motor that have free stock.
- `approveAlt` **splits** the line: it reduces the original `qty` and `movedOut`, and inserts a new line with `altFrom`, `movedFrom` and `consent`.

### Shortages: `shortages()`
Per spec: demand still to send on live lines vs. stock (ready + reserved for live lines). It also reports `pending` demand still waiting for approval. Shortages are owned by Assembly/production.

### Money
- `dueOf(l)`: Σ locked price of billable units.
- `allocTo(l)`: Σ active receipt allocations + non-reversed adjustments to the line.
- `appliedOf = min(allocTo, due)` and `excessOf = max(0, allocTo − due)`.
- **`balOf = due − applied` is never negative** (QA-01).
- `unappliedOf(rid)`: Σ (amount + tds + discount − allocated) over active receipts, plus Σ excess, minus credit already applied.
- `retBal(rid)` = Σ balOf over the retailer's lines.
- `applyLine(l)`: spreads applied money over billable units **oldest due first**, setting `allocated`.
  - A fully covered `sold` unit becomes `paid`; `paidDay = max(latest receipt value day on the line, soldDay)`.
  - A `paid` unit that loses money goes back to `sold`.
- `unpaidOf(u)`: price − allocated (sold only). `lateDays(u)`: days past `due` (sold only).
- `overdueAmt(rid)`: Σ **unpaid amount** of late units (QA-05: never the full price; always ≤ balance).
- `recomputeMoney()` runs `applyLine` on every line, then `checkClosure` on every order.

### Stock at stores
- `aging(u)`: days unsold since handover (`delivered` units only).
- `holdOf(rid)` = retailer `holdDays` or `settings.defaultHold`.
- `overHold(u)` = `aging > holdOf`. **Exactly at the limit is not over; one day more is.**
- `heldAt(rid)` and `stockValueAt(rid)` = Σ price of cycles unsold at that store.

### Credit exposure: `OPS.exposure(rid, extra)`
`retBal + stockValueAt + value in transit + extra`, i.e. what the store owes **plus our stock sitting in it**. It is used for auto-approval and the approval screen ("credit used after this order").

### Auto-approve: `OPS.autoApprovable(o)`
Approved automatically only if all of these hold:
- `settings.auto.on`;
- the worst `lateDays` at that retailer ≤ `settings.auto.maxLate` (15);
- exposure + order value ≤ the credit limit;
- free stock covers every line.

Otherwise the order goes to approvers, with the reasons, as inbox notices to Admin and Sales Head.

### Retailer class: `classOf(r, shift)` (internal coaching label, never used to block stock)
- Looks at units **sold in the last 90 days**.
- `avgLate` is the average days paid after the due date, **relative to the retailer's own terms**.
- `avgSell` is the average days from handover to sale.
- Volume: High ≥ `cls.high` (12), Low < `cls.low` (6), else Mid.
- Payment: On time if avgLate ≤ `cls.goodLate` (3); Late if > `cls.poorLate` (15); else Sometimes late.
- `noSales` = no sales in 90 days while holding a cycle for more than 45 days.
- **Classes:**
  - **New**: onboarded within 90 days.
  - **Gold**: High volume, on time, not slow (avgSell ≤ ⅔ of the holding period).
  - **Needs attention**: Late, or noSales, or avgSell > holding period.
  - **Growing**: everything else.
- Trend arrow compares with `shift = 30` days ago.
- Retailers list tips: "Pays N d after terms… clear overdue, then 2 on-time months"; "Takes N d to sell… review the model mix"; "No sales recorded in 90 days. Plan a store visit".

---

## 9. Every action and its rules (ops.js)

Each action returns `"x"` if blocked by role, an error sentence, `null`, or a result object.

### Inventory
- **`checkSerials(spec, raw)`**:
  - Removes BOM and zero-width characters, then splits **only on new lines, commas and semicolons** (never spaces; QA-03).
  - Uppercases and trims each serial.
  - Rejects: contains a space; fails `SERIAL_RE` (4-20 chars, at least one capital letter AND one digit, A-Z0-9 only; hyphens and full-width digits rejected); doesn't start with the model's 3-letter `code`; typed twice (case-insensitive); already in the system; or **over 500 in one batch**.
  - Returns `{ok, bad}`. The UI keeps the bad ones in the box with reasons and saves the good ones after a "Check" step.
- **`addUnits(spec, serials, grn, bay)`**:
  - Fields start empty. GRN must match `^[A-Z0-9-]{3,20}$`; bay is optional, `^[A-Z0-9-]{1,8}$`.
  - Units are created `ready`, then `fillGaps()` runs.
  - Returns how many got reserved and whether a shortage cleared.
- **`correctUnit(sn, spec, newSerial, reason)`**: Ready or Reserved only. A reserved unit whose spec changes is released and re-matched. Logs to `stockLog`.
- **`setHold(sn, to, reason)`**:
  - Assembly/Admin can set `hold`, `damaged` or `ready`; `lost`/`scrapped` need `writeOff` (Admin).
  - Only warehouse states can change. Leaving `reserved` releases the reservation.
- **`inspect(sn, pass, note)`**: only for `inspection` units. Pass → `ready` (+ fillGaps); fail → `damaged` (note 5+ characters required).

### Orders
- **`createOrder(rid, day, lines)`**:
  - The retailer must be active; the date must be day 0-90.
  - Lines are merged by spec. Each needs an active model, an active colour, an allowed spec, and qty 1-500.
  - Records `createdById`; notifies the owner if the creator isn't the owner.
  - Auto-approves or sends for approval.
- **`approveOrder(oid, qtys, note)`**:
  - Only while Pending; not by the creator.
  - Each line 0 up to the requested quantity; not all zero (use Reject).
  - **A note (5+ characters) is required if a payment is more than 15 days late or the order is over the limit.** The dialog says so *before* you press Approve.
  - Partial approvals and dropped lines are logged (`requested`, `droppedAtApproval`).
  - Sets `approvedBy`, `approvedAt` and `approvalNote`, runs `fillGaps`, and notifies the salesperson.
- **`approvalContext(o)`**: class, overdue now, worst lateness, cycles unsold 15+ days, credit used after this order (amount and % of limit), order value.
- **`rejectOrder(oid, reason)`**: only while Pending; the reason (5+ characters) is passed on to Sales.
- **`cancelOrder(oid, reason)`**:
  - Owner check. Only Pending or live orders, and only if nothing has been sent (otherwise "Use Short-close"). Reason required.
  - Releases reservations, then fillGaps.
  - **Undo** keeps a JSON snapshot in `S.lastUndo` for **10 minutes**. The Undo button appears on the cancelled order row *and* in the toast.
- **`shortClose(oid, reason)`**: drops the quantity still to send, releases reservations, then runs closure.
- **`editLineQty(lid, q, reason)`**:
  - Owner check; not on dead orders.
  - The new quantity can't go below what was sent or short-closed.
  - **Raising** a quantity sends the order back to approval (approvers notified). Lowering it releases reservations.
- **`editDate(oid, day, reason)`**: owner check; day 0-90; history kept (`dateHistory`); "moved N×" shown.
- **`reopen` / `closeAgain`**: Admin; `manualOpen` stops auto-closure until closed again.
- **`moveReservation(fromLid, toLid, n, reason)`**: Admin; same spec; n ≤ reserved and ≤ the target's gap; the source salesperson is notified.
- **`approveAlt(lid, colour, q, consent)`**:
  - Owner check. A colour must be chosen (no preselect); 1 ≤ q ≤ gap and ≤ free stock of that colour.
  - `consent.who` (2+ characters) and `consent.channel` (Phone call / WhatsApp / In person / Email) are required.
  - Splits the line.
- **Stale reservations:** orders reserved but `settings.staleDays` (7) past their date are flagged on the Today and Delivery screens.

### Delivery
- **`dispatch(oid, picked, invoiceNo, transport, handover?)`**:
  - At least one cycle; no duplicates; **every cycle reserved for this order**.
  - Invoice `^[A-Z0-9/-]{4,20}$`, unique among non-void deliveries (case-insensitive).
  - Mode required; booking ref required unless "Retailer pickup".
  - Cost ₹0-₹1,00,000 (0 if free). A booking ref is unique unless the **shared trip** box is ticked (then enter only this drop's share).
  - "Paid by Retailer" needs a note.
  - Locks each unit's **price at the dispatch date** (`priceAt`); units go `intransit`.
  - Optional immediate handover (same checks as below).
- **Dispatch dialog:**
  - **Nothing pre-ticked.** Each serial is scanned (Enter to add).
  - Scanning a Ready cycle of the same spec swaps it in for an unscanned reserved one (logged on both).
  - "Tick all without scanning" requires a reason.
  - Transport mode defaults to **Porter**. The reference label follows the mode (Porter/Rapido booking ID, vehicle number, LR/AWB number).
  - Choosing **Retailer pickup** sets paid by Retailer, cost 0 and a default note. Switching back resets "Paid by" to Us (QA-19).
- **`handoverChecks(units, h, sentDay)`**:
  - Date between today and 7 days back, and not before order creation, unit logging or dispatch.
  - More than 3 days back needs a late reason (5+ characters).
  - 1-5 photos, or a no-photo reason (5+ characters).
- **`handover(did, h)`**: only `dispatched`. Units become `delivered` **on consignment** (no due date); the unsold-days count starts; recomputeMoney.
- **Photos:**
  - JPG/PNG/WebP, up to **25 MB as taken**; compressed in the browser *before* any size check (canvas ≤ 1600 px, JPEG, about 300 KB).
  - Max 5 per handover. Thumbnails are keyboard buttons that open a viewer.
- **`failHandover(did, reason, nextDate?)`**: only `dispatched`. Units go back to `reserved` (price cleared); an optional re-attempt date updates the order date; Sales is notified.
- **`voidDelivery(did, reason)`**: Admin; blocked if any unit is sold or paid, or has money applied. Units go back to `reserved`.
- **`swapSerial(did, old, new, reason)`**: Admin; the replacement must be the same spec and in the warehouse (ready or reserved). Swaps all money and status fields, then fillGaps and recomputeMoney.
- **Documents:** pick list PDF (all reserved cycles sorted by bay) and dispatch note PDF (serials, transport, signature lines).

### Sales at the store (consignment)
- **`saleChecks(u, day)`**: unit must be `delivered`; owner check; day 0 to 30 days back and not before handover.
- **`recordSale(serials, day, how, note)`**:
  - Serials are trimmed, uppercased and de-duplicated. `how` is "Retailer informed" or "Store visit". **One store per entry.**
  - Sets `sold`, `soldDay`, `due = day + terms`, `saleHow` and `saleBy`; notifies the owner if someone else recorded it.
- **Record sale dialog:** sale date (today back to 30 days), how we know, note, scan-to-tick, and a picklist of the store's unsold cycles with days.
- **`undoSale(sn, reason)`**: Sales Head or Admin; only `sold` with no money applied (e.g. the customer brought it back). Back to `delivered`.
- **`compareVisit(rid, text)`**: scanned serials vs. that store's unsold cycles. Returns `present`, `missing`, and `extra` (each extra explained: not in system / belongs to another store or our warehouse / other status).
- **`postVisit(rid, res, soldSerials, day, note)`**:
  - Owner check; visit today back to 7 days.
  - Only "missing" serials can be confirmed sold; then `recordSale(..., "Store visit")`.
  - Saves to `visits`. If any missing cycle wasn't confirmed sold, or any extra serial was scanned, notifies Admin.
- **Today (Sales):** "<store>: N cycles in the store, last visit X d ago" when the last visit was more than 14 days ago.

### Returns
- **`returnUnit(sn, reason, note, replace, creditNote)`**:
  - **Unsold cycles only.** A sold one: "recorded as sold… undo the sale first".
  - Reason from `RETURN_REASONS` (Unsold / slow-moving, Damaged in transit, Wrong spec or colour sent, Retailer cancelled).
  - Return challan / credit note `^[A-Z0-9/-]{4,20}$`, unique (case-insensitive).
  - **Past the holding period, without `approveReturn`:** creates a return request instead (Admin and Sales Head notified).
- **`doReturn`**:
  - Unit → **`inspection`** (never straight to Ready, QA-02); price, due and allocation cleared.
  - If no replacement is wanted, the line's qty −1 and `returned` +1; with "replacement wanted" the qty stays and is re-matched.
  - Then recomputeMoney, fillGaps and checkClosure.
- **`decideReturn(id, ok, why)`**: approve (the cycle must still be unsold) or refuse (reason required).
- **"Take back a cycle"** on each store card opens a scan-to-find picker.

### Money
- **`defaultAlloc(rid, total)`**: over that retailer's sold, unpaid units, oldest due first, then serial. Returns amounts per line.
- **`recordReceipt(rc)`**:
  - The reference is trimmed and uppercased.
  - Amount, TDS and discount must parse (TDS/discount default 0); the total must be > 0.
  - **TDS ≤ 10%** of the amount settled (amount + TDS + discount) when there is an amount. A **TDS-only entry** (amount 0) is allowed.
  - **Discount ≤ 20%** (more needs a credit note); any discount needs a reason (5+ characters).
  - Value date today back to **60 days**.
  - **Cash:**
    - receipt number `^[A-Z0-9/-]{3,20}$`, unique among cash receipts;
    - **under ₹2,00,000 per retailer per day** (`settings.cashCap`, checked as `today + amount >= cap` → blocked, so ₹1,99,999.99 is allowed);
    - no bank.
  - **Non-cash:** reference 6+ characters, a bank, and the reference **unique per mode** (the same number may exist as both a UTR and a UPI ref).
  - **Allocation:** each amount must parse and be ≥ 0; the total can't exceed what came in; no line can get more than it owes. The leftover becomes unapplied credit.
  - Returns `{r, unapplied, closed: [orders that closed]}`.
- **Receipt dialog:**
  - Mode defaults to **NEFT / RTGS**; bank defaults to **the bank this retailer last paid into**.
  - The split pre-fills as you type, oldest due first; "Re-split automatically" redoes it.
  - A live line reads "to apply / applied / kept as credit / over by".
  - Labels follow the mode (UTR / UPI reference / cheque number / cash receipt no.).
- **`reverseReceipt(id, reason)`**: not by the recorder; not twice. Restores balances and reopens closed orders; Admin is notified.
- **`applyCredit(rid)`**: applies unapplied credit oldest due first (adjustment rows of type `apply`).
- **`writeOff(lineId, amount, reason)`**: Admin or Finance; ≤ what's owed; **≤ ₹5,000 per line in total** (cumulative, not per entry).
- **Statement** (`statementRows`):
  - Delivery rows "Delivered on consignment… (not owed until sold)" carry **no debit**.
  - **Sale rows carry the debit**, grouped by sale day + invoice, with serials.
  - Return rows have no amount. Receipts are credits; reversals are debits; write-offs and opening payments are credits.
  - Running balance ends at what is owed.
  - Available as PDF and CSV.

### Catalog
- **`addColour`**: letters and spaces, 2-25 characters; title-cased; unique per model (case-insensitive); hex swatch required.
- **`toggleColour`**: an **unused** colour is deleted; a used one is retired or re-activated (history kept).
- **`saveSpecs`**: allowed gear · speed · motor combinations; at least one. Combos: With Gear 7-Speed, With Gear 21-Speed, Without Gear N/A × motor Single-Speed or Multi-Speed.
- **`addModel`**: name 2-20 characters, unique; 3-capital-letter prefix, unique; price ₹5,000-₹3,00,000; at least one spec; first colour.
- **`toggleModel`**: retire or re-activate. **Retiring stops new entries; open orders still ship.**

### Retailers and users
- **`saveRetailer`**:
  - Name trimmed and single-spaced, 3+ characters, unique (case-insensitive).
  - **GSTIN uppercased, unique**, matching `GSTIN_RE` (15 characters, e.g. `29ABCPK1234D1Z5`).
  - WhatsApp `^\+?[0-9 ]{10,16}$`; city required; sales owner must be Sales or Sales Head.
  - Terms 0-120, holding period 7-180 (default 45), credit limit ≥ 0.
  - Editing **terms, holding period or credit limit** creates change requests (the toast says so); other fields save at once.
- **`saveUser`**: name 3+ characters and a role.

### Admin
- **Rules:**
  - auto-approve on/off;
  - max days late (0-120);
  - slow-selling flag days (1-120);
  - default holding period (7-180, must be > the slow flag);
  - cash limit (₹1,000-₹1,99,999);
  - stale-reservation days (1-60).
- **Users:** add, edit, deactivate.
- **CSV import:** check rows first, then import only the valid ones.
- **Backup / restore** and **exports** (see §11).
- **Reset demo data:** requires typing `RESET`.

---

## 10. Screens and UX details (views.js, modals.js)

**v4.5: no "What this screen does" guides** (removed from the app; `guide()` is a no-op kept so the screen functions stay unchanged).

1. **Today** (route `#dashboard`; renamed in v3.8). Order on the page: inbox and delivery countdown first, then "Where our cycles are" (tiles), pipeline, recent activity.
   - **Inbox buckets (v3.8, `inboxCard`, `bucketed`, `bucketOf`):** the ranked items below are grouped by job: Needs approval, Ready to ship, Waiting for handover, Overdue payments, Stores to act on, Returns to inspect, Short of stock, Orders at risk. A bucket's colour is its worst item; buckets sort by worst severity, then size. Each bucket shows its top item with a primary button; the rest fold into "N more" (up to 15, then "and N more on the screen itself"). No items → `.empty` "All clear" with a role-specific next step (`EMPTY_TODAY`).
   - **Lifecycle tiles:** Ready, Reserved, In transit, At stores (unsold, with "N unsold 15+ d · N past holding period"), Sold awaiting payment (₹ owed), Overdue (sold cycles past their payment date).
   - **"Needs your action"**, ranked bad → warn → info, per role:
     - approvals, excluding your own orders;
     - return requests;
     - changes to approve (not your own);
     - inspections;
     - shortages;
     - handovers waiting;
     - late-and-ready dispatches;
     - orders due in ≤ 2 days and ready;
     - Sales lines needing attention;
     - overdue retailers (Finance/Admin top 4; Sales Head top 4 with salesperson; Sales own);
     - stock past holding period (v3.8: button "Plan visit" opens the Store visit dialog when you own the store and may visit);
     - stores not visited in 14 days;
     - stale reservations.
   - **Deep links:** item buttons open the exact dialog (`goOpen`: approve / inspect / handover / dispatch / visit), not just the screen.
   - **Delivery countdown:** one row per order, late ones first: "what" by colour, ready/short, due date with countdown pill.
   - **Pipeline funnel** (Admin, Sales Head, Finance, Management):
     - cycles per stage: waiting for approval, approved but short, reserved, in transit, in stores unsold, sold awaiting payment;
     - typical days per stage (median, last 60 days);
     - the largest bar highlighted as the bottleneck; each bar links to its screen;
     - footer: paid in 30 days · past holding period · sold and late.
   - **Recent activity:** newest first (QA-16).
2. **Demand**
   - **Shortage banner** per spec: approved demand, stock, short, plus demand waiting for approval; owner production.
   - **Filters** (`dF`):
     - search (order no., retailer, city, model + colour);
     - Status (To deliver default, Waiting for approval, Delivered, Closed, Rejected, Cancelled, All);
     - Retailer;
     - Salesperson (Sales see "My / All retailers" instead);
     - Model, then Colour;
     - Delivery date (Past due, Today, Next 7 days, Later).
   - **Quick filter chips** with live counts: All, Late, Waiting for approval, Ready to ship, Short, Other colour possible, In transit. A chip with 0 is disabled.
   - "Showing X of Y orders to deliver", a **Clear filters** link, and an empty state offering Clear. Typing in search keeps focus and caret.
   - **One row per order:**
     - order no. (opens Details) + order pill; retailer + city;
     - **"What they ordered"**: lines grouped by model + gear/speed + motor, one **colour chip** per line (swatch, colour, ×qty, state note "r/n ready" / "N free" / "sent", "↺ was Blue" with a consent tooltip). Chip classes: ok, part, short, alt, wait, done, off.
     - progress bar (sent grey, ready green, short red stripes) + numbers;
     - delivery date + countdown + "moved N×";
     - actions: Approve / reject, Other colour (also by clicking a purple or amber chip), Details, ⋯ (only if it has items), Undo cancel.
     - Sorted with approvals first, then by date.
   - **Details (`MOD.mapping`), per line:** ordered / sent / reserved / short; a plain-language reason; notes (consent, moved out, dropped or partly approved, returned, short-closed); reserved serials with bay; **the queue for that exact spec** (delivery-date order, this order's position, free stock); other colours available.
   - **⋯ menu** (`orderMenuItems`): Edit quantities, Change delivery date, Short-close the rest, Cancel order, Move reserved cycles, Reopen, Close again. Items are filtered by permission and ownership.
   - **New order:**
     - Retailer, with a context note: overdue, owes, % of credit used.
     - Date defaults to +7 days (0-90 allowed).
     - **"Add cycles"**: model, gear, speed and motor once (the colour select is hidden), then a **colour grid**: each active colour with swatch, **free count**, and a −/+ stepper with a numeric input.
     - A colour over its free stock gets an amber outline and a sum note. "+ Add to order" adds every non-empty colour (merging the same spec).
     - **"In this order"** shows grouped chips with −/+/× editing and a total.
     - **Save includes any quantities typed but not added** (toast: "Included … you typed").
     - The toast then says auto-approved or the reasons it went for approval.
3. **Inventory**
   - Inspection and holds list (return reason shown).
   - **Stock by spec:** ready (free), reserved, in transit, open demand, Short / Covered / No demand, held or in inspection.
   - **Units at stores** matrix: retailer × model with "N past", totals, holding period per row.
   - Serial search (keeps focus) + status filter; 50 per page ("Show 50 more").
   - Unit dialog: full history timeline, correct, change status, undo sale.
   - Buttons: "+ Add ready cycles", Export CSV.
4. **Delivery**
   - Ready to dispatch: per order reserved cycles, due date, "reserved too long".
   - Pick list PDF.
   - Deliveries: last 20, in transit first; invoice, order, dates, status, serials, photos, transport (cost, who paid, shared, note).
   - Actions: Confirm handover, Failed, Dispatch note PDF, Swap serial, Void. Export CSV.
   - Returns list.
5. **Payments**
   - KPIs: total owed; overdue (with a "✓ overdue ≤ balance for every retailer" check); unapplied credit; received in the last 30 days.
   - By retailer: terms, owed, overdue, credit; Record receipt, Apply credit, Statement.
   - Overdue by age (unpaid amount of **sold** cycles): Not due, 1-30, 31-60, 61+.
   - Open balances by line (locked prices, payment badge, write-off).
   - Receipts history: split, reversal, by.
   - Money exports only for `exportMoney` roles.
6. **Stock at stores** (route `#aging`)
   - Return requests to decide.
   - One card per store, sorted by past-holding then oldest:
     - holding period, payment terms after sale, **average days to sell (90 d)**, last visit (date and who);
     - KPIs: in the store (count, ₹ of our stock), unsold 15+ d, past N-day period, sold awaiting payment (owed, late);
     - **By model** table (model + colour: in store, unsold 15+, past period, value);
     - collapsible list of every cycle (serial, spec, handed over, unsold-for pill, Return).
   - Buttons: **Record sale**, **Store visit**, **Take back a cycle**, Preview report.
   - **Next-step bar (v3.8, `nextStep`)** on every store with cycles past its holding period: count + oldest days, "Nothing happens automatically", then Store visit (owner only), **Call** (`tel:`), **WhatsApp** (`wa.me/<digits>?text=`), **Copy message** (v3.9: Invoker Command `command="--copy"` on the visible message in "See the message"; `overMsg`: owner's first name, your name, count, model × colour mix, asks to talk about display, a push, or taking some back). The "use Take back a cycle above" hint shows only if you may take cycles back. Still "just show it": nothing is automatic.
   - Sales see their own stores by default (scope select). Export "stock at stores" CSV.
7. **Alerts**
   - Your inbox (mark all read).
   - WhatsApp schedule (Admin edits): morning and evening digest times, weekly store report time, quiet hours, "evening only if changed", "email if not opted in". Buttons to run each digest, plus "Try at 23:00" to demonstrate quiet hours.
   - Cost estimate.
   - **Recipients + full message log for Admin only.** Others see "Your WhatsApp" (own number and opt-in), their own next digest, and messages sent to them.
8. **Retailers**
   - Pending terms / holding period / credit-limit changes.
   - Table: class badge + trend + tip; name, city, owner, salesperson, GSTIN; holding period / pay terms; **in store** (+ past period); % of limit used; owed; overdue; returns in 90 days.
   - Actions: Edit, Statement (own stores for Sales), Deactivate / Activate.
9. **Catalog**
   - Pending price changes (approve or reject by another person).
   - Models: prefix, price, colour chips (click to retire, or delete if unused), allowed specs. Actions: Change price, Add colour, Specs, Retire.
   - Price history (requested / approved by).
10. **Admin**
    - Users; Rules; Import (CSV paste or file, row check, import valid rows).
    - Backup (JSON) and Restore; CSV exports; Reset demo data (type RESET).

### 10a. v3.8 upgrades (from the external review; only the parts we adopted)
- **Global search** (`#gq` in the topbar, `searchAll`, `searchBox`, `A.gGo`): orders (no. or retailer name), cycles (3+ characters of a serial), retailers (name, owner, city, GSTIN, 4+ digits of the WhatsApp number), deliveries (no., invoice, booking ref), receipts (no., reference). Results only from screens the role can open (Assembly: no retailers or receipts; Logistics: no receipts). Order → matching view; cycle → unit dialog; retailer / delivery / receipt → that screen with the row highlighted (`S.flash`, `history.pushState` so `hashchange` doesn't wipe the highlight) and scrolled into view. A salesperson opening another's retailer switches scope to "All retailers (view only)". Keys: **Ctrl+K / ⌘K** focuses (v3.9; was `/` in v3.8), ↓ / ↑ move through results, Enter opens the first, Esc closes. 2+ characters to search; no match → hint with examples. Cleared on page change. 44 px rows on phones.
- **Remember transport per retailer** (`lastTransport(rid)`): derived from the newest non-void delivery to that retailer, so no extra state and it survives backup / restore. Pre-fills mode, field label (`TR_LAB`), paid by and (if retailer paid) the note; the vehicle number only for Own vehicle. **Never** pre-filled: booking IDs (new trip, new booking; duplicates are still rejected) and cost (actual fare each time; placeholder "last time ₹X"). A note says what was pre-filled.
- **Inbox buckets** and the **Today** rename: see screen 1.
- **Next steps past the holding period:** see screen 6.
- **Calmer status language:** see "Line state" in §7 (main state + detail line, four tones). Demand chips: the old purple "alt" chip is now a red "short" chip; a chip that can switch colour shows "other colour ▸" and is a button. Toasts and inbox text use the same main-state words.
- **Last change on records** (`lastChange(token)` in core.js, `lastBy()` in views.js): newest activity line mentioning the record's number or name (whole-token match, so ORD-15 ≠ ORD-150). Shown in the matching view, on each delivery row and each retailer row: "Last change: **who**, date · what" (truncated, full text on hover). `log(text, day, by)` now takes an optional `by`; the seed back-fills history (orders created / approved, dispatches, handovers, receipts) credited to the right person. Production: an audit table keyed by record id, not text matching.
- **Sale preview** (`slCount`): as cycles are ticked or the sale date changes, "N ticked · ₹amount · payment due <date> (T d after the sale date)"; warns "already N d late" when the sale date is more than the terms ago, "due today" at 0.
- **Offline banner** (`#offline`, `netState`): shown when the browser goes offline, with a toast on each change. Says to hold dispatches, handovers and money entries. The prototype keeps working (data is in the page); production has no offline queue.
- **Order actions wrap** (`table.orders td.act` 190-250 px) instead of pushing the table 45 px sideways at 1280 px (an old v3.7 issue).
- **Deliberately not adopted** (they break decisions): soft reservations / priority flags (break first-come-by-delivery-date), bulk handover (each handover is per-delivery proof), fewer receipt fields (needed to reconcile), a second auto-reserve (fillGaps already does it), bulk approve (auto-approval already does it), menu rename beyond "Today". Candidates for later: bulk Record sale, bulk Inspect → Pass for unsold returns, proactive "ship today if you approve the colour switch".

### 10b. v3.9: standards pass (Modern Web Guidance re-check + 10 UX laws)
**Modern Web Guidance (guides used: viewport-aware-dropdowns, copy-button, accordion, accessibility, legacy-scan):**
- Search box wrapped in `<search aria-label="Search everything">`; Demand filters labelled "Filter orders". No `aria-expanded` on the plain search input (it is not a combobox).
- Results are a `popover="auto"` (`role=group`, "Search results"): top layer, light dismiss, Esc. Anchored with CSS anchor positioning (`anchor-name:--gq`, `position-area: block-end span-inline-end`, `position-try-fallbacks: flip-inline`), gated by `@supports`; without support a fixed panel under the topbar. `gHide()` closes it; clicking back into the box re-opens results.
- Result count announced in `#announce` 600 ms after typing stops (debounced), not on every key.
- Shortcut **Ctrl+K / ⌘K** (modifier key: no clash with typing or speech input, WCAG 2.1.4). `<kbd id="gqk">` hint shows ⌘ K on Apple devices; hidden on touch and while typing.
- Copy: `command="--copy" commandfor="msg-<rid>"` + Async Clipboard, `legacyCopy()` fallback, confirmation in the button's own `role=status` bubble ("Copied" / "Copy failed…" which also opens the message), timers reset on repeat clicks, VoiceOver repeat fix (no-break space), reduced motion respected. Click fallback when `CommandEvent` is missing.
- Inbox buckets are `<div>` with an `<h3>` (no labelled `<section>`: buckets must not become landmarks).
- No `aria-label` on role-less elements (checked on 21 screens); the retailer trend arrow is `role="img"` with "improved / slipped / unchanged in 30 days".
- `bucketed()` uses `Object.groupBy`. Legacy scan: 0 findings.
- Back after a search jump returns to the previous screen (`pushState`, checked).

**10 UX laws: what was measured (`tests/laws.py`, every screen × every user, 9 forms, timings) and fixed:**
- **Fitts:** every target ≥ 24 px on desktop (`.linkbtn`, `summary`, checkboxes 24 px, selects); ≥ 44 px at ≤ 820 px or `pointer: coarse` (small buttons, bucket / next-step buttons, summaries, thumbnails, chips, selects, serial links). Desktop targets under 24 px: 1,305 → 0; phone under 44 px: 421 → 0.
- **Hick / Miller:** Delivery rows show 2 serials, the rest fold into "+N more" (`serialsCell`, `.moresn`); most controls on one screen 228 → 174; phone Delivery page 7,241 → 5,196 px tall. Today has **one** primary button (the top bucket's); hint says "Start with the highlighted button".
- **Von Restorff:** destructive row actions (Void, Reverse, Write off, Deactivate) are neutral at rest and turn red on hover / focus, so red means "needs attention". Red text on Payments 21 → 6, Delivery 21 → 1.
- **Proximity:** dialog field groups 14 px apart vs 4 px label-to-field (`dialog :is(.row,.row3) + …`); fixed "Gear" / "Gear speed" labels reading as part of the row above. Retailers: Overdue folded into Owed as a red second line; "Returns" = last 90 days (hint). Open balances card spans full width.
- **No sideways table scroll at 1280 px** on any screen (was: Orders, Open balances, Retailers since v3.7; Deliveries since v3.8). Action cells wrap; last-change lines max 30ch in tables.
- **Aesthetic-usability:** one type scale applied at build time (`build.py` maps 10/11/11.5→12, 12.5→13, 13.5/15→14, 16/18→17, 22→20, 24→28 px; weights 500→400, 800/900→700; `b,strong{700}`): font sizes 11 → 7 (12/13/14/15 body/17/20/28), weights 6 → 3. One radius (8 px), two button heights, 0 contrast failures.
- **Peak-end:** approval says who acts next ("Logistics now sees it in Ready to ship" / "ships as soon as stock is logged"); a receipt says what is still owed and overdue; "User saved" / "Rules saved" say what applies from now.
- **Jakob (10/10 checks), Doherty (slowest render 28 ms, dialog 13 ms, search keystroke 3 ms, with ~5× stock), Tesler (defaults and transport memory)** needed no change.

### 10c. v4.0: Apple design system (Human Interface Guidelines)
All visual rules live in **`apple.css`**, loaded last by `build.py` (after `v3.css`). Delete it from the list in `build.py` to get the v3.9 look back; no logic depends on it.
- **Tokens:** one `:root:not([data-theme="none"])` block (same specificity as the older files' dark selectors, and later, so it wins) using **`light-dark()`** with `color-scheme: light dark`; `data-theme` forces a mode. Apple system colours in their **increased-contrast** variants, all text ≥ 4.5:1 in both modes (checked): light blue #0066CC, green #1B7A35, orange #A04A00, red #C8001A, indigo #4644C2; dark #409CFF, #32D74B, #FFB340, #FF6961, #A5A3FF. Filled buttons #0071E3 + white (4.7:1) in both modes; notification badges fixed #C8001A + white (6:1). Grouped background #F2F2F7 / #000, cards #FFF / #1C1C1E, secondary #F7F7FA / #2C2C2E. Fields keep a #8E8E93 border (3.3:1, WCAG 1.4.11). Do not swap in the standard #007AFF / #FF3B30 / #34C759 / #FF9500: they fail AA for text on white.
- **Type:** system font stack (`system-ui, -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto…`); Google Fonts removed from the head at build time. Large title 30 px bold (-0.022em); card titles 17 semibold; body 14; footnotes 12-13. Phone inputs 17 px so iOS Safari does not zoom into fields.
- **Layout:** translucent sidebar (material: `backdrop-filter: saturate(180%) blur(20px)`) with 20-px line icons (`ICON` in views.js; original drawings, not SF Symbols, which are licensed for Apple platforms only); selected row = grey fill + semibold; counts as plain grey numbers, unread as a red capsule. Large-title toolbar. Inset grouped cards (radius 14, no border, hairline shadow). Tables read as lists: Title Case 12 px headers, 0.5 px separators, no grid, row hover. Badges radius 6 with tinted fill. Quick filters are capsules (selected = filled blue). Today's buckets are one inset grouped list with separators; the red count badge marks urgency. Callouts (next step, offline, notes) are tinted rounded boxes without side rules; their secondary buttons sit on the card colour to keep contrast.
- **Buttons:** filled (primary, #0071E3), grey-tinted with blue label (secondary), destructive = grey with label colour until hover / focus (red). Radius 7, 32 px desktop / 44 px phone, `inline-flex` centring, press scale .98.
- **Dialogs = sheets:** radius 14, large soft shadow, fields grouped in a tinted `fieldset`, sticky footer with a hairline; fade-and-rise animation (reduced motion respected). **Phone:** bottom sheet with a grabber, slides up.
- **Phone navigation = iOS tab bar:** fixed bottom bar with **4 role-specific tabs + More** (`TABS` in views.js: Admin Today / Demand / Delivery / Payments; Sales Head Today / Demand / Stock at stores / Payments; Sales Today / Demand / Stock at stores / Retailers; Assembly Today / Inventory / Demand / Alerts; Logistics Today / Delivery / Inventory / Stock at stores; Finance Today / Payments / Stock at stores / Retailers; Management Today / Demand / Stock at stores / Payments). Icons 24 px with labels, safe-area padding (`viewport-fit=cover`, `env(safe-area-inset-bottom)`), count badges on icons. **More** (`popovertarget="moreSheet"`) opens `#moreSheet`, a `popover="auto"` `<nav aria-label="More screens">` bottom sheet listing the other screens; it closes on navigation and More shows as selected when you're on one of those screens; a red dot on More when a hidden screen has a count. Account select and Inbox share one row (label visually hidden on phones). Toasts sit above the tab bar.
- **Search results** popover uses the material and highlights the focused result in filled blue.
- **Bug fixed (since v3.7):** closing a dialog and opening another in the same task let the queued `close` event empty the new dialog. `afterClose()` now returns early if the dialog is open again.
- **Measured (laws.py, v3.9 → v4.0):** targets under 24 px 0 → 0, phone under 44 px 0 → 0, contrast failures 0 → 0 (light; dark checked separately in v40.py), font sizes 7 → 6, Jakob 10/10, slowest render ~30 ms, dialog open ~40 ms (well under 400 ms). Corner radii are concentric (6 badges, 7 buttons / fields, 10 inner groups, 14 cards / sheets) rather than one radius; PRD REQ-UX-06 says "one corner radius" and should be updated to "a fixed radius set".

### 10d. v4.1: Liquid Glass, motion and Apple accessibility settings (`liquid.css` + JS in modals.js)
Techniques from Modern Web Guidance guides: physics-based-easing, animate-to-from-top-layer, same-document-transitions, shrinking-header-on-scroll, respect-os-text-scale, motion.
- **Liquid Glass material:** `--glass` (66% fill) for controls that sit on the plain page background (toolbar Inbox / select / search capsules); `--glass-strong` for layers that carry text over **moving content** (sidebar, phone tab bar, title bar, dialogs, More sheet, search results, toasts). Both use `backdrop-filter: blur(22px) saturate(190%)`, a light rim (`--glass-rim`: inner top highlight, inner bottom shade, hairline edge) and a soft shadow. **`--glass-strong` opacity is 93% light / 95% dark on purpose:** solved so every label keeps 4.5:1 even with a solid worst-case colour behind (light needs ≥ 92%, dark ≥ 94%; e.g. a dark-mode label over white content fell to 3.5:1 at 86%). Do not lower it.
- **Desktop:** the sidebar floats as a rounded (22 px) glass panel with a 10 px margin; toolbar controls are glass capsules.
- **Phone:** the tab bar floats as a glass capsule 12 px from the sides and 10 px (+ safe area) from the bottom; the selected tab gets a pill highlight. It **minimises while scrolling down** (labels visually hidden but still the accessible names, height 52 → 44 px, still ≥ 44 px) and returns when scrolling up or near the top (rAF-throttled passive scroll listener, `nav.mini`). Sheets have 22 px top corners.
- **Collapsing large title:** `.edgebar` (sticky, `aria-hidden`, holds `#edgeTitle`, set in `render()`) fades in as a glass bar with the inline title over scroll 70-120 px while `#pageTitle` fades and scales away over 0-90 px; scroll-driven (`animation-timeline: scroll(block root)`) inside `@supports`; the title part only without Reduce Motion. Decorative, so no fallback (large title simply scrolls).
- **Screen transitions:** `hashchange` wraps `render()` in `document.startViewTransition({update, types:[forward|back]})` (direction by menu order; falls back to the function form). `#view` and `#pageTitle` have `view-transition-name`; old page slides out 18 px and fades (.16 s), new page slides in 24 px on the spring (.5 s); `back` mirrors it. Skipped when Reduce Motion is on or a dialog is open. `ready` / `updateCallbackDone` rejections are caught (a newer navigation skips the older one); focus moves to `#pageTitle` after `finished` when the navigation came from the sidebar / tab bar / More.
- **Springs:** `--spring` (ζ 0.82, ~1% overshoot) for sheets, pages, popovers, toasts; `--spring-lively` (ζ 0.6, ~9%) for button press (`scale: .96`). Both are damped-oscillator samples in `linear()` with explicit durations.
- **Entry and exit:** dialogs, `::backdrop`, search results and the More sheet transition `opacity` (+ `transform` only without Reduce Motion), `display` and `overlay` with `transition-behavior: allow-discrete` and `@starting-style` for entry; exit = transition to the closed state. Under Reduce Motion: opacity only, shorter. `afterClose()` now clears the dialog **200 ms later** (0 with Reduce Motion) so content stays during the fade, and still skips if a new dialog opened meanwhile. Toasts spring in via CSS and fade out via `el.animate()` before removal (immediate with Reduce Motion); focus moves to the next toast's close button or the title.
- **Apple accessibility settings:** `prefers-reduced-transparency: reduce` → every glass layer solid, no backdrop filter. `prefers-contrast: more` → darker secondary text (#3A3A3C / #D1D1D6), solid separators, darker accent / status colours, outlined buttons and badges, outlined cards, no glass, 3 px focus ring. `forced-colors: active` → system colours, borders on buttons / chips / badges, `Highlight` outline on the selected tab. **Text scaling:** `<meta name="text-scale" content="scale">`, all font sizes in `rem` (converted at build), breakpoint in `em`, root font size never set; checked at 200% text (body 28 px, title 60 px, no page-level sideways scroll at 1280 px).
- **Not done (optional polish, item 7):** gliding sidebar selection, segmented control for My / All retailers, swipe actions on rows, long-press menus. Not possible on the web: SF Symbols, haptics, SF fonts off Apple devices.

### 10e. v4.2: one form system (end of `liquid.css`; found with `tests/formaudit.py`)
Ashok spotted the Admin import form with labels beside fields, no gap above the CSV box, a native grey file button and oversized fields in a narrow window. The audit then checked every form control on every screen and in 30 dialogs at desktop 1280, a narrow mouse window 700, a touch phone 390 and dark mode.
- **Labels** in cards and dialogs sit **above** their field (`display:block`, 6 px gap, 13 px semibold, left-aligned with the field). Exceptions: checkbox / radio labels (beside), visually hidden labels (search boxes), `.crow`, `.picklist`, `.fsel` (Demand filters), the toolbar account select.
- **Rows:** every `.row` / `.row3` in a card or dialog is a responsive grid (`auto-fit`, min 220 / 150 px) with **16 px gaps**; a label after a row or field starts a new group 16 px down (label-to-field 6 px, so groups read as groups). Fields fill their column. Previously `.row` was only a grid inside `.form`, so on-page forms stacked with no gaps.
- **File picker:** dashed drop-zone field with an Apple tinted "Choose File" button (`::file-selector-button`). **Colour swatch:** a 64 × 38 px rounded chip, same height as fields (was a thin bar, 32 px). **Checkboxes / radios:** box centred on the text, 10 px gap. **Textareas:** min 96 px, vertical resize, `.mono` variant at 13 px (import CSV was 12 px).
- **Destructive dialog actions** (Cancel order, Mark failed, Short-close, Void delivery, Write off, Reject) show a **red label** on the grey fill, red tint on hover; destructive row buttons in tables stay neutral until hover (v3.9 rule).
- **Dialog tables** are wrapped by `openModal()` in a named `.tablewrap` region; spec text may wrap in dialogs (`dialog .spec{min-width:0}`), so no dialog scrolls sideways (the Approve dialog did on phones, pushing the note fields off-screen). `.explain` summary tiles: `auto-fit` (2 per row on phones, 4 on desktop; was 3 + 1 or 1 per row). The dialog's sticky footer is glass (was transparent over content).
- **Field text size:** 17 px only on **touch** screens (stops iOS zoom); a narrow mouse window keeps 14 px. 44 px minimum height stays for narrow windows and touch.
- **Copy fixes:** "What" → "What to import"; Handover failed: the reason select now has the "What happened? (required)" label and the text box is "Details (optional)" (before, the label pointed at the details box and the select had none).
- **Audit result:** 0 findings in all four settings (label placement / gap / alignment, overlap, row heights, text size, overflow, file / select styling, unlabelled fields, wrapped or uneven buttons, dialog or page scrolling sideways).

### 10f. v4.5: accounts, and prototype-only parts removed (Ashok, 29 Nov)
Ashok: "remove the useless things from prototype in the completed app like 'what this screen does' and the login system"; asked what replaces the switcher: **a separate login page, no registration page (Admin adds access by Gmail), stays signed in, and a profile page.**
- **Removed from the app:** `guide()` now returns "" (no "What this screen does"; `S.guidesOpen` gone); the "Signed in as" `#who` select; sidebar / More-sheet "Sample data…" footers; brand line is "eSthira Mobility · internal"; the title sub-line is today's date (`#sub`, set in render); `<title>` has no version; offline banner's prototype sentence; Admin "Download full backup (JSON)", "Restore from backup…", "Reset demo data" (+ `backup()`, `restoreFrom()`, `resetAsk`/`doReset`, perms `backup`/`reset`) → a "Backups and exports" card with the nightly-backup status and CSV exports; Alerts "Try at 23:00"; message statuses say "Delivered". Run buttons stay for Admin as "Send … now" (for a failed scheduled run).
- **Sign-in page** (`#login`, a separate `<main class="login">` outside `.app`; `body.out` hides the app; `.login[hidden]{display:none}` is needed because `.login` sets `display:grid`): one filled "Sign in with Google" button, "no sign-up: ask your Admin", "you stay signed in". Any route while signed out shows it. Prototype stand-in for Google's picker: `signInStart` dialog listing sample people + "Someone not on the team". Refusals (`S.loginError`, red callout): not on the list, access turned off, not a Gmail address. The grey footer line (prototype · sample data · WhatsApp simulated) is the only prototype label left, and is prototype-only.
- **Access by Gmail:** `users[].email` (seeded `name.esthira@gmail.com`); `OPS.saveUser` requires a Gmail (`GMAIL` regex), unique, lower-cased; Users table shows it; the user dialog explains there's no invitation or sign-up. Changing the Gmail stops the old one. Deactivated → refused at sign-in.
- **Stay signed in:** `S.signedIn` (seeded true, so the prototype opens on Today), `S.signedInAt`. Sign out → sign-in page; "Sign out on all devices" asks first. Sign-ins / -outs are logged.
- **Profile** (`#profile`, all roles, not in the menu; opened by the toolbar account button `#acctBtn`: initials avatar + name, initials only on phones, `aria-label` "Your profile: …"): name, role, Gmail (set by Admin), what the role does (`ROLE_JOB`), screens, a salesperson's retailers; own WhatsApp number + opt-in (`OPS.saveMyWhatsApp`: valid Indian mobile 6-9, not someone else's, one entry per person); last 10 own actions; signed in since; sign out buttons. More tab isn't highlighted on the profile.
- **Phone toolbar:** grid: title + date left, Inbox + avatar right, search on its own row.
- Tests: `v45.py` 45/45; edge 148 (restore cases replaced by one "removed" check); regress QA-21 now checks `guard("settings")`; ui.py checks "sign out everywhere asks first" instead of RESET; formaudit opens the sign-in and sign-out-all dialogs and audits the profile (0 findings ×4); laws: 0 small targets, 0 contrast failures; legacy scan 0.

### 10g. v4.6: taste pass (Ashok, 2 Dec: "use the taste-skill on prototype")
Skill: github.com/Leonxlnx/taste-skill 2.5 (`design-taste-frontend`, MIT), cloned to `/home/claude/ext/taste-skill` (untrusted, read only; not installed, its Stop-hook gate not used). It is written for **marketing websites** (hero, photographs, one section per screen, dealt scroll moments, effects): those rules don't fit an internal working tool and were NOT applied. Applied: its system / type / colour / buttons / forms / access / head / motion rules.
- **Ran:** `copy-lint.mjs` on per-screen snapshots (0 FAIL; WARNs are count strips = real data, and sample names). `consistency.mjs` could not run here (its Chrome needs --no-sandbox; running it that way was refused) → replaced by our own `tests/tasteaudit.py` (the applicable checks) + `v46.py`.
- **Changed:** 13px floor (build.py `_SIZE` maps 10/11/11.5/12 → 13; shorthand `.brand small`, `.gkbd`, `.wa-h` set in taste.css); no capitals / tracking (`.gk`, `.wa-h`); `--alt` violet #8944AB → rose #B42A5C / #FF8FB3 (never hue 270-330); one filled button per screen (`oneFilled()` after each render keeps the first `.btn.primary`); `.msgtext` no third box; `--spring` / `--spring-lively` → cubic-bezier(.22,1,.36,1) / (.2,.8,.2,1) (no overshoot); buttons: hover translate -1px + 14% toward ink (150 ms), press +1px & scale .985 (90 ms), fine pointer only, touch darkens; focus ring no transition; field focus = action border + 3px ring; **errors under fields**: `fail()` finds the field the message names (`fieldFor`: "Label: …" prefix or label text in the message), adds `p.ferr#ferr-<id>`, `aria-invalid`, `aria-describedby`, focuses it, status line "1 field to fix."; typing clears it; "Details" → "See matching"; meta description; `#moreSheet` moved after the page (first heading is the h1); table cells 8px sides; `.lastby` wraps.
- **Kept on purpose:** 14px dense table/form text; collapsing title + shrinking tab bar on scroll (system chrome, not content); count badges.
- Tests: v46 22/22; tasteaudit all zero; all other suites pass (v41's spring test now checks the no-overshoot ease; v41 "focus lands on the title" flaked once in 6 runs); formaudit 0 ×4; laws 0/0/0; legacy scan 0.

### 10h. v4.7: Impeccable polish (Ashok, 2 Dec: "use the impeccable skill as well")
Skill: github.com/pbakaus/impeccable 4.13 (Apache-2.0), cloned to `/home/claude/ext/impeccable` (untrusted, read only). Its launcher (`scripts/impeccable context`, a downloaded binary) was refused here, so per its "Launcher unavailable" rule the project context was read directly (PRD, CLAUDE.md). No sub-command was named → ran **audit + polish** in **Operate** mode (refinement keeps the incumbent Apple world; reference/operate.md, polish.md, craft-floor.md).
- **Changed:** Unicode glyphs as icons → drawn SVG (`ICON.plus` on every "+ Add…/New order" button, `ICON.more` on the order "⋯" button, `ICON.up/down/flat` for retailer class trend, `button.ichip::after` chevron via CSS mask); grey secondary text on red/amber/green callouts → tinted from the hue (`light-dark(color-mix(...))`, top-level light-dark because color-mix inside light-dark tokens resolved to the light value); `::selection`, `caret-color`, `scrollbar-color`, `accent-color` themed; motion ≤250 ms (sheets .24s, page in .24s, title .2s, search popover .2s, toast .24s); guide copy "Details/⋯" updated.
- **Audit score (my scoring on its 0-4 rubric):** before 16/20 (a11y 3, perf 3, theming 3, responsive 4, integrity 3) → after 18/20 (a11y 4, integrity 4). Left: ~19 hard-coded hex values in older CSS (theming 3); single 370 KB inline page + glass blur (perf 3; production splits files); modal-first task flows (Operate prefers inline; kept, matches the agreed prototype).
- **Production note:** loading placeholders shaped like content + DB-unreachable error state per screen (PRD 26).
- Tests: `impaudit.py` + `v47.py` 16/16. v40 and laws.py colour parsers now read `color(srgb …)` (color-mix output). All suites pass; formaudit 0 ×4; laws 0/0/0; legacy scan 0.

### 10i. v4.8: premium pass (Ashok, 2 Dec: "/redesign using impeccable" → chose **Keep Apple**; then "use impeccable and make this look premium")
Redesign was offered (Metro line / Challan book / Enamel paint card, derived by hand because concept-seed is blocked) and **declined: the Apple world stays.** The premium pass is Impeccable Operate typeset + layout inside it (appended to `impeccable.css`):
- **Bug fixed (P1):** Today's `.grid.two` never closed (views.js vDash: one `</div>` missing), so "Where our cycles are", the lifecycle, pipeline and activity fell into the grid, and `.grid.two` had no desktop column rule, so auto-fit made 3 thin columns at 1440. Now closed + `repeat(2,minmax(0,1fr))` above 820px.
- `--shadow-card` (0.5px rim + 1px/2px + 6px/20px, light-dark), card padding 20/24 (phone 16), grid gap 16, h2.sect 32 above / 12 below; #pageTitle -0.025em; KPI value 30/600 -0.03em (phone 26), lifecycle figures 26/600; tabular numerals on figures; sidebar current item `--nav-on` (accent tint, icon in accent; off on the phone tab bar); table row hover tint; lifecycle pills wrap inside tiles; edgebar is a 52px bar with hairline (was a 32px strip fading).
- Tests: `v48.py` 11/11 (Today 2 columns at 1280/1440/1920 and nothing else inside, tiles, shadow, nav tint, numerals, bar height, row hover, phone padding). All suites pass; formaudit 0 ×4; laws 0/0/0; legacy 0.

### Shared UI behaviour
- **Dialog** (`openModal`):
  - Replaces the first `<h2>` with `<h1 id="mt">` (one level-1 heading per modal).
  - `showModal()`, then focuses `[autofocus]` or the first input, else a button.
  - `.wide` variant at 860 px. Footers are sticky.
  - **Unsaved changes:** any `input` marks the dialog dirty. Esc, back gesture, click-outside or Cancel then shows a "You have unsaved changes. Discard / Keep editing" bar, appended after the footer so nothing moves under the pointer; Discard is described by the message.
  - Safari has no `closedby`, so a pointer-based click-outside fallback is used.
  - On close the browser returns focus. If the invoker was re-rendered away, focus goes to `#pageTitle`.
- **Errors:** `#err` (`role=alert`) inside each dialog, written by `fail()`. Saves close the dialog, `render()`, and toast.
- **Toasts** (`toast(title, msg, kind, action?)`):
  - Kinds `good` / `bad` / neutral. An optional action (e.g. Undo) is never the only route.
  - Each has a Close button. They auto-dismiss after 8 s (15 s with an action) but **pause while focused**.
  - Announced once via `document.ariaNotify` or the `#announce` live region.
  - **Held while a dialog is open** (popover hidden), shown again after close.
- **Tables** (`tbl()` + `nameTables()`): wrapped in `.tablewrap`, which `render()` makes a `role=region`, `tabindex=0`, `aria-label="<card heading> (table)"`. Column headers starting with `#` are right-aligned numbers; `""` is the action column.
- **Phones (≤ 820 px):**
  - 44 px targets; sticky action column on tables.
  - The Demand orders table turns into **cards** via `@container (width < 640px)`; "Delivery date:" label added.
  - Filters two per row; quick chips scroll sideways.
  - No sideways page scroll at 320-390 px, even with 80-character names.
- **Contrast tokens (v3):** good `#166534`, warn `#8A5300`, bad `#A3261E`, muted `#4F5F6B`, input border `#7B8A97`. Dark values exist under `prefers-color-scheme: dark`.
- **Scanner fields** (`dp-scan`, `sl-scan`, `rp-s`): Enter adds the serial, **ignored while composing** (`isComposing` / `keyCode 229`). `autocapitalize="characters"`, `spellcheck=false`.
- **Money inputs** are `type=text` + `inputmode=decimal`; quantities use `inputmode=numeric`. Fields start empty except sensible defaults (date +7, Porter, NEFT, last bank).

---

## 11. Files: exports, PDFs, import, backup (comms.js)

- **CSV exports** (`EXPORTS`), named `<what>_<date>.csv`:
  - `stock`: serial, model, colour, gear, speed, motor, status, bay, GRN, order, retailer.
  - `balances`: order, retailer, model, colour, sold, due, applied, balance, status.
  - `receipts`: receipt, retailer, value date, amount, TDS, discount, mode, reference, bank, allocated, by, reversed.
  - `stores`: retailer, serial, model, colour, gear/speed, motor, handed over, days held, holding period, past limit, value.
  - `deliveries`: no., invoice, order, retailer, status, dates, cycles, serials, mode, booking/vehicle, cost, paid by, shared, photos.
  - Plus per-retailer statement CSV. Cells containing `"`, `,` or a new line are quoted.
- **PDFs** (jsPDF + autotable, A4, teal header, footer "E-Cycle Distribution Desk · <title> · Page i of n"): statement of account, dispatch note (with retailer and driver signature lines), pick list (sorted by bay).
- **Import** (`IMPORTS`; header row optional; rows checked first; repeats inside the file rejected):
  - `retailers`: `name,city,owner,whatsapp,gstin,sales_owner,terms_days,credit_limit`
  - `stock`: `serial,model,colour,gear,speed,motor,grn,bay`
  - `dues` (opening stock at stores and dues): `serial,model,colour,gear,speed,motor,retailer,handover_date,price,paid_so_far,sold_date`
    - A blank `sold_date` means still in the store (then `paid_so_far` must be 0).
    - `sold_date` must be after handover and not in the future.
    - Creates one `OPEN-<n>` order per retailer, a handed delivery with invoice `OPENING-<rid>`, units `delivered` or `sold` (due = sold_date + terms), and `opening` adjustments for amounts already paid.
  - The CSV parser handles quoted commas; `trim()` also strips a leading BOM.
- **Backup:** `{version: 3, savedAt, state: S}` as `ecycle-desk-backup-<date>.json`.
- **Restore** refuses non-JSON, other versions, or missing `units`/`orders`. It keeps the signed-in user if they still exist.
- **Production note:** the free Supabase tier has no automatic backups. Run a nightly backup and test a restore monthly.

---

## 12. WhatsApp and notifications (simulated in the prototype)

- **In-app inbox:** `notify(to, text, kind)`, where `to` is a user id or role key; `myInbox()` matches either. The bell shows unread.
- **Personal digests** (`digestFor`):
  - **Sales** get only their own retailers; **Sales Head** gets the team plus "Waiting for your approval".
  - Order: 🔴 Late → ⚠ Needs you → ✅ On track; each line in the shared vocabulary with any "other colour free".
  - **Logistics** gets the dispatch plan (ready to dispatch by date and city; waiting for handover).
- **Weekly store report** (`agingFor`), per store for the salesperson:
  - cycles in store;
  - unsold 15+ d **by model + colour**;
  - past the N-day holding period;
  - sold with late payment (₹, oldest days);
  - "Next step: chase the payment / plan a store visit with <owner>".
- **`runDigest(kind, time)`:**
  - **Quiet hours 21:00-08:00:** held and logged as such.
  - The evening digest is skipped if unchanged (`eveningOnlyIfChanged`, compared with `lastDigest`).
  - No opt-in → "emailed instead" when `emailFallback` is on, else failed.
  - Each send is logged in `S.wa`.
- **Recipients:**
  - Add a person with number and opt-in. Duplicate numbers are refused (last 10 digits compared).
  - Remove or restore. Deactivating a user deactivates their recipient.
- **Cost estimate:** opted-in daily digests × 1.5 (or 2) + store reports, × 30 days × **₹0.115 per utility message** (WhatsApp Cloud API India pricing since 1 Oct 2026). Batching into digests keeps the cost down.

---

### 12a. v4.3 stock (holding) and payment alerts (confirmed by Ashok, 29 Nov)
- **Holding alerts** when a cycle has been unsold at a store for **15, 30 and 45 days** (`alerts.holdMarks`, exact day). Stop after 45 (the weekly store report keeps listing it).
- **Move to another retailer from 30 days** (`alerts.moveFrom`) "if he requires it": `moveTarget(u)` returns the order **first in line** for that exact spec (same FIFO as `fillGaps`: delivery date, created, line id) with a gap, at a different retailer; `movesFor(rid)` groups a store's 30+ d units by target, capped at the order's gap. Shown in the 30/45-day alert ("Can move: Urban Spokes needs 3 (ORD-153, first in line)"), on the store card (`moveBox`: "Take back for <retailer>", perm `ret`) and on Today (Stores bucket). The button opens the normal return dialog pre-filled (reason **"Moving to another retailer"**, new in `RETURN_REASONS`; note "For ORD-x (retailer)"); the cycle goes through inspection, then `fillGaps` reserves it for that order. Receiving salesperson and Logistics are notified. Past the holding period the return still needs Admin / Sales Head approval.
- **Payment alerts (changed 13 Dec, Ashok):** due date = sale date + **the retailer's terms, 3 days for every retailer** (`settings.defaultTerms` = 3) unless a retailer has its own terms (set per retailer, maker-checker as before; sample: Ride Hub 10). The **team** gets an alert on the due day and **every day after** while unpaid (`alerts.payEvery` = 1), all of a person's pending payments in **one** message. Opted-in **store owners** get the payment note only **every 3 days** from the due day (`alerts.ownerPayEvery` = 3, `ownerPayDay()`). Each (unit, day-overdue) event is logged once, so a re-run never repeats a day.
- **Replies (decided 13 Dec, option 1):** the Cloud API number can't also be used in the WhatsApp app, so a webhook receives retailers' replies, puts them in our inbox, and WhatsApps the store's salesperson ("<store> replied: …"), who answers from their own phone. Production only (Phase 5); verify Meta's signature on every webhook call. wacrm (github.com/ArnasDon/wacrm) was reviewed and **not adopted** (needs a paid Node host, second login, Tailwind); ideas borrowed only.
- **Recipients:** the retailer's salesperson and the Sales Head (both kinds), Finance (payment only; Lakshmi N added as a WhatsApp recipient), and the **store owner** if the retailer opted in (`alerts.owners`): their own store only, no internal names or move suggestions, sent as an approved **utility template** (business-initiated).
- **One message per person per day** at `alerts.at` (09:30). `alertEvents(k)` (k = days ahead), `alertTextFor(rec)`, `ownerTextFor(rid)`, `alertMessages(k, evs)`, `runAlerts(time)` in comms.js. Each event is logged in `S.alertLog` (`kind|serial|mark`) so it is **never sent twice**; quiet hours hold messages without logging (the next run sends them). Not opted in: not sent (v4.4; no email for these alerts). In-app notices to Finance (payments) and Sales Head (moves). Production: a pg_cron job at 09:30 with a unique (unit, kind, mark) audit row.
- **Alerts screen card** "Stock and payment alerts": rules (Admin; `OPS.saveAlertRules` validates 1-6 rising marks 1-365, move 1-365, team payment every 1-30, owner payment every 1-30, default terms 1-90, send time outside quiet hours), "Run today's alerts", today's exact messages (team / owner, per person; salespeople see only their own) and a **next 7 days forecast** (one row per retailer per day per kind: marks, model mix, amount, who gets it). Message log labels "Stock / payment alert" and "Owner alert". Cost estimate includes the alerts (7-day average).
- **v4.4 (Ashok, 29 Nov): WhatsApp only, send-only.** No email fallback for these alerts: anyone not opted in is skipped and the log says "Not sent: not opted in to WhatsApp". The app never reads or answers replies; replies reach the business WhatsApp number and are answered by hand (the owner note still says "Reply here or call <salesperson>"). The daily digest no longer ends with "Reply 1 for details" (it promised an automatic reply). The email fallback setting still applies to the digests only.
- Also fixed: the return confirmation said "₹X off the balance" for an unsold consignment cycle; nothing was owed, so it now says so.

## 13. Settings defaults (`S.settings`)

```
aging.amber 15 (slow-selling flag) · defaultHold 45 · cashCap 200000 · staleDays 7
auto {on: true, maxLate: 15}
cls {high: 12, low: 6, goodLate: 3, poorLate: 15}
wa {countdown: ["09:30","18:00"], eveningOnlyIfChanged: true, agingAt "09:30", weekly "Mon", quietFrom 21, quietTo 8,
    emailFallback: true, recipients: Ravi, Priya, Arjun, Imran (opted in), Kiran (not opted in → email)}
```
Constants:
- `MODES`: Porter, Rapido, Own vehicle, Transporter / courier, Retailer pickup.
- `BANKS`: HDFC Bank, ICICI Bank, SBI, Axis Bank, Canara Bank, Other.
- `GEARS`: With Gear / Without Gear. `MOTORS`: Single-Speed / Multi-Speed.

---

## 14. Sample data (seed.js; all fictional; deterministic)

- **Users:** u1 Meera Iyer (Admin), u2 Kiran Rao (Sales Head), u3 Ravi Kumar, u4 Priya S, u5 Arjun Reddy (Sales), u6 Suresh M (Assembly), u7 Imran K (Logistics), u8 Lakshmi N (Finance), u9 Anand P (Management). Default user is u1.
- **Models:**
  - E-City `EVC` ₹32,000 (was ₹30,000 until day −40): Matte Black, Grey, Red, Blue.
  - E-Trail `EVT` ₹41,000: Red, Black.
  - E-Cargo `EVK` ₹55,000: Green, Grey.
  - E-Fold `EVF` ₹36,000: White, Black.
  - E-Junior `EVJ` ₹22,000: Blue, Pink.
  - Each has its own allowed specs.
- **Retailers** (terms / holding period / limit):

  | Id | Retailer | City | Salesperson | Terms | Hold | Limit |
  |---|---|---|---|---|---|---|
  | r1 | Speedway Cycles | Bengaluru | Ravi | 3 | 45 | ₹12 L |
  | r2 | Green Wheels | Bengaluru | Ravi | 3 | 45 | ₹9 L |
  | r3 | Pedal Point | Chennai | Priya | 3 | 45 | ₹6 L |
  | r4 | Ride Hub | Hyderabad | Arjun | 10 | 30 | ₹7 L |
  | r5 | Cycle World | Bengaluru | Ravi | 3 | 45 | ₹5 L |
  | r6 | Urban Spokes | Chennai | Priya | 3 | 45 | ₹4 L |
  | r7 | Metro Bikes | Hyderabad | Arjun | 3 | 60 | ₹3 L |
  | r8 | Balaji Cycle Store | Bengaluru | Ravi | 3 | 45 | ₹4 L |

- **History:** profiles good (r1, r2, r4), mid (r3, r5, r6), slow (r7), poor (r8).
  - Orders `ORD-120…` were delivered over the last 70 days.
  - Each cycle sells after a profile-based delay; slow and poor stores keep 2 old cycles unsold past their holding period.
  - Payments follow profile delays (poor stores skip about half).
- **Today:**
  - Ready stock with bays.
  - Approved open orders `ORD-150`-`157`: ORD-152 Pedal Point E-City Blue has no Blue stock (other colours available); ORD-157 Metro Bikes is 1 day late.
  - Pending `ORD-158` (Cycle World, E-City Red ×3) and `ORD-159` (Urban Spokes, E-Cargo Green ×3).
  - ORD-154 Ride Hub was dispatched this morning (Porter `PTR-CRN551203`), waiting for handover.
  - A Metro Bikes cycle is in inspection (credit note `CN/26-27/041`).
  - A pending price change `CH-1`: E-Fold → ₹37,500 by Meera.
  - Inbox seeds.

---

## 15. Limits checked on every save (edge-tested)

| Area | Rule |
|---|---|
| Amounts | `^\d{1,9}(\.\d{1,2})?$` after removing commas |
| Quantities | whole 1-500; approval ≤ requested |
| Serials | 4-20 A-Z0-9 with a letter and a digit, model prefix, case-insensitive unique, max 500 per batch; BOM / CRLF / tabs / padding cleaned |
| Orders | date 0-90; active model / colour / spec; reject only while waiting; dead orders can't be edited or cancelled again |
| Dispatch | each cycle once, reserved for this order; invoice unique; cost 0-1,00,000; booking unique unless shared |
| Handover | 0 to −7 days, not before dispatch; > 3 days back needs a reason; 1-5 photos or a reason; can't confirm or fail twice |
| Sales | 0 to −30 days, not before handover; unsold at that store only; one store per entry; undo only before payment |
| Visits | 0 to −7 days; a seen cycle can't be marked sold |
| Receipts | value date 0 to −60; refs trimmed + uppercased, unique per mode; cash receipt numbers unique; cash < ₹2 L per retailer per day; TDS ≤ 10%, discount ≤ 20%; TDS-only allowed |
| Allocation | ≤ received, ≤ owed per line; splits settle to the paisa; reversal restores the balance and reopens orders; can't reverse twice |
| Write-off | ≤ ₹5,000 per line in total |
| Returns | unsold only; past the holding period → approval; credit note unique |
| Catalog | price ±30%, ₹5,000-₹3,00,000; one pending change per model; retiring a model doesn't block open orders |
| Retailers | name and GSTIN unique (normalised); terms 0-120; holding period 7-180; limit ≤ ₹50 L |
| Time | aging amber at exactly 15; due today isn't late; exactly at the holding period isn't past it |

---

## 16. Web-platform standards (Chrome "Modern Web Guidance")

Applied guides: `dialog`, `prevent-page-scroll-under-modal-dialog`, `persistent-toast-notifications`, `responsive-table`, `dark-mode`, `ime-safe-enter-submit`, `secure-external-subresources`, `js`.

- The legacy scan (`npx -y modern-web-guidance@latest legacy-scan <dir>`) found 27 findings before the changes and finds **0** now. Re-run it before shipping UI changes.
- **Dialogs and scrolling:**
  - native `<dialog>` + `showModal()`; no ARIA role overrides; no manual focus trap or Esc handler;
  - `dialog:modal` and `::backdrop` use `overscroll-behavior: contain` (the backdrop also `overflow: hidden`); never lock `html` / `body`.
- **Toasts:** one named `popover="manual"` region; `ariaNotify` or a live region; pause on focus; no toasts over an open modal; no action available only in a toast.
- **Tables:** focusable named regions; `@container` instead of `@media` for the stacked layout.
- **Theme:** `<meta name="color-scheme" content="light dark">` + `:root { color-scheme: light dark }`, following the system.
- **JavaScript:**
  - `toSorted` / `toReversed` / `findLast` on real arrays only (never on NodeList, Set or strings);
  - `Object.groupBy` (null-prototype result; read buckets with `Object.values`);
  - `replaceChildren()` instead of `innerHTML = ""`.
- **Security:** SRI + `crossorigin` + `referrerpolicy` on CDN scripts; `<meta name="referrer" content="strict-origin-when-cross-origin">`.

---

## 17. Production target (free plans; PRD v2.7 §25, REQ-ARC-01..10)

**Decision (Ashok, 29 Nov): start on the free plans; upgrade when the team grows or a trigger below is hit.** Scale: ~10 staff users, tens of retailers, under 60 cycles sold a month (< ~720 a year). The main risk is the free database plan (pauses when idle, no backups), not scale.

**Stack:**
- **Frontend = this prototype, made real (Ashok, 29 Nov: "frontend is gonna be exactly like the prototype"; PRD v2.7 §26, REQ-UX-10).** Keep the six CSS files unchanged and the HTML structure / class names from views.js and modals.js; replace only `S` + `OPS` with Supabase reads and database-function calls (same names, same error messages). Recommended: keep plain JS (no framework); React only if the markup is ported 1:1; never re-skin with Tailwind / Material. Prototype-only, don't build: the user switcher (real login), sample-data notes and demo steps in the guides, 'WhatsApp sending is simulated', whole-state backup / reset ('Run today's alerts' may stay as Admin 'Send now'). Acceptance: point formaudit / laws / v40 / v41 at the production build + screenshot comparison per screen × role at 1280 / 390, light / dark. Hosted on **Cloudflare Pages** (not Vercel Hobby: non-commercial only). Cloudflare also gives DNS, HTTPS, CDN, proxy and load balancing. **Cloudflare Access** in front (staff only).
- **Supabase, Mumbai region:** Postgres + Auth (one login per person) with **row-level security** enforcing §6 (roles, ownership, separation of duties, maker-checker). UI checks are convenience only. Not Render (free tier spins down after 15 min).
- **Database functions** (one call, one transaction per action) for reserve, dispatch, handover, sale, return, receipt + allocation, reversal. Row locks, a `version` column against overwrites, a request id per save against double clicks. Strong consistency: offline = refuse, never queue.
- **pg_cron:** 00:05 IST aging run; 09:30 alerts (§12a) write rows to an **`outbox`** table with a unique key (unit, kind, mark); an **Edge Function** sends them to the WhatsApp Cloud API and marks sent / failed. On 429 / 503: back off with growing waits, stop and alert Admin after 5 failures.
- **Storage:** Supabase Storage (1 GB free) for handover photos, compressed in the browser (≈300 KB; 150 KB doubles the life).
- **WhatsApp Cloud API:** not free, ≈ ₹0.115 per utility message (India). Digests, quiet hours. Stock and payment alerts are WhatsApp only and send-only (§12a). Limit: 250 different recipients a day for a new number, 1,000 after business verification.

**Extra free pieces the free plan needs (all must exist from week 1):**
- **Heartbeat:** a Cloudflare Worker cron (free plan: 5 cron triggers per account) writes a heartbeat row daily so the project does not pause (~7 days of low activity pauses it); it also checks each morning that the backup and the alert job ran, and WhatsApps Admin if not.
- **Backup:** GitHub Actions (private repo) runs `pg_dump` nightly at 01:00 IST, encrypts it, stores it off Supabase (Cloudflare R2 or Google Drive: open question), keeps 30 daily + 12 monthly. Monthly test restore into a scratch project.
- **Monitoring:** free uptime check (5 min), free error tracking, failed-send alerts, weekly usage line (DB MB, storage MB, egress GB, WhatsApp recipients/day).

**Data rules:** money as **integer paise** (was `numeric(12,2)` here; integers avoid rounding), ISO dates with IST stated, CSV UTF-8. One table per §7 collection; action tables append-only with audit (`activity`, `unit_events`, `stock_log`, `change_requests`, `store_visits`, `outbox`). **Indexes on every foreign key** (Postgres doesn't add them) + unit serial, unit status + order line, order retailer + status, receipt retailer, outbox key. Cache only the catalogue and retailer list (refresh via Realtime); **never cache stock or money**; `index.html` never cached, built files version-stamped. Secrets (WhatsApp token, service key) only server-side. Owner opt-in stored with a date (DPDP Act 2023). No bank account numbers stored.

**Not needed at this size:** microservices, sharding, partitioning, federation, read replicas, multi-region.

**Upgrade to Supabase Pro (~₹2,100/month) when any of these hits** (staff count alone is not a free-plan limit):
| Trigger | Act at |
|---|---|
| Photo storage (1 GB) | 70% (700 MB): compress / archive first |
| Database (500 MB) | 70% (350 MB) |
| Egress (5 GB/month) | 70% two months running |
| Pause or missed backup | twice in a quarter |
| Business-critical | a day offline would cost more than a month of Pro |
| Team size | past ~25 users or a second warehouse: review all triggers |
| WhatsApp recipients/day (250) | verify the business before 150/day |

Photo storage (handover photos only, 1-5 per delivery) is the first limit expected, but not soon: **sales are under 60 cycles a month (Ashok, 29 Nov)**, so deliveries are ≤ 60/month → 1 GB lasts > 2 years at 2 photos, > 4 at 1, ~11 months even at 5 per delivery (~300 KB each; 150 KB doubles it).

**Accounting:** Tally stays the book of record. The tool stores invoice and credit note numbers, not GST invoices or e-way bills (open question).

---

## 18. Tests (Playwright in Python, headless Chrome)

All suites live in `../tests/`. `harness.py` serves the three CDN libs from the exact npm package files (so the SRI hashes match) with a CORS header, and collects page errors.

| Suite | What it covers | Last result |
|---|---|---|
| `smoke.py` | every screen × every user renders without JS errors | 90 screens |
| `regress.py` + `regress.js` | the 22 QA bugs, panel consensus items, order form, one-row orders, filters, undo, sticky matching, maker-checker, allocation, statement, exports, backup | 60/60 |
| `edge.py` + `edge.js` | 148 boundary and odd-input cases incl. 36 for consignment (sales, visits, holding period, closure, exposure, statement, import) | 148/148 |
| `ui.py` | native modal (inert page), discard prompt, focus return, dialog labelled, thumbnails are buttons, PDFs, reset needs RESET, 390 px, 44 px targets | 11/11 |
| `edgeui.py` | 320 px with 80-character names, empty data, double-click save, 6 photos | pass |
| `whatif.py` + `whatif.js` | 25 role scenarios (ownership, limits, separation of duties, hidden screens) | pass |
| `roles.py` | screen × role sweep of visible actions and data | reference |
| `flows.py` | click-through: record sale by scan, store visit, matrix, columns | pass |
| `filt.py` | every Demand filter, focus, counts, 390 px | pass |
| `friction.py` / `friction2.py` | 10 timed tasks with a keystroke-level model; before / after (~204 s → ~186 s, 0 first-try failures). v3.7 locators | reference |
| `friction3.py` | the same 10 tasks with v3.8 locators (inbox buckets); identical to v3.7 because these tasks don't use the new features | reference |
| `formaudit.py` | every form control on every screen + 30 dialogs (incl. order-menu sub-dialogs) at desktop 1280, narrow mouse 700, touch phone 390 (`is_mobile`), dark: label placement / gap / alignment, unlabelled fields, overlap, equal heights per row, text size, overflow, styled file pickers, wrapped / uneven buttons, dialog or page scrolling sideways | 0 findings |
| `v48.py` | 11 checks: premium pass (Today two-column grid at 1280/1440/1920, tile labels, card shadow, nav tint, tabular figures, 52px title bar, row hover, phone padding) | 11/11 |
| `v47.py` | 16 checks: no glyph icons, no grey text on coloured callouts, no one-sided bars, tabular numbers, themed selection / caret / scrollbars / checkboxes, drawn plus / more / trend / chevron icons, sheet / popover / page motion ≤250 ms | 16/16 |
| `v46.py` | 22 checks: taste rules over 11 screens × 7 roles (13px floor, sentence case, no '!', no vague buttons, no box-in-box, heading order, h1 first, no violet, ≤1 filled button, tabindex, meta description, no-overshoot eases, no infinite loops), button hover / press, focus ring, field errors under fields, one filled button per dialog, rose --alt | 22/22 |
| `v45.py` | 45 checks: no guide / sample / prototype / simulated text on 11 screens × 7 roles, no switcher, no backup / restore / reset, Send-now labels, date line, title; account button; profile for all 9 people; own WhatsApp rules; sign-out → separate sign-in page, no sign-up, nothing reachable signed out, typed addresses; refusals (not listed, non-Gmail, turned off); sign in by Gmail ignoring case; Admin adds / changes Gmail; sign out everywhere asks first; phone layout | 45/45 |
| `v43.py` | 29 checks (v4.4: WhatsApp-only skip, no auto-reply promise): defaults (15/30/45, move 30, team daily, owners every 3, terms 3), one message lists all pending payments, exact-day maths, no alerts for paid / unsold, FIFO move target at another retailer and capped by need, who gets what (own stores, Finance payments only, owner own store with no internal details), one message per person, sent once, opt-in / email / template, quiet hours, rule validation and Admin-only, move flow to reservation, approval past holding period, screens per role | 32/32 |
| `v41.py` | 17 checks for v4.1: View Transition per navigation with forward / back, focus to the new title, none under Reduce Motion, quick double navigation without errors, spring curve on dialogs, dialog / search / toast exit animations, toast removal immediate under Reduce Motion, collapsing title + glass bar, glass sidebar, Reduce Transparency, Increase Contrast, forced colours, text-scale opt-in + 200% text, tab bar minimise / restore with 44 px | 17/17 |
| `v40.py` | `v39.py` + 11 more for v4.0: close-then-open dialog race, no web fonts, viewport-fit, system font, sidebar icons, dark-mode AA on 7 screens, phone tab bar per role (4 + More = all screens), More sheet opens / closes on navigation / marks More, tab bar at the bottom with 44 px targets, dialogs as bottom sheets | 72/72 |
| `v39.py` | `v38.py` + 14 more: Modern Web Guidance (landmarks, ARIA naming on 21 screens, popover anchoring / top layer / light dismiss, debounced announce, Back after jump, copy bubble + clipboard) and law fixes (no table overflow, one primary on Today, folded serials, neutral destructive buttons) | 61/61 |
| `laws.py` | measurements for the 10 UX laws over every screen × user, 9 forms, render / dialog / search timings and a ~5× stock scale run; `PROTO=<build> python3 laws.py out.json`. Results kept in `laws_v38.json` and `laws_v39.json` | reference |
| `v38.py` | 47 checks for the v3.8 upgrades (search incl. role filtering and keys, buckets for every user, transport memory, next-step bar, ownership, pills, last change, sale preview, offline, 390 px) + 4 journeys timed on v3.7 vs v3.8 | 47/47 |
| `funnel.py` | order-to-cash funnel from data | reference |

Run, from `tests/`: `python3 smoke.py && python3 regress.py && python3 edge.py && python3 ui.py && python3 edgeui.py && python3 whatif.py && python3 flows.py && python3 filt.py && python3 v40.py && python3 v41.py && python3 v43.py && python3 v45.py && python3 v46.py && python3 v47.py && python3 v48.py && python3 formaudit.py`. `harness.page_for(p, width, **ctx)` accepts context options such as `is_mobile=True, has_touch=True`. `harness.py` loads `$PROTO` (default `/home/claude/proto3/index.html`); `v38.py` sets it to compare builds.

---

## 18a. The real app (Phase 1 onward)

- **Database:** `supabase/migrations/*.sql` (tables in `public`, helpers in `app`; row-level security; every change through a `security definer` function that starts with `app.guard('<perm>')` and fails with the prototype's sentence). Rules for new migrations: `db/README.md`. Tests: `db/test/test_phase1.py` (92, real Postgres).
- **App:** `python3 prototype/build.py --live` → `app/dist/index.html` (+ `prototype.html` beside it). Same screens and CSS; `app/src/live.js` replaces seed data and OPS with Supabase (load() maps tables to the `S` shape; each OPS = one RPC, then load()). `core.js` BASE becomes today (IST) in the live build. Actions not connected yet return a "not connected yet" sentence; they must never change only the browser's copy. `ok()` in modals.js accepts a Promise.
- **Environments:** staging `pkluzbafskzkkbefapyg`, production `bsjjvmqhvkwhuvzmxbjd` (Mumbai). live.js picks production only on the hosts in `LIVE.prodHosts`. Publishable keys go in `LIVE.envs` (public by design); never the service key.
- **CI:** `.github/workflows/database.yml` (tests; migrations to staging from main / phase-* branches, production by hand with approval), `backup.yml` (nightly encrypted dump to R2, monthly test restore), `heartbeat.yml` (Cloudflare Worker in `workers/heartbeat`).
- **End-to-end test:** `tests/live1.py` runs the real app against local Postgres through `tests/live_server.py` (a small stand-in for Supabase's REST API); 30 checks. `tests/run_all.sh` runs it and the database tests after the prototype suites.
- Fixed while wiring: `parseIntIn` accepted only 6 digits, so a credit limit of ₹10 L or more was refused in the retailer form (now 9 digits; ranges still checked).

## 19. Known gaps, open questions, out of scope

**Open questions for Ashok** (PRD v2.7 §27):
- Confirm defaults D2-D6 (D1 is confirmed).
- Sale date from a store visit uses the visit date (the payment clock may start late). Acceptable, or use the midpoint since the last visit?
- Should repeated holding-period breaches affect class or auto-approval?
- Should Sales be able to raise a return request that Logistics completes?
- Should Sales record field cheques as "collected, not deposited" for Finance to confirm?
- Ordering for a colleague's retailer: allowed with a notice. Block it instead?
- Filter the Delivery screen to own retailers for Sales?
- WhatsApp to retailers themselves (opt-in)?
- Who pays for return pickups?
- Exact serial format per model?
- E-way bill / IRN numbers above ₹50,000, or does Tally hold them?
- Freight recovery (add-on A3)?
- Are the auto-approve thresholds right?
- (v2.6) Store-card "WhatsApp owner" opens the salesperson's own WhatsApp: acceptable, or business number only?
- (v2.6) Add bulk Record sale and bulk "pass" for unsold returns?
- (v2.6) Is an offline warning enough, or is an offline queue needed for scans and handover photos?
- (v2.6) Run a short user test (one person per role) and a screen-reader check before build?
- (v2.7) Which Admin gets the backup / heartbeat / failed-send alarms, and who is backup?
- (v2.7) Nightly backup to Cloudflare R2 or the company Google Drive?
- (v2.7) Should a move need the receiving retailer's confirmation first?

**Add-ons not in the core** (PRD §13):
- A1 retailer classes (built as coaching labels);
- A3 recovery charges;
- monthly report;
- consignment limit blocking dispatch.

**Known gaps:**
- Assembly picks the model even though the serial prefix identifies it (candidate: auto-fill).
- Dispatch needs one scan per cycle (kept on purpose).
- The holding-period breach is display-only by decision.
- Real WhatsApp sending and row-level security can't be tested in the prototype.

**Won't / removed:** Stock count screen (removed in v2.5); dark-mode toggle (follow the system instead).

---

## 20. Version history

- **PRD v1.0-v1.5, prototype v0.5:** first CRUD dashboard, A/B/C classes, transport and who paid, monthly report.
- **PRD v2.0 / v2.1:** rebuilt from the requirements workbook (old features kept as add-ons); 6 items moved to core (receipts, returns, pricing…).
- **Prototype v3 / PRD v2.2:** six-person review panel (QA, psychology, UI/UX, product, finance, operations), about 90 issues, all fixed; decisions D1-D6 as defaults; full rebuild of the data model.
- **v3.2 / PRD v2.3:** role testing → role-scoped screens, ownership, separation of duties; edge testing → 17 rules moved into OPS.
- **v3.4 / PRD v2.4:** **consignment** confirmed; holding periods; Record sale; Store visit; Stock at stores; units by model.
- **v3.5-v3.6 / PRD v2.5:** Stock count removed; order matching view; one row per order with colour chips; colour grid in the order form; Demand filters.
- **v3.6:** funnel + friction testing → dashboard deep links, pipeline card, typed-quantity save, upfront approval note, Porter / NEFT / last bank defaults, Take back a cycle.
- **v3.7:** Modern Web Guidance → native dialog, top-layer toasts, table regions + container queries, color-scheme, IME-safe scanning, SRI, modern JS.
- **v3.8:** external upgrade list scored; 8 parts adopted: global search, Today with inbox buckets, transport remembered per retailer, next steps past the holding period, main state + detail / four tones, last change on records (+ seeded history), sale due-date preview, offline banner; order actions no longer overflow. Measured: open a serial 7 → 5 s; find a delivery by invoice 32 → 6 s; start a visit to an over-held store 6 → 4 s; transport fields for an Own-vehicle retailer 8 → 0 s. PRD updated to v2.6 on 29 Nov (see below).
- **v3.9:** standards pass. Modern Web Guidance re-check of the v3.8 features (search in `<search>` + anchored `popover`, Ctrl/⌘K, debounced announce, Invoker-command copy button, no labelled sections, ARIA naming, `Object.groupBy`) and a measured 10-UX-law audit (targets, choices, red usage, proximity, type scale, timings). Scores (v3.8 → v3.9): Fitts 5 → 9, Hick 6 → 8, Jakob 9 → 9, Miller 7 → 8, Doherty 10 → 10, Von Restorff 6 → 9, Tesler 8 → 8, Peak-end 7 → 8.5, Aesthetic-usability 7 → 8.5, Proximity 7 → 9.
- **v4.0:** Apple design system (HIG) in `apple.css`: system font, increased-contrast system colours via `light-dark()`, translucent sidebar with icons, large titles, inset grouped cards, list-style tables, filled / tinted buttons, capsule filters, sheet dialogs, iOS tab bar + More sheet on phones, bottom-sheet dialogs. Fixed the dialog close/open race. All suites pass (v40.py 72/72); 0 contrast failures in light and dark; 0 small targets.
- **v4.1:** Liquid Glass (floating glass sidebar and phone tab bar that minimises on scroll, glass toolbar controls, title bar), View Transitions between screens, spring easing, entry and exit animations for dialogs / popovers / toasts, collapsing large title, Reduce Transparency, Increase Contrast, forced colours, text scaling (rem + text-scale meta). Glass opacity solved for AA over any content. All suites pass (v41.py 17/17, v40.py 72/72); 0 contrast failures, 0 small targets; legacy scan 0.
- **v4.2:** one form system after a form audit (labels above fields, 16 px groups, styled file picker and swatch, aligned checkboxes, red destructive dialog actions, dialog tables in scroll regions, touch-only large field text, fixed Handover-failed labels). formaudit.py 0 findings at 4 settings; all suites pass; friction3.py now waits for screen transitions.
- **v4.3:** stock and payment alerts: holding at 15 / 30 / 45 days, moves to the first-in-line retailer from 30 days, payment on the due date and every 7 days, 7-day default terms for new retailers, team + opted-in owners, one WhatsApp per person per day, sent once, 7-day forecast. v43.py 28/28; all suites pass; formaudit 0; legacy scan 0.
- **PRD v2.6** (`/home/claude/PRD_EV_Cycle_Distribution_Dashboard_v2.6.pdf`, built by `make_v26.py` → `prd_v26.py` + `prd26_head.py`, 30 pages): 10 new requirements REQ-GLB-04 (search), DASH-02 (Today buckets), DEL-10 (transport memory), CON-07 (next steps past holding period), CON-08 (sale due preview), UX-03 (status labels), UX-04 (last change), UX-05 (offline), WEB-02, UX-06 (10 laws); rejected ideas added to non-goals; new section 24 (upgrade review, web standards, UX-law scores); 4 new open questions; Open questions → section 25, traceability → section 26; Dashboard renamed Today in the role matrix and edge cases.
- **PRD v2.7** (`/home/claude/PRD_EV_Cycle_Distribution_Dashboard_v2.7.pdf`, built by `make_v27.py` → `prd_v27.py` + `prd27_head.py`, 44 pages): new section 25 "Production architecture on the free plans" (REQ-ARC-01..10, not-needed list, upgrade triggers); REQ-ALR-01..04 (alerts, WhatsApp only, send-only) and LOG-09; REQ-UX-07..09 (Apple design system, Liquid Glass + motion + accessibility settings, form system); REQ-UX-06 radius wording fixed (a radius set, not one radius); retailers don't use the tool (audience + non-goal); free-plan decision in the cost constraint; new §26 'Design specification: the prototype is the design' (REQ-UX-10: production frontend must match prototype v4.4; screen × role list, colour tokens light / dark, type / radii / spacing / glass / motion, components, 11 screenshots from `tests/prdshots.py` in `/home/claude/prdshots/`, prototype-only list, acceptance tests); tech-stack frontend row = prototype code, no Tailwind; 3 new open questions; Open questions → §27, traceability → §28 (44 pages). Prototype labels now say PRD v2.7.
- **v4.5:** prototype-only parts removed from the app (guides, user switcher, sample notes, version lines, whole-state backup / restore / reset, Try at 23:00, 'simulated'); separate Google sign-in page with no sign-up (Admin adds Gmail), stay signed in, profile page with own WhatsApp, sign out on all devices. v45.py 45/45; all suites pass; formaudit 0; laws 0 / 0; legacy scan 0. PRD v2.7 gains REQ-ACC-01..04, Sign-in / Profile in the screen list, new screenshots, and "Removed from the app" + "Still prototype-only" lists (46 pages).
- **v4.6:** taste pass (taste-skill's app-relevant rules; see 10g). v46.py 22/22, all suites pass. PRD v2.7 design spec updated (13px floor, eases, buttons, --alt rose, taste-pass list).
- **v4.7:** Impeccable audit + polish (Operate mode; see 10h). v47.py 16/16, all suites pass. PRD v2.7 design spec updated.
- **v4.9 (13 Dec):** payment terms 3 days after the sale for every retailer (per-retailer exceptions allowed); team payment alerts every day from the due date until paid, one message per person with all pending; owners every 3 days; reply forwarding decided for production (wacrm not adopted). v43 32/32, all suites pass.
- **v4.8:** redesign declined (Keep Apple); premium pass inside the Apple world + Today layout bug fixed (see 10i). v48 11/11, all suites pass.
