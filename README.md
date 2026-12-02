# Wedding Manager

Guest, table/seating, gift and budget management for a wedding. Built with React 19, Vite, TypeScript, MUI v6 and React Router 7. It deploys to Netlify as a static SPA, and its backend is a Google Apps Script web app on top of a Google Sheet.

With no backend configured it runs on demo data stored in the browser, so every screen works locally.

```bash
npm install
cp .env.example .env      # optional: leave VITE_GAS_WEBAPP_URL empty for demo mode
npm run dev               # http://localhost:5173
npm run build             # type-check + production build into dist/
```

---

## 1. Architecture

```
┌──────────────── Browser (React SPA on Netlify) ────────────────┐
│ pages/  ──►  contexts/DataContext  ──►  services/api/apiClient │
│   ▲  RBAC: rbac/permissions.ts (hide menus, buttons, columns)  │
│   │                                     │                      │
│   │                     ┌───────────────┼──────────────┐       │
│   │                     ▼               ▼              ▼       │
│   │              MockTransport   GasV2Transport  LegacyGasTransport
│   │              (localStorage)        │              │        │
└───┼────────────────────────────────────┼──────────────┼────────┘
    │                                    ▼              ▼
    │                      apps-script/Code.gs   existing "Sổ khách mời cưới"
    │                      (Guests/Tables/...)   script ({fn,pin,args})
    └─ server returns the role the PIN actually grants
```

### Request envelope (protocol v2)

Each call is a single `POST` to the `/exec` URL. The body is JSON sent as `text/plain`, so the browser skips the CORS preflight that Apps Script can't answer.

```jsonc
// request
{ "action": "guest.upsert", "role": "manager", "pin": "222222", "data": { ... }, "requestId": "req_..." }
// success
{ "ok": true, "data": { ... }, "role": "manager", "serverTime": "2026-12-01T10:00:00.000Z" }
// failure
{ "ok": false, "error": { "code": "FORBIDDEN", "message": "..." } }
```

| action | data | permission |
|---|---|---|
| `ping` | `null` | — |
| `bootstrap` | `null` | `dashboard:view` (data is redacted per role) |
| `guest.upsert` / `guest.bulkUpsert` | `Guest` / `Guest[]` | `guest:update` |
| `guest.delete` | `{ ids }` | `guest:delete` (more than one id also needs `guest:bulkDelete`) |
| `table.upsert` / `table.delete` | `WeddingTable` / `{ id }` | `table:manage` |
| `expense.upsert` / `expense.delete` | `Expense` / `{ id }` | `expense:manage` |
| `settings.save` | `EventSettings` | `settings:event` |
| `seat.lookup` | `{ query }` | `seat:lookup` (returns name + table only) |

Error codes: `NETWORK`, `TIMEOUT`, `BAD_RESPONSE`, `AUTH`, `FORBIDDEN`, `NOT_FOUND`, `NOT_SUPPORTED`, `VALIDATION`, `SERVER`.

### Mock fallback policy (`services/api/apiClient.ts`)

- No URL configured: the app uses mock data.
- A read (`bootstrap`, `ping`, `seat.lookup`) fails for a connectivity reason (network, timeout, or an HTML page instead of JSON) and `VITE_MOCK_FALLBACK=true`: the whole session switches to mock data. A warning banner says so and has a **Retry** button.
- Writes never fall back silently. If a write fails, the user gets an error toast and nothing is saved to a different store.
- `AUTH` and `FORBIDDEN` never fall back. The server answered, so the user is asked for a PIN or told they lack permission.
- Reads are retried once, because cold starts can take 5–10 s. Writes are never retried, since a write that timed out may still have been applied.
- Guest saves (including check-in) are optimistic: the change shows immediately and is reverted if the server rejects it.

## 2. Login and RBAC

### Login

Everything sits behind a login screen. Default accounts:

| Username | Password | Role |
|---|---|---|
| `admin` | `123456` | admin |
| `manager` | `123456` | manager |
| `user` | `123456` | user |

Change them with `VITE_ACCOUNTS="name:role:sha256(password),..."` (generate a hash with `echo -n 'newpass' | shasum -a 256`). **Change the defaults before sharing the site.**

