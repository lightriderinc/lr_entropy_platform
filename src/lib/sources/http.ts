// Server-only. The GET path shared by the EMS clients (./ems.ts admin,
// ./egress.ts data plane): a per-attempt timeout and one retry, so a single
// slow or dropped connection doesn't fail a page read. POSTs (draws) never
// come through here: a draw is not safe to repeat.

const ATTEMPT_TIMEOUT_MS = 4_000;
const RETRY_DELAY_MS = 250;

/** A base URL from the environment: trimmed, no trailing slash; the fallback when unset or empty. */
export function baseUrl(value: string | undefined, fallback: string): string {
  const v = (value ?? "").trim().replace(/\/+$/, "");
  return v || fallback;
}

/** Network errors, timeouts, 5xx and 429 are worth one more try; other statuses are answers. */
const retryable = (status: number) => status >= 500 || status === 429;

class HttpStatusError extends Error {
  readonly status: number;
  constructor(url: string, status: number) {
    super(`${url} returned ${status}`);
    this.status = status;
  }
}

async function attempt<T>(url: string, headers: Record<string, string> | undefined): Promise<T> {
  const res = await fetch(url, {
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
  });
  if (!res.ok) throw new HttpStatusError(url, res.status);
  return (await res.json()) as T;
}

/** GET a JSON body: up to two attempts, ~8.5 s at most. Throws the last error. */
export async function getJsonWithRetry<T>(url: string, headers?: Record<string, string>): Promise<T> {
  try {
    return await attempt<T>(url, headers);
  } catch (err) {
    if (err instanceof HttpStatusError && !retryable(err.status)) throw err;
    await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    return attempt<T>(url, headers);
  }
}
