import type { Role } from '../types';

export interface Account {
  username: string;
  role: Role;
  /** Hex SHA-256 of the password. */
  passwordSha256: string;
}

const ROLES: Role[] = ['admin', 'manager', 'user'];

/** sha256("123456") */
const DEFAULT_HASH = '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92';

const DEFAULT_ACCOUNTS: Account[] = ROLES.map((role) => ({ username: role, role, passwordSha256: DEFAULT_HASH }));

/**
 * Accounts come from VITE_ACCOUNTS ("name:role:sha256,name:role:sha256") or fall back to
 * admin / manager / user with password 123456.
 *
 * This check runs in the browser, so it only decides which screens to show. Anyone can read
 * the bundle. Real protection for the data is on the server: the v2 Apps Script checks the
 * password against that role's PIN, and the old Sheet checks its own PIN.
 */
export function getAccounts(): Account[] {
  const raw = (import.meta.env.VITE_ACCOUNTS ?? '').trim();
  if (!raw) return DEFAULT_ACCOUNTS;
  const parsed = raw
    .split(',')
    .map((entry) => entry.trim().split(':'))
    .filter((p): p is [string, Role, string] => p.length === 3 && ROLES.includes(p[1] as Role) && /^[0-9a-f]{64}$/i.test(p[2]))
    .map(([username, role, hash]) => ({ username: username.toLowerCase(), role, passwordSha256: hash.toLowerCase() }));
  return parsed.length ? parsed : DEFAULT_ACCOUNTS;
}

export async function sha256Hex(text: string): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error('Trình duyệt chặn mã hóa trên kết nối không an toàn. Hãy mở trang bằng https hoặc localhost.');
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Returns the matching account, or null when the username or password is wrong. */
export async function verifyLogin(username: string, password: string): Promise<Account | null> {
  const account = getAccounts().find((a) => a.username === username.trim().toLowerCase());
  if (!account) return null;
  return (await sha256Hex(password)) === account.passwordSha256 ? account : null;
}
