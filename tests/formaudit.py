import os
HERE = os.path.dirname(os.path.abspath(__file__))
"""Form-control audit: every dialog + every on-page form, at desktop, a narrow mouse window and a touch phone, light + dark.
Checks per field: label placement (above for text fields; beside for checkboxes/radios), label-to-field gap, overlap,
equal heights in a row, text size, overflow of its card/dialog, styled file pickers and selects; per button row: equal heights, no wrapped labels."""
import asyncio, sys, json, collections
sys.path.insert(0, HERE)
from harness import *
OPENERS = ["mapping","newOrder","approveModal","altModal","unit","inspectModal","addUnits","dispatchModal","handoverModal","failModal","swapModal","voidModal",
           "receiptModal","writeoffModal","reverseModal","saleModal","visitModal","retPick","returnModal","recipientModal","retailerModal","modelModal","priceModal",
           "colourModal","specModal","userModal","signInStart","signOutAll","orderMenu"]
SCREENS = ["demand","inventory","delivery","payments","aging","alerts","retailers","catalog","admin","profile"]
AUDIT = r"""
(root) => {
  root = root ? document.querySelector(root) : document.getElementById('view');
  const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && !e.closest('[hidden],details:not([open]) > :not(summary)'); };
  const out = [], name = e => (e.labels && e.labels[0] ? e.labels[0].textContent.trim() : (e.getAttribute('aria-label') || e.id || e.name || e.type)).slice(0, 34);
  const fields = [...root.querySelectorAll('input:not([type=hidden]), select, textarea')].filter(vis);
  for (const f of fields) {
    const r = f.getBoundingClientRect(), cs = getComputedStyle(f), t = f.type;
    const box = f.closest('.card, dialog, .dfilters, .fsel') || root, br = box.getBoundingClientRect();
    if (r.right > br.right + 1 || r.left < br.left - 1) out.push(['overflow', name(f), Math.round(r.right - br.right)]);
    if (t === 'checkbox' || t === 'radio') {
      const l = f.closest('label') || (f.labels && f.labels[0]); if (!l) { if (!f.getAttribute('aria-label') && !f.getAttribute('aria-labelledby')) out.push(['no-label', name(f)]); continue; }
      continue; }
    const fs = parseFloat(cs.fontSize); if (fs < 13 && !f.classList.contains('qty')) out.push(['small-text', name(f), fs]);
    if (t === 'file') { const b = getComputedStyle(f, '::file-selector-button'); if (b.borderTopStyle !== 'none' && b.backgroundColor.startsWith('rgb(239') ) out.push(['file-unstyled', name(f)]);
      if (!f.closest('label.btn') && getComputedStyle(f, '::file-selector-button').borderRadius === '0px') out.push(['file-unstyled', name(f)]); }
    const l = f.labels && f.labels[0];
    if (!l) { if (!f.getAttribute('aria-label') && !f.getAttribute('aria-labelledby')) out.push(['no-label', name(f)]); continue; }
    const lr = l.getBoundingClientRect(); if (lr.width <= 2 || lr.height <= 2 || getComputedStyle(l).clipPath.includes('inset')) continue;   // visually hidden label (search boxes)
    if (l.contains(f)) continue;
    const above = lr.bottom <= r.top + 1, beside = lr.right <= r.left + 1 && Math.abs((lr.top + lr.bottom) / 2 - (r.top + r.bottom) / 2) < r.height;
    if (!above) out.push([beside ? 'label-beside' : 'label-misplaced', name(f), Math.round(lr.right - r.left)]);
    else { const gap = r.top - lr.bottom; if (gap < 2 || gap > 10) out.push(['label-gap', name(f), Math.round(gap)]);
      if (Math.abs(lr.left - r.left) > 2) out.push(['label-not-aligned', name(f), Math.round(lr.left - r.left)]); }
  }
  // equal heights for single-line controls on the same row
  const rows = {}; fields.filter(f => !['checkbox','radio'].includes(f.type) && f.tagName !== 'TEXTAREA').forEach(f => { const r = f.getBoundingClientRect(); const k = Math.round(r.top / 6); (rows[k] = rows[k] || []).push(Math.round(r.height)); });
  Object.values(rows).forEach(h => { if (Math.max(...h) - Math.min(...h) > 2) out.push(['row-heights', h.join('/')]); });
  // buttons: no wrapped labels, equal height within an actions row
  [...root.querySelectorAll('.btn')].filter(vis).forEach(b => { const lh = parseFloat(getComputedStyle(b).lineHeight) || 18; if (b.getBoundingClientRect().height > Math.max(48, lh * 2.2) && b.textContent.trim().length < 40) out.push(['btn-wrapped', b.textContent.trim().slice(0, 24), Math.round(b.getBoundingClientRect().height)]); });
  [...root.querySelectorAll('.actions, .foot')].filter(vis).forEach(a => { const hs = [...a.querySelectorAll(':scope > .btn, :scope > a.btn, :scope > button')].filter(vis).map(b => Math.round(b.getBoundingClientRect().height)); if (hs.length > 1 && Math.max(...hs) - Math.min(...hs) > 2) out.push(['btn-heights', hs.join('/')]); });
  if (root.id === 'modal' && root.scrollWidth > root.clientWidth + 1) out.push(['dialog-scrolls-sideways', root.scrollWidth - root.clientWidth]);
  if (root.id === 'view' && document.documentElement.scrollWidth > innerWidth + 1) out.push(['page-scrolls-sideways', document.documentElement.scrollWidth - innerWidth]);
  return out;
}
"""
async def run(p, label, width, dark=False, **ctx):
  b, pg, errs = await page_for(p, width, **ctx)
  if dark: await pg.emulate_media(color_scheme="dark")
  found = collections.defaultdict(list)
  for u in ["u1", "u3", "u7", "u8"]:
    for page in SCREENS:
      ok = await pg.evaluate(f"(S.me='{u}', canSee('{page}'))")
      if not ok: continue
      await pg.evaluate(f"closeModal(); S.me='{u}'; history.replaceState(null,'','#{page}'); render(); document.querySelectorAll('.guide').forEach(g=>g.open=false)")
      for x in await pg.evaluate(f"({AUDIT})(null)"): found[f"screen {page}"].append(tuple(x))
  seen = set()
  for u in ["u1", "u3", "u7"]:
    for page in SCREENS + ["dashboard"]:
      for act in OPENERS:
        if act in seen: continue
        await pg.evaluate(f"closeModal(); S.me='{u}'; history.replaceState(null,'','#{page}'); render()"); await pg.wait_for_timeout(30)
        loc = pg.locator(f"#view [data-action='{act}']").first
        if not await loc.count() or not await loc.is_visible(): continue
        try:
          await loc.scroll_into_view_if_needed(); await loc.click(timeout=3000); await pg.wait_for_timeout(550)
        except Exception as e: continue
        if not await pg.evaluate("document.getElementById('modal').open"): continue
        seen.add(act); title = await pg.evaluate("(document.getElementById('mt')||{}).textContent")
        for x in await pg.evaluate(f"({AUDIT})('#modal')"): found[f"dialog {act} ({title[:28]})"].append(tuple(x))
        if act == "orderMenu":   # the menu's own items open further dialogs
          for sub in await pg.evaluate("[...document.querySelectorAll('#modal [data-action]')].map(b=>b.dataset.action).filter(a=>!['close','forceClose','keepEditing'].includes(a))"):
            await pg.evaluate("closeModal()"); await pg.wait_for_timeout(250); await loc.click(); await pg.wait_for_timeout(500)
            s = pg.locator(f"#modal [data-action='{sub}']").first
            if not await s.count(): continue
            try: await s.click(timeout=2000); await pg.wait_for_timeout(550)
            except Exception: continue
            if await pg.evaluate("document.getElementById('modal').open"):
              t2 = await pg.evaluate("(document.getElementById('mt')||{}).textContent")
              for x in await pg.evaluate(f"({AUDIT})('#modal')"): found[f"dialog {sub} ({t2[:28]})"].append(tuple(x))
              seen.add(sub)
  await b.close()
  return label, {k: sorted(set(v)) for k, v in found.items()}, sorted(seen), errs

async def main():
  async with async_playwright() as p:
    allr = {}
    for args in [("desktop 1280", 1280), ("narrow mouse 700", 700), ("touch phone 390", 390, False, {"is_mobile": True, "has_touch": True}), ("desktop dark", 1280, True)]:
      label, width = args[0], args[1]; dark = args[2] if len(args) > 2 else False; ctx = args[3] if len(args) > 3 else {}
      l, f, seen, errs = await run(p, label, width, dark, **ctx); allr[l] = f
      n = sum(len(v) for v in f.values()); print(f"== {l}: {n} findings, {len(seen)} dialogs opened, errors {errs[:2]}")
      for k, v in f.items():
        if v: print("  ", k, v[:6])
    json.dump(allr, open(os.path.join(HERE, "formaudit_out.json"), "w"), indent=1)
asyncio.run(main())
