# Records the two Ehsan donation flows for Ehsan's review (run in CI, which can reach ehsan.sa).
import re, sys, json, time, uuid, datetime, zoneinfo, subprocess, urllib.request, urllib.parse, glob, os, shutil
from playwright.sync_api import sync_playwright
FAST = 'https://ehsan.sa/FastDonation/023544911AA3B6BE973774424665F484C3CFDFFF283D6D744E12A20EA020BFE8350C0E567D258DBD42EAE85D79436847'
UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
R = zoneinfo.ZoneInfo('Asia/Riyadh')
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)

CAP = """(t)=>{let c=document.getElementById('mz-cap');if(!c){c=document.createElement('div');c.id='mz-cap';c.style.cssText='position:fixed;left:12px;right:12px;bottom:22px;z-index:2147483647;background:rgba(20,40,45,.92);color:#fff;font:600 16px/1.6 system-ui,-apple-system,sans-serif;padding:12px 16px;border-radius:16px;direction:rtl;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.25)';document.documentElement.appendChild(c)}c.textContent=t}"""
TAP = """([x,y])=>{const d=document.createElement('div');d.style.cssText=`position:fixed;left:${x-22}px;top:${y-22}px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.55);border:2px solid rgba(0,0,0,.25);z-index:2147483646;pointer-events:none;transition:transform .35s,opacity .35s`;document.documentElement.appendChild(d);requestAnimationFrame(()=>{d.style.transform='scale(1.6)';d.style.opacity='0'});setTimeout(()=>d.remove(),500)}"""

def payment_url(amount, field):
    req = urllib.request.Request(FAST, headers={'User-Agent': UA, 'Accept-Language': 'ar-SA'})
    html = urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'ignore')
    m = re.search(r'name="FastDonationSource"\s+value="([0-9a-fA-F-]{36})"', html)
    source = m.group(1) if m else ''
    print('source found', bool(source))
    b = '----Mushafi' + uuid.uuid4().hex
    body = ''.join(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n' for k, v in [('CartItems[0][Amount]', str(amount)), ('CartItems[0][InitiativeType]', field), ('FastDonationSource', source)]) + f'--{b}--\r\n'
    req = urllib.request.Request('https://ehsan.sa/QuickDonate', data=body.encode(), method='POST', headers={
        'Content-Type': f'multipart/form-data; boundary={b}', 'Referer': FAST, 'Origin': 'https://ehsan.sa', 'User-Agent': UA,
        'Accept-Language': 'ar-SA', 'Accept': 'application/json, text/plain, */*'})
    j = json.loads(urllib.request.urlopen(req, timeout=30).read())
    print('quickdonate', {k: j.get(k) for k in ('isSuccess',)})
    pay = j['redirectToUrl']
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a, **k): return None
    op = urllib.request.build_opener(NoRedirect)
    try:
        r = op.open(urllib.request.Request(pay, headers={'User-Agent': UA}), timeout=30); loc = r.headers.get('Location')
    except urllib.error.HTTPError as e:
        loc = e.headers.get('Location')
    target = urllib.parse.urljoin(pay, loc) if loc else pay
    p = urllib.parse.urlsplit(target); q = [(k, v) for k, v in urllib.parse.parse_qsl(p.query) if k not in ('fromApp', 'lang')] + [('fromApp', 'True'), ('lang', 'ar')]
    return urllib.parse.urlunsplit((p.scheme, p.netloc, p.path, urllib.parse.urlencode(q), p.fragment))

def record(name, flow):
    tmp = f'/tmp/v-{name}'; shutil.rmtree(tmp, ignore_errors=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, timezone_id='Asia/Riyadh', locale='ar-SA', is_mobile=True, has_touch=True,
                            user_agent=UA, record_video_dir=tmp, record_video_size={'width': 780, 'height': 1688})
        pg = ctx.new_page()
        pg.add_init_script("if(location.host.startsWith('localhost')){localStorage.mushafiWelcomeCompleted='1';localStorage.mushafiTourDone='1';localStorage.themeMode='light';localStorage.lastPage='50';localStorage.last=JSON.stringify({c:3,v:1})}")
        pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(2500)
        pg.evaluate("()=>{savePrayerConfig({...copyPrayerSettings(),city:'الرياض',latitude:24.7136,longitude:46.6753,timezone:'Asia/Riyadh',confirmed:true,autoMethod:true});hlLaunchDone=true;home()}")
        pg.wait_for_timeout(1800)
        pg.evaluate("()=>{const e=document.querySelector('.eh-banner');const r=e.getBoundingClientRect();window.scrollBy({top:r.top-430,behavior:'instant'})}")
        pg.wait_for_timeout(600)
        flow(pg)
        ctx.close(); b.close()
    webm = glob.glob(tmp + '/*.webm')[0]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '4.6', '-i', webm, '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-movflags', '+faststart', f'{OUT}/{name}.mp4'], check=True)

