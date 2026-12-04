// إحسان — التبرع السريع عبر رابط الشراكة: بانر في الرئيسية تحت «تابع القراءة»، وبطاقة لاختيار المبلغ والمجال.
// الدفع نفسه يتم في صفحة إحسان الرسمية داخل التطبيق (Safari المدمج على الآيفون).
const EHSAN_AMOUNTS = [1, 5, 10, 25, 50, 100];
const EHSAN_FIELDS = [
  ['publicOpportunity', 'تبرع عام', 'للحالات المستحقة', '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'],
  ['tanfeethQuickDonation', 'تيسرت', 'سداد الفواتير والديون', '<path d="M7 3h10v18l-2.5-1.5L12 21l-2.5-1.5L7 21z"/><path d="M9.5 8h5M9.5 12h5"/>'],
  ['AwkaafQuickDonation', 'وقف', 'أجر جارٍ ممتد', '<path d="M4 20h16M6 20V10m4 10V10m4 10V10m4 10V10M3 10l9-6 9 6z"/>'],
  ['mosqueCareQuickDonation', 'المساجد', 'عمارة بيوت الله', '<path d="M5 20v-6a7 7 0 0 1 14 0v6zM12 7V4m-1 1h2M3 20h18M10 20v-3a2 2 0 0 1 4 0v3"/>'],
];
const EH_LOCK = '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const ehNum = n => typeof ar === 'function' ? ar(n) : String(n);

