'use strict';

/* ================= Constants ================= */
const KEY = 'daftar-v1';
const CLOUD = !!window.FIREBASE_CONFIG;
let cloudRequests = [];
let cloudAgreements = [];
let migrationPending = false;
const cloudState = { bookings: false, catalog: false, terms: false };
const SETTING_DEFAULTS = { studioName: 'Mena Mokbel', depositPercent: 0, pkgSeed: 0, lastBackup: null, ownerPhone: '', showPrices: true, maxPerDay: 1, horizonDays: 365, blockedDays: [], terms: '' };

const STATUSES = {
  tentative: { label: 'مبدئي', cls: 'st-tentative' },
  confirmed: { label: 'مؤكد', cls: 'st-confirmed' },
  shot:      { label: 'اتصوّر', cls: 'st-shot' },
  delivered: { label: 'اتسلّم', cls: 'st-delivered' },
  cancelled: { label: 'ملغي', cls: 'st-cancelled' },
};
const EVENT_TYPES = ['فرح', 'خطوبة', 'كتب كتاب', 'حنّة', 'سيشن خارجي', 'سيشن كاجول', 'سيشن ميكب', 'عيد ميلاد', 'مناسبة تانية'];
const pkgType = (p) => p.eventType || 'فرح'; // packages from before event types were all wedding packages
const pkgsFor = (type) => db.packages.filter((p) => pkgType(p) === type);
const INCLUDES = [
  ['photos', 'تصوير'], ['session', 'سيشن'], ['hall', 'قاعة'], ['flash', 'فلاشة بكل الصور'],
  ['outdoor', 'سيشن خارجي'], ['link', 'الصور على لينك'],
  ['photobook', 'فوتوبوك'], ['poster', 'تابلوه خشب'], ['makeup', 'سيشن ميكب'], ['video', 'فيديو'],
  ['album', 'ألبوم'], ['promo', 'برومو / هايلايت'], ['reels', 'ريلز'], ['drone', 'درون'],
];
const INC_LABEL = Object.fromEntries(INCLUDES);
const PKG_FIELDS = [
  ['photoCount', 'الصور', 'مثلًا: كل الصور على فلاشة'],
  ['albumDesc', 'الفوتوبوك / الألبوم', 'مثلًا: فوتوبوك هاند ميد 4 صفحات 30×45'],
  ['extra', 'التابلوه / حاجات تانية', 'مثلًا: تابلوه خشب 40×50'],
  ['videoDesc', 'الفيديو', 'مثلًا: فيلم كامل + برومو'],
  ['hours', 'ساعات التغطية', 'مثلًا: 6 ساعات'],
  ['photographers', 'عدد المصورين', 'مثلًا: 2'],
];
const PAY_METHODS = ['كاش', 'InstaPay', 'فودافون كاش', 'تحويل بنكي', 'تاني'];
const PAY_KINDS = { deposit: 'عربون', installment: 'دفعة', final: 'الباقي' };
const STAGES = [
  ['selection', 'العميل اختار الصور'],
  ['editing', 'تعديل الصور خلص'],
  ['video', 'مونتاج الفيديو خلص'],
  ['album', 'الألبوم اتطبع'],
  ['handover', 'اتسلّم للعميل'],
];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const WEEKDAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const WD_SHORT_SAT = ['سبت', 'حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة'];

const I = {
  home: '<svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/></svg>',
  box: '<svg viewBox="0 0 24 24"><path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>',
  phone: '<svg viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
  chat: '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.7A8.4 8.4 0 1 1 21 11.5z"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 22s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
  chevL: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  chevR: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
  print: '<svg viewBox="0 0 24 24"><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 3v13M6 11l6 6 6-6M4 21h16"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 21V8M6 13l6-6 6 6M4 3h16"/></svg>',
};

/* ================= Utils ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ltrDims = (html) => String(html).replace(/(\d+\s*[×xX*]\s*\d+)/g, '\u2066$1\u2069');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const arDigits = (s) => String(s ?? '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
function num(v) {
  if (v == null || v === '') return 0;
  const n = parseFloat(arDigits(v).replace(/[^\d.\-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}
const money = (n) => Math.round(num(n)).toLocaleString('en-US') + ' ج.م';
const pad = (n) => String(n).padStart(2, '0');
const toDateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayStr = () => toDateStr(new Date());
function parseDate(s) {
  const [y, m, d] = String(s || '').split('-').map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1);
}
const daysFromToday = (s) => Math.round((parseDate(s) - parseDate(todayStr())) / 86400000);
function daysWord(n) {
  if (n === 1) return 'يوم';
  if (n === 2) return 'يومين';
  if (n >= 3 && n <= 10) return `${n} أيام`;
  return `${n} يوم`;
}
function relDays(s) {
  const n = daysFromToday(s);
  if (n === 0) return 'النهارده';
  if (n === 1) return 'بكرة';
  if (n === -1) return 'امبارح';
  return n > 0 ? `بعد ${daysWord(n)}` : `من ${daysWord(-n)}`;
}
function longDate(s) {
  if (!s) return '—';
  const d = parseDate(s);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
function shortDate(s) {
  if (!s) return '—';
  const d = parseDate(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
function fmtTime(t) {
  if (!t) return '';
  let [h, m] = t.split(':').map(Number);
  const ap = h >= 12 ? 'م' : 'ص';
  h = h % 12 || 12;
  return `${h}:${pad(m || 0)} ${ap}`;
}
function timeRange(b) {
  if (b.startTime && b.endTime) return `${fmtTime(b.startTime)} — ${fmtTime(b.endTime)}`;
  return fmtTime(b.startTime);
}
function normPhone(p) {
  let d = arDigits(p).replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('01')) d = '2' + d; // Egypt: 01x → 201x
  return d;
}
const waLink = (phone, text) => `https://wa.me/${normPhone(phone)}${text ? '?text=' + encodeURIComponent(text) : ''}`;
const names = (b) => {
  const g = (b.groom || '').trim(), r = (b.bride || '').trim();
  return g && r ? `${g} و ${r}` : (g || r || 'بدون اسم');
};
const byDateAsc = (a, b) => ((a.date || '') + (a.startTime || '')).localeCompare((b.date || '') + (b.startTime || ''));
const byDateDesc = (a, b) => byDateAsc(b, a);
const statusPill = (s) => { const v = STATUSES[s] || STATUSES.tentative; return `<span class="pill ${v.cls}">${v.label}</span>`; };

function totals(b) {
  const addons = (b.addons || []).reduce((s, a) => s + num(a.price), 0);
  const total = num(b.agreedPrice) + addons + num(b.extraFees) - num(b.discount);
  const paid = (b.payments || []).reduce((s, p) => s + num(p.amount), 0);
  return { addons, total, paid, remaining: total - paid };
}

/* ================= Client agreement link =================
   A booking with a shareId is mirrored (by cloud.js) to agreements/{shareId}, which anyone holding
   the link can read. "content" is what the client confirms; its hash pins the exact version.
   "ledger" (payments, status) changes freely without asking the client to confirm again. */
function newShareId() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  return [...crypto.getRandomValues(new Uint8Array(22))].map((x) => abc[x % abc.length]).join('');
}
function hashStr(str) { // cyrb53: a version fingerprint, not a security measure (the rules compare it verbatim)
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36);
}
const confirmations = (b) => b.confirmations || [];
const WEDDING = 'فرح';
const BALANCE_NOTE = 'باقي قيمة الاتفاق بيتدفع بعد انتهاء الفرح.';
// When the balance is due, as part of what the client confirms. A wedding the client already agreed
// to before this note existed stays without it: adding it would change a deal they had accepted.
function balanceNote(b) {
  if (b.eventType !== WEDDING) return '';
  const agreed = confirmations(b).at(-1)?.content;
  return agreed && agreed.eventType === WEDDING && !agreed.balanceNote ? '' : BALANCE_NOTE;
}
function agreementContent(b) {
  const t = totals(b);
  const conf = confirmations(b);
  const note = balanceNote(b);
  return {
    // A rename must not mark agreements the client already confirmed as changed.
    studio: conf.length && conf[conf.length - 1].content ? (conf[conf.length - 1].content.studio ?? '') : (db.settings.studioName || ''),
    eventType: b.eventType || '', groom: b.groom || '', bride: b.bride || '',
    date: b.date || '', startTime: b.startTime || '', endTime: b.endTime || '',
    venue: b.venue || '', address: b.address || '', prep: b.prep || '',
    pkgName: b.pkgName || '',
    includes: (b.includes || []).map((k) => INC_LABEL[k] || k),
    pkgDetails: b.pkgDetails ? PKG_FIELDS.filter(([k]) => b.pkgDetails[k]).map(([k, l]) => ({ label: l, value: String(b.pkgDetails[k]) })) : [],
    agreedPrice: num(b.agreedPrice),
    addons: (b.addons || []).map((a) => ({ name: a.name || 'إضافة', price: num(a.price) })),
    extraFees: num(b.extraFees), discount: num(b.discount), total: t.total,
    deliveryDue: b.deliveryDue || '',
    clientNotes: b.clientNotes || '',
    // Terms stay live until the client first agrees; after that they are the ones the client agreed to.
    terms: conf.length ? (b.terms ?? '') : (db.settings.terms || ''),
    ...(note ? { balanceNote: note } : {}), // no key at all when empty, so older hashes still match
  };
}
function agreementLedger(b) {
  const t = totals(b);
  return {
    status: b.status || 'tentative',
    payments: (b.payments || []).slice().sort((x, y) => (x.date || '').localeCompare(y.date || ''))
      .map((p) => ({ kind: PAY_KINDS[p.kind] || 'دفعة', amount: num(p.amount), method: p.method || '', date: p.date || '' })),
    paid: t.paid, remaining: t.remaining,
    ownerPhone: db.settings.ownerPhone || '',
  };
}
function agreementDoc(b) {
  const content = agreementContent(b);
  return { content, hash: hashStr(JSON.stringify(content)), ledger: agreementLedger(b) };
}
window.agreementDoc = agreementDoc;
const agreementUrl = (b) => new URL('agreement.html', location.href.split('#')[0]).href + '#' + b.shareId;
// 'none' | 'ok' (client agreed to exactly what is shown now) | 'changed' (edited after the client agreed)
function agreementStatus(b) {
  const conf = confirmations(b);
  if (!conf.length) return { state: 'none' };
  const hash = agreementDoc(b).hash;
  const match = conf.filter((c) => c.hash === hash).pop();
  return match ? { state: 'ok', c: match } : { state: 'changed', c: conf[conf.length - 1] };
}
function agreementCard(b) {
  if (!CLOUD) return '';
  if (!b.shareId) {
    return `<section class="card no-print agree-card"><h2>لينك الاتفاق للعميل</h2>
      <p class="muted">لينك فيه كل اللي اتفقتوا عليه (الميعاد، الباكدج، السعر، الدفعات، الشروط). العميل يراجعه ويدوس "أوافق" — وده يبقى المرجع لو حصل أي خلاف.</p>
      <button type="button" class="btn btn-primary" data-act="mkshare">اعمل لينك الاتفاق</button>
    </section>`;
  }
  const st = agreementStatus(b);
  const when = (c) => `${new Date(c.at).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' })} الساعة ${new Date(c.at).toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' })}`;
  const status = st.state === 'ok'
    ? `<div class="agree-st ok">✓ العميل وافق على الاتفاق — <b>${esc(st.c.name)}</b> · ${when(st.c)}</div>`
    : st.state === 'changed'
      ? `<div class="agree-st warn">⚠ عدّلت الاتفاق بعد ما العميل وافق (${when(st.c)}). ابعتله اللينك تاني علشان يوافق على النسخة الجديدة.</div>`
      : '<div class="agree-st">لسه العميل ما وافقش على الاتفاق.</div>';
  return `<section class="card no-print agree-card"><h2>لينك الاتفاق للعميل</h2>
    ${status}
    <div class="linkbox num">${esc(agreementUrl(b))}</div>
    <div class="actions">
      <button type="button" class="btn btn-wa" data-act="sendshare">${I.chat} ابعته للعميل</button>
      <button type="button" class="btn btn-ghost" data-act="copyshare">انسخ</button>
      <a class="btn btn-ghost" href="${esc(agreementUrl(b))}" target="_blank" rel="noopener">افتح</a>
      <a class="btn btn-ghost" href="#/booking/${b.id}/edit">${I.edit} عدّل الاتفاق</a>
      <button type="button" class="btn btn-ghost" data-act="rmshare">اقفل اللينك</button>
    </div>
    <p class="hint">أي تعديل في الميعاد أو الباكدج أو السعر بيظهر للعميل في نفس اللينك، ويطلب منه يوافق تاني.</p>
    ${confirmations(b).length > 1 ? `<details class="agree-hist"><summary>كل الموافقات (${confirmations(b).length})</summary>${confirmations(b).map((c) => `<div class="sub">${esc(c.name)} · ${when(c)}</div>`).join('')}</details>` : ''}
  </section>`;
}
// Copy client confirmations from agreements/* into their bookings (kept even if the link is closed later).
function ingestAgreements(list) {
  let changed = false;
  for (const a of list) {
    if (!a.confirmedHash || !a.confirmedAt) continue;
    const b = db.bookings.find((x) => x.shareId === a.id);
    if (!b) continue;
    if (confirmations(b).some((c) => c.at === a.confirmedAt && c.hash === a.confirmedHash)) continue;
    const content = a.confirmedHash === a.hash ? a.content : null;
    b.confirmations = [...confirmations(b), { at: a.confirmedAt, name: a.confirmedName || '', hash: a.confirmedHash, content }];
    b.terms = content ? (content.terms || '') : (b.terms ?? (db.settings.terms || ''));
    changed = true;
  }
  if (changed) { save(); softRender(); }
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

function download(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function openSheet(inner, onSubmit) {
  const dlg = document.createElement('dialog');
  dlg.className = 'sheet';
  dlg.innerHTML = `<form>${inner}</form>`;
  document.body.append(dlg);
  const form = $('form', dlg);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (onSubmit(new FormData(form), form) !== false) dlg.close();
  });
  dlg.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]') || e.target === dlg) dlg.close();
  });
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
  const first = $('input:not([type=radio]):not([type=hidden])', dlg);
  if (first && !matchMedia('(pointer: coarse)').matches) first.focus();
  return dlg;
}

