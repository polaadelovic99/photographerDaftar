// Cloud sync for the photographer side: Google sign-in + Firestore.
// app.js (classic script) talks to this module through window.Cloud and 'cloud:*' events.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect,
  getRedirectResult, signOut as fbSignOut,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc,
  onSnapshot, setDoc, deleteDoc, getDocFromServer, serverTimestamp, terminate, clearIndexedDbPersistence,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const cfg = { ...window.FIREBASE_CONFIG };
const STANDALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
// Installed iPhone app signs in by redirect; a same-origin auth handler avoids Safari's
// third-party storage blocking. Browsers use the popup, which works with the default domain.
if (STANDALONE && /\.(web\.app|firebaseapp\.com)$/.test(location.hostname)) cfg.authDomain = location.hostname;

const app = initializeApp(cfg);
const auth = getAuth(app);
const fs = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
const MIGRATED_KEY = 'daftar-cloud-migrated';

const emit = (name, detail) => window.dispatchEvent(new CustomEvent('cloud:' + name, { detail }));
function onListenError(e) {
  if (e.code === 'permission-denied' && window.Cloud.isOwner) {
    window.Cloud.isOwner = false;
    unsubs.forEach((u) => u()); unsubs = [];
    emit('auth', { user: window.Cloud.user ? { email: window.Cloud.user.email } : null, isOwner: false });
  }
  emit('error', e);
}
const strip = (o) => JSON.parse(JSON.stringify(o)); // drop undefined for Firestore
const sortKeys = (v) => Array.isArray(v) ? v.map(sortKeys)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])])) : v;
// Key-order independent JSON, so local objects and Firestore snapshots compare equal.
const canon = (v) => JSON.stringify(sortKeys(strip(v)));

// Safety brake: a sync bug must never burn the free daily write quota.
let writeTimes = [];
let braked = false;
function write(fn) {
  const now = Date.now();
  writeTimes = writeTimes.filter((t) => now - t < 60000);
  if (writeTimes.length >= 400) {
    if (!braked) { braked = true; emit('error', { code: 'write-brake', message: 'too many writes in a minute; sync paused until reload' }); }
    return;
  }
  writeTimes.push(now);
  fn().catch((e) => emit('error', e));
}

// Last state known to match the server, per entity, so push() writes only what changed.
const synced = { bookings: new Map(), agreements: new Map(), catalog: null, availability: null, terms: null };
let unsubs = [];
let gotCatalog = false;
let gotBookings = false;
let gotAgreements = false;
let gotTerms = false;
let dirty = false; // a user edit happened before the first snapshots arrived

function catalogOf(db) {
  const s = db.settings;
  return strip({
    studioName: s.studioName || '',
    ownerPhone: s.ownerPhone || '',
    depositPercent: s.depositPercent ?? 30,
    showPrices: s.showPrices !== false,
    maxPerDay: s.maxPerDay || 1,
    horizonDays: s.horizonDays || 365,
    blockedDays: s.blockedDays || [],
    pkgSeed: s.pkgSeed || 0,
    packages: db.packages || [],
    addonPresets: db.addonPresets || [],
  });
}

// Public view of the calendar: only day states, never names or prices.
function availabilityOf(db) {
  const today = new Date();
  const t = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const max = db.settings.maxPerDay || 1;
  const count = {};
  for (const b of db.bookings) {
    if (!b.date || b.date < t) continue;
    if (b.status === 'cancelled' || b.status === 'tentative') continue; // a day is taken once the deposit is in
    count[b.date] = (count[b.date] || 0) + 1;
  }
  const days = {};
  for (const [d, n] of Object.entries(count)) if (n >= max) days[d] = 'busy';
  for (const d of db.settings.blockedDays || []) if (d >= t) days[d] = 'blocked';
  return { days };
}

function listen() {
  unsubs.push(onSnapshot(collection(fs, 'bookings'), (snap) => {
    const list = snap.docs.map((d) => d.data());
    synced.bookings = new Map(list.map((b) => [b.id, canon(b)]));
    gotBookings = true;
    emit('bookings', { list, fromCache: snap.metadata.fromCache });
  }, onListenError));

  unsubs.push(onSnapshot(doc(fs, 'public', 'catalog'), (snap) => {
    if (!snap.exists()) {
      if (!snap.metadata.fromCache) { gotCatalog = true; emit('catalog', null); }
      return;
    }
    gotCatalog = true;
    const c = snap.data();
    synced.catalog = canon(c);
    emit('catalog', c);
  }, onListenError));

  // Booking terms live in their own doc so app versions that predate them never overwrite them.
  unsubs.push(onSnapshot(doc(fs, 'public', 'terms'), (snap) => {
    if (!snap.exists() && snap.metadata.fromCache) return;
    const text = snap.exists() ? String(snap.data().text || '') : '';
    synced.terms = text;
    gotTerms = true;
    emit('terms', text);
  }, onListenError));

  unsubs.push(onSnapshot(doc(fs, 'public', 'availability'), (snap) => {
    synced.availability = snap.exists() ? canon(snap.data()) : null;
  }, () => {}));

  // Client agreement pages. The owner reads them to learn when a client confirmed.
  unsubs.push(onSnapshot(collection(fs, 'agreements'), (snap) => {
    const list = snap.docs.map((d) => {
      const a = d.data();
      return { ...a, id: d.id, confirmedAt: a.confirmedAt?.toMillis ? a.confirmedAt.toMillis() : null };
    });
    synced.agreements = new Map(list.map((a) => [a.id, canon({ content: a.content, hash: a.hash, ledger: a.ledger })]));
    gotAgreements = true;
    emit('agreements', list);
  }, onListenError));

  unsubs.push(onSnapshot(collection(fs, 'requests'), (snap) => {
    const list = snap.docs.map((d) => {
      const r = d.data();
      return { ...r, id: d.id, createdAt: r.createdAt?.toMillis ? r.createdAt.toMillis() : Date.now() };
    });
    list.sort((a, b) => a.createdAt - b.createdAt);
    emit('requests', list);
  }, onListenError));
}