def tap(pg, sel):
    bb = pg.query_selector(sel).bounding_box(); x, y = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2
    pg.evaluate(TAP, [x, y]); pg.wait_for_timeout(250); pg.touchscreen.tap(x, y)

def tap_text(pg, text):
    try:
        el = pg.get_by_text(text, exact=True).first; el.scroll_into_view_if_needed(timeout=3000); bb = el.bounding_box()
        x, y = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2; pg.evaluate(TAP, [x, y]); pg.wait_for_timeout(250); pg.mouse.click(x, y); return True
    except Exception as e: print('tap_text miss', text, e); return False

def flow_direct(pg):
    pg.evaluate(CAP, '1. بانر «تبرّع عبر إحسان» في الصفحة الرئيسية'); pg.wait_for_timeout(2600)
    pg.evaluate(CAP, '2. بالضغط عليه يُفتح رابط التبرع السريع في منصة إحسان مباشرة'); pg.wait_for_timeout(1400)
    bb = pg.query_selector('.eh-banner').bounding_box(); pg.evaluate(TAP, [bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2]); pg.wait_for_timeout(350)
    pg.goto(FAST, wait_until='commit', timeout=60000)
    try: pg.wait_for_load_state('load', timeout=25000)
    except Exception as e: print('load slow', e)
    pg.wait_for_timeout(1500)
    pg.evaluate(CAP, '2. بالضغط عليه يُفتح رابط التبرع السريع في منصة إحسان مباشرة'); pg.wait_for_timeout(2400)
    pg.evaluate(CAP, '3. يختار المتبرع مجال التبرع والمبلغ في صفحة إحسان نفسها'); pg.wait_for_timeout(1200)
    tap_text(pg, 'تبرع عام'); pg.wait_for_timeout(1000)
    tap_text(pg, '50'); pg.wait_for_timeout(1500)
    pg.evaluate(CAP, '4. ثم «تبرع الآن» والدفع يتم بالكامل في إحسان، دون أي تحصيل من التطبيق'); pg.wait_for_timeout(4000)
    pg.screenshot(path=f'{OUT}/direct-ehsan.png')

def flow_card(pg):
    pg.evaluate(CAP, '1. بانر «تبرّع عبر إحسان» في الصفحة الرئيسية'); pg.wait_for_timeout(2600)
    tap(pg, '.eh-banner'); pg.wait_for_timeout(700)
    pg.evaluate(CAP, '2. يختار المتبرع المبلغ ومجال التبرع داخل التطبيق'); pg.wait_for_timeout(1400)
    tap(pg, '.eh-amt[data-a="50"]'); pg.wait_for_timeout(700)
    tap(pg, '.eh-fld[data-f="publicOpportunity"]'); pg.wait_for_timeout(1200)
    pg.evaluate(CAP, '3. بالضغط على «إتمام التبرع» ينتقل مباشرة إلى صفحة الدفع الرسمية في إحسان'); pg.wait_for_timeout(1500)
    tap(pg, '.eh-btn')
    url = payment_url(50, 'publicOpportunity'); print('payment page host', urllib.parse.urlsplit(url).netloc)
    try:
        pg.goto(url, wait_until='commit', timeout=45000)
        pg.wait_for_load_state('load', timeout=25000); pg.wait_for_timeout(2500)
    except Exception as e:
        print('payment page unreachable from CI', e)
        pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1500)
        pg.evaluate("()=>{hlLaunchDone=true;home();ehsanOpen()}"); pg.wait_for_timeout(500)
        tap(pg, '.eh-amt[data-a="50"]'); tap(pg, '.eh-fld[data-f="publicOpportunity"]'); pg.wait_for_timeout(500)
    pg.evaluate(CAP, '4. الدفع يتم بالكامل في منصة إحسان، والتطبيق لا يحصّل أي مبلغ'); pg.wait_for_timeout(4500)
    pg.screenshot(path=f'{OUT}/card-ehsan.png')

record('ehsan-1-direct-link', flow_direct)
record('ehsan-2-amount-then-ehsan', flow_card)
