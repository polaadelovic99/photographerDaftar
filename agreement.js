// Client agreement page: shows one booking's agreed details from agreements/{id}
// (id = the URL fragment) and lets the client confirm that exact version.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getFirestore, doc, getDoc, updateDoc, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const fs = getFirestore(initializeApp(window.FIREBASE_CONFIG));

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const WEEKDAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const STATUS = {
  tentative: ['مبدئي — لسه مستني العربون', 'st-tentative'],
  confirmed: ['الحجز مؤكد', 'st-confirmed'],
  shot: ['اتصوّر — الشغل بيتجهز', 'st-shot'],
  delivered: ['اتسلّم', 'st-delivered'],
  cancelled: ['الحجز ده اتلغى', 'st-cancelled'],
};

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ltrDims = (h) => String(h).replace(/(\d+\s*[×xX*]\s*\d+)/g, '⁦$1⁩');
const arDigits = (s) => String(s ?? '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const money = (n) => Math.round(Number(n) || 0).toLocaleString('en-US') + ' ج.م';
const pad = (n) => String(n).padStart(2, '0');
const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const longDate = (s) => { if (!s) return ''; const d = parseDate(s); return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
const shortDate = (s) => { if (!s) return ''; const d = parseDate(s); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
const stamp = (ms) => {
  const d = new Date(ms);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()} — ${d.toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' })}`;
};
function fmtTime(t) {
  if (!t) return '';
  let [h, m] = t.split(':').map(Number);
  const ap = h < 12 ? 'ص' : 'م';
  h = h % 12 || 12;
  return `${h}:${pad(m || 0)} ${ap}`;
}
const names = (c) => [c.groom, c.bride].map((x) => (x || '').trim()).filter(Boolean).join(' و ') || '—';
function normPhone(p) {
  let d = arDigits(p).replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('01')) d = '2' + d;
  return d;
}
const row = (k, v, cls = '') => (v || v === 0 ? `<div class="row ${cls}"><span class="k">${k}</span><span class="v">${v}</span></div>` : '');
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

const view = $('#view');
const id = decodeURIComponent(location.hash.slice(1)).replace(/[^A-Za-z0-9]/g, '');
let data = null;

function confirmBox(a) {
  const c = a.content;
  const ok = a.confirmedHash && a.confirmedHash === a.hash;
  if (ok) {
    return `<section class="card agree-done">
      <div class="sent-check">✓</div>
      <h2>وافقت على الاتفاق ده</h2>
      <p class="muted">${esc(a.confirmedName)} · ${a.confirmedAtMs ? stamp(a.confirmedAtMs) : ''}</p>
      <p class="muted small">لو أي حاجة اتغيرت بعد كده، هيوصلك لينك تاني علشان توافق على التعديل.</p>
    </section>`;
  }
  if (a.ledger?.status === 'cancelled') return '';
  return `<form id="agreeForm" class="card fsec agree-form no-print" novalidate>
    <h2>الموافقة على الاتفاق</h2>
    ${a.confirmedHash ? '<p class="warn-box">⚠ الاتفاق اتعدّل بعد موافقتك اللي فاتت. راجع التفاصيل فوق ووافق على النسخة الجديدة.</p>' : ''}
    <label class="field"><span>اسمك</span><input name="signer" maxlength="80" autocomplete="name" value="${esc(c.groom || c.bride || '')}"></label>
    <label class="check plain"><input type="checkbox" name="ok"><span>قريت كل التفاصيل والشروط اللي فوق وأنا موافق عليها.</span></label>
    <button type="submit" class="btn btn-primary btn-lg" style="margin-top:12px">أنا موافق</button>
  </form>`;
}

// When the balance is due. Hidden once everything is paid (an open price still shows it).
const dueNote = (c, l) => (c.balanceNote && !(c.total > 0 && Number(l.remaining) <= 0) ? c.balanceNote : '');

function render() {
  if (!data) {
    view.innerHTML = `<div class="page"><div class="empty"><div class="empty-mark" aria-hidden="true"></div>
      <p>اللينك ده مش شغال. ممكن يكون اتقفل أو اتنسخ ناقص — اطلب لينك جديد من المصوّر.</p></div></div>`;
    return;
  }
  const a = data, c = a.content, l = a.ledger || {};
  const st = STATUS[l.status] || STATUS.tentative;
  const time = c.startTime && c.endTime ? `${fmtTime(c.startTime)} — ${fmtTime(c.endTime)}` : fmtTime(c.startTime);
  const wa = l.ownerPhone ? `https://wa.me/${normPhone(l.ownerPhone)}?text=${encodeURIComponent(`أهلًا، بخصوص اتفاق حجز ${c.eventType} يوم ${longDate(c.date)} (${names(c)})`)}` : '';
  const pays = l.payments || [];
  const remaining = Number(l.remaining) || 0;
  document.title = `اتفاق الحجز — Mena Mokbel`;

  view.innerHTML = `<div class="page pub">
    <header class="pub-head">
      <img class="pub-logo" src="icons/logo.png" alt="Mena Mokbel" width="622" height="218">
      <div><div class="muted small">اتفاق حجز</div></div>
    </header>

    <section class="d-hero">
      <div class="d-type">${esc(c.eventType)}</div>
      <h1 class="d-names">${esc(names(c))}</h1>
      <div class="d-date">${longDate(c.date)}</div>
      <span class="pill ${st[1]}">${st[0]}</span>
    </section>

    <section class="card"><h2>الميعاد والمكان</h2>
      <div class="rows">
        ${row('اليوم', longDate(c.date))}
        ${row('الوقت', time)}
        ${row('المكان', esc(c.venue))}
        ${row('العنوان', esc(c.address))}
      </div>
      ${c.prep ? `<div class="sub-block"><div class="k">التجهيزات والسيشن</div><div class="notes">${esc(c.prep)}</div></div>` : ''}
    </section>

    <section class="card"><h2>الباكدج</h2>
      <div class="pkg-name">${esc(c.pkgName) || 'اتفاق خاص'}</div>
      ${(c.includes || []).length ? `<div class="inc">${c.includes.map((x) => `<span class="tag">${esc(x)}</span>`).join('')}</div>` : ''}
      ${(c.pkgDetails || []).length ? `<div class="rows">${c.pkgDetails.map((d) => row(esc(d.label), ltrDims(esc(d.value)))).join('')}</div>` : ''}
      ${c.deliveryDue ? `<div class="rows">${row('آخر ميعاد لتسليم الشغل', shortDate(c.deliveryDue))}</div>` : ''}
    </section>

    <section class="card money"><h2>الحساب</h2>
      <div class="rows">
        ${row('السعر المتفق عليه', money(c.agreedPrice))}
        ${(c.addons || []).map((x) => row('+ ' + esc(x.name), money(x.price))).join('')}
        ${c.extraFees ? row('مصاريف زيادة', money(c.extraFees)) : ''}
        ${c.discount ? row('خصم', '− ' + money(c.discount)) : ''}
        ${row('الإجمالي', money(c.total), 'strong')}
      </div>
      <h3>اللي اتدفع</h3>
      ${pays.length ? pays.map((p) => `<div class="pay">
        <div class="grow"><div><b>${esc(p.kind)}</b>${p.method ? ' · ' + esc(p.method) : ''}</div><div class="sub">${shortDate(p.date)}</div></div>
        <b class="amt">${money(p.amount)}</b>
      </div>`).join('') : '<p class="muted">لسه مفيش دفعات.</p>'}
      <div class="balance ${remaining <= 0 ? 'is-paid' : ''}">
        <span>${remaining > 0 ? 'الباقي' : remaining < 0 ? 'مدفوع زيادة' : 'خالص'}</span><b>${money(Math.abs(remaining))}</b>
      </div>
      ${dueNote(c, l) ? `<p class="due-note"><b>ملحوظة:</b> ${esc(dueNote(c, l))}</p>` : ''}
    </section>

    ${c.clientNotes ? `<section class="card"><h2>اتفاقات تانية</h2><div class="notes">${esc(c.clientNotes)}</div></section>` : ''}
    ${c.terms ? `<section class="card"><h2>شروط الحجز</h2><div class="notes terms">${esc(c.terms)}</div></section>` : ''}

    ${confirmBox(a)}

    <div class="actions no-print agree-actions">
      ${wa ? `<a class="btn btn-wa" href="${wa}" target="_blank" rel="noopener">كلّم المصوّر واتساب</a>` : ''}
      <button type="button" class="btn btn-ghost" data-act="pdf">${pdf.blob ? 'الملف جاهز — دوس علشان تحفظه' : 'احفظ PDF'}</button>
    </div>
    <p class="muted small center">${a.updatedAtMs ? 'آخر تحديث: ' + stamp(a.updatedAtMs) : ''}</p>
  </div>`;
}

view.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act="pdf"]');
  if (btn) onPdf(btn);
});

