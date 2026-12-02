/**
 * Proxy between the app and the old "Sổ khách mời cưới" Apps Script.
 *
 * The Sheet's PIN never reaches the browser: it lives in the SHEET_PIN environment
 * variable on Netlify. The browser sends the login (username + password); this function
 * checks it, checks the role may call the function, then forwards with the Sheet PIN.
 *
 * Environment (Netlify → Site configuration → Environment variables, not VITE_*):
 *   GAS_URL    Apps Script /exec URL
 *   SHEET_PIN  PIN of the old script (the couple's PIN, which sees both sides)
 *   ACCOUNTS   optional "name:role:sha256(password),..."; defaults to admin/manager/user with 123456
 */
import { createHash, timingSafeEqual } from 'node:crypto';

type Role = 'admin' | 'manager' | 'user';

const ROLES: Role[] = ['admin', 'manager', 'user'];
/** sha256("123456") */
const DEFAULT_HASH = '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92';

/** Which roles may call each function of the old script. */
const FN_ROLES: Record<string, Role[]> = {
  getAll: ['admin', 'manager', 'user'],
  saveGuests: ['admin', 'manager'],
  patchGuest: ['admin', 'manager'],
  deleteGuest: ['admin'],
  saveSettings: ['admin'],
};

/** Guest fields a `user` (a guest looking up their seat) may receive. */
const USER_GUEST_FIELDS = ['id', 'name', 'side', 'table', 'rsvp', 'people'];

function accounts(): Map<string, { role: Role; hash: string }> {
  const map = new Map<string, { role: Role; hash: string }>();
  for (const entry of (process.env.ACCOUNTS ?? '').split(',')) {
    const [name, role, hash] = entry.trim().split(':');
    if (name && ROLES.includes(role as Role) && /^[0-9a-f]{64}$/i.test(hash ?? '')) map.set(name.toLowerCase(), { role: role as Role, hash: hash.toLowerCase() });
  }
  if (!map.size) for (const r of ROLES) map.set(r, { role: r, hash: DEFAULT_HASH });
  return map;
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

function sameHash(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

// The client treats the exact error "PIN" as a wrong login; every other message is shown as-is.
const fail = (error: string, status = 200) => json({ ok: false, error }, status);

/** Setup problems the person signing in can't fix; the app falls back to demo data and shows `message`. */
const notConfigured = (message: string) => json({ ok: false, error: 'NOT_CONFIGURED', message }, 503);

/** Tags the result with the app role and strips data a guest must not see. */
function shapeForRole(result: Record<string, unknown>, role: Role) {
  const shaped: Record<string, unknown> = { ...result, appRole: role };
  if (role === 'user' && Array.isArray(result.guests)) {
    shaped.guests = (result.guests as Record<string, unknown>[]).map((g) => Object.fromEntries(USER_GUEST_FIELDS.filter((k) => k in g).map((k) => [k, g[k]])));
  }
  return shaped;
}

export default async (req: Request) => {
  if (req.method !== 'POST') return fail('Chỉ nhận POST.', 405);

  let body: { fn?: string; pin?: string; args?: unknown; username?: string };
  try {
    body = JSON.parse(await req.text());
  } catch {
    return fail('Yêu cầu không hợp lệ.', 400);
  }

  const account = accounts().get(String(body.username ?? '').trim().toLowerCase());
  if (!account || !sameHash(sha256(String(body.pin ?? '')), account.hash)) return fail('PIN');

  const fn = String(body.fn ?? '');
  const allowed = FN_ROLES[fn];
  if (!allowed) return fail(`Không hỗ trợ thao tác "${fn}".`);
  if (!allowed.includes(account.role)) return fail('Tài khoản này không có quyền thực hiện thao tác.');

  // Checked after the login, so a wrong password never gets past this point (not even to demo data).
  const gasUrl = process.env.GAS_URL;
  const sheetPin = process.env.SHEET_PIN;
  if (!gasUrl || !sheetPin) return notConfigured('Chưa kết nối Google Sheet: thiếu GAS_URL hoặc SHEET_PIN trên Netlify.');

  let upstream: Response;
  try {
    upstream = await fetch(gasUrl, {
      method: 'POST',
      body: JSON.stringify({ fn, pin: sheetPin, args: Array.isArray(body.args) ? body.args : [] }),
      redirect: 'follow',
    });
  } catch (e) {
    return fail(`Không kết nối được Apps Script: ${(e as Error).message}`, 502);
  }

  let data: { ok?: boolean; result?: unknown; error?: string };
  try {
    data = JSON.parse(await upstream.text());
  } catch {
    return fail('Apps Script trả về dữ liệu không hợp lệ. Kiểm tra GAS_URL và quyền truy cập "Anyone".', 502);
  }

  if (!data.ok && /PIN/.test(String(data.error))) return notConfigured('SHEET_PIN trên Netlify không khớp với Google Sheet. Sửa biến này rồi deploy lại.');
  if (data.ok && fn === 'getAll' && data.result && typeof data.result === 'object') data.result = shapeForRole(data.result as Record<string, unknown>, account.role);
  return json(data);
};
