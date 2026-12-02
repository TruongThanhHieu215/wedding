import type { DataSource } from '../types';

export interface ApiConfig {
  url: string;
  protocol: Exclude<DataSource, 'mock'>;
  mockFallback: boolean;
  timeoutMs: number;
  allowRoleSwitch: boolean;
}

const OVERRIDE_KEY = 'wm.apiConfig';
const env = import.meta.env;

const envConfig: ApiConfig = {
  url: (env.VITE_GAS_WEBAPP_URL ?? '').trim(),
  protocol: env.VITE_GAS_PROTOCOL === 'legacy' ? 'legacy' : 'v2',
  mockFallback: env.VITE_MOCK_FALLBACK !== 'false',
  timeoutMs: Number(env.VITE_API_TIMEOUT_MS) || 20000,
  allowRoleSwitch: env.VITE_ALLOW_ROLE_SWITCH !== 'false',
};

/**
 * Env vars are baked in at build time. Settings > Connection may override url/protocol
 * per browser (stored in localStorage) so you can test an endpoint without redeploying.
 */
export function getApiConfig(): ApiConfig {
  try {
    const raw = localStorage.getItem(OVERRIDE_KEY);
    if (raw) {
      const o = JSON.parse(raw) as Partial<ApiConfig>;
      return { ...envConfig, url: o.url ?? envConfig.url, protocol: o.protocol ?? envConfig.protocol };
    }
  } catch {
    /* ignore corrupt override */
  }
  return envConfig;
}

export function saveApiOverride(o: Pick<ApiConfig, 'url' | 'protocol'> | null) {
  if (o) localStorage.setItem(OVERRIDE_KEY, JSON.stringify(o));
  else localStorage.removeItem(OVERRIDE_KEY);
}

export const hasApiOverride = () => localStorage.getItem(OVERRIDE_KEY) != null;
export const envApiConfig = envConfig;