window.Cloud = {
  ready: false,
  user: null,
  isOwner: false,

  signIn() {
    const p = new GoogleAuthProvider();
    p.setCustomParameters({ prompt: 'select_account' });
    if (STANDALONE) return signInWithRedirect(auth, p);
    return signInWithPopup(auth, p).catch((e) => {
      if (e.code === 'auth/popup-blocked') return signInWithRedirect(auth, p);
      throw e;
    });
  },

  async signOut() {
    unsubs.forEach((u) => u()); unsubs = [];
    await fbSignOut(auth);
    try { await terminate(fs); await clearIndexedDbPersistence(fs); } catch (e) { /* other tab open */ }
  },

  // Write whatever differs from the last server state. Fire-and-forget: Firestore queues offline writes.
  // userEdit=false (called because a snapshot arrived) refreshes only derived docs (availability,
  // agreement pages): echoing user data back on every snapshot lets two app versions open at
  // once overwrite each other forever.
  push(db, userEdit = true) {
    if (!this.isOwner || !gotCatalog || !gotBookings || !gotAgreements || !gotTerms) {
      if (userEdit) dirty = true;
      return;
    }
    const full = userEdit || dirty;
    dirty = false;
    if (full) {
      const cur = new Map(db.bookings.map((b) => [b.id, canon(b)]));
      for (const [id, json] of cur) {
        if (synced.bookings.get(id) !== json) {
          synced.bookings.set(id, json);
          write(() => setDoc(doc(fs, 'bookings', id), JSON.parse(json)));
        }
      }
      for (const id of [...synced.bookings.keys()]) {
        if (!cur.has(id)) {
          synced.bookings.delete(id);
          write(() => deleteDoc(doc(fs, 'bookings', id)));
        }
      }
      const terms = db.settings.terms || '';
      if (terms !== synced.terms) {
        synced.terms = terms;
        write(() => setDoc(doc(fs, 'public', 'terms'), { text: terms }));
      }
    }
    if (full || synced.catalog === null) { // null: first run, nothing on the server yet
      const cat = catalogOf(db), catJson = canon(cat);
      if (catJson !== synced.catalog) {
        synced.catalog = catJson;
        write(() => setDoc(doc(fs, 'public', 'catalog'), cat));
      }
    }
    // Agreement pages: rewrite content/hash/ledger only, so the client's confirmation fields survive.
    const shared = new Map();
    for (const b of db.bookings) if (b.shareId) shared.set(b.shareId, window.agreementDoc(b));
    for (const [id, a] of shared) {
      const json = canon(a);
      if (synced.agreements.get(id) !== json) {
        synced.agreements.set(id, json);
        write(() => setDoc(doc(fs, 'agreements', id), { ...strip(a), updatedAt: serverTimestamp() },
          { mergeFields: ['content', 'hash', 'ledger', 'updatedAt'] }));
      }
    }
    for (const id of [...synced.agreements.keys()]) {
      if (!shared.has(id)) {
        synced.agreements.delete(id);
        write(() => deleteDoc(doc(fs, 'agreements', id)));
      }
    }
    const av = availabilityOf(db), avJson = canon(av);
    if (avJson !== synced.availability) {
      synced.availability = avJson;
      write(() => setDoc(doc(fs, 'public', 'availability'), av));
    }
  },

  // One-time upload of bookings made on this device before cloud sync existed.
  migrateOnce(db) {
    if (localStorage.getItem(MIGRATED_KEY)) return false;
    localStorage.setItem(MIGRATED_KEY, '1');
    let n = 0;
    for (const b of db.bookings) {
      if (!synced.bookings.has(b.id)) { setDoc(doc(fs, 'bookings', b.id), strip(b)); n++; }
    }
    return n;
  },

  deleteRequest(id) {
    return deleteDoc(doc(fs, 'requests', id)).catch((e) => emit('error', e));
  },
};

getRedirectResult(auth).catch((e) => emit('error', e));

// Ownership is decided by firestore.rules on the server: if this account may read
// bookings, it is an owner. No owner list ships to the browser.
async function checkOwner(user) {
  if (!user) return false;
  const key = 'daftar-owner-' + user.uid;
  try {
    await getDocFromServer(doc(fs, 'bookings', 'owner-probe'));
    localStorage.setItem(key, '1');
    return true;
  } catch (e) {
    if (e.code === 'permission-denied') { localStorage.removeItem(key); return false; }
    if (e.code === 'unavailable') return localStorage.getItem(key) === '1'; // offline: last answer for this account
    console.error('owner check', e);
    return true; // unexpected error: let the listeners try; the rules still refuse non-owners
  }
}

onAuthStateChanged(auth, async (user) => {
  const C = window.Cloud;
  C.user = user;
  C.isOwner = await checkOwner(user);
  C.ready = true;
  unsubs.forEach((u) => u()); unsubs = [];
  gotCatalog = false;
  gotBookings = false;
  gotAgreements = false;
  gotTerms = false;
  if (C.isOwner) listen();
  emit('auth', { user: user ? { email: user.email, name: user.displayName } : null, isOwner: C.isOwner });
});
