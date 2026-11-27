// Cloud sync for the photographer side: Google sign-in + Firestore.
// app.js (classic script) talks to this module through window.Cloud and 'cloud:*' events.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect,
  getRedirectResult, signOut as fbSignOut,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc,
  onSnapshot, setDoc, deleteDoc, getDocFromServer, terminate, clearIndexedDbPersistence,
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

// Last state known to match the server, per entity, so push() writes only what changed.
const synced = { bookings: new Map(), catalog: null, availability: null };
let unsubs = [];
let gotCatalog = false;
let gotBookings = false;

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
    synced.bookings = new Map(list.map((b) => [b.id, JSON.stringify(b)]));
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
    synced.catalog = JSON.stringify(c);
    emit('catalog', c);
  }, onListenError));

  unsubs.push(onSnapshot(doc(fs, 'public', 'availability'), (snap) => {
    synced.availability = snap.exists() ? JSON.stringify(snap.data()) : null;
  }, () => {}));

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
  push(db) {
    if (!this.isOwner || !gotCatalog || !gotBookings) return;
    const cur = new Map(db.bookings.map((b) => [b.id, JSON.stringify(b)]));
    for (const [id, json] of cur) {
      if (synced.bookings.get(id) !== json) {
        synced.bookings.set(id, json);
        setDoc(doc(fs, 'bookings', id), JSON.parse(json)).catch((e) => emit('error', e));
      }
    }
    for (const id of [...synced.bookings.keys()]) {
      if (!cur.has(id)) {
        synced.bookings.delete(id);
        deleteDoc(doc(fs, 'bookings', id)).catch((e) => emit('error', e));
      }
    }
    const cat = catalogOf(db), catJson = JSON.stringify(cat);
    if (catJson !== synced.catalog) {
      synced.catalog = catJson;
      setDoc(doc(fs, 'public', 'catalog'), cat).catch((e) => emit('error', e));
    }
    const av = availabilityOf(db), avJson = JSON.stringify(av);
    if (avJson !== synced.availability) {
      synced.availability = avJson;
      setDoc(doc(fs, 'public', 'availability'), av).catch((e) => emit('error', e));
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
  if (C.isOwner) listen();
  emit('auth', { user: user ? { email: user.email, name: user.displayName } : null, isOwner: C.isOwner });
});
