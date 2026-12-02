# Deploying the wedding app

A handoff guide for whoever deploys this repo. Everything needed to build is in the repo, apart from the secrets listed below. Ask the couple for those.

## What gets deployed

- A static React app (Vite build in `dist/`).
- One Netlify Function, `netlify/functions/sheet.mts`. It sits between the app and the couple's Google Sheet. It checks the login on every request and adds the Sheet PIN on the server, so the PIN never reaches the browser.

`netlify.toml` already sets the build command (`npm run build`), the publish directory (`dist`), the functions directory, Node 22 and the SPA redirect. You don't need to set any of these in the Netlify UI.

## Steps (Netlify, from Git)

1. In Netlify, go to **Add new site → Import an existing project → GitHub** and pick this repo, branch `main`.
2. Before the first deploy, add the environment variables below under **Site configuration → Environment variables**.
3. Deploy. If you change a variable later, run **Deploys → Trigger deploy → Clear cache and deploy site**. Values are read at build time.
4. Check the site, using the steps in [Check the deploy](#check-the-deploy).

## Environment variables

| Variable | Value | Used by | Secret? |
|---|---|---|---|
| `VITE_GAS_PROTOCOL` | `legacy` | build | no |
| `VITE_GAS_WEBAPP_URL` | `/.netlify/functions/sheet` | build | no |
| `VITE_MOCK_FALLBACK` | `true` shows demo data while the Sheet isn't connected; `false` shows a "not connected" screen instead | build | no |
| `VITE_API_TIMEOUT_MS` | `20000` | build | no |
| `GAS_URL` | The Apps Script `/exec` URL of the couple's Sheet. Ask the couple. | function | keep private |
| `SHEET_PIN` | PIN of that Apps Script (the couple's PIN, which sees both sides). Ask the couple. | function | **yes** |
| `ACCOUNTS` | Optional login accounts, `name:role:sha256(password)`, comma-separated. | function | yes |
| `VITE_ACCOUNTS` | Same value as `ACCOUNTS`, so the login screen accepts the same passwords. | build | yes |

Without `ACCOUNTS` / `VITE_ACCOUNTS`, the logins are `admin`, `manager` and `user`, all with password `123456`. **Set your own before sharing the link.** To hash a password, run `echo -n 'newpass' | shasum -a 256`. Roles are `admin` (the couple), `manager` (organizers) and `user` (guests, seat lookup only).

Without `GAS_URL` / `SHEET_PIN`, the app runs on demo data, or shows "Chưa kết nối dữ liệu" when `VITE_MOCK_FALLBACK=false`.

## Check the deploy

```bash
SITE=https://<your-site>.netlify.app

# Function reachable and login checked. Expect "ok":true once GAS_URL and SHEET_PIN are set,
# "NOT_CONFIGURED" before that, and {"ok":false,"error":"PIN"} for a wrong password.
curl -s -X POST "$SITE/.netlify/functions/sheet" -d '{"fn":"getAll","pin":"<password>","username":"admin","args":["trai"]}'
```

Then open the site, sign in as `admin`, and check that the dashboard shows the couple's names and the real guest list.

## Alternative: a fresh Google Sheet (protocol v2)

If the old Sheet's PIN can't be found, deploy `apps-script/Code.gs` on a new Google Sheet instead. Section 5 of [README.md](README.md) has the steps. Then set `VITE_GAS_PROTOCOL=v2` and `VITE_GAS_WEBAPP_URL=<new /exec URL>`. The function and `SHEET_PIN` aren't needed in that setup. Each login's password is its role's PIN (`ADMIN_PIN`, `MANAGER_PIN`, `USER_PIN`) in the script's properties.

## Local development

```bash
npm install
npm run dev            # no functions: uses demo data
npx netlify-cli dev    # runs the function too, with env vars from a linked Netlify site
```
