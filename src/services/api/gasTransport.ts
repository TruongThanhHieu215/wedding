import type { Role } from '../../types';
import { ApiError, READ_ACTIONS, type ApiAction, type ApiActions, type ApiRequest, type ApiResponse, type Transport } from './contract';
import { postJson, withRetry } from './http';

/** Talks to apps-script/Code.gs (protocol v2: {action, role, pin, data}). */
export class GasV2Transport implements Transport {
  constructor(
    private url: string,
    private timeoutMs: number,
  ) {}

  async send<A extends ApiAction>(req: ApiRequest<A>): Promise<{ data: ApiActions[A]['res']; role: Role }> {
    // Only reads are retried: a write that timed out may still have been applied.
    const retries = READ_ACTIONS.has(req.action) ? 1 : 0;
    const raw = (await withRetry(() => postJson(this.url, req, this.timeoutMs), retries)) as ApiResponse<ApiActions[A]['res']>;
    if (!raw || typeof raw !== 'object' || !('ok' in raw)) throw new ApiError('BAD_RESPONSE', 'Phản hồi thiếu trường "ok".');
    if (!raw.ok) throw new ApiError(raw.error?.code ?? 'SERVER', raw.error?.message ?? 'Lỗi máy chủ');
    return { data: raw.data, role: raw.role };
  }
}