/* ---------- PDF ----------
   window.print() does nothing in the iPhone home-screen app and in WhatsApp's built-in browser,
   so the PDF is drawn here: a plain light layout -> html2canvas -> jsPDF (A4 pages).
   Building takes a moment, and iOS only opens the share sheet straight from a tap, so the
   first tap builds the file and the second tap shares/downloads it. */
const pdf = { blob: null, busy: false };
const loadScript = (src) => new Promise((ok, fail) => {
  if (document.querySelector(`script[src="${src}"]`)) return ok();
  const el = document.createElement('script');
  el.src = src; el.onload = ok; el.onerror = () => fail(new Error('load ' + src));
  document.head.append(el);
});
const pdfName = () => {
  const c = data.content;
  return `اتفاق ${c.eventType || 'حجز'} ${c.date || ''} - ${names(c)}`.replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.pdf';
};

function pdfLayout(a) {
  const c = a.content, l = a.ledger || {};
  const time = c.startTime && c.endTime ? `${fmtTime(c.startTime)} — ${fmtTime(c.endTime)}` : fmtTime(c.startTime);
  const r = (k, v) => (v || v === 0 ? `<tr><th>${k}</th><td>${v}</td></tr>` : '');
  const ok = a.confirmedHash && a.confirmedHash === a.hash;
  const remaining = Number(l.remaining) || 0;
  return `<div class="pdf-doc" dir="rtl">
    <div class="pdf-head"><div><img class="pdf-logo" src="icons/logo.png" alt="Mena Mokbel"><div class="pdf-sub">اتفاق حجز ${esc(c.eventType)}</div></div>
      <div class="pdf-date">${a.updatedAtMs ? 'آخر تحديث: ' + stamp(a.updatedAtMs) : ''}</div></div>
    <h1>${esc(names(c))}</h1>
    <table>${r('المناسبة', esc(c.eventType))}${r('اليوم', longDate(c.date))}${r('الوقت', time)}${r('المكان', esc(c.venue))}${r('العنوان', esc(c.address))}${r('التجهيزات والسيشن', esc(c.prep).replace(/\n/g, '<br>'))}</table>
    <h2>الباكدج</h2>
    <table>${r('الباكدج', esc(c.pkgName) || 'اتفاق خاص')}${(c.includes || []).length ? r('بتشمل', c.includes.map(esc).join('، ')) : ''}
      ${(c.pkgDetails || []).map((d) => r(esc(d.label), ltrDims(esc(d.value)))).join('')}${r('آخر ميعاد لتسليم الشغل', shortDate(c.deliveryDue))}</table>
    <h2>الحساب</h2>
    <table>${r('السعر المتفق عليه', money(c.agreedPrice))}${(c.addons || []).map((x) => r('+ ' + esc(x.name), money(x.price))).join('')}
      ${c.extraFees ? r('مصاريف زيادة', money(c.extraFees)) : ''}${c.discount ? r('خصم', '− ' + money(c.discount)) : ''}
      <tr class="strong"><th>الإجمالي</th><td>${money(c.total)}</td></tr></table>
    <h2>اللي اتدفع</h2>
    <table>${(l.payments || []).length ? l.payments.map((p) => r(`${esc(p.kind)}${p.method ? ' · ' + esc(p.method) : ''} — ${shortDate(p.date)}`, money(p.amount))).join('') : r('لسه مفيش دفعات', '')}
      <tr class="strong"><th>${remaining > 0 ? 'الباقي' : remaining < 0 ? 'مدفوع زيادة' : 'خالص'}</th><td>${money(Math.abs(remaining))}</td></tr></table>
    ${dueNote(c, l) ? `<p class="pdf-note"><b>ملحوظة:</b> ${esc(dueNote(c, l))}</p>` : ''}
    ${c.clientNotes ? `<h2>اتفاقات تانية</h2><p>${esc(c.clientNotes).replace(/\n/g, '<br>')}</p>` : ''}
    ${c.terms ? `<h2>شروط الحجز</h2><p>${esc(c.terms).replace(/\n/g, '<br>')}</p>` : ''}
    <div class="pdf-ok ${ok ? 'yes' : ''}">${ok ? `✓ وافق على الاتفاق ده: ${esc(a.confirmedName)} — ${a.confirmedAtMs ? stamp(a.confirmedAtMs) : ''}` : 'العميل لسه ما وافقش على النسخة دي من الاتفاق.'}</div>
  </div>`;
}

