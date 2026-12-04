import os
HERE = os.path.dirname(os.path.abspath(__file__))
import asyncio, sys, os
from playwright.async_api import async_playwright
LIBS={"xlsx":"/tmp/sri/xlsx-0.18.5/package/dist/xlsx.full.min.js","jspdf.umd":"/tmp/sri/jspdf-2.5.1/package/dist/jspdf.umd.min.js","autotable":"/tmp/sri/jspdf-autotable-3.8.2/package/dist/jspdf.plugin.autotable.min.js"}  # exact published files, so the SRI hashes match
async def page_for(p, width=1280, **ctx):   # ctx: e.g. is_mobile=True, has_touch=True for a touch phone
    b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    pg=await b.new_page(viewport={"width":width,"height":900}, **ctx)
    errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    pg.on("console",lambda m: errs.append("console: "+m.text) if m.type=="error" and "fonts" not in m.text and "ERR_" not in m.text else None)
    async def route(r):
        u=r.request.url
        for k,f in LIBS.items():
            if k in u: return await r.fulfill(path=f, content_type="application/javascript", headers={"Access-Control-Allow-Origin":"*"})
        if "fonts" in u: return await r.fulfill(body="", content_type="text/css")
        await r.continue_()
    await pg.route("**/*",route)
    import os; await pg.goto("file://" + os.environ.get("PROTO", os.path.join(HERE, "..", "prototype", "dist", "index.html")))
    return b,pg,errs
