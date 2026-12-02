import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Account } from '../auth/accounts';
import { can, type Permission } from '../rbac/permissions';
import { ROLE_RANK } from '../services/api/shared';
import type { Role } from '../types';

const KEY = 'wm.session';

interface StoredSession {
  /** Login name; empty when signed out. */
  username: string;
  role: Role;
  /** Role of the signed-in account; the highest role this session may act as. */
  grantedRole: Role;
  /** Password, sent with every request; the server (v2 or the Netlify proxy) checks it. */
  pin: string;
}

interface SessionValue extends StoredSession {
  signedIn: boolean;
  signIn: (account: Account, password: string) => void;
  setRole: (role: Role) => void;
  /** Called with the role the server actually granted for a request. */
  confirmRole: (requested: Role, granted: Role) => void;
  signOut: () => void;
  can: (p: Permission) => boolean;
  canActAs: (r: Role) => boolean;
}

const SessionContext = createContext<SessionValue | null>(null);

const SIGNED_OUT: StoredSession = { username: '', role: 'user', grantedRole: 'user', pin: '' };

function load(): StoredSession {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<StoredSession>;
    // The Sheet PIN used to be stored in the browser; it now lives only on the server.
    localStorage.removeItem('wm.sheetPin');
    if (!stored.username) return SIGNED_OUT;
    const session = { ...SIGNED_OUT, ...stored };
    // Never act above the account's role, even if storage was edited by hand.
    return ROLE_RANK[session.role] > ROLE_RANK[session.grantedRole] ? { ...session, role: session.grantedRole } : session;
  } catch {
    return SIGNED_OUT;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoredSession>(load);

  // Functional update: callers may hold an older `session` (e.g. inside an in-flight request).
  const save = useCallback((next: StoredSession | ((s: StoredSession) => StoredSession)) => {
    setSession((s) => {
      const value = typeof next === 'function' ? next(s) : next;
      localStorage.setItem(KEY, JSON.stringify(value));
      return value;
    });
  }, []);

  const value = useMemo<SessionValue>(
    () => ({
      ...session,
      signedIn: !!session.username,
      signIn: (account, password) => save({ username: account.username, role: account.role, grantedRole: account.role, pin: password }),
      setRole: (role) => save((s) => (ROLE_RANK[role] <= ROLE_RANK[s.grantedRole] ? { ...s, role } : s)),
      confirmRole: (requested, granted) => {
        // Less than we asked for means the server capped us; never raise above the account's role.
        if (ROLE_RANK[granted] < ROLE_RANK[requested]) save((s) => ({ ...s, role: granted, grantedRole: granted }));
      },
      signOut: () => save(SIGNED_OUT),
      can: (p) => !!session.username && can(session.role, p),
      canActAs: (r) => ROLE_RANK[r] <= ROLE_RANK[session.grantedRole],
    }),
    [session, save],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}