How the password is checked depends on the backend:

- **v2 (`Code.gs`)**: the browser sends `username` + password. The server checks the password against that account's PIN property (`admin` → `ADMIN_PIN`, `manager` → `MANAGER_PIN`, `user` → `USER_PIN`), so all three may share one password and a `user` still can't act as admin. This is the real protection.
- **legacy / demo**: the account list is only checked in the browser, so it decides which screens show, but anyone can read the bundle. With legacy, the guest data itself is still protected by the old Sheet's own PIN, asked once per device after login.

### Roles

Roles come from the **PIN**, and the server checks them. The client sends the role it wants to act as, and the server caps that at what the PIN grants. This lets an admin preview the app as `manager` or `user`, but a `user` PIN can never get more access. Hiding things in the UI only keeps the screen tidy. The real enforcement is in `Code.gs`.

| Permission | admin | manager | user |
|---|:-:|:-:|:-:|
| View dashboard (KPIs) | ✓ | ✓ | ✓ (no money, no names) |
| View finances page, per-guest gifts, expenses | ✓ | ✓ | |
| List guests, create/update guests, RSVP | ✓ | ✓ | |
| Check-in at the venue | ✓ | ✓ | |
| Export CSV/JSON | ✓ | ✓ | |
| Assign/move guests between tables | ✓ | ✓ | |
| Delete guest / bulk delete | ✓ | | |
| Create/edit/delete tables | ✓ | | |
| Create/edit/delete expenses | ✓ | | |
| Event settings, API connection settings | ✓ | | |
| Seat lookup ("which table am I at?") | ✓ | ✓ | ✓ |

The single source of truth is `src/rbac/permissions.ts`, and `apps-script/Code.gs` mirrors it. **Keep both in sync.** Settings → *Permission matrix* shows the live matrix.

For `user`, `bootstrap` returns guest rows with names, phones, notes and gift fields removed. Counts still work, but no personal data is sent to the browser.

## 3. Project structure

```
wedding-manager/
├── apps-script/Code.gs          # Google Apps Script backend (protocol v2)
├── public/_redirects            # Netlify SPA fallback: /* /index.html 200
├── netlify.toml                 # build command, publish dir, Node version
├── .env.example
└── src/
    ├── types/                   # domain model: Guest, WeddingTable, Expense, EventSettings, Role
    ├── rbac/                    # permission matrix, <RequirePermission>, <Can>
    ├── services/
    │   ├── config.ts            # VITE_* env + per-browser override from Settings
    │   └── api/
    │       ├── contract.ts      # request/response envelope, actions, ApiError
    │       ├── apiClient.ts     # transport selection + fallback policy
    │       ├── http.ts          # fetch with timeout, retry, HTML-vs-JSON detection
    │       ├── gasTransport.ts  # protocol v2 (Code.gs)
    │       ├── legacyTransport.ts # adapter for the existing "Sổ khách mời cưới" script
    │       ├── mockTransport.ts # in-browser backend with the same permission checks
    │       ├── mockData.ts      # deterministic demo data
    │       └── shared.ts        # role capping, redaction, seat lookup, guest normalization
    ├── auth/                    # login accounts and password check
    ├── contexts/                # Session (login, role, Sheet PIN), Data (snapshot + mutations), Notify (toasts)
    ├── hooks/                   # useWeddingStats (KPIs, table loads), useGuestFilters
    ├── components/
    │   ├── layout/              # AppLayout, Sidebar, TopBar
    │   ├── common/              # KpiCard, PageHeader, ConfirmDialog, PinDialog, RoleSwitcher
    │   ├── guests/ tables/ finances/
    ├── pages/                   # Login, Dashboard, Guests, Check-in, Tables, Finances, Settings
    └── theme/                   # MUI theme (light/dark)
```

## 4. Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `VITE_GAS_WEBAPP_URL` | *(empty)* | Apps Script `/exec` URL. Empty means demo mode. |
| `VITE_GAS_PROTOCOL` | `v2` | `v2` for `apps-script/Code.gs`, or `legacy` for the existing "Sổ khách mời cưới" script. |
| `VITE_MOCK_FALLBACK` | `true` | Switch to demo data when the backend is unreachable. |
| `VITE_API_TIMEOUT_MS` | `20000` | Per-request timeout. |
| `VITE_ALLOW_ROLE_SWITCH` | `true` | Unused since login was added: an account can preview roles at or below its own. |
| `VITE_ACCOUNTS` | admin/manager/user, password `123456` | Login accounts as `name:role:sha256hex`, comma-separated. |

