import type { DataSource, Role } from '../../types';
import { newId } from '../../utils/format';
import { getApiConfig, type ApiConfig } from '../config';
import { ApiError, READ_ACTIONS, type ApiAction, type ApiActions, type Transport } from './contract';
import { GasV2Transport } from './gasTransport';
import { LegacyGasTransport } from './legacyTransport';
import { MockTransport } from './mockTransport';

export interface ClientState {
  source: DataSource;
  /** Set when a configured backend failed and we switched to mock data. */
  fallbackReason: string | null;
}

type Listener = (s: ClientState) => void;

export interface Credentials {
  role: Role;
  pin: string;
  username?: string;
}

/**
 * Picks a transport from config and owns the mock-fallback policy:
 * - No URL configured → mock.
 * - A read (bootstrap/ping/lookup) fails for connectivity reasons and fallback is on
 *   → switch the whole session to mock and tell the UI, so later writes don't
 *   silently go to a different store than the data on screen.
 * - Writes never fall back on their own; their errors surface to the user.
 * - AUTH/FORBIDDEN errors never fall back: the server answered, the request was wrong.
 */
class ApiClient {
  private config: ApiConfig = getApiConfig();
  private mock = new MockTransport();
  private remote: Transport | null = null;
  private state: ClientState = { source: 'mock', fallbackReason: null };
  private listeners = new Set<Listener>();

  constructor() {
    this.reconfigure();
  }

  reconfigure() {
    this.config = getApiConfig();
    const { url, protocol, timeoutMs } = this.config;
    this.remote = url ? (protocol === 'legacy' ? new LegacyGasTransport(url, timeoutMs) : new GasV2Transport(url, timeoutMs)) : null;
    this.setState({ source: this.remote ? protocol : 'mock', fallbackReason: null });
  }

  get snapshot(): ClientState {
    return this.state;
  }

  get settings(): ApiConfig {
    return this.config;
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  async call<A extends ApiAction>(action: A, data: ApiActions[A]['req'], creds: Credentials): Promise<{ data: ApiActions[A]['res']; role: Role }> {
    const req = { action, data, role: creds.role, pin: creds.pin, username: creds.username, requestId: newId('req') };
    const transport = this.state.source === 'mock' ? this.mock : this.remote!;
    try {
      return await transport.send(req);
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError('SERVER', (e as Error).message);
      if (transport !== this.mock && err.isConnectivity && READ_ACTIONS.has(action) && this.config.mockFallback) {
        this.setState({ source: 'mock', fallbackReason: err.message });
        return this.mock.send(req);
      }
      throw err;
    }
  }

  /** Calls the configured remote directly (no fallback). Used by Settings > Test connection. */
  async testConnection(url: string, protocol: ApiConfig['protocol'], pin: string, role: Role) {
    const t = protocol === 'legacy' ? new LegacyGasTransport(url, this.config.timeoutMs) : new GasV2Transport(url, this.config.timeoutMs);
    const started = performance.now();
    const res = await t.send({ action: 'ping', data: null, role, pin, requestId: newId('req') });
    return { ...res, ms: Math.round(performance.now() - started) };
  }

  /** Leave fallback mode and try the configured backend again. */
  retryRemote() {
    this.reconfigure();
  }

  resetDemoData() {
    this.mock.reset();
  }

  private setState(s: ClientState) {
    this.state = s;
    this.listeners.forEach((l) => l(s));
  }
}

export const apiClient = new ApiClient();
export { ApiError };
