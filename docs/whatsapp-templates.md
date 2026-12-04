# WhatsApp message templates (drafts for Ashok to approve; submit to Meta by 4 Jan)

Messages the business starts must use templates Meta has approved. All of ours are **Utility** templates (about orders and accounts, no promotion). Variables are `{{1}}`, `{{2}}`, … in Meta's format. Keep the wording plain: Meta rejects templates that look like marketing.

Internal messages to our own team also go out as templates when they start a conversation (no reply from that person in the last 24 hours), which is the normal case for a morning digest.

## 1. `daily_digest` — team, every morning (Utility)

> Good morning {{1}}. Your work for {{2}}:
> {{3}}
> Open the Distribution Desk for details.

- `{{1}}` first name · `{{2}}` date, e.g. "Tue 24 Nov" · `{{3}}` the lines (deliveries due, approvals, payments to chase), up to ~900 characters.
- If one variable carries many lines, Meta may ask for fixed text around it; fallback is `{{3}}` = a short count line ("3 deliveries due, 2 approvals, 1 payment to chase").

## 2. `stock_payment_alert` — team, 09:30 when there's something (Utility)

> Stock and payment alerts for {{1}}, {{2}}:
> {{3}}

- `{{1}}` first name · `{{2}}` date · `{{3}}` lines such as "Cycle World is holding E-City Grey ×2 for 30 days. Can move: Urban Spokes needs 2 (ORD-153)." and "Balaji Cycle Store: ₹36,000 for E-City Red ×1 is 7 days overdue."

## 3. `owner_stock_payment` — store owner, opted in only (Utility)

> Hello {{1}}, an update from eSthira Mobility for {{2}}:
> {{3}}
> For any questions, reply here or call {{4}}.

- `{{1}}` owner's name · `{{2}}` store name · `{{3}}` e.g. "E-City Grey ×2 have been with you for 30 days." / "Payment of ₹36,000 for 1 sold cycle was due on 24 Nov." · `{{4}}` the salesperson's name and number.
- No internal names other than their salesperson, no move suggestions (PRD REQ-ALR-04).
- Replies arrive at the business number and are answered by a person; the app does not read them.

## 4. `weekly_store_report` — Sales Head and salespeople, Monday (Utility)

> Weekly store report for {{1}}:
> {{2}}

## Rules we follow
- One message per person per day; quiet hours respected; each event sent once (PRD REQ-ALR-04, REQ-ARC-06).
- Only people who agreed get messages; consent is stored with its date (DPDP Act 2023).
- Language: English for now. Tamil, Kannada or Telugu versions can be added as separate template languages later.