`VITE_*` values are compiled into the bundle and are public. Never put a PIN or secret in them.

Settings → *Google Apps Script connection* can override the URL and protocol for one browser (saved in localStorage) and has a **Test connection** button.

## 5. Google Sheet + Apps Script (protocol v2)

### Sheet structure

`setup()` creates these tabs. Row 1 holds the headers, and every cell is plain text so phone numbers keep their leading zero.

**Guests**

| id | name | phone | side | group | partySize | rsvp | invited | tableId | vegetarian | children | needsTransport | note | checkedIn | checkedInCount | giftAmount | giftMethod | giftStatus | giftItem | updatedAt |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| g_lx2… | Nguyễn Văn An | 0912345678 | groom | friend | 2 | confirmed | true | t1 | false | 0 | false | | false | 0 | 500000 | cash | received | | 2026-12-01T… |

- `side`: `groom` \| `bride`
- `group`: `family` \| `friend` \| `colleague` \| `neighbor` \| `parentsFriend` \| `vip` \| `other`
- `rsvp`: `pending` \| `confirmed` \| `declined`
- `giftMethod`: `cash` \| `transfer`; `giftStatus`: `none` \| `pending` \| `received`
- `partySize` is the total number of people, including the guest.

**Tables**: `id | name | zone | capacity | note`

**Expenses**: `id | title | category | estimated | actual | paid | dueDate | note`. `category` is one of `venue`, `catering`, `decoration`, `photo`, `attire`, `ring`, `other`.

**Settings** (key/value): `coupleName`, `eventDate` (yyyy-mm-dd), `venue`, `defaultCapacity`, `plannedGuests`, `plannedTables`, `pricePerTable`

**Activity**: `id | at | role | message`. Every write is logged here, and the dashboard shows the latest entries.

### Steps

1. Create a new Google Sheet, then open **Extensions → Apps Script**.
2. Replace `Code.gs` with `apps-script/Code.gs` from this repo. Keep the default V8 runtime.
3. In the editor, choose the `setup` function and click **Run**. Authorize when asked. This creates the tabs.
4. Open **Project Settings → Script Properties** and add:
   - `ADMIN_PIN`, for example a random 6+ digit code for the couple. It is also the password of the `admin` login.
   - `MANAGER_PIN`, for the organizing team, and the password of the `manager` login.
   - `USER_PIN` (optional). If it isn't set, requests **without** a PIN get the read-only `user` role, which is enough for public seat lookup. If it is set, guests need that PIN.
5. Click **Deploy → New deployment → Web app**:
   - *Execute as*: **Me**
   - *Who has access*: **Anyone**. With any other setting, browsers receive a Google sign-in page instead of JSON, and the app reports `BAD_RESPONSE`.
6. Copy the `/exec` URL into `VITE_GAS_WEBAPP_URL` (and Netlify env), with `VITE_GAS_PROTOCOL=v2`.
7. After editing `Code.gs`, use **Deploy → Manage deployments → Edit → Version: New version**. Without this, the `/exec` URL keeps serving the old code.

Quick check from a terminal:

```bash
curl -L "$URL"                                                    # doGet → {"ok":true,"data":{"version":"v2.0.0"},...}
curl -L -H 'Content-Type: text/plain' -d '{"action":"bootstrap","role":"admin","pin":"<ADMIN_PIN>","data":null}' "$URL"
```

Use `-L` without `-X POST`. Apps Script answers with a 302, and the redirected request must be a GET, which is what browsers do too.

### Security notes

- PINs are shared secrets, not user accounts. Rotate them in Script Properties after the wedding.
- `Code.gs` throttles wrong PINs globally: 20 failures lock out PIN attempts for 10 minutes. Apps Script doesn't expose client IPs, so it can't throttle per IP.
- Writes go through `LockService`, so two people checking guests in at the same time don't overwrite each other's rows.

