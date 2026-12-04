import os
HERE = os.path.dirname(os.path.abspath(__file__))
import asyncio, sys
sys.path.insert(0,HERE)
from harness import *
async def main():
  async with async_playwright() as p:
    b,pg,errs=await page_for(p)
    res=await pg.evaluate(open(os.path.join(HERE, "regress.js")).read())
    bad=[r for r in res if not r[1]]
    for r in res: print(("PASS " if r[1] else "FAIL ")+r[0]+("" if r[1] else "  :: "+r[2][:200]))
    print(f"{len(res)-len(bad)}/{len(res)} passed; js errors: {errs[:5]}")
    await b.close()
asyncio.run(main())
