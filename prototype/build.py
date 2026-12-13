import re, os, glob, sys
LIVE = '--live' in sys.argv   # the real app (app/dist): same screens, Supabase data (app/src/live.js)
HERE=os.path.dirname(os.path.abspath(__file__)); SRC=os.path.join(HERE,'src')
src=open(os.path.join(SRC,'head-base.html')).read()+'<style>'
head=re.sub(r'<title>.*?</title>','<title>E-Cycle Distribution Desk</title>',src[:src.index('<style>')]).replace('<head>','<head>\n<meta name="color-scheme" content="light dark">\n<meta name="referrer" content="strict-origin-when-cross-origin">',1)
css="".join(open(p).read() for p in sorted(glob.glob(os.path.join(SRC,'css','*.css'))))
# v3.9 (aesthetic-usability): one type scale and three weights across all style files.
# Sizes: 12 / 13 / 14 / 17 / 20 / 28 px. Weights: 400 / 600 / 700.
import re as _re
_SIZE = {'10px':'13px','11px':'13px','11.5px':'13px','12px':'13px','12.5px':'13px','13.5px':'14px','15px':'14px','16px':'17px','18px':'17px','22px':'20px','24px':'28px'}
css = _re.sub(r'font-size:\s*([0-9.]+px)', lambda m: 'font-size:' + _SIZE.get(m.group(1), m.group(1)), css)
css = _re.sub(r'font-weight:\s*(500|800|900)\b', lambda m: 'font-weight:' + {'500':'400','800':'700','900':'700'}[m.group(1)], css)
css = _re.sub(r'(font:\s*(?:\d{3}\s+)?)(11|10|11\.5|12\.5)px', lambda m: m.group(1) + ('13' if m.group(2) == '12.5' else '12') + 'px', css)
js="\n".join(open(os.path.join(SRC,'js',f)).read() for f in ['core.js','seed.js','ops.js','comms.js','views.js','modals.js','account.js'])
if LIVE:
    # day 0 = today in India, not the prototype's fixed 24 Nov 2026
    js = js.replace("const BASE = Date.UTC(2026, 10, 24); // today = day 0",
        "const BASE = (() => { const d = new Date(Date.now() + 5.5 * 36e5); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); })(); // today (IST) = day 0", 1)
    assert "today (IST) = day 0" in js
    js = re.sub(r'\n?\s*<p class="lproto">[^<]*</p>', '', js)   # the prototype-only footer on the sign-in page
    js += "\n" + open(os.path.join(HERE, '..', 'app', 'src', 'live.js')).read()
mid=open(os.path.join(SRC,'shell.html')).read()
libs='''<script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js" integrity="sha384-vtjasyidUo0kW94K5MXDXntzOJpQgBKXmE7e2Ga4LG0skTTLeBi97eFAXsqewJjw" crossorigin="anonymous" referrerpolicy="no-referrer"></script>
<script src="https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js" integrity="sha384-JcnsjUPPylna1s1fvi1u12X5qjY5OL56iySh75FdtrwhO/SWXgMjoVqcKyIIWOLk" crossorigin="anonymous" referrerpolicy="no-referrer"></script>
<script src="https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js" integrity="sha384-fCAW/rDWORTbQXSiB7mOg0QtQ5c+r0f544y6XoKjuVva0nMBlCpNUjiFeG5iMdS3" crossorigin="anonymous" referrerpolicy="no-referrer"></script>
'''
# v4.0: system fonts only (no Google Fonts download); full-bleed on iPhone (safe areas); Safari toolbar tint
head=re.sub(r'\n?<link rel="preconnect" href="https://fonts\.(googleapis|gstatic)\.com"[^>]*>', '', head)
head=re.sub(r'\n?<link href="https://fonts\.googleapis\.com[^>]*>', '', head)
# v4.1 (respect-os-text-scale): font sizes in rem, the phone breakpoint in em, and the text-scale opt-in. Root font size is never set.
css = _re.sub(r'font-size:\s*([0-9.]+)px', lambda m: 'font-size:' + ('%g' % (float(m.group(1)) / 16)) + 'rem', css)
css = _re.sub(r'(font:\s*(?:\d{3}\s+)?)([0-9.]+)px', lambda m: m.group(1) + ('%g' % (float(m.group(2)) / 16)) + 'rem', css)
css = css.replace('(max-width:820px)', '(max-width:51.25em)')
if 'name="text-scale"' not in head:
    head = head.replace('<meta name="color-scheme"', '<meta name="text-scale" content="scale">\n<meta name="color-scheme"', 1)
head=re.sub(r'<meta name="viewport" content="[^"]*">', '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">', head)
if 'name="theme-color"' not in head:
    head=head.replace('<meta name="color-scheme" content="light dark">','<meta name="color-scheme" content="light dark">\n<meta name="description" content="eSthira Mobility\'s internal desk for e-cycle stock, deliveries, stock at retailers and payments.">\n<meta name="theme-color" content="#F2F2F7" media="(prefers-color-scheme: light)">\n<meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">',1)
if LIVE:
    libs += '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js" integrity="sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV" crossorigin="anonymous" referrerpolicy="no-referrer"></script>\n'
start = '\nboot();\n' if LIVE else '\nseed(); render(); netState(true);\n'
out=head+'<style>\n'+css+mid+libs+'<script>\n'+js+start+'</script>\n</body>\n</html>\n'
dest = os.path.join(HERE, '..', 'app', 'dist') if LIVE else os.path.join(HERE, 'dist')
os.makedirs(dest, exist_ok=True); open(os.path.join(dest, 'index.html'), 'w').write(out)
if LIVE and os.path.exists(os.path.join(HERE, 'dist', 'index.html')):
    # the prototype stays reachable next to the app (same staff-only gate), for comparing screens
    import shutil; shutil.copy(os.path.join(HERE, 'dist', 'index.html'), os.path.join(dest, 'prototype.html'))
print(len(out))