## 6. Using the existing "Sổ khách mời cưới" deployment (legacy)

The URL `…AKfycbyOeG6Y…/exec` already runs an Apps Script app. Its `doPost` speaks `{fn, pin, args}` → `{ok, result|error}`, with functions `getAll`, `saveGuests`, `patchGuest`, `deleteGuest` and `saveSettings`. Set `VITE_GAS_PROTOCOL=legacy` to use it without changing that script:

| App feature | Legacy behavior |
|---|---|
| Guests, RSVP, table, check-in, gift amount, gift item | ✓ mapped field by field (`rsvp cho/den/khong` ↔ `pending/confirmed/declined`, `side trai/gai` ↔ `groom/bride`, …) |
| Tables | Generated from `settings.tables` × `settings.perTable`. Change them in Settings, not per table. |
| Expenses | Not supported (the tab is hidden) |
| Roles | A PIN with role `all` maps to `admin`. A per-side PIN maps to `manager`. There is no `user` role. |
| Gift method / status | Not stored by the legacy script, so they default to `cash` / derived from the amount. |

**On Netlify, go through the proxy.** `netlify/functions/sheet.mts` sits between the app and the old script, so the Sheet's PIN never reaches the browser and nobody is asked for it:

- Netlify env (functions): `GAS_URL` = the `/exec` URL, `SHEET_PIN` = the couple's PIN of the old script, optional `ACCOUNTS` (same format as `VITE_ACCOUNTS`; keep both in sync).
- Netlify env (build): `VITE_GAS_PROTOCOL=legacy`, `VITE_GAS_WEBAPP_URL=/.netlify/functions/sheet`.
- The function checks the login on every call, allows `getAll` to everyone, `saveGuests`/`patchGuest` to admin and manager, `deleteGuest`/`saveSettings` to admin only, and strips phone, gift and note fields for `user`.
- Changing an env var needs a redeploy.

When `VITE_GAS_WEBAPP_URL` points straight at the script (e.g. local `npm run dev`), the app asks for the Sheet PIN once per device instead.

Fields the app doesn't know about are kept when saving, so the existing HTML app keeps working alongside this one. For tables with names, zones and per-table capacity, expenses, the `user` role and the activity log, deploy `Code.gs` (section 5) on a new Sheet.

## 7. Deploy to Netlify

**Deploying for someone else? Start with [DEPLOY.md](DEPLOY.md)**, which lists every environment variable and which ones to ask the couple for.

**From Git (recommended)**

1. Push this folder to GitHub/GitLab.
2. In Netlify, go to **Add new site → Import an existing project** and pick the repo. `netlify.toml` already sets:
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Node 22
3. Under **Site configuration → Environment variables**, add `VITE_GAS_WEBAPP_URL`, `VITE_GAS_PROTOCOL`, `VITE_MOCK_FALLBACK=true` and `VITE_ALLOW_ROLE_SWITCH=false` for production.
4. Deploy. After changing env vars, run **Deploys → Trigger deploy → Clear cache and deploy site**, because `VITE_*` values are baked in at build time.

**From the CLI**

```bash
npm i -g netlify-cli
netlify login
netlify init                      # or: netlify link
netlify env:set VITE_GAS_WEBAPP_URL "https://script.google.com/macros/s/…/exec"
netlify env:set VITE_GAS_PROTOCOL v2
netlify deploy --build --prod
```

`public/_redirects` (`/* /index.html 200`) makes deep links such as `/tables` work on refresh. `netlify.toml` declares the same rule.

## 8. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Yellow banner "đang dùng dữ liệu demo" | The backend was unreachable on load. Check the URL, then click **Thử lại**. |
| `BAD_RESPONSE … Who has access: Anyone` | The deployment isn't public, or the URL is the `/dev` one. Redeploy with access **Anyone** and use `/exec`. |
| PIN dialog keeps reappearing | Wrong PIN, or Script Properties not set. Check `ADMIN_PIN` / `MANAGER_PIN`. |
| Changes to `Code.gs` have no effect | Publish a **new version** of the existing deployment (section 5, step 7). |
| First request takes ~10 s | Apps Script cold start. Reads are retried once automatically, and `VITE_API_TIMEOUT_MS` can be raised. |
