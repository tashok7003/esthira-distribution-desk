import os
HERE = os.path.dirname(os.path.abspath(__file__))
import asyncio, sys
sys.path.insert(0,HERE)
from harness import *
async def main():
  async with async_playwright() as p:
    b,pg,errs=await page_for(p)
    for r in await pg.evaluate(open(os.path.join(HERE, "whatif.js")).read()): print(f"{r[0]:5} {r[1][:85]:85} -> {str(r[2])[:110]}")
    print(errs); await b.close()
asyncio.run(main())
