# Decisions

Where there's a default, Claude builds with it unless Ashok answers otherwise by the date. Record each answer here with the date.

| Needed by | Decision | Default if no answer | Answer |
|---|---|---|---|
| 4 Dec | Gmail only, or also a company Google address (e.g. `name@esthira.in`)? | Gmail only | |
| 4 Dec | Who gets the backup, heartbeat and failed-send alarms, and who is the backup person? | Ashok, then the Sales Head | |
| 4 Dec | Nightly backup to Cloudflare R2 or the company Google Drive? | Cloudflare R2 | |
| 4 Dec | Confirm decisions D2-D6 in the PRD | As written in the PRD | |
| 4 Dec | Repo under Ashok's GitHub account or a company GitHub organisation? | Ashok's account now; transfer to a company org before go-live | |
| 11 Dec | Exact serial format per model | 3-letter prefix + letters and digits, as in the prototype | |
| 11 Dec | Auto-approval thresholds (days late, credit limit) | As in the prototype | |
| 18 Dec | Who pays for return pickups? | Shown as "who paid" on each return, no recovery | |
| 28 Dec | Sale date from a store visit: the visit date, or halfway since the last visit? | The visit date | |
| 28 Dec | E-way bill / IRN numbers on deliveries over Rs 50,000, or does Tally hold them? | Tally holds them | |
| 4 Jan | WhatsApp template wording (`docs/whatsapp-templates.md`) | Claude's drafts | |
| 4 Jan | Does moving a cycle to another retailer need that retailer's confirmation first? | No, Sales Head approval is enough | |
| 20 Jan | Training plan and the go-live date with management | 15 Feb | |

## Already decided

| Date | Decision |
|---|---|
| 29 Nov | Consignment model; holding period per retailer (default 45 days); sales recorded when the store tells us and on store visits |
| 29 Nov | Payment terms default 7 days for new retailers, editable per retailer; existing retailers keep their terms |
| 29 Nov | Alerts at 15 / 30 / 45 days unsold; move suggestions from 30 days; payment alerts on the due date then every 7 days; one message per person per day; WhatsApp only, send-only |
| 29 Nov | Retailers do not use the tool; owners only receive WhatsApp alerts if opted in |
| 29 Nov | Free plans to start; upgrade on the measured triggers in PRD section 25 |
| 29 Nov | Separate sign-in page, Google sign-in, no registration (Admin adds Gmail), stay signed in, profile page |
| 29 Nov | The production frontend is the prototype, made real (PRD section 26) |
| 2 Dec | Keep the Apple look (redesign declined); taste, Impeccable and premium passes applied (prototype v4.8) |
