import os
HERE = os.path.dirname(os.path.abspath(__file__))
import asyncio, sys, json
sys.path.insert(0,HERE)
from harness import *
async def main():
  async with async_playwright() as p:
    b,pg,errs=await page_for(p)
    data=await pg.evaluate("""(()=>{const out={};
      for(const u of S.users){ S.me=u.id; out[u.name+' ('+u.role+')']={};
        for(const [k] of PAGES){ location.hash='#'+k; render();
          const v=document.getElementById('view');
          const acts=[...v.querySelectorAll('[data-action]')].filter(b=>!b.disabled).map(b=>b.dataset.action);
          const cnt={}; acts.forEach(a=>cnt[a]=(cnt[a]||0)+1);
          const inputs=[...v.querySelectorAll('input,select,textarea')].filter(i=>!i.disabled&&i.type!=='hidden').map(i=>i.id);
          const locks=[...v.querySelectorAll('.lockmsg')].map(x=>x.textContent);
          const txt=v.innerText;
          const rets=S.retailers.filter(r=>txt.includes(r.name)).map(r=>r.id);
          out[u.name+' ('+u.role+')'][k]={acts:cnt,inputs,locks,rets,money:/₹|Owed|Overdue/.test(txt), dash:k==='dashboard'?actionItems().map(i=>i[1].replace(/<[^>]+>/g,'')):undefined};
        }}
      out._owners=Object.fromEntries(S.retailers.map(r=>[r.id,r.name+' -> '+userName(r.sales)]));
      return out;})()""")
    json.dump(data,open("/tmp/roles.json","w"),indent=1)
    print(errs)
    await b.close()
asyncio.run(main())
