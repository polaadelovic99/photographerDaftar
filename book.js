// Public booking page: clients see free days and send a booking request.
// Reads only public/catalog + public/availability; can only create documents in /requests.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getFirestore, doc, getDoc, collection, addDoc, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const fs = getFirestore(initializeApp(window.FIREBASE_CONFIG));

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const WEEKDAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const WD_SHORT_SAT = ['سبت', 'حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة'];
const EVENT_TYPES = ['فرح', 'خطوبة', 'كتب كتاب', 'حنّة', 'سيشن خارجي', 'سيشن كاجول', 'سيشن ميكب', 'عيد ميلاد', 'مناسبة تانية'];
const INC_LABEL = {
  photos: 'تصوير', session: 'سيشن', hall: 'قاعة', flash: 'فلاشة بكل الصور', photobook: 'فوتوبوك', poster: 'تابلوه خشب',
  outdoor: 'سيشن خارجي', link: 'الصور على لينك', makeup: 'سيشن ميكب', video: 'فيديو', album: 'ألبوم', promo: 'برومو / هايلايت', reels: 'ريلز', drone: 'درون',
};
const DETAIL_KEYS = ['photoCount', 'albumDesc', 'extra', 'videoDesc', 'hours', 'photographers'];

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ltrDims = (h) => String(h).replace(/(\d+\s*[×xX*]\s*\d+)/g, '⁦$1⁩');
const arDigits = (s) => String(s ?? '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const money = (n) => Math.round(Number(n) || 0).toLocaleString('en-US') + ' ج.م';
const pad = (n) => String(n).padStart(2, '0');
const toDateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const longDate = (s) => { const d = parseDate(s); return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
function normPhone(p) {
  let d = arDigits(p).replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('01')) d = '2' + d;
  return d;
}
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

const view = $('#view');
const state = { catalog: null, days: {}, month: '', sel: '', sent: null };
const today = toDateStr(new Date());

function dayState(ds, lastDay) {
  if (ds < today || ds > lastDay) return 'off';
  return state.days[ds] || 'free';
}

function header() {
  const c = state.catalog;
  return `<header class="pub-head">
    <div class="brand-mark" aria-hidden="true"></div>
    <div><div class="pub-studio">${esc(c.studioName || 'Mena Mokble')}</div><div class="muted small">تصوير أفراح ومناسبات · اختار اليوم وابعت طلب الحجز</div></div>
  </header>`;
}

function calendar() {
  const c = state.catalog;
  const last = new Date(); last.setDate(last.getDate() + (c.horizonDays || 365));
  const lastDay = toDateStr(last);
  const [y, mo] = state.month.split('-').map(Number);
  const first = new Date(y, mo - 1, 1);
  const daysIn = new Date(y, mo, 0).getDate();
  const lead = (first.getDay() + 1) % 7;
  const canPrev = state.month > today.slice(0, 7);
  const canNext = state.month < lastDay.slice(0, 7);
  let cells = WD_SHORT_SAT.map((w) => `<div class="wd">${w}</div>`).join('');
  for (let i = 0; i < lead; i++) cells += '<div class="day blank"></div>';
  for (let d = 1; d <= daysIn; d++) {
    const ds = `${state.month}-${pad(d)}`;
    const st = dayState(ds, lastDay);
    const label = st === 'free' ? 'متاح' : st === 'off' ? 'مش متاح' : 'محجوز';
    if (st === 'free') cells += `<button type="button" class="day free ${ds === state.sel ? 'sel' : ''} ${ds === today ? 'today' : ''}" data-day="${ds}" aria-label="${d} ${MONTHS[mo - 1]} — متاح">${d}</button>`;
    else cells += `<div class="day ${st === 'off' ? 'past' : 'taken'}" aria-label="${d} — ${label}"><span>${d}</span></div>`;
  }
  return `<section class="card cal-card">
    <h2 class="step"><span>1</span> اختار اليوم</h2>
    <div class="cal-head">
      <button type="button" class="icon-btn" data-nav="-1" ${canPrev ? '' : 'disabled'} aria-label="الشهر اللي فات"><svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg></button>
      <div class="cal-title">${MONTHS[mo - 1]} ${y}</div>
      <button type="button" class="icon-btn" data-nav="1" ${canNext ? '' : 'disabled'} aria-label="الشهر الجاي"><svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg></button>
    </div>
    <div class="cal">${cells}</div>
    <div class="legend"><span><i class="lg free"></i>متاح</span><span><i class="lg taken"></i>محجوز</span></div>
  </section>`;
}

function packageCard(p, show) {
  const det = DETAIL_KEYS.map((k) => p[k]).filter(Boolean);
  return `<label class="pkg-opt">
    <input type="radio" name="packageId" value="${esc(p.id)}">
    <span class="pkg-box">
      <span class="pkg-top"><b class="pkg-name">${esc(p.name)}</b>${show ? `<b class="pkg-price">${money(p.price)}</b>` : ''}</span>
      <span class="inc">${(p.includes || []).map((k) => `<span class="tag">${INC_LABEL[k] || esc(k)}</span>`).join('')}</span>
      ${det.length ? `<span class="pkg-det">${det.map((x) => ltrDims(esc(x))).join(' · ')}</span>` : ''}
    </span>
  </label>`;
}

// Packages of the chosen occasion only; occasions without packages are priced per deal.
function pkgArea(type) {
  const c = state.catalog, show = c.showPrices !== false;
  const list = (c.packages || []).filter((p) => (p.eventType || 'فرح') === type);
  if (!list.length) return `<p class="hint open-price">السعر بيتحدد بالاتفاق — ابعت الطلب وهنتواصل معاك.</p>`;
  return `<div class="field"><span>باكدجات ${esc(type)}</span>
    <div class="pkg-list">${list.map((p) => packageCard(p, show)).join('')}
      <label class="pkg-opt"><input type="radio" name="packageId" value="" checked><span class="pkg-box"><b class="pkg-name">لسه مش محدد</b><span class="muted small">هنتكلم ونختار سوا</span></span></label>
    </div></div>`;
}

function form() {
  if (!state.sel) return '';
  const c = state.catalog, show = c.showPrices !== false;
  return `<form id="reqForm" class="card fsec" novalidate autocomplete="on">
    <h2 class="step"><span>2</span> بياناتك — <b id="selDate">${longDate(state.sel)}</b></h2>
    <div class="field"><span>نوع المناسبة</span>
      <div class="chips">${EVENT_TYPES.map((t, i) => `<label class="chip"><input type="radio" name="eventType" value="${t}" ${i === 0 ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
    </div>
    <div class="grid2">
      <label class="field"><span>اسم العريس</span><input name="groom" maxlength="80" autocomplete="off"></label>
      <label class="field"><span>اسم العروسة</span><input name="bride" maxlength="80" autocomplete="off"></label>
    </div>
    <label class="field"><span>رقم الموبايل (واتساب) *</span><input name="phone" type="tel" inputmode="tel" class="ltr" maxlength="20" autocomplete="tel" required></label>
    <label class="field" id="venueField"><span>القاعة / المكان</span><input name="venue" maxlength="120" autocomplete="off"></label>
    <div id="pkgArea">${pkgArea(EVENT_TYPES[0])}</div>
    ${(c.addonPresets || []).length ? `<div class="field"><span>خدمات إضافية</span>
      <div class="chips">${c.addonPresets.map((a, i) => `<label class="chip"><input type="checkbox" name="addon" value="${i}"><span>${esc(a.name)}${show ? ` · ${money(a.price)}` : ''}</span></label>`).join('')}</div></div>` : ''}
    <label class="field"><span>ملاحظات</span><textarea name="notes" rows="3" maxlength="1000" placeholder="أي تفاصيل تحب تقولها (الميعاد بالساعة، مكان السيشن…)"></textarea></label>
    <input name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
    <p class="hint">${c.depositPercent ? `الحجز بيتأكد بعد دفع عربون ${esc(c.depositPercent)}%.` : 'الحجز بيتأكد بعد دفع العربون.'}</p>
    <button type="submit" class="btn btn-primary btn-lg" style="margin-top:12px">ابعت طلب الحجز</button>
  </form>`;
}

function sentView() {
  const c = state.catalog, r = state.sent;
  const who = r.groom || r.bride || '';
  const msg = `أهلًا، أنا ${who} وبعت طلب حجز ${r.eventType} يوم ${longDate(r.date)}${r.packageName ? ` — ${r.packageName}` : ''}`;
  const wa = c.ownerPhone ? `https://wa.me/${normPhone(c.ownerPhone)}?text=${encodeURIComponent(msg)}` : '';
  return `<section class="card sent">
    <div class="sent-check">✓</div>
    <h2>طلبك وصل</h2>
    <p>طلب حجز <b>${esc(r.eventType)}</b> يوم <b>${longDate(r.date)}</b>.<br>هنتواصل معاك على <span class="num">${esc(r.phone)}</span> علشان نأكد الميعاد والعربون.</p>
    ${wa ? `<a class="btn btn-wa btn-lg" href="${wa}" target="_blank" rel="noopener">كلّمنا على واتساب</a>` : ''}
    <button type="button" class="btn btn-ghost" data-act="again" style="margin-top:10px">اطلب ميعاد تاني</button>
  </section>`;
}

function render() {
  if (!state.catalog) {
    view.innerHTML = `<div class="page"><div class="empty"><div class="empty-mark" aria-hidden="true"></div><p>الحجز أونلاين لسه مش متاح. جرّب تاني بعدين.</p></div></div>`;
    return;
  }
  view.innerHTML = `<div class="page pub">${header()}${state.sent ? sentView() : `<div id="calBox">${calendar()}</div><div id="formBox">${form()}</div>`}</div>`;
}

view.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-nav]');
  if (nav && !nav.disabled) {
    const [y, m] = state.month.split('-').map(Number);
    const d = new Date(y, m - 1 + Number(nav.dataset.nav), 1);
    state.month = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    $('#calBox').innerHTML = calendar(); return;
  }
  const day = e.target.closest('[data-day]');
  if (day) {
    state.sel = day.dataset.day;
    $('#calBox').innerHTML = calendar();
    if ($('#reqForm')) $('#selDate').textContent = longDate(state.sel);
    else $('#formBox').innerHTML = form();
    $('#reqForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (e.target.closest('[data-act="again"]')) { state.sent = null; state.sel = ''; render(); }
});

view.addEventListener('change', (e) => {
  if (e.target.name === 'eventType' && $('#pkgArea')) $('#pkgArea').innerHTML = pkgArea(e.target.value);
  if (e.target.name === 'eventType' && $('#venueField')) $('#venueField').hidden = e.target.value === 'سيشن خارجي';
});

view.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const fd = new FormData(f);
  const g = (k) => String(fd.get(k) ?? '').trim();
  if (g('website')) return; // bot
  const phone = arDigits(g('phone'));
  if (phone.replace(/\D/g, '').length < 8) { toast('اكتب رقم موبايل صحيح'); f.phone.focus(); return; }
  if (!g('groom') && !g('bride')) { toast('اكتب الاسم'); f.groom.focus(); return; }
  const c = state.catalog;
  const pkg = (c.packages || []).find((p) => p.id === g('packageId'));
  const addons = fd.getAll('addon').map((i) => c.addonPresets[Number(i)]).filter(Boolean).map((a) => ({ name: String(a.name), price: Number(a.price) || 0 }));
  const req = {
    groom: g('groom').slice(0, 80), bride: g('bride').slice(0, 80), phone: phone.slice(0, 20),
    eventType: g('eventType').slice(0, 40), date: state.sel, venue: g('eventType') === 'سيشن خارجي' ? '' : g('venue').slice(0, 120),
    packageId: pkg ? pkg.id : '', packageName: pkg ? String(pkg.name).slice(0, 80) : '',
    addons, notes: g('notes').slice(0, 1000), status: 'new', createdAt: serverTimestamp(),
  };
  const btn = f.querySelector('[type=submit]');
  btn.disabled = true; btn.textContent = 'بيتبعت…';
  try {
    await addDoc(collection(fs, 'requests'), req);
    state.sent = req;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    console.error(err);
    toast('الطلب ما اتبعتش — اتأكد من النت وجرّب تاني');
    btn.disabled = false; btn.textContent = 'ابعت طلب الحجز';
  }
});

(async () => {
  try {
    const [cat, av] = await Promise.all([getDoc(doc(fs, 'public', 'catalog')), getDoc(doc(fs, 'public', 'availability'))]);
    state.catalog = cat.exists() ? cat.data() : null;
    state.days = av.exists() ? av.data().days || {} : {};
    if (state.catalog?.studioName) document.title = `احجز مع ${state.catalog.studioName}`;
  } catch (err) {
    console.error(err);
    state.catalog = null;
  }
  state.month = today.slice(0, 7);
  render();
})();
