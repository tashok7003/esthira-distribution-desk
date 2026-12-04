import os
HERE = os.path.dirname(os.path.abspath(__file__))
import asyncio, sys
sys.path.insert(0,HERE)
from harness import *
async def main():
  async with async_playwright() as p:
    b,pg,errs=await page_for(p)
    res=await pg.evaluate(open(os.path.join(HERE, "edge.js")).read())
    for r in res:
      if not r[3]: print(f"FAIL [{r[0]}] {r[2]}  :: {r[4]}")
    print(f"{sum(r[3] for r in res)}/{len(res)} passed; js errors {errs[:3]}")
    await b.close()
asyncio.run(main())