// In-app confirm. window.confirm() is silently answered "no" in some iPhone home-screen apps
// and in-app browsers, which made every delete button look dead.
// One tap on "ملغي" used to cancel a booking (and hide the client's "أنا موافق") with no question.
const confirmCancel = () => ask('تلغي الحجز ده؟ اليوم هيفضى في صفحة الحجز، ولو بعت للعميل لينك الاتفاق مش هيقدر يوافق عليه.', { ok: 'أيوه، الغي الحجز' });
function ask(msg, { ok = 'أيوه، امسح', danger = true } = {}) {
  return new Promise((resolve) => {
    let answer = false;
    const dlg = openSheet(`<p class="ask-msg">${esc(msg)}</p>
      <div class="sheet-actions"><button class="btn ${danger ? 'btn-danger-solid' : 'btn-primary'}" type="submit">${esc(ok)}</button><button type="button" class="btn btn-ghost" data-close>لأ، رجوع</button></div>`,
    () => { answer = true; });
    dlg.addEventListener('close', () => resolve(answer));
  });
}

/* ================= Store ================= */
const PKG_SEED = 2; // bump when the shipped price list grows; migratePackages adds what is new
function weddingPackages() {
  const base = { eventType: 'فرح', photoCount: 'كل الصور على فلاشة', hours: '', photographers: '', videoDesc: '', notes: '' };
  return [
    { ...base, id: uid(), name: 'الباكدج الأولى', price: 7000, includes: ['photos', 'session', 'hall', 'flash'], albumDesc: '', extra: '' },
    { ...base, id: uid(), name: 'الباكدج التانية', price: 8000, includes: ['photos', 'session', 'hall', 'flash', 'photobook', 'poster'], albumDesc: 'فوتوبوك هاند ميد 4 صفحات 30×45', extra: 'تابلوه خشب 40×50' },
    { ...base, id: uid(), name: 'الباكدج التالتة', price: 9000, includes: ['photos', 'session', 'hall', 'flash', 'photobook', 'poster'], albumDesc: 'فوتوبوك هاند ميد 4 صفحات 30×60', extra: 'تابلوه خشب 50×70' },
  ];
}
// Price list v2 (Dec 2026). Types not listed here (كتب كتاب، سيشن كاجول، عيد ميلاد، مناسبة تانية) are priced per deal.
function morePackages() {
  const P = (eventType, name, price, includes, more = {}) => ({ id: uid(), eventType, name, price, includes, photoCount: '', albumDesc: '', extra: '', videoDesc: '', hours: '', photographers: '', notes: '', ...more });
  return [
    P('خطوبة', 'الباكدج الأولى', 5500, ['photos', 'session', 'hall', 'flash'], { photoCount: 'الصور على فلاشة' }),
    P('خطوبة', 'الباكدج التانية', 6500, ['photos', 'session', 'hall', 'flash', 'photobook', 'poster'], { photoCount: 'الصور على فلاشة', albumDesc: 'فوتوبوك 4 صفحات 30×45', extra: 'صورة خشب 30×40' }),
    P('حنّة', 'الباكدج الأولى', 2500, ['photos', 'hall', 'flash'], { photoCount: 'الصور على فلاشة' }),
    P('حنّة', 'الباكدج التانية', 5000, ['photos', 'session', 'hall', 'flash'], { photoCount: 'فلاشة عليها الصور' }),
    P('سيشن خارجي', 'الباكدج الأولى', 4000, ['outdoor', 'link'], { photoCount: 'الصور على لينك' }),
    P('سيشن خارجي', 'الباكدج التانية', 5000, ['outdoor', 'photobook', 'poster', 'link'], { photoCount: 'باقي الصور على لينك', albumDesc: 'فوتوبوك 4 صفحات 30×45', extra: 'صورة خشب 50×40' }),
    P('سيشن ميكب', 'سيشن ميكب في السنتر', 1000, ['makeup']),
    P('سيشن ميكب', 'سيشن ميكب في الفندق', 2000, ['makeup']),
  ];
}
function defaultPackages() { return [...weddingPackages(), ...morePackages()]; }
// Brings an older price list up to PKG_SEED. Returns true when it changed something.
function migratePackages(d) {
  if ((d.settings.pkgSeed || 0) >= PKG_SEED) return false;
  d.packages.forEach((p) => { if (!p.eventType) p.eventType = 'فرح'; });
  const have = new Set(d.packages.map((p) => pkgType(p)));
  d.packages.push(...morePackages().filter((p) => !have.has(p.eventType)));
  d.settings.depositPercent = 0; // the photographer agrees the deposit per booking
  d.settings.pkgSeed = PKG_SEED;
  return true;
}
function defaultAddons() {
  return [
    { id: uid(), name: 'سيشن ميكب في السنتر', price: 1000 },
    { id: uid(), name: 'سيشن ميكب في الفندق', price: 2000 },
  ];
}
function seed() {
  return {
    v: 1,
    settings: { ...SETTING_DEFAULTS, blockedDays: [], pkgSeed: PKG_SEED },
    packages: defaultPackages(),
    addonPresets: defaultAddons(),
    bookings: [],
  };
}
function normalize(d) {
  d.settings = Object.assign({ ...SETTING_DEFAULTS, blockedDays: [] }, d.settings || {});
  d.packages = Array.isArray(d.packages) ? d.packages : [];
  // Replace the placeholder packages shipped in v1.0 with the real price list.
  if (d.packages.length && d.packages.every((p) => String(p.notes || '').startsWith('مثال'))) d.packages = defaultPackages();
  if (!Array.isArray(d.addonPresets)) d.addonPresets = defaultAddons();
  if (!CLOUD) migratePackages(d); // with the cloud on, applyCatalog migrates the shared copy
  d.bookings = Array.isArray(d.bookings) ? d.bookings : [];
  d.bookings.forEach((b) => {
    b.payments = b.payments || []; b.addons = b.addons || []; b.includes = b.includes || []; b.stages = b.stages || {};
  });
  return d;
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.bookings)) return normalize(d);
    }
  } catch (e) { console.error(e); }
  return seed();
}
let persistAsked = false;
function saveLocal() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch (e) {
    toast('مش قادر أحفظ — المساحة مليانة؟');
  }
}
function save() {
  saveLocal();
  if (CLOUD && window.Cloud && window.Cloud.isOwner) window.Cloud.push(db);
  if (!persistAsked && navigator.storage && navigator.storage.persist) {
    persistAsked = true;
    navigator.storage.persist().catch(() => {});
  }
}
let db = load();
if (!localStorage.getItem(KEY)) save();