// إحسان متاح داخل المملكة العربية السعودية فقط، حسب مكان الجهاز الآن لا جنسيته أو لغته:
// منطقة الجهاز الزمنية يجب أن تكون Asia/Riyadh (تتغير تلقائيًا عند دخول المملكة أو الخروج منها)،
// وإذا كان موقع الصلاة محددًا فعلًا (موقعي الحالي أو مدينة مختارة) فيجب أن يقع داخل حدود المملكة.
const EHSAN_KSA = [[34.9,29.36],[36.07,29.19],[37.0,29.9],[37.5,30.3],[37.0,31.5],[39.2,32.15],[40.4,31.9],[41.5,31.2],[42.8,30.5],[44.7,29.2],[46.55,29.1],[47.7,28.53],[48.42,28.54],[48.8,27.9],[49.9,27.0],[50.3,26.4],[50.25,25.8],[50.6,25.0],[50.8,24.75],[51.25,24.45],[51.6,24.25],[52.58,22.94],[55.13,22.63],[55.67,22.0],[55.0,20.0],[52.0,19.0],[49.1,18.6],[48.2,18.2],[47.0,16.95],[46.3,17.25],[45.4,17.4],[44.1,17.4],[43.4,17.5],[43.2,16.7],[42.8,16.35],[41.5,16.6],[41.5,17.2],[40.8,19.1],[38.9,21.5],[37.8,24.1],[36.2,26.2],[35.4,27.4],[34.5,28.0],[34.75,28.9]];
function ehsanInKsa(lat, lng) {
  let inside = false;
  for (let i = 0, j = EHSAN_KSA.length - 1; i < EHSAN_KSA.length; j = i++) {
    const [xi, yi] = EHSAN_KSA[i], [xj, yj] = EHSAN_KSA[j];
    if ((yi > lat) !== (yj > lat) && lng < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function ehsanAvailable() {
  let zone = '';
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '' } catch (e) {}
  if (zone !== 'Asia/Riyadh') return false;
  try {
    const s = JSON.parse(localStorage.prayerSettings || 'null');
    if (s && s.confirmed && isFinite(s.latitude) && isFinite(s.longitude)) return ehsanInKsa(+s.latitude, +s.longitude);
  } catch (e) {}
  return true;
}
function ehsanBanner() {
  if (!ehsanAvailable()) return null;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'eh-banner'; b.setAttribute('onclick', 'ehsanOpen()');
  b.innerHTML = `<img class="eh-lg" src="ehsan-logo-color.png" alt="إحسان"><span class="eh-tx"><b>تبرّع عبر إحسان</b><small>عطاؤك يصل عبر إحسان</small></span><span class="eh-go">تبرّع<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></span>`;
  return b;
}

let ehState = { amount: 50, custom: '', field: 'publicOpportunity' };
function ehAmount() { const c = parseInt(String(ehState.custom).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, ''), 10); return ehState.custom !== '' ? (c || 0) : ehState.amount }

function ehsanOpen() {
  document.querySelector('.eh-bg')?.remove();
  try { const s = JSON.parse(localStorage.ehsanLast || 'null'); if (s && EHSAN_FIELDS.some(f => f[0] === s.field)) ehState.field = s.field } catch (e) {}
  ehState.custom = '';
  const bg = document.createElement('div');
  bg.className = 'eh-bg'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true');
  bg.innerHTML = `<div class="eh-card">
    <button type="button" class="eh-x" aria-label="إغلاق" onclick="ehsanClose()"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    <div class="eh-hd"><div class="eh-lg"><img src="ehsan-logo-white.png" alt="إحسان"></div><b>تبرّع عبر إحسان</b><small>المنصة الوطنية للعمل الخيري</small></div>
    <h4>مبلغ التبرع</h4>
    <div class="eh-amts">${EHSAN_AMOUNTS.map(a => `<button type="button" class="eh-amt" data-a="${a}" onclick="ehPick(${a})">${ehNum(a)}<small>ريال</small></button>`).join('')}</div>
    <label class="eh-inp"><input inputmode="numeric" maxlength="7" placeholder="مبلغ آخر (اختياري)" oninput="ehCustom(this.value)"><em>ريال</em></label>
    <h4>مجال التبرع</h4>
    <div class="eh-flds">${EHSAN_FIELDS.map(([k, n, d, p]) => `<button type="button" class="eh-fld" data-f="${k}" onclick="ehField('${k}')"><i><svg viewBox="0 0 24 24">${p}</svg></i><span><b>${n}</b><span>${d}</span></span></button>`).join('')}</div>
    <div class="eh-sum"><span class="eh-sum-f"></span><b class="eh-sum-a"></b></div>
    <button type="button" class="eh-btn" onclick="ehsanGo()">${EH_LOCK}<span>إتمام التبرع</span></button>
    <div class="eh-ft">${EH_LOCK}<span>الدفع آمن عبر إحسان · متاح داخل المملكة</span></div>
  </div>`;
  bg.addEventListener('click', e => { if (e.target === bg) ehsanClose() });
  document.body.append(bg);
  uiLocalize?.(bg);
  ehPaint();
  try { tactile?.() } catch (e) {}
}
function ehsanClose() { document.querySelector('.eh-bg')?.remove() }
function ehPick(a) { ehState.amount = a; ehState.custom = ''; const i = document.querySelector('.eh-inp input'); if (i) i.value = ''; ehPaint() }
function ehCustom(v) { ehState.custom = v.trim(); ehPaint() }
function ehField(k) { ehState.field = k; ehPaint() }
function ehPaint() {
  const card = document.querySelector('.eh-card'); if (!card) return;
  const custom = ehState.custom !== '', amount = ehAmount(), ok = amount >= 1 && amount <= 1000000;
  card.querySelectorAll('.eh-amt').forEach(b => b.classList.toggle('on', !custom && +b.dataset.a === ehState.amount));
  card.querySelector('.eh-inp').classList.toggle('on-inp', custom);
  card.querySelectorAll('.eh-fld').forEach(b => b.classList.toggle('on', b.dataset.f === ehState.field));
  card.querySelector('.eh-sum-f').textContent = EHSAN_FIELDS.find(f => f[0] === ehState.field)[1];
  card.querySelector('.eh-sum-a').textContent = ok ? ehNum(amount) + ' ريال' : '—';
    card.querySelector('.eh-btn').toggleAttribute('disabled', !ok);
}
function ehsanGo() {
  const amount = ehAmount();
  if (!(amount >= 1 && amount <= 1000000)) return;
  localStorage.ehsanLast = JSON.stringify({ field: ehState.field });
  if (window.AndroidReader?.ehsanDonate) {
    const btn = document.querySelector('.eh-btn'); if (btn?.classList.contains('busy')) return; btn?.classList.add('busy'); const t = btn?.querySelector('span'); if (t) t.textContent = 'جارٍ تجهيز الدفع…';
    AndroidReader.ehsanDonate(amount, ehState.field);
  } else showSmallNotice('التبرع عبر إحسان متاح في نسخة التجربة على الآيفون');
}
// Native result: true = the payment page is showing; false = it could not be prepared.
window.onEhsanDonate = ok => {
  ehsanClose();
  if (!ok) showSmallNotice('تعذّر تجهيز التبرع، فتحنا لك صفحة إحسان');
};
// عند الرجوع للتطبيق (بعد السفر مثلًا) نعيد التحقق: يظهر البانر عند دخول المملكة ويختفي عند الخروج منها.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  setTimeout(() => {
    if (typeof view === 'undefined' || view !== 'home') return;
    const shown = !!document.querySelector('.eh-banner');
    if (shown === ehsanAvailable()) return;
    if (!ehsanAvailable()) { document.querySelector('.eh-banner')?.remove(); ehsanClose(); }
    else if (typeof home === 'function') home();
  }, 1200);
});
