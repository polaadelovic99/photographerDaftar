# دفتر المصوّر — Photographer booking book

Mobile-first PWA for a wedding photographer to track bookings, deposits, packages and delivery, plus a public page where clients pick a free day and send a booking request.

- **Photographer app:** https://daftar-photographer.web.app (Google sign-in; only accounts in `owners.json` can open it)
- **Client booking page:** https://daftar-photographer.web.app/book.html

## Stack
Plain HTML/CSS/JS (no build step), Firebase Auth (Google) + Cloud Firestore (offline cache), Firebase Hosting.

| File | Purpose |
|---|---|
| `index.html`, `app.js`, `styles.css` | Photographer app (bookings, payments, packages, calendar, settings) |
| `cloud.js` | Google sign-in and Firestore sync for the photographer app |
| `book.html`, `book.js` | Public client booking page |
| `agreement.html`, `agreement.js` | Per-booking agreement page the client reviews and confirms (`agreement.html#<shareId>`) |
| `firestore.rules.template` | Security rules: owners read/write everything; public reads `public/*`, can only create validated `requests`, can `get` (not list) an agreement and only add its confirmation |
| `deploy.mjs` | Renders `firestore.rules` from the template + `owners.json`, then deploys |
| `sw.js`, `manifest.webmanifest` | Offline support and install-to-home-screen |

## Data
- `bookings/{id}` — owner only
- `public/catalog` — studio name, packages, add-ons, public settings
- `public/availability` — `{ days: { 'YYYY-MM-DD': 'busy' | 'blocked' } }`, no client details
- `requests/{id}` — client booking requests (create-only for the public)
- `agreements/{shareId}` — mirror of a shared booking: `content` + `hash` (what the client confirms), `ledger` (payments/status, no re-confirm needed), `confirmedHash/At/Name` (written by the client)
- `public/terms` — booking terms shown on agreements (own doc so older app versions never overwrite it)

## Deploy
Owner emails live in `owners.json` (git-ignored, so they never reach this public repo). Copy `owners.example.json` to `owners.json` and list the Google accounts allowed in, then:
```bash
npx -y firebase-tools@latest login
node deploy.mjs
```
`node deploy.mjs hosting` ships only the site. Bump `CACHE` in `sw.js` when shipping changes so installed apps pick them up.