/* ================= Router ================= */
let lastPath = null;
function parseHash() {
  const h = location.hash.slice(1) || '/';
  const [path, q] = h.split('?');
  return { parts: path.split('/').filter(Boolean), params: new URLSearchParams(q || '') };
}
function setActiveNav(parts) {
  const map = { '': 'home', bookings: 'bookings', booking: parts[1] === 'new' ? 'new' : 'bookings', calendar: 'calendar', packages: 'packages', package: 'packages', settings: 'settings' };
  const key = map[parts[0] || ''] || '';
  $$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === key));
}
function render() {
  const { parts, params } = parseHash();
  const path = parts.join('/');
  const view = $('#view');
  view.onclick = view.oninput = view.onchange = null;
  setActiveNav(parts);
  const C = window.Cloud;
  const gated = CLOUD && !(C && C.isOwner && cloudState.bookings && cloudState.catalog);
  document.body.classList.toggle('gated', gated);
  if (gated) { viewGate(view); lastPath = null; return; }
  $('#brandName').textContent = db.settings.studioName || 'Mena Mokbel';
  try {
    const [a, b, c] = parts;
    if (!a) viewHome(view);
    else if (a === 'bookings') viewBookings(view);
    else if (a === 'booking' && b === 'new') viewBookingForm(view, null, params);
    else if (a === 'booking' && c === 'edit') viewBookingForm(view, b, params);
    else if (a === 'booking' && b) viewBookingDetail(view, b);
    else if (a === 'calendar') viewCalendar(view, params);
    else if (a === 'packages') viewPackages(view);
    else if (a === 'package') viewPackageForm(view, b === 'new' ? null : b, params);
    else if (a === 'settings') viewSettings(view);
    else notFound(view);
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="page"><div class="empty"><p>حصل خطأ: ${esc(e.message)}</p><a class="btn btn-ghost" href="#/">الرئيسية</a></div></div>`;
  }
  if (path !== lastPath) { window.scrollTo(0, 0); lastPath = path; }
}
function notFound(view) {
  view.innerHTML = `<div class="page"><div class="empty"><p>الصفحة دي مش موجودة.</p><a class="btn btn-ghost" href="#/">الرئيسية</a></div></div>`;
}

/* ================= Shared pieces ================= */
function bookingCard(b) {
  const t = totals(b);
  const d = parseDate(b.date);
  const cancelled = b.status === 'cancelled';
  let money_ = '';
  if (!cancelled && t.total > 0) money_ = t.remaining > 0 ? `<span class="due">باقي ${money(t.remaining)}</span>` : `<span class="paid">خالص</span>`;
  const meta = [b.eventType, b.venue, timeRange(b)].filter(Boolean).map(esc).join(' · ');
  return `<a class="bcard ${cancelled ? 'is-cancelled' : ''}" href="#/booking/${b.id}">
    <div class="bdate"><span class="bd-day">${b.date ? d.getDate() : '؟'}</span><span class="bd-mon">${b.date ? MONTHS[d.getMonth()] : ''}</span><span class="bd-wd">${b.date ? WEEKDAYS[d.getDay()] : ''}</span></div>
    <div class="bbody">
      <div class="bnames">${esc(names(b))}</div>
      <div class="bmeta">${meta}</div>
      <div class="brow">${statusPill(b.status)}${b.pkgName ? `<span class="tag">${esc(b.pkgName)}</span>` : ''}${b.demo ? '<span class="tag demo">تجريبي</span>' : ''}${money_}</div>
    </div>
  </a>`;
}
function emptyState(msg, cta = true) {
  return `<div class="empty"><div class="empty-mark" aria-hidden="true"></div><p>${msg}</p>${cta ? '<a class="btn btn-primary" href="#/booking/new">+ سجّل أول حجز</a>' : ''}</div>`;
}

/* ================= Home ================= */
function viewHome(view) {
  const t = todayStr(), ym = t.slice(0, 7);
  const active = db.bookings.filter((b) => b.status !== 'cancelled');
  const upcoming = active.filter((b) => b.date >= t).sort(byDateAsc);
  const next = upcoming[0];
  const monthCount = active.filter((b) => (b.date || '').startsWith(ym)).length;
  const collected = db.bookings.reduce((s, b) => s + b.payments.filter((p) => (p.date || '').startsWith(ym)).reduce((a, p) => a + num(p.amount), 0), 0);
  const outstanding = active.reduce((s, b) => s + Math.max(0, totals(b).remaining), 0);
  const inWork = active.filter((b) => b.status === 'shot').sort((a, b) => (a.deliveryDue || '9999').localeCompare(b.deliveryDue || '9999'));
  const overdue = inWork.filter((b) => b.deliveryDue && b.deliveryDue < t);
  const needBackup = db.bookings.length > 0 && (!db.settings.lastBackup || Date.now() - db.settings.lastBackup > 14 * 864e5);
  const studio = esc(db.settings.studioName || 'Mena Mokbel');

  let html = `<div class="page">
    <header class="page-head home-head">
      <div class="grow"><h1 class="home-logo only-mobile"><img src="icons/logo.png" alt="${studio}" width="622" height="218"></h1><div class="eyebrow">${longDate(t)}</div></div>
      <a class="icon-btn only-mobile" href="#/settings" aria-label="الإعدادات">${I.gear}</a>
    </header>`;

  if (CLOUD && cloudRequests.length) {
    html += `<div class="sec-head"><h2>طلبات حجز جديدة <span class="count">${cloudRequests.length}</span></h2></div>
      <div class="blist">${cloudRequests.map(requestCard).join('')}</div>`;
  }

  if (!db.bookings.length) {
    html += emptyState('مفيش حجوزات لسه. ابدأ بتسجيل أول فرح، وعدّل الباكدجات بأسعارك من صفحة الباكدجات.');
    view.innerHTML = html + '</div>';
    view.onclick = onRequestClick;
    return;
  }

  if (needBackup && !CLOUD) {
    html += `<a class="notice" href="#/settings"><b>خد نسخة احتياطية</b><span>الداتا متسجلة على الجهاز ده بس — نزّل نسخة كل فترة علشان متضيعش.</span></a>`;
  }

  if (next) {
    const nt = totals(next);
    html += `<a class="hero" href="#/booking/${next.id}">
      <div class="hero-label">الحجز الجاي · <b>${relDays(next.date)}</b></div>
      <div class="hero-names">${esc(names(next))}</div>
      <div class="hero-meta">${esc(next.eventType)} · ${longDate(next.date)}${next.startTime ? ' · ' + timeRange(next) : ''}</div>
      ${next.venue ? `<div class="hero-meta">${esc(next.venue)}</div>` : ''}
      <div class="hero-foot">${statusPill(next.status)}${next.pkgName ? `<span class="tag">${esc(next.pkgName)}</span>` : ''}${nt.remaining > 0 ? `<span class="hero-due">باقي ${money(nt.remaining)}</span>` : ''}</div>
    </a>`;
  }

  html += `<div class="stats">
    <div class="stat"><div class="k">حجوزات الشهر ده</div><div class="v">${monthCount}</div></div>
    <div class="stat"><div class="k">اتحصّل الشهر ده</div><div class="v">${money(collected)}</div></div>
    <div class="stat"><div class="k">فلوس لسه عند العملاء</div><div class="v">${money(outstanding)}</div></div>
    <div class="stat ${overdue.length ? 'stat-alert' : ''}"><div class="k">تسليمات متأخرة</div><div class="v">${overdue.length}</div></div>
  </div>`;

  const rest = upcoming.slice(1, 7);
  if (rest.length) {
    html += `<div class="sec-head"><h2>الجاي</h2><a href="#/bookings">الكل</a></div><div class="blist">${rest.map(bookingCard).join('')}</div>`;
  }
  if (inWork.length) {
    html += `<div class="sec-head"><h2>شغل محتاج يتسلّم</h2></div><div class="blist">${inWork.map((b) => {
      const late = b.deliveryDue && b.deliveryDue < t;
      const done = STAGES.filter(([k]) => b.stages[k]).length;
      return `<a class="wcard ${late ? 'late' : ''}" href="#/booking/${b.id}">
        <div class="grow"><div class="bnames">${esc(names(b))}</div>
        <div class="bmeta">${shortDate(b.date)} · ${done}/${STAGES.length} مراحل</div></div>
        <div class="wdue">${b.deliveryDue ? (late ? 'متأخر ' + daysWord(-daysFromToday(b.deliveryDue)) : 'التسليم ' + shortDate(b.deliveryDue)) : 'مفيش ميعاد تسليم'}</div>
      </a>`;
    }).join('')}</div>`;
  }
  view.innerHTML = html + '</div>';
  view.onclick = onRequestClick;
}

/* ================= Bookings list ================= */
const listState = { q: '', status: 'all', when: 'upcoming' };
function viewBookings(view) {
  view.innerHTML = `<div class="page">
    <header class="page-head"><h1>الحجوزات</h1><a class="btn btn-primary btn-sm" href="#/booking/new">+ حجز</a></header>
    <label class="search">${I.search}<input id="q" type="search" placeholder="دوّر بالاسم، الموبايل، القاعة…" value="${esc(listState.q)}" autocomplete="off"></label>
    <div class="seg seg-tabs" id="when">
      ${[['upcoming', 'الجاية'], ['past', 'اللي فاتت'], ['all', 'الكل']].map(([k, l]) => `<button type="button" data-when="${k}" class="seg-btn ${listState.when === k ? 'on' : ''}">${l}</button>`).join('')}
    </div>
    <div class="chips chips-scroll" id="stf">
      <button type="button" data-st="all" class="fchip ${listState.status === 'all' ? 'on' : ''}">كل الحالات</button>
      ${Object.entries(STATUSES).map(([k, v]) => `<button type="button" data-st="${k}" class="fchip ${listState.status === k ? 'on' : ''}">${v.label}</button>`).join('')}
    </div>
    <div id="blist"></div>
  </div>`;
  const renderList = () => {
    const t = todayStr();
    const q = arDigits(listState.q.trim().toLowerCase());
    let items = db.bookings.filter((b) => {
      if (listState.status !== 'all' && b.status !== listState.status) return false;
      if (listState.when === 'upcoming' && b.date < t) return false;
      if (listState.when === 'past' && b.date >= t) return false;
      if (q) {
        const hay = [b.groom, b.bride, b.phone1, b.phone2, b.venue, b.address, b.notes, b.pkgName, b.eventType].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    items.sort(listState.when === 'upcoming' ? byDateAsc : byDateDesc);
    if (!items.length) {
      $('#blist').innerHTML = db.bookings.length ? `<div class="empty small"><p>مفيش نتايج.</p></div>` : emptyState('مفيش حجوزات لسه.');
      return;
    }
    let html = '', lastM = '';
    for (const b of items) {
      const m = (b.date || '').slice(0, 7);
      if (m !== lastM) {
        const d = parseDate(b.date);
        html += `${lastM ? '</div>' : ''}<div class="month-h">${MONTHS[d.getMonth()]} ${d.getFullYear()}</div><div class="blist">`;
        lastM = m;
      }
      html += bookingCard(b);
    }
    $('#blist').innerHTML = html + '</div>';
  };
  renderList();
  view.oninput = (e) => { if (e.target.id === 'q') { listState.q = e.target.value; renderList(); } };
  view.onclick = (e) => {
    const w = e.target.closest('[data-when]');
    if (w) { listState.when = w.dataset.when; $$('#when .seg-btn').forEach((x) => x.classList.toggle('on', x === w)); renderList(); }
    const s = e.target.closest('[data-st]');
    if (s) { listState.status = s.dataset.st; $$('#stf .fchip').forEach((x) => x.classList.toggle('on', x === s)); renderList(); }
  };
}

/* ================= Booking form ================= */
// Occasions with no hall: the form drops the venue and address fields.
const noVenue = (type) => type === 'سيشن خارجي';
function field(name, label, value, attrs = '') {
  return `<label class="field"><span>${label}</span><input name="${name}" value="${esc(value)}" ${attrs}></label>`;
}
function addonRow(a = {}) {
  return `<div class="addon-row"><input name="addonName" placeholder="الإضافة" value="${esc(a.name)}"><input name="addonPrice" class="ltr" type="text" inputmode="decimal" placeholder="السعر" value="${esc(a.price)}"><button type="button" class="icon-btn" data-del-addon aria-label="شيل">${I.x}</button></div>`;
}
function viewBookingForm(view, id, params) {
  const existing = id ? db.bookings.find((x) => x.id === id) : null;
  if (id && !existing) return notFound(view);
  const b = existing ? JSON.parse(JSON.stringify(existing)) : {
    id: uid(), eventType: 'فرح', status: 'tentative', date: params.get('date') || '', startTime: '', endTime: '',
    groom: '', bride: '', phone1: '', phone2: '', venue: '', address: '', mapLink: '', prep: '',
    packageId: '', pkgName: '', pkgDetails: null, includes: [], agreedPrice: '', addons: [], extraFees: '', discount: '',
    payments: [], deliveryDue: '', stages: {}, notes: '',
  };
  const req = !existing && params.get('req') ? cloudRequests.find((r) => r.id === params.get('req')) : null;
  if (req) {
    Object.assign(b, {
      groom: req.groom || '', bride: req.bride || '', phone1: req.phone || '', date: req.date || '', venue: req.venue || '',
      eventType: EVENT_TYPES.includes(req.eventType) ? req.eventType : 'فرح', notes: req.notes || '',
      addons: (req.addons || []).map((a) => ({ name: a.name, price: num(a.price) })),
    });
    const rp = db.packages.find((x) => x.id === req.packageId);
    if (rp) { b.packageId = rp.id; b.includes = [...(rp.includes || [])]; b.agreedPrice = rp.price; }
  }
  // Only the chosen occasion's packages; a type with none is priced per deal.
  const pkgField = (type, selId) => {
    const list = pkgsFor(type);
    const sel = db.packages.find((p) => p.id === selId);
    let opts = list.map((p) => `<option value="${p.id}" ${selId === p.id ? 'selected' : ''}>${esc(p.name)} — ${money(p.price)}</option>`).join('');
    if (selId && !sel) opts += `<option value="${esc(selId)}" selected>${esc(b.pkgName)} (اتمسحت من الباكدجات)</option>`;
    else if (sel && pkgType(sel) !== type) opts += `<option value="${sel.id}" selected>${esc(sel.name)} — ${esc(pkgType(sel))}</option>`;
    if (!list.length && !selId) return `<input type="hidden" name="packageId" value=""><p class="hint open-price">${esc(type)}: السعر مفتوح — اكتب السعر اللي اتفقتوا عليه تحت.</p>`;
    return `<label class="field"><span>باكدج ${esc(type)}</span><select name="packageId"><option value="">— من غير باكدج / اتفاق خاص —</option>${opts}</select></label>`;
  };
  const dep = db.settings.depositPercent;

  view.innerHTML = `<div class="page">
  <header class="page-head"><a class="icon-btn" href="${existing ? '#/booking/' + b.id : '#/bookings'}" aria-label="رجوع">${I.back}</a><h1>${existing ? 'تعديل الحجز' : req ? 'تسجيل طلب حجز' : 'حجز جديد'}</h1></header>
  <form id="bform" class="form" novalidate autocomplete="off">
    <section class="card fsec"><h2>المناسبة</h2>
      <div class="chips">${EVENT_TYPES.map((t) => `<label class="chip"><input type="radio" name="eventType" value="${t}" ${b.eventType === t ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
    </section>

    <section class="card fsec"><h2>العميل</h2>
      <div class="grid2">
        ${field('groom', 'العريس', b.groom, 'autocapitalize="words"')}
        ${field('bride', 'العروسة', b.bride, 'autocapitalize="words"')}
        ${field('phone1', 'موبايل العريس', b.phone1, 'type="tel" inputmode="tel" class="ltr"')}
        ${field('phone2', 'موبايل العروسة', b.phone2, 'type="tel" inputmode="tel" class="ltr"')}
      </div>
    </section>

    <section class="card fsec"><h2>الميعاد والمكان</h2>
      <div class="grid3">
        <label class="field span2"><span>التاريخ *</span><input name="date" type="date" value="${esc(b.date)}" required></label>
        <label class="field"><span>من الساعة</span><input name="startTime" type="time" value="${esc(b.startTime)}"></label>
        <label class="field"><span>لحد الساعة</span><input name="endTime" type="time" value="${esc(b.endTime)}"></label>
      </div>
      <div id="conflict" class="warn-box" hidden></div>
      <div id="venueBox" ${noVenue(b.eventType) ? 'hidden' : ''}>
        ${field('venue', 'القاعة / المكان', b.venue)}
        ${field('address', 'العنوان', b.address)}
      </div>
      ${field('mapLink', 'لينك اللوكيشن (جوجل ماب)', b.mapLink, 'type="url" inputmode="url" class="ltr" placeholder="https://maps.app.goo.gl/…"')}
      <label class="field"><span>التجهيزات والسيشن</span><textarea name="prep" rows="2" placeholder="مثلًا: تجهيزات العروسة في بيوتي سنتر … الساعة 2، سيشن في … الساعة 5">${esc(b.prep)}</textarea></label>
    </section>

    <section class="card fsec"><h2>الباكدج والاتفاق</h2>
      <div id="pkgBox">${pkgField(b.eventType, b.packageId)}</div>
      <div class="field"><span>بيشمل إيه</span>
        <div class="chips" id="incChips">${INCLUDES.map(([k, l]) => `<label class="chip"><input type="checkbox" name="includes" value="${k}" ${b.includes.includes(k) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      </div>
      <div class="grid2">
        ${field('agreedPrice', 'السعر المتفق عليه', b.agreedPrice, 'type="text" inputmode="decimal" class="ltr" placeholder="0"')}
        ${field('discount', 'خصم', b.discount, 'type="text" inputmode="decimal" class="ltr" placeholder="0"')}
      </div>
      <div class="field"><span>إضافات</span>
        ${db.addonPresets.length ? `<div class="chips preset-chips">${db.addonPresets.map((a) => `<button type="button" class="fchip" data-preset="${a.id}">+ ${esc(a.name)} · ${money(a.price)}</button>`).join('')}</div>` : ''}
        <div id="addons">${b.addons.map(addonRow).join('')}</div>
        <button type="button" class="btn btn-ghost btn-sm" id="addAddon">+ إضافة تانية</button>
      </div>
      ${field('extraFees', 'مصاريف زيادة (مواصلات، محافظة تانية…)', b.extraFees, 'type="text" inputmode="decimal" class="ltr" placeholder="0"')}
      <div class="total-line"><span>الإجمالي</span><b id="totalOut">0 ج.م</b></div>
      <label class="field" style="margin-top:14px"><span>اتفاقات تانية تظهر للعميل في لينك الاتفاق</span><textarea name="clientNotes" rows="3" placeholder="مثلًا: السيشن في جنينة … · التسليم على فلاشة العميل · الدفعة التانية قبل الفرح بأسبوع">${esc(b.clientNotes || '')}</textarea></label>
    </section>

    ${existing ? '' : `<section class="card fsec"><h2>العربون</h2>
      <div class="grid2">
        ${field('depAmount', 'مبلغ العربون', '', 'type="text" inputmode="decimal" class="ltr" placeholder="0"')}
        <label class="field"><span>اتدفع إزاي</span><select name="depMethod">${PAY_METHODS.map((m) => `<option>${m}</option>`).join('')}</select></label>
      </div>
      <label class="field"><span>تاريخ الدفع</span><input name="depDate" type="date" value="${todayStr()}"></label>
      <p class="hint" id="depHint"></p>
    </section>`}

    <section class="card fsec"><h2>الحالة والتسليم</h2>
      <div class="chips">${Object.entries(STATUSES).map(([k, v]) => `<label class="chip"><input type="radio" name="status" value="${k}" ${b.status === k ? 'checked' : ''}><span>${v.label}</span></label>`).join('')}</div>
      <label class="field" style="margin-top:14px"><span>آخر ميعاد لتسليم الشغل</span><input name="deliveryDue" type="date" value="${esc(b.deliveryDue)}"></label>
    </section>

    <section class="card fsec"><h2>ملاحظات ليك بس</h2>
      <textarea name="notes" rows="4" placeholder="طلبات العميل، لقطات معينة، ناس مهمين لازم يتصوروا…">${esc(b.notes)}</textarea>
    </section>

    <div class="savebar"><button class="btn btn-primary btn-lg" type="submit">حفظ الحجز</button></div>
  </form></div>`;

  const form = $('#bform');
  let priceTouched = !!existing && b.agreedPrice !== '';

  const calc = () => {
    const fd = new FormData(form);
    const addons = fd.getAll('addonPrice').reduce((s, v) => s + num(v), 0);
    const total = num(fd.get('agreedPrice')) + addons + num(fd.get('extraFees')) - num(fd.get('discount'));
    $('#totalOut').textContent = money(total);
    const hint = $('#depHint');
    if (hint) hint.textContent = total > 0 && dep ? `العربون عادةً ${dep}% = ${money(total * dep / 100)}` : '';
  };
  const checkConflict = () => {
    const d = form.date.value;
    const box = $('#conflict');
    const others = d ? db.bookings.filter((x) => x.id !== b.id && x.date === d && x.status !== 'cancelled') : [];
    box.hidden = !others.length;
    box.innerHTML = others.length ? `⚠ فيه حجز تاني في نفس اليوم: ${others.map((o) => `<b>${esc(names(o))}</b>${o.startTime ? ' (' + timeRange(o) + ')' : ''}`).join('، ')}` : '';
  };
  calc(); checkConflict();

  view.oninput = (e) => {
    if (e.target.name === 'agreedPrice') priceTouched = e.target.value !== '';
    calc();
  };
  let lastStatus = b.status;
  view.onchange = (e) => {
    if (e.target.name === 'status') {
      if (e.target.value === 'cancelled' && lastStatus !== 'cancelled') {
        confirmCancel().then((yes) => {
          if (yes) lastStatus = 'cancelled';
          else { const prev = form.querySelector(`input[name="status"][value="${lastStatus}"]`); if (prev) prev.checked = true; }
        });
      } else lastStatus = e.target.value;
    }
    if (e.target.name === 'date') checkConflict();
    if (e.target.name === 'eventType') {
      $('#venueBox').hidden = noVenue(e.target.value);
      const cur = form.packageId.value;
      const keep = cur && pkgsFor(e.target.value).some((p) => p.id === cur);
      $('#pkgBox').innerHTML = pkgField(e.target.value, keep ? cur : '');
      if (cur && !keep) { // the old package belongs to another occasion
        $$('#incChips input').forEach((cb) => { cb.checked = false; });
        if (!priceTouched) form.agreedPrice.value = '';
        calc();
      }
    }
    if (e.target.name === 'packageId') {
      const p = db.packages.find((x) => x.id === e.target.value);
      if (p) {
        $$('#incChips input').forEach((cb) => { cb.checked = (p.includes || []).includes(cb.value); });
        if (!priceTouched) form.agreedPrice.value = p.price || '';
      }
      calc();
    }
  };
  view.onclick = (e) => {
    if (e.target.closest('#addAddon')) { $('#addons').insertAdjacentHTML('beforeend', addonRow()); $('#addons .addon-row:last-child input').focus(); }
    const pr = e.target.closest('[data-preset]');
    if (pr) {
      const a = db.addonPresets.find((x) => x.id === pr.dataset.preset);
      if (a) { $('#addons').insertAdjacentHTML('beforeend', addonRow({ name: a.name, price: a.price })); calc(); toast('اتضاف: ' + a.name); }
    }
    const del = e.target.closest('[data-del-addon]');
    if (del) { del.closest('.addon-row').remove(); calc(); }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const g = (k) => String(fd.get(k) ?? '').trim();
    if (!g('date')) { toast('لازم تحدد التاريخ'); form.date.focus(); return; }
    if (!g('groom') && !g('bride')) { toast('اكتب اسم العميل'); form.groom.focus(); return; }

    const prevPkg = b.packageId;
    Object.assign(b, {
      eventType: g('eventType') || 'فرح', groom: g('groom'), bride: g('bride'), phone1: g('phone1'), phone2: g('phone2'),
      date: g('date'), startTime: g('startTime'), endTime: g('endTime'), venue: noVenue(g('eventType')) ? '' : g('venue'), address: noVenue(g('eventType')) ? '' : g('address'),
      mapLink: g('mapLink'), prep: g('prep'), packageId: g('packageId'), includes: fd.getAll('includes'),
      agreedPrice: num(g('agreedPrice')), discount: num(g('discount')), extraFees: num(g('extraFees')),
      status: g('status') || 'tentative', deliveryDue: g('deliveryDue'), notes: g('notes'), clientNotes: g('clientNotes'),
    });
    const an = fd.getAll('addonName'), ap = fd.getAll('addonPrice');
    b.addons = an.map((n, i) => ({ name: String(n).trim(), price: num(ap[i]) })).filter((a) => a.name || a.price);

    // Snapshot the package at booking time so later price edits don't change past deals.
    if (!b.packageId) { b.pkgName = ''; b.pkgDetails = null; }
    else if (b.packageId !== prevPkg || !existing) {
      const p = db.packages.find((x) => x.id === b.packageId);
      if (p) { b.pkgName = p.name; b.pkgDetails = Object.fromEntries(PKG_FIELDS.map(([k]) => [k, p[k] || ''])); }
    }

    if (!existing) {
      const depAmount = num(g('depAmount'));
      if (depAmount > 0) {
        b.payments.push({ id: uid(), kind: 'deposit', amount: depAmount, method: g('depMethod'), date: g('depDate') || todayStr(), note: '' });
        if (b.status === 'tentative') b.status = 'confirmed';
      }
      b.createdAt = Date.now();
      db.bookings.push(b);
      if (req) { window.Cloud.deleteRequest(req.id); cloudRequests = cloudRequests.filter((r) => r.id !== req.id); }
    } else {
      db.bookings[db.bookings.findIndex((x) => x.id === b.id)] = b;
    }
    b.updatedAt = Date.now();
    save();
    toast('اتحفظ ✓');
    location.hash = '#/booking/' + b.id;
  });
}

/* ================= Booking detail ================= */
function summaryText(b) {
  const t = totals(b);
  const lines = [
    `حجز ${b.eventType} — ${names(b)}`,
    `📅 ${longDate(b.date)}${b.startTime ? ' · ' + timeRange(b) : ''}`,
  ];
  if (b.venue) lines.push(`📍 ${b.venue}${b.address ? ' — ' + b.address : ''}`);
  if (b.pkgName || b.includes.length) lines.push(`📦 ${b.pkgName || 'اتفاق خاص'}${b.includes.length ? ': ' + b.includes.map((k) => INC_LABEL[k]).join('، ') : ''}`);
  b.addons.forEach((a) => lines.push(`➕ ${a.name}: ${money(a.price)}`));
  lines.push(`💰 الإجمالي: ${money(t.total)}`);
  lines.push(`✅ المدفوع: ${money(t.paid)}`);
  if (t.remaining > 0) lines.push(`⏳ الباقي: ${money(t.remaining)}`);
  if (b.shareId) lines.push('', `📄 كل تفاصيل الاتفاق: ${agreementUrl(b)}`);
  lines.push('', `— ${db.settings.studioName}`);
  return lines.join('\n');
}
function contactRow(label, phone, b) {
  if (!phone) return '';
  return `<div class="contact">
    <div class="grow"><div class="k">${label}</div><div class="num">${esc(phone)}</div></div>
    <a class="icon-btn" href="tel:${esc(arDigits(phone).replace(/[^\d+]/g, ''))}" aria-label="اتصال">${I.phone}</a>
    <a class="icon-btn wa" href="${waLink(phone)}" target="_blank" rel="noopener" aria-label="واتساب">${I.chat}</a>
  </div>`;
}
function row(k, v, cls = '') { return v || v === 0 ? `<div class="row ${cls}"><span class="k">${k}</span><span class="v">${v}</span></div>` : ''; }

function viewBookingDetail(view, id) {
  const b = db.bookings.find((x) => x.id === id);
  if (!b) return notFound(view);
  const t = totals(b);
  const today = todayStr();
  const mapHref = b.mapLink || (b.venue || b.address ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([b.venue, b.address].filter(Boolean).join(' ')) : '');
  const late = b.deliveryDue && b.deliveryDue < today && b.status !== 'delivered' && b.status !== 'cancelled';
  const det = b.pkgDetails ? PKG_FIELDS.map(([k, l]) => row(l, ltrDims(esc(b.pkgDetails[k])))).join('') : '';

  view.innerHTML = `<div class="page detail">
    <header class="page-head">
      <a class="icon-btn" href="#/bookings" aria-label="رجوع">${I.back}</a><div class="grow"></div>
      <a class="btn btn-ghost btn-sm" href="#/booking/${b.id}/edit">${I.edit} تعديل الحجز</a>
    </header>
    <div class="print-only print-head"><b>${esc(db.settings.studioName)}</b><span>${longDate(today)}</span></div>

    <section class="d-hero">
      <div class="d-type">${esc(b.eventType)}</div>
      <h1 class="d-names">${esc(names(b))}</h1>
      <div class="d-date">${longDate(b.date)}${b.status !== 'cancelled' ? `<span class="rel">${relDays(b.date)}</span>` : ''}</div>
    </section>

    <div class="seg status-seg no-print">${Object.entries(STATUSES).map(([k, v]) => `<button type="button" data-status="${k}" class="seg-btn ${v.cls} ${k === b.status ? 'on' : ''}">${v.label}</button>`).join('')}</div>

    ${b.phone1 || b.phone2 ? `<section class="card"><h2>التواصل</h2>${contactRow('العريس' + (b.groom ? ' — ' + esc(b.groom) : ''), b.phone1)}${contactRow('العروسة' + (b.bride ? ' — ' + esc(b.bride) : ''), b.phone2)}</section>` : ''}

    <section class="card"><h2>الميعاد والمكان</h2>
      <div class="rows">
        ${row('الوقت', timeRange(b) || '—')}
        ${row('المكان', esc(b.venue) || '—')}
        ${row('العنوان', esc(b.address))}
      </div>
      ${b.prep ? `<div class="sub-block"><div class="k">التجهيزات والسيشن</div><div class="notes">${esc(b.prep)}</div></div>` : ''}
      ${mapHref ? `<a class="btn btn-ghost btn-sm no-print" href="${esc(mapHref)}" target="_blank" rel="noopener">${I.pin} افتح الخريطة</a>` : ''}
    </section>

    <section class="card"><h2>الباكدج</h2>
      <div class="pkg-name">${esc(b.pkgName) || 'اتفاق خاص'}</div>
      ${b.includes.length ? `<div class="inc">${b.includes.map((k) => `<span class="tag">${INC_LABEL[k] || k}</span>`).join('')}</div>` : ''}
      ${det ? `<div class="rows">${det}</div>` : ''}
    </section>

    <section class="card money"><h2>الحساب</h2>
      <div class="rows">
        ${row('السعر المتفق عليه', money(b.agreedPrice))}
        ${b.addons.map((a) => row('+ ' + esc(a.name || 'إضافة'), money(a.price))).join('')}
        ${num(b.extraFees) ? row('مصاريف زيادة', money(b.extraFees)) : ''}
        ${num(b.discount) ? row('خصم', '− ' + money(b.discount)) : ''}
        ${row('الإجمالي', money(t.total), 'strong')}
      </div>
      <h3>الدفعات</h3>
      ${b.payments.length ? b.payments.slice().sort((x, y) => (x.date || '').localeCompare(y.date || '')).map((p) => `<div class="pay">
        <div class="grow"><div><b>${PAY_KINDS[p.kind] || 'دفعة'}</b> · ${esc(p.method || '')}</div><div class="sub">${shortDate(p.date)}${p.note ? ' · ' + esc(p.note) : ''}</div></div>
        <b class="amt">${money(p.amount)}</b>
        <button class="icon-btn sm no-print" data-edit-pay="${p.id}" aria-label="عدّل الدفعة">${I.edit}</button>
      </div>`).join('') : '<p class="muted">مفيش دفعات متسجلة.</p>'}
      <button type="button" class="btn btn-ghost btn-sm no-print" data-act="pay">+ سجّل دفعة</button>
      <div class="balance ${t.remaining <= 0 ? 'is-paid' : ''}">
        <span>${t.remaining > 0 ? 'الباقي' : t.remaining < 0 ? 'مدفوع زيادة' : 'خالص'}</span><b>${money(Math.abs(t.remaining))}</b>
      </div>
    </section>

    <section class="card no-print"><h2>الشغل بعد الفرح</h2>
      ${STAGES.map(([k, l]) => `<label class="check"><input type="checkbox" data-stage="${k}" ${b.stages[k] ? 'checked' : ''}><span>${l}</span></label>`).join('')}
      <div class="rows">${row('آخر ميعاد للتسليم', b.deliveryDue ? `${shortDate(b.deliveryDue)}${late ? ' <span class="pill st-late">متأخر</span>' : ''}` : 'مش محدد')}</div>
    </section>

    ${b.clientNotes ? `<section class="card"><h2>اتفاقات تانية</h2><div class="notes">${esc(b.clientNotes)}</div></section>` : ''}
    ${b.notes ? `<section class="card no-print"><h2>ملاحظات ليك بس</h2><div class="notes">${esc(b.notes)}</div></section>` : ''}

    ${agreementCard(b)}

    <div class="actions no-print">
      <a class="btn btn-primary" href="#/booking/${b.id}/edit">${I.edit} تعديل الحجز</a>
      <button type="button" class="btn btn-wa" data-act="share">${I.chat} ابعت ملخص الحجز للعميل</button>
      <button type="button" class="btn btn-danger" data-act="delete">${I.trash} امسح الحجز</button>
    </div>
  </div>`;

  const commit = (msg) => { b.updatedAt = Date.now(); save(); render(); if (msg) toast(msg); };
  // New payment (cur = null) or edit of an existing one.
  const paySheet = (cur) => {
    const kind = cur ? cur.kind : b.payments.length ? 'final' : 'deposit'; // new: amount defaults to the full remaining balance
    const amount = cur ? cur.amount : t.remaining > 0 ? Math.round(t.remaining) : '';
    const dlg = openSheet(`<h2>${cur ? 'تعديل الدفعة' : 'تسجيل دفعة'}</h2>
      <label class="field"><span>المبلغ</span><input name="amount" class="ltr" type="text" inputmode="decimal" required value="${esc(amount)}"></label>
      <div class="chips">${Object.entries(PAY_KINDS).map(([k, l]) => `<label class="chip"><input type="radio" name="kind" value="${k}" ${k === kind ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      <div class="grid2" style="margin-top:12px">
        <label class="field"><span>الطريقة</span><select name="method">${PAY_METHODS.map((m) => `<option ${cur && cur.method === m ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
        <label class="field"><span>التاريخ</span><input name="date" type="date" value="${esc(cur ? cur.date : todayStr())}"></label>
      </div>
      <label class="field"><span>ملاحظة</span><input name="note" placeholder="اختياري" value="${esc(cur ? cur.note : '')}"></label>
      <div class="sheet-actions"><button class="btn btn-primary" type="submit">حفظ الدفعة</button><button type="button" class="btn btn-ghost" data-close>إلغاء</button></div>
      ${cur ? `<button type="button" class="btn btn-danger btn-block" data-pay-del style="margin-top:10px">${I.trash} امسح الدفعة</button>` : ''}`,
    (fd) => {
      const val = num(fd.get('amount'));
      if (val <= 0) { toast('اكتب المبلغ'); return false; }
      const data = { kind: fd.get('kind') || 'installment', amount: val, method: fd.get('method'), date: fd.get('date') || todayStr(), note: String(fd.get('note') || '').trim() };
      if (cur) Object.assign(cur, data);
      else {
        b.payments.push({ id: uid(), ...data });
        if (b.status === 'tentative') b.status = 'confirmed';
      }
      commit(cur ? 'الدفعة اتعدلت ✓' : 'الدفعة اتسجلت ✓');
    });
    dlg.querySelector('[data-pay-del]')?.addEventListener('click', () => {
      dlg.close();
      ask('تمسح الدفعة دي؟').then((y) => { if (y) { b.payments = b.payments.filter((p) => p.id !== cur.id); commit('الدفعة اتمسحت'); } });
    });
  };

  view.onchange = (e) => {
    const k = e.target.dataset.stage;
    if (!k) return;
    b.stages[k] = e.target.checked;
    if (k === 'handover' && e.target.checked && (b.status === 'shot' || b.status === 'confirmed')) b.status = 'delivered';
    commit();
  };
  view.onclick = (e) => {
    const st = e.target.closest('[data-status]');
    if (st) {
      const setStatus = () => {
        b.status = st.dataset.status;
        if (b.status === 'delivered') b.stages.handover = true;
        commit('الحالة: ' + STATUSES[b.status].label);
      };
      if (st.dataset.status === 'cancelled' && b.status !== 'cancelled') confirmCancel().then((yes) => { if (yes) setStatus(); });
      else setStatus();
      return;
    }
    const ep = e.target.closest('[data-edit-pay]');
    if (ep) { paySheet(b.payments.find((p) => p.id === ep.dataset.editPay)); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'delete') {
      ask(`تمسح حجز ${names(b)} نهائيًا؟ مش هينفع ترجّعه.`).then((y) => {
        if (!y) return;
        db.bookings = db.bookings.filter((x) => x.id !== b.id);
        save(); toast('الحجز اتمسح'); location.hash = '#/bookings';
      });
    }
    if (act === 'mkshare') {
      b.shareId = newShareId();
      commit('لينك الاتفاق جاهز ✓');
      return;
    }
    if (act === 'copyshare') navigator.clipboard?.writeText(agreementUrl(b)).then(() => toast('اللينك اتنسخ ✓'), () => toast(agreementUrl(b)));
    if (act === 'sendshare') {
      const who = (b.groom || b.bride || '').trim();
      const st = agreementStatus(b).state;
      const text = `أهلًا${who ? ' ' + who : ''} 👋\n${st === 'changed' ? 'عدّلنا تفاصيل اتفاق الحجز. ' : ''}ده لينك اتفاق حجز ${b.eventType} يوم ${longDate(b.date)} — فيه كل اللي اتفقنا عليه: الميعاد، الباكدج، السعر، والدفعات.\nراجعه ولو كله تمام دوس «أنا موافق»:\n${agreementUrl(b)}\n\n— ${db.settings.studioName}`;
      const phone = b.phone1 || b.phone2;
      if (phone) window.open(waLink(phone, text), '_blank');
      else if (navigator.share) navigator.share({ text }).catch(() => {});
      else navigator.clipboard?.writeText(text).then(() => toast('الرسالة اتنسخت'));
    }
    if (act === 'rmshare') {
      ask('تقفل لينك الاتفاق؟ العميل مش هيقدر يفتحه تاني. الموافقات اللي فاتت هتفضل متسجلة هنا.', { ok: 'اقفل اللينك' })
        .then((y) => { if (y) { delete b.shareId; commit('اللينك اتقفل'); } });
      return;
    }
    if (act === 'share') {
      const text = summaryText(b);
      const phone = b.phone1 || b.phone2;
      if (phone) window.open(waLink(phone, text), '_blank');
      else if (navigator.share) navigator.share({ text }).catch(() => {});
      else navigator.clipboard?.writeText(text).then(() => toast('الملخص اتنسخ'));
    }
    if (act === 'pay') paySheet(null);
  };
}

/* ================= Calendar ================= */
function viewCalendar(view, params) {
  const t = todayStr();
  const m = /^\d{4}-\d{2}$/.test(params.get('m') || '') ? params.get('m') : t.slice(0, 7);
  const [y, mo] = m.split('-').map(Number);
  const first = new Date(y, mo - 1, 1);
  const daysIn = new Date(y, mo, 0).getDate();
  const lead = (first.getDay() + 1) % 7; // week starts Saturday
  const sel = params.get('d') || (t.startsWith(m) ? t : '');
  const ym = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  const prev = ym(new Date(y, mo - 2, 1)), next = ym(new Date(y, mo, 1));
  const byDay = {};
  db.bookings.filter((b) => (b.date || '').startsWith(m)).forEach((b) => (byDay[b.date] ||= []).push(b));
  const monthActive = Object.values(byDay).flat().filter((b) => b.status !== 'cancelled');
  const monthValue = monthActive.reduce((s, b) => s + totals(b).total, 0);

  const blocked = new Set(db.settings.blockedDays || []);
  const reqDays = new Set(cloudRequests.map((r) => r.date));
  const selReqs = sel ? cloudRequests.filter((r) => r.date === sel) : [];
  let cells = WD_SHORT_SAT.map((w) => `<div class="wd">${w}</div>`).join('');
  for (let i = 0; i < lead; i++) cells += '<div class="day blank"></div>';
  for (let d = 1; d <= daysIn; d++) {
    const ds = `${m}-${pad(d)}`;
    const list = (byDay[ds] || []).filter((b) => b.status !== 'cancelled');
    const cls = ['day', list.length ? 'has' : '', ds === t ? 'today' : '', ds === sel ? 'sel' : '', ds < t ? 'past' : '', blocked.has(ds) ? 'blocked' : '', reqDays.has(ds) ? 'req' : ''].join(' ');
    cells += `<a class="${cls}" href="#/calendar?m=${m}&d=${ds}"><span>${d}</span>${list.length > 1 ? `<span class="cnt">${list.length}</span>` : ''}</a>`;
  }
  const selList = sel ? (byDay[sel] || []).sort(byDateAsc) : [];

  view.innerHTML = `<div class="page">
    <header class="page-head"><h1>التقويم</h1><a class="btn btn-ghost btn-sm" href="#/calendar">النهارده</a></header>
    <div class="card cal-card">
      <div class="cal-head">
        <a class="icon-btn" href="#/calendar?m=${prev}" aria-label="الشهر اللي فات">${I.chevR}</a>
        <div class="cal-title">${MONTHS[mo - 1]} ${y}</div>
        <a class="icon-btn" href="#/calendar?m=${next}" aria-label="الشهر الجاي">${I.chevL}</a>
      </div>
      <div class="cal">${cells}</div>
      <div class="cal-sum">${monthActive.length} حجز في الشهر ده · ${money(monthValue)}</div>
    </div>
    ${sel ? `<div class="sec-head"><h2>${longDate(sel)}</h2><a class="btn btn-primary btn-sm" href="#/booking/new?date=${sel}">+ حجز في اليوم ده</a></div>
      ${CLOUD && sel >= t ? `<button type="button" class="btn btn-ghost btn-sm block-btn" data-act="block">${blocked.has(sel) ? '🔓 افتح اليوم ده للحجز أونلاين' : '🔒 اقفل اليوم ده (مش متاح للعملاء)'}</button>` : ''}
      ${selReqs.length ? `<div class="blist">${selReqs.map(requestCard).join('')}</div>` : ''}
      <div class="blist">${selList.length ? selList.map(bookingCard).join('') : selReqs.length ? '' : '<div class="empty small"><p>اليوم ده فاضي.</p></div>'}</div>` : ''}
    ${CLOUD ? '<div class="legend"><span><i class="lg has"></i>محجوز</span><span><i class="lg req"></i>فيه طلب</span><span><i class="lg blocked"></i>مقفول للعملاء</span></div>' : ''}
  </div>`;
  view.onclick = (e) => {
    if (e.target.closest('[data-act="block"]')) {
      const s = db.settings;
      s.blockedDays = blocked.has(sel) ? s.blockedDays.filter((d) => d !== sel) : [...(s.blockedDays || []), sel].sort();
      save(); render(); toast(blocked.has(sel) ? 'اليوم اتفتح للحجز' : 'اليوم اتقفل للعملاء');
      return;
    }
    onRequestClick(e);
  };
}

/* ================= Packages ================= */
function pkgCard(p) {
  const used = db.bookings.filter((b) => b.packageId === p.id).length;
  return `<a class="card pkg" href="#/package/${p.id}">
    <div class="pkg-top"><div class="pkg-name">${esc(p.name)}</div><div class="pkg-price">${money(p.price)}</div></div>
    <div class="inc">${(p.includes || []).map((k) => `<span class="tag">${INC_LABEL[k] || k}</span>`).join('')}</div>
    <div class="rows">${PKG_FIELDS.map(([k, l]) => row(l, ltrDims(esc(p[k])))).join('')}</div>
    ${p.notes ? `<p class="muted small">${esc(p.notes)}</p>` : ''}
    <div class="pkg-used">${used ? `اتحجزت ${used} مرة` : 'لسه ما اتحجزتش'}</div>
  </a>`;
}
function viewPackages(view) {
  view.innerHTML = `<div class="page">
    <header class="page-head"><h1>الباكدجات</h1><a class="btn btn-primary btn-sm" href="#/package/new">+ باكدج</a></header>
    <p class="muted intro">الباكدجات متقسمة حسب المناسبة: في الحجز بيظهر بس باكدجات المناسبة اللي اخترتها. المناسبة اللي ملهاش باكدجات سعرها مفتوح وبتكتبه في الحجز.</p>
    ${EVENT_TYPES.map((t) => {
      const list = pkgsFor(t);
      return `<section class="pkg-group">
        <div class="sec-head"><h2>${esc(t)}</h2><a class="btn btn-ghost btn-sm" href="#/package/new?type=${encodeURIComponent(t)}">+ باكدج ${esc(t)}</a></div>
        ${list.length ? `<div class="pkg-grid">${list.map(pkgCard).join('')}</div>` : '<p class="muted open-price">السعر مفتوح — بيتحدد مع العميل في كل حجز.</p>'}
      </section>`;
    }).join('')}

    <div class="sec-head"><h2>خدمات منفصلة</h2><button type="button" class="btn btn-ghost btn-sm" data-preset-edit="new">+ خدمة</button></div>
    <p class="muted intro">خدمات بتتباع لوحدها أو تتضاف على أي باكدج — بتظهر كزرار إضافة سريع في الحجز.</p>
    <div class="card">${db.addonPresets.length ? db.addonPresets.map((a) => `<div class="pay">
        <div class="grow"><b>${esc(a.name)}</b></div><b class="amt">${money(a.price)}</b>
        <button type="button" class="icon-btn sm" data-preset-edit="${a.id}" aria-label="تعديل">${I.edit}</button>
        <button type="button" class="icon-btn sm" data-preset-del="${a.id}" aria-label="امسح">${I.trash}</button>
      </div>`).join('') : '<p class="muted">مفيش خدمات.</p>'}</div>
  </div>`;
  view.onclick = (e) => {
    const ed = e.target.closest('[data-preset-edit]');
    if (ed) {
      const cur = db.addonPresets.find((x) => x.id === ed.dataset.presetEdit);
      openSheet(`<h2>${cur ? 'تعديل الخدمة' : 'خدمة جديدة'}</h2>
        <label class="field"><span>اسم الخدمة</span><input name="name" value="${esc(cur?.name)}" placeholder="مثلًا: سيشن ميكب في السنتر"></label>
        <label class="field"><span>السعر</span><input name="price" class="ltr" type="text" inputmode="decimal" value="${esc(cur?.price)}"></label>
        <div class="sheet-actions"><button class="btn btn-primary" type="submit">حفظ</button><button type="button" class="btn btn-ghost" data-close>إلغاء</button></div>`,
      (fd) => {
        const name = String(fd.get('name') || '').trim();
        if (!name) { toast('اكتب اسم الخدمة'); return false; }
        if (cur) Object.assign(cur, { name, price: num(fd.get('price')) });
        else db.addonPresets.push({ id: uid(), name, price: num(fd.get('price')) });
        save(); render(); toast('اتحفظ ✓');
      });
    }
    const del = e.target.closest('[data-preset-del]');
    if (del) {
      ask('تمسح الخدمة دي؟ الحجوزات القديمة مش هتتأثر.').then((y) => {
        if (!y) return;
        db.addonPresets = db.addonPresets.filter((x) => x.id !== del.dataset.presetDel);
        save(); render(); toast('الخدمة اتمسحت');
      });
    }
  };
}

function viewPackageForm(view, id, params) {
  const existing = id ? db.packages.find((p) => p.id === id) : null;
  if (id && !existing) return notFound(view);
  const qType = params && EVENT_TYPES.includes(params.get('type')) ? params.get('type') : 'فرح';
  const p = existing ? { ...existing, eventType: pkgType(existing) } : { id: uid(), eventType: qType, name: '', price: '', includes: ['photos'], notes: '' };
  view.innerHTML = `<div class="page">
    <header class="page-head"><a class="icon-btn" href="#/packages" aria-label="رجوع">${I.back}</a><h1>${existing ? 'تعديل الباكدج' : 'باكدج جديدة'}</h1></header>
    <form id="pform" class="form" novalidate autocomplete="off">
      <section class="card fsec">
        <div class="field"><span>المناسبة</span>
          <div class="chips">${EVENT_TYPES.map((t) => `<label class="chip"><input type="radio" name="eventType" value="${t}" ${p.eventType === t ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
        </div>
        <div class="grid2">
          ${field('name', 'اسم الباكدج *', p.name)}
          ${field('price', 'السعر', p.price, 'type="text" inputmode="decimal" class="ltr" placeholder="0"')}
        </div>
        <div class="field"><span>بتشمل إيه</span>
          <div class="chips">${INCLUDES.map(([k, l]) => `<label class="chip"><input type="checkbox" name="includes" value="${k}" ${(p.includes || []).includes(k) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
        </div>
      </section>
      <section class="card fsec"><h2>التفاصيل</h2>
        ${PKG_FIELDS.map(([k, l, ph]) => field(k, l, p[k], `placeholder="${esc(ph)}"`)).join('')}
        <label class="field"><span>ملاحظات</span><textarea name="notes" rows="3">${esc(p.notes)}</textarea></label>
      </section>
      <div class="savebar"><button class="btn btn-primary btn-lg" type="submit">حفظ الباكدج</button></div>
      ${existing ? `<button type="button" class="btn btn-danger" data-act="delete" style="margin-top:12px">${I.trash} امسح الباكدج</button>` : ''}
    </form>
  </div>`;
  const form = $('#pform');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    if (!name) { toast('اكتب اسم الباكدج'); form.name.focus(); return; }
    Object.assign(p, { eventType: fd.get('eventType') || 'فرح', name, price: num(fd.get('price')), includes: fd.getAll('includes'), notes: String(fd.get('notes') || '').trim() });
    PKG_FIELDS.forEach(([k]) => { p[k] = String(fd.get(k) || '').trim(); });
    if (existing) db.packages[db.packages.findIndex((x) => x.id === p.id)] = p; else db.packages.push(p);
    save(); toast('اتحفظ ✓'); location.hash = '#/packages';
  });
  view.onclick = (e) => {
    if (e.target.closest('[data-act="delete"]')) {
      ask(`تمسح "${p.name}"؟ الحجوزات القديمة هتفضل محتفظة بتفاصيلها.`).then((y) => {
        if (!y) return;
        db.packages = db.packages.filter((x) => x.id !== p.id);
        save(); toast('الباكدج اتمسحت'); location.hash = '#/packages';
      });
    }
  };
}

/* ================= Settings ================= */
function toCSV() {
  const head = ['التاريخ', 'المناسبة', 'العريس', 'العروسة', 'موبايل العريس', 'موبايل العروسة', 'المكان', 'الباكدج', 'الإجمالي', 'المدفوع', 'الباقي', 'الحالة', 'آخر ميعاد تسليم', 'ملاحظات'];
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = db.bookings.slice().sort(byDateAsc).map((b) => {
    const t = totals(b);
    return [b.date, b.eventType, b.groom, b.bride, b.phone1, b.phone2, b.venue, b.pkgName, t.total, t.paid, t.remaining, STATUSES[b.status]?.label, b.deliveryDue, b.notes].map(q).join(',');
  });
  return '﻿' + [head.map(q).join(','), ...rows].join('\r\n');
}
function viewSettings(view) {
  const s = db.settings;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  view.innerHTML = `<div class="page">
    <header class="page-head"><a class="icon-btn only-mobile" href="#/" aria-label="رجوع">${I.back}</a><h1>الإعدادات</h1></header>

    <section class="card fsec"><h2>الاستوديو</h2>
      ${field('studioName', 'اسم الاستوديو / المصوّر', s.studioName)}
      ${field('depositPercent', 'نسبة العربون المعتادة % (0 = العربون مفتوح حسب الاتفاق)', s.depositPercent, 'type="text" inputmode="decimal" class="ltr"')}
      <a class="btn btn-ghost btn-sm only-mobile" href="#/packages">${I.box} الباكدجات</a>
    </section>

    ${CLOUD ? `<section class="card fsec"><h2>لينك الحجز للعملاء</h2>
      <p class="muted">ابعت اللينك ده للعميل: هيشوف الأيام المتاحة ويبعت طلب حجز يوصلك على الرئيسية. مش هيشوف أي أسماء أو حجوزات تانية. اليوم بيتقفل لما الحجز يبقى مؤكد (العربون اتدفع) أو لما تقفله من التقويم.</p>
      <div class="linkbox num">${esc(bookUrl())}</div>
      <div class="actions">
        <button type="button" class="btn btn-primary" data-act="copylink">انسخ اللينك</button>
        <a class="btn btn-wa" href="https://wa.me/?text=${encodeURIComponent('احجز ميعادك من هنا: ' + bookUrl())}" target="_blank" rel="noopener">${I.chat} ابعته واتساب</a>
        <a class="btn btn-ghost" href="book.html" target="_blank" rel="noopener">افتح الصفحة</a>
      </div>
      <div style="margin-top:16px">
        ${field('ownerPhone', 'رقم واتساب المصوّر (بيظهر للعميل بعد ما يبعت الطلب)', s.ownerPhone, 'type="tel" inputmode="tel" class="ltr"')}
        <div class="grid2">
          ${field('maxPerDay', 'أقصى عدد حجوزات في اليوم', s.maxPerDay, 'type="text" inputmode="numeric" class="ltr"')}
          ${field('horizonDays', 'العميل يحجز لحد كام يوم قدام', s.horizonDays, 'type="text" inputmode="numeric" class="ltr"')}
        </div>
        <label class="check plain"><input type="checkbox" name="showPrices" ${s.showPrices !== false ? 'checked' : ''}><span>اعرض أسعار الباكدجات للعميل</span></label>
      </div>
    </section>` : ''}

    ${CLOUD ? `<section class="card fsec"><h2>شروط الحجز</h2>
      <p class="muted">بتظهر للعميل تحت كل لينك اتفاق، وبيوافق عليها مع التفاصيل. لما العميل يوافق، الشروط اللي وافق عليها بتتثبت في الحجز بتاعه حتى لو غيّرتها هنا بعدين.</p>
      <label class="field"><span>الشروط (كل شرط في سطر)</span><textarea name="terms" rows="6" placeholder="مثلًا:\nالعربون بيأكد الحجز ومش بيرجع لو الحجز اتلغى من العميل.\nباقي المبلغ يتدفع يوم المناسبة.\nالصور بتتسلم في المعاد المكتوب فوق.">${esc(s.terms || '')}</textarea></label>
    </section>` : ''}

    <section class="card fsec"><h2>النسخة الاحتياطية</h2>
      <p class="muted">${CLOUD ? 'الداتا متسجلة أونلاين ومتزامنة على كل أجهزتك. النسخة الاحتياطية زيادة أمان — نزّل واحدة كل فترة.' : 'الداتا متسجلة على الجهاز ده بس (مش أونلاين). نزّل نسخة احتياطية كل فترة واحفظها في Files / iCloud / Google Drive — ولو غيّرت الموبايل أو عاوز تنقل الداتا للكمبيوتر، استرجعها من هنا.'}</p>
      <div class="rows">${row('آخر نسخة', s.lastBackup ? new Date(s.lastBackup).toLocaleDateString('ar-EG-u-nu-latn') : 'لسه ما اتاخدتش')}${row('عدد الحجوزات', db.bookings.length)}</div>
      <div class="actions">
        <button type="button" class="btn btn-primary" data-act="backup">${I.down} نزّل نسخة احتياطية</button>
        <label class="btn btn-ghost">${I.up} استرجع من نسخة<input type="file" id="importFile" accept=".json,application/json" hidden></label>
        <button type="button" class="btn btn-ghost" data-act="csv">تصدير Excel</button>
      </div>
    </section>

    <section class="card fsec"><h2>تسطيب الأبلكيشن</h2>
      ${standalone ? '<p>الأبلكيشن متسطب ✓</p>' : isIOS
        ? '<p>على الآيفون: افتح الموقع من <b>Safari</b> ← دوس على زرار المشاركة <b>(⬆)</b> ← <b>Add to Home Screen</b>. كده هيبقى أيقونة على الشاشة ويشتغل من غير نت.</p><p class="muted small">مهم: على الآيفون لازم تسطّبه على الشاشة الرئيسية، لأن Safari ممكن يمسح داتا المواقع اللي مش متسطبة لو ما اتفتحتش كام أسبوع.</p>'
        : '<p>على الكمبيوتر أو أندرويد: من Chrome دوس على أيقونة التسطيب في شريط العنوان، أو من القايمة (⋮) ← <b>Install app</b>.</p>'}
    </section>

    ${CLOUD ? `<section class="card fsec"><h2>الحساب</h2>
      <div class="rows">${row('داخل بـ', `<span class="num">${esc(window.Cloud?.user?.email || '')}</span>`)}</div>
      <button type="button" class="btn btn-ghost" data-act="signout" style="margin-top:8px">تسجيل خروج</button>
    </section>` : ''}

    ${db.bookings.some((b) => b.demo) ? `<section class="card fsec demo-box"><h2>بيانات تجريبية</h2>
      <p class="muted">فيه ${db.bookings.filter((b) => b.demo).length} حجز تجريبي (عليهم علامة "تجريبي") علشان تجرّب الأبلكيشن. لما تخلص تجربة امسحهم وابدأ بحجوزاتك الحقيقية — حجوزاتك الحقيقية مش هتتمسح.</p>
      <button type="button" class="btn btn-ghost" data-act="cleardemo">${I.trash} امسح البيانات التجريبية</button>
    </section>` : ''}

    <section class="card fsec danger-zone"><h2>منطقة خطر</h2>
      <button type="button" class="btn btn-danger" data-act="wipe">${I.trash} امسح كل الداتا</button>
    </section>
    <p class="muted small center">Mena Mokbel · نسخة 1.7</p>
  </div>`;

  view.onchange = (e) => {
    const n = e.target.name;
    if (n === 'studioName') { s.studioName = e.target.value.trim() || 'Mena Mokbel'; save(); $('#brandName').textContent = s.studioName; toast('اتحفظ ✓'); }
    if (n === 'depositPercent') { s.depositPercent = Math.min(100, Math.max(0, num(e.target.value))); save(); toast('اتحفظ ✓'); }
    if (n === 'ownerPhone') { s.ownerPhone = e.target.value.trim(); save(); toast('اتحفظ ✓'); }
    if (n === 'maxPerDay') { s.maxPerDay = Math.min(10, Math.max(1, Math.round(num(e.target.value)) || 1)); e.target.value = s.maxPerDay; save(); toast('اتحفظ ✓'); }
    if (n === 'horizonDays') { s.horizonDays = Math.min(1095, Math.max(14, Math.round(num(e.target.value)) || 365)); e.target.value = s.horizonDays; save(); toast('اتحفظ ✓'); }
    if (n === 'showPrices') { s.showPrices = e.target.checked; save(); toast('اتحفظ ✓'); }
    if (n === 'terms') { s.terms = e.target.value.trim().slice(0, 3000); save(); toast('اتحفظ ✓'); }
    if (e.target.id === 'importFile') {
      const file = e.target.files[0];
      if (!file) return;
      file.text().then((txt) => {
        let d;
        try { d = JSON.parse(txt); } catch { toast('الملف ده مش نسخة احتياطية سليمة'); return; }
        if (!d || !Array.isArray(d.bookings)) { toast('الملف ده مش نسخة احتياطية سليمة'); return; }
        ask(`النسخة فيها ${d.bookings.length} حجز. هتستبدل الداتا الحالية (${db.bookings.length} حجز). أكمّل؟`, { ok: 'أيوه، استرجع' })
          .then((y) => { if (y) { db = normalize(d); save(); render(); toast('الداتا اترجعت ✓'); } });
      });
      e.target.value = '';
    }
  };
  view.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'backup') {
      s.lastBackup = Date.now(); save();
      download(`daftar-backup-${todayStr()}.json`, JSON.stringify(db, null, 2), 'application/json');
      render();
    }
    if (act === 'cleardemo') {
      const n = db.bookings.filter((b) => b.demo).length;
      ask(`تمسح ${n} حجز تجريبي؟ الحجوزات الحقيقية مش هتتأثر.`).then((y) => {
        if (!y) return;
        db.bookings = db.bookings.filter((b) => !b.demo);
        save(); render(); toast('البيانات التجريبية اتمسحت ✓');
      });
    }
    if (act === 'copylink') navigator.clipboard?.writeText(bookUrl()).then(() => toast('اللينك اتنسخ ✓'), () => toast(bookUrl()));
    if (act === 'signout') ask('تسجّل خروج من الجهاز ده؟', { ok: 'تسجيل خروج', danger: false }).then((y) => { if (y) signOutAndReset(); });
    if (act === 'csv') download(`hagozat-${todayStr()}.csv`, toCSV(), 'text/csv;charset=utf-8');
    if (act === 'wipe') {
      ask('هتمسح كل الحجوزات والباكدجات نهائيًا. متأكد؟')
        .then((y) => y && ask('آخر تأكيد — مش هينفع ترجّع الداتا إلا من نسخة احتياطية.', { ok: 'امسح كل حاجة' }))
        .then((y) => { if (y) { localStorage.removeItem(KEY); db = seed(); save(); toast('اتمسح كل حاجة'); location.hash = '#/'; } });
    }
  };
}

/* ================= Cloud glue ================= */
const bookUrl = () => new URL('book.html', location.href.split('#')[0]).href;

function signOutAndReset() {
  window.Cloud.signOut().finally(() => { localStorage.removeItem(KEY); location.hash = '#/'; location.reload(); });
}

function viewGate(view) {
  const C = window.Cloud;
  let body;
  if (!C || !C.ready || (C.isOwner && !(cloudState.bookings && cloudState.catalog))) {
    body = '<p class="muted">جاري التحميل…</p>';
  } else if (!C.user) {
    body = `<p>سجّل دخول بحساب جوجل بتاع المصوّر علشان تشوف الحجوزات.</p>
      <button type="button" class="btn btn-primary btn-lg" data-act="signin">الدخول بحساب جوجل</button>`;
  } else {
    body = `<p>الحساب <b class="num">${esc(C.user.email)}</b> مالوش صلاحية على الدفتر ده.</p>
      <button type="button" class="btn btn-ghost" data-act="signout">الدخول بحساب تاني</button>`;
  }
  view.innerHTML = `<div class="page gate"><div class="gate-card">
    <h1 class="gate-logo"><img src="icons/logo.png" alt="${esc(db.settings.studioName || 'Mena Mokbel')}" width="622" height="218"></h1>
    ${body}
    <a class="gate-link" href="book.html">صفحة الحجز للعملاء ←</a>
  </div></div>`;
  view.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'signin') {
      C.signIn().catch((err) => {
        if (!/popup-closed|cancelled-popup/.test(err.code || '')) toast('الدخول ما نجحش: ' + (err.code || err.message));
      });
    }
    if (act === 'signout') signOutAndReset();
  };
}

function requestCard(r) {
  const d = parseDate(r.date);
  const clash = db.bookings.some((b) => b.date === r.date && b.status !== 'cancelled');
  const hello = `أهلًا ${r.groom || r.bride || ''}، بخصوص طلب حجز ${r.eventType || ''} يوم ${longDate(r.date)}`;
  return `<div class="rcard">
    <div class="rtop">
      <div class="bdate"><span class="bd-day">${d.getDate()}</span><span class="bd-mon">${MONTHS[d.getMonth()]}</span><span class="bd-wd">${WEEKDAYS[d.getDay()]}</span></div>
      <div class="bbody">
        <div class="bnames">${esc(names(r))}</div>
        <div class="bmeta">${[r.eventType, r.venue].filter(Boolean).map(esc).join(' · ')}</div>
        <div class="bmeta"><span class="num">${esc(r.phone)}</span></div>
        <div class="brow">${r.packageName ? `<span class="tag">${esc(r.packageName)}</span>` : ''}${(r.addons || []).map((a) => `<span class="tag">+ ${esc(a.name)}</span>`).join('')}</div>
      </div>
    </div>
    ${r.notes ? `<div class="rnotes">${esc(r.notes)}</div>` : ''}
    ${clash ? '<div class="warn-box">⚠ فيه حجز تاني متسجل في اليوم ده</div>' : ''}
    <div class="ractions">
      <a class="btn btn-primary btn-sm" href="#/booking/new?req=${esc(r.id)}">قبول وتسجيل</a>
      <a class="btn btn-wa btn-sm" href="${waLink(r.phone, hello)}" target="_blank" rel="noopener">${I.chat} واتساب</a>
      <button type="button" class="btn btn-danger btn-sm" data-req-del="${esc(r.id)}">رفض</button>
    </div>
  </div>`;
}
function onRequestClick(e) {
  const del = e.target.closest('[data-req-del]');
  if (!del) return;
  const r = cloudRequests.find((x) => x.id === del.dataset.reqDel);
  if (!r) return;
  ask(`ترفض طلب ${names(r)} وتمسحه؟`, { ok: 'ارفض الطلب' }).then((y) => {
    if (!y) return;
    window.Cloud.deleteRequest(r.id);
    cloudRequests = cloudRequests.filter((x) => x.id !== r.id);
    updateBadge(); render(); toast('الطلب اتمسح');
  });
}
function updateBadge() {
  const a = $('#nav a[data-nav="home"]');
  if (!a) return;
  let bd = $('.badge', a);
  if (!cloudRequests.length) { bd?.remove(); return; }
  if (!bd) { bd = document.createElement('b'); bd.className = 'badge'; a.append(bd); }
  bd.textContent = cloudRequests.length;
}
function onFormRoute() {
  const { parts } = parseHash();
  return (parts[0] === 'booking' && (parts[1] === 'new' || parts[2] === 'edit')) || parts[0] === 'package';
}
function softRender() { if (!onFormRoute() || document.body.classList.contains('gated')) render(); }

function applyCatalog(c) {
  if (c.studioName === 'دفتر المصوّر' || c.studioName === 'Mena Mokble') { // old names; uploaded by cloudSettled
    c = { ...c, studioName: 'Mena Mokbel' };
    migrationPending = true;
  }
  const s = db.settings;
  for (const k of ['studioName', 'ownerPhone', 'depositPercent', 'showPrices', 'maxPerDay', 'horizonDays', 'blockedDays']) if (c[k] !== undefined) s[k] = c[k];
  s.pkgSeed = c.pkgSeed || 0;
  db.packages = c.packages || [];
  db.addonPresets = c.addonPresets || [];
  if (migratePackages(db)) migrationPending = true; // uploaded by cloudSettled once everything has loaded
}
// Update booking objects in place so open views keep valid references.
function adoptBookings(list) {
  const byId = new Map(db.bookings.map((b) => [b.id, b]));
  db.bookings = list.map((nb) => {
    const ob = byId.get(nb.id);
    if (!ob) return nb;
    for (const k of Object.keys(ob)) if (!(k in nb)) delete ob[k];
    return Object.assign(ob, nb);
  });
  normalize(db);
}
function cloudSettled() {
  const ready = cloudState.bookings && cloudState.catalog && cloudState.terms;
  if (ready && migrationPending) { migrationPending = false; window.Cloud.push(db); } // full push: new price list
  else if (ready) window.Cloud.push(db, false); // derived docs only (availability, agreement pages)
  saveLocal();
  softRender();
}
if (CLOUD) {
  window.addEventListener('cloud:auth', () => {
    cloudState.bookings = cloudState.catalog = cloudState.terms = false;
    cloudRequests = []; cloudAgreements = []; updateBadge(); render();
  });
  window.addEventListener('cloud:catalog', (e) => {
    if (e.detail) applyCatalog(e.detail); // null = first run: local catalog gets uploaded by push()
    cloudState.catalog = true;
    cloudSettled();
  });
  window.addEventListener('cloud:bookings', (e) => {
    let list = e.detail.list;
    if (!cloudState.bookings) {
      const localOnly = db.bookings.filter((b) => !list.some((x) => x.id === b.id));
      if (localOnly.length && window.Cloud.migrateOnce(db)) list = list.concat(localOnly);
    }
    adoptBookings(list);
    cloudState.bookings = true;
    cloudSettled();
    ingestAgreements(cloudAgreements);
  });
  window.addEventListener('cloud:requests', (e) => { cloudRequests = e.detail; updateBadge(); softRender(); });
  window.addEventListener('cloud:terms', (e) => {
    db.settings.terms = e.detail;
    cloudState.terms = true;
    cloudSettled();
  });
  window.addEventListener('cloud:agreements', (e) => { cloudAgreements = e.detail; if (cloudState.bookings) ingestAgreements(cloudAgreements); });
  window.addEventListener('cloud:error', (e) => {
    console.error(e.detail);
    if (e.detail && e.detail.code === 'permission-denied') toast('مفيش صلاحية — اتأكد إنك داخل بحساب المصوّر');
    if (e.detail && e.detail.code === 'write-brake') toast('المزامنة وقفت مؤقتًا — اقفل الأبلكيشن وافتحه تاني');
  });
}

/* ================= Date/time inputs =================
   iOS draws the native value in the phone's locale; on an Arabic phone the
   hidden RTL marks inside "23/12/2026" scramble it in an LTR box. Hide the
   native text and draw our own label on top; the tap still opens the picker. */
function dtLabel(inp) {
  const v = inp.value;
  if (!v) return inp.type === 'date' ? 'اختار التاريخ' : 'اختار الساعة';
  return inp.type === 'date' ? longDate(v) : fmtTime(v);
}
function dtSync(inp) {
  const show = inp.nextElementSibling;
  if (!show || !show.classList.contains('dt-show')) return;
  show.textContent = dtLabel(inp);
  show.classList.toggle('dt-empty', !inp.value);
}
function dtEnhance(root) {
  root.querySelectorAll('input[type="date"]:not([data-dt]), input[type="time"]:not([data-dt])').forEach((inp) => {
    inp.dataset.dt = '1';
    const wrap = document.createElement('span');
    wrap.className = 'dt';
    inp.replaceWith(wrap);
    wrap.append(inp);
    wrap.insertAdjacentHTML('beforeend', '<span class="dt-show" aria-hidden="true"></span>');
    dtSync(inp);
  });
}
['input', 'change'].forEach((ev) => document.addEventListener(ev, (e) => {
  if (e.target.dataset && e.target.dataset.dt) dtSync(e.target);
}, true));
// Desktop Chrome: open the calendar on any click, not only on the small icon.
document.addEventListener('click', (e) => {
  const inp = e.target.closest && e.target.closest('input[data-dt]');
  if (inp && inp.showPicker && matchMedia('(pointer: fine)').matches) { try { inp.showPicker(); } catch (_) {} }
});
new MutationObserver(() => dtEnhance(document)).observe(document.body, { childList: true, subtree: true });
document.addEventListener('reset', (e) => setTimeout(() => e.target.querySelectorAll('input[data-dt]').forEach(dtSync)), true);

/* ================= Boot ================= */
$$('[data-icon]').forEach((el) => el.insertAdjacentHTML('afterbegin', `<i class="ico">${I[el.dataset.icon]}</i>`));
window.addEventListener('hashchange', render);
// Local-only mode syncs tabs through storage; with the cloud on, Firestore keeps every tab current.
if (!CLOUD) window.addEventListener('storage', (e) => { if (e.key === KEY) { db = load(); render(); } });
render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
