import { ApiError } from './contract';

/**
 * POST JSON to an Apps Script /exec URL.
 *
 * - No Content-Type header → the browser sends text/plain, a "simple request",
 *   so there is no CORS preflight (Apps Script cannot answer OPTIONS).
 * - Apps Script replies 302 → script.googleusercontent.com; fetch follows it as GET,
 *   which is what Google expects, and that response carries Access-Control-Allow-Origin: *.
 */
export async function postJson(url: string, body: unknown, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(url, { method: 'POST', body: JSON.stringify(body), redirect: 'follow', signal: controller.signal });
  } catch (e) {
    if (controller.signal.aborted) throw new ApiError('TIMEOUT', `Máy chủ không phản hồi sau ${Math.round(timeoutMs / 1000)}s (Apps Script có thể đang khởi động).`);
    throw new ApiError('NETWORK', `Không kết nối được tới Apps Script: ${(e as Error).message}`);
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    // An HTML page here almost always means the deployment is not shared with "Anyone",
    // so Google served its sign-in page instead of running doPost.
    const hint = /<html/i.test(text)
      ? 'Apps Script trả về trang HTML thay vì JSON — kiểm tra Deploy > "Who has access: Anyone" và URL kết thúc bằng /exec.'
      : `Phản hồi không phải JSON (HTTP ${res.status}).`;
    throw new ApiError('BAD_RESPONSE', hint);
  }
}

export async function withRetry<T>(fn: () => Promise<T>, retries: number): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      const retryable = e instanceof ApiError && (e.code === 'NETWORK' || e.code === 'TIMEOUT');
      if (!retryable || attempt >= retries) throw e;
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
}
