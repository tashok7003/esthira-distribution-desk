# Data templates for go-live

Fill one CSV per file. Keep the header row exactly as it is; delete the sample rows. Save as **CSV UTF-8** (Excel: *File → Save As → CSV UTF-8*). Dates are `YYYY-MM-DD`. Money is whole rupees, no commas or ₹.

| File | What goes in it | Due |
|---|---|---|
| `team.csv` | Everyone who will use the app. `role` is one of `admin`, `saleshead`, `sales`, `assembly`, `logistics`, `finance`, `viewer`. `gmail` must be a Gmail address (it's how they sign in). | **11 Dec** |
| `catalog.csv` | One row per model + colour + spec that can be built. `serial_prefix` is the 3 letters every serial of that model starts with. | **11 Dec** |
| `retailers.csv` | Every active retailer. `whatsapp` is the **owner's** number. `sales_owner` must match a name in `team.csv`. `terms_days`: payment days after a sale (default 3; fill in only the retailers that get different terms). `holding_days`: default 45. `owner_opt_in`: `yes` only if the owner agreed to WhatsApp messages. | 20 Jan |
| `ready-stock.csv` | Every finished cycle in the warehouse that isn't promised to anyone. | 20 Jan |
| `stock-at-stores.csv` | Every cycle sitting in a store. Leave `sold_date` empty if unsold. `paid_so_far` is what the store has paid for **that cycle**. Take this from a store-by-store check, not memory. | 20 Jan |
| `open-orders.csv` | Orders already agreed but not yet delivered. One row per order line. | 20 Jan |

The import checks every row and lists what's wrong (unknown model, bad GSTIN, serial already used, …). Nothing is loaded until every row passes.