async function buildPdf() {
  await Promise.all([loadScript('vendor/html2canvas.min.js'), loadScript('vendor/jspdf.umd.min.js')]);
  await document.fonts?.ready;
  const host = document.createElement('div');
  host.className = 'pdf-host';
  host.innerHTML = pdfLayout(data);
  document.body.append(host);
  try {
    await Promise.all([...host.querySelectorAll('img')].map((im) => im.decode().catch(() => {}))); // logo in the header
    const canvas = await window.html2canvas(host.firstElementChild, { scale: 2, backgroundColor: '#ffffff', logging: false });
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
    const pw = doc.internal.pageSize.getWidth(), ph = doc.internal.pageSize.getHeight();
    const sliceH = Math.floor(canvas.width * ph / pw); // canvas pixels that fill one page
    for (let y = 0, page = 0; y < canvas.height; y += sliceH, page++) {
      const h = Math.min(sliceH, canvas.height - y);
      const part = document.createElement('canvas');
      part.width = canvas.width; part.height = h;
      const ctx = part.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, part.width, h);
      ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
      if (page) doc.addPage();
      doc.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pw, h * pw / canvas.width);
    }
    return doc.output('blob');
  } finally {
    host.remove();
  }
}

async function deliverPdf(blob) {
  const name = pdfName();
  const file = new File([blob], name, { type: 'application/pdf' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.target = '_blank'; a.rel = 'noopener';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function onPdf(btn) {
  if (pdf.busy) return;
  if (pdf.blob) { deliverPdf(pdf.blob); return; }
  pdf.busy = true;
  btn.disabled = true; btn.textContent = 'بيتعمل الملف…';
  try {
    pdf.blob = await buildPdf();
    btn.textContent = 'الملف جاهز — دوس علشان تحفظه';
    btn.classList.add('btn-primary');
  } catch (err) {
    console.error(err);
    btn.textContent = 'احفظ PDF';
    toast('الملف ما اتعملش — افتح اللينك من Safari أو Chrome وجرّب تاني');
  } finally {
    pdf.busy = false; btn.disabled = false;
  }
}

view.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const name = f.signer.value.trim();
  if (name.length < 2) { toast('اكتب اسمك'); f.signer.focus(); return; }
  if (!f.ok.checked) { toast('علّم على "قريت كل التفاصيل" الأول'); return; }
  const btn = f.querySelector('[type=submit]');
  btn.disabled = true; btn.textContent = 'بيتسجل…';
  try {
    await updateDoc(doc(fs, 'agreements', id), { confirmedHash: data.hash, confirmedAt: serverTimestamp(), confirmedName: name.slice(0, 80) });
    await load();
    toast('موافقتك اتسجلت ✓');
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  } catch (err) {
    console.error(err);
    if (err.code === 'permission-denied' || err.code === 'not-found') {
      // The photographer edited (or closed) the agreement meanwhile: show what is there now.
      await load();
      toast('الاتفاق اتحدّث — راجعه ووافق تاني');
    } else {
      toast('ما اتسجلتش — اتأكد من النت وجرّب تاني');
      btn.disabled = false; btn.textContent = 'أنا موافق';
    }
  }
});

async function load() {
  data = null;
  pdf.blob = null;
  if (id.length >= 16) {
    try {
      const snap = await getDoc(doc(fs, 'agreements', id));
      if (snap.exists() && snap.data().content) {
        const a = snap.data();
        data = { ...a, confirmedAtMs: a.confirmedAt?.toMillis?.() || null, updatedAtMs: a.updatedAt?.toMillis?.() || null };
      }
    } catch (err) { console.error(err); }
  }
  render();
}

window.addEventListener('hashchange', () => location.reload());
load();
