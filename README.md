# E-Cycle Distribution Desk

eSthira Mobility's internal tool for e-cycle stock, deliveries, stock held at retailers (consignment) and payments. Built by Ashok and Claude. Go-live target: **15 Feb 2027**.

| Where | What |
|---|---|
| `PROGRESS.md` | What's done, what's next, who owns it. **Start here.** |
| `CLAUDE.md` | Every rule and decision the build follows (read by Claude at the start of each session). |
| `docs/PRD_v2.7.pdf` | The requirements. Section 25: production architecture. Section 26: the design (the prototype is the design). |
| `docs/SETUP.md` | Ashok's account-setup checklist (Phase 0). |
| `docs/DECISIONS.md` | Open and settled decisions. |
| `docs/whatsapp-templates.md` | WhatsApp template drafts for Meta. |
| `prototype/` | Prototype v4.8: `src/` (CSS, JS, page shell), `build.py`, `dist/index.html` (open in Chrome). |
| `tests/` | ~475 automated checks (Playwright). `tests/run_all.sh`. |
| `data-templates/` | CSV templates for the go-live data. |

Stack (all free tiers): Cloudflare Pages + Access, Supabase (Mumbai), WhatsApp Cloud API, GitHub Actions. No secrets in this repo, ever.

## Build the prototype
```
python3 prototype/build.py      # writes prototype/dist/index.html
```

## Run the tests
```
pip install playwright && python3 -m playwright install chromium
tests/run_all.sh
```
