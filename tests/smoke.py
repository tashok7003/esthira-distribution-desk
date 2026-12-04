import os
HERE = os.path.dirname(os.path.abspath(__file__))
import asyncio, sys
sys.path.insert(0,HERE)
from harness import *
async def main():
  async with async_playwright() as p:
    b,pg,errs=await page_for(p)
    users=await pg.evaluate("S.users.map(u=>u.id)")
    pages=await pg.evaluate("PAGES.map(p=>p[0])")
    for u in users:
      await pg.evaluate(f"S.me='{u}'")
      for r in pages:
        await pg.evaluate(f"location.hash='#{r}'"); await pg.wait_for_timeout(30)
        if errs: print(u,r,errs[:3]); errs.clear()
    print("rendered", len(users)*len(pages), "screens")
    await b.close()
asyncio.run(main())
