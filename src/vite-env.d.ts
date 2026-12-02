/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GAS_WEBAPP_URL?: string;
  readonly VITE_GAS_PROTOCOL?: 'v2' | 'legacy';
  readonly VITE_MOCK_FALLBACK?: string;
  readonly VITE_API_TIMEOUT_MS?: string;
  readonly VITE_ALLOW_ROLE_SWITCH?: string;
  /** "name:role:sha256hex,..." login accounts; defaults to admin/manager/user with 123456. */
  readonly VITE_ACCOUNTS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
