export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

const RETRYABLE_HTTP_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504]);

export function computeBackoffDelayMs(
  attempt: number,
  baseDelayMs = 1000,
  maxDelayMs = 12000,
  retryAfterHeader?: string | null
): number {
  if (retryAfterHeader) {
    const numeric = Number.parseFloat(retryAfterHeader);
    if (Number.isFinite(numeric) && numeric > 0) {
      return Math.min(maxDelayMs, Math.round(numeric * 1000));
    }
  }
  const exp = baseDelayMs * Math.pow(2, Math.max(0, attempt));
  const jitter = Math.round(exp * 0.15);
  return Math.min(maxDelayMs, exp + jitter);
}

export function isNcbiBusyResponse(status: number, bodyText: string): boolean {
  if (status === 429 || status === 503 || status === 502 || status === 504) {
    return true;
  }
  const lower = bodyText.toLowerCase();
  return (
    lower.includes('cpu usage limit') ||
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('temporarily unavailable') ||
    lower.includes('server busy') ||
    lower.includes('service unavailable')
  );
}

export function parseNcbiRidAndRtoe(htmlOrText: string): { rid: string | null; rtoeSec: number } {
  const ridMatch = htmlOrText.match(/RID\s*=\s*([A-Z0-9-]+)/i);
  const rtoeMatch = htmlOrText.match(/RTOE\s*=\s*(\d+)/i);
  return {
    rid: ridMatch ? ridMatch[1] : null,
    rtoeSec: rtoeMatch ? Number.parseInt(rtoeMatch[1], 10) : 20,
  };
}

export function parseNcbiSearchInfoStatus(
  text: string
): 'WAITING' | 'READY' | 'FAILED' | 'UNKNOWN' {
  const statusMatch = text.match(/Status=([A-Z]+)/i);
  const raw = statusMatch ? statusMatch[1].toUpperCase() : 'UNKNOWN';
  if (raw === 'WAITING' || raw === 'READY' || raw === 'FAILED') {
    return raw;
  }
  return 'UNKNOWN';
}

export function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
  options: RetryOptions = {}
): Promise<Response> {
  const maxRetries = options.maxRetries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 1200;
  const maxDelayMs = options.maxDelayMs ?? 12000;
  const timeoutMs = options.timeoutMs ?? 15000;
  const sleepFn = options.sleep ?? defaultSleep;

  let lastError: unknown = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
        headers: {
          'User-Agent': 'Talassico/0.1 (mailto:parimigayatri5@gmail.com)',
          ...(init.headers ?? {}),
        },
      });
      clearTimeout(timer);

      if (RETRYABLE_HTTP_STATUSES.has(response.status) && attempt < maxRetries) {
        const delayMs = computeBackoffDelayMs(
          attempt,
          baseDelayMs,
          maxDelayMs,
          response.headers.get('retry-after')
        );
        await sleepFn(delayMs);
        continue;
      }

      return response;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (attempt < maxRetries) {
        const delayMs = computeBackoffDelayMs(attempt, baseDelayMs, maxDelayMs);
        await sleepFn(delayMs);
        continue;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Upstream request failed after retries.');
}
