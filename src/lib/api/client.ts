import type { ApiMode, NormalizedApiError } from './contracts';

const DEFAULT_TIMEOUT_MS = 20_000;

export function getApiConfig(): { baseUrl: string; mode: ApiMode } {
  const env = (typeof import.meta !== 'undefined' && (import.meta as { env?: Record<string, string | undefined> }).env) || {};
  const baseUrl = (env.VITE_API_BASE_URL || '').replace(/\/$/, '');
  const mockFlag = env.VITE_USE_MOCK_API;
  const mode: ApiMode = mockFlag === 'false' && baseUrl ? 'live' : 'mock';
  return { baseUrl, mode };
}

export function normalizeApiError(status: number, rawMessage?: string, code?: string, requestId?: string): NormalizedApiError {
  if (status === 401) {
    return {
      status,
      code: code || 'UNAUTHORIZED',
      userMessage: 'Your session has expired. Please sign in again to continue.',
      technicalDetail: rawMessage,
      requestId,
      retryable: false,
    };
  }
  if (status === 403) {
    return {
      status,
      code: code || 'FORBIDDEN',
      userMessage: 'You do not have permission to perform this action.',
      technicalDetail: rawMessage,
      requestId,
      retryable: false,
    };
  }
  if (status === 404) {
    return {
      status,
      code: code || 'NOT_FOUND',
      userMessage: 'The requested item could not be found.',
      technicalDetail: rawMessage,
      requestId,
      retryable: false,
    };
  }
  if (status === 429) {
    return {
      status,
      code: code || 'RATE_LIMITED',
      userMessage: 'Too many requests right now. Please wait a moment and try again.',
      technicalDetail: rawMessage,
      requestId,
      retryable: true,
    };
  }
  if (status >= 500) {
    return {
      status,
      code: code || 'SERVICE_UNAVAILABLE',
      userMessage: 'The AI service is temporarily unavailable. Please try again.',
      technicalDetail: rawMessage,
      requestId,
      retryable: true,
    };
  }
  return {
    status,
    code: code || 'REQUEST_FAILED',
    userMessage: 'We could not complete your request. Please check your input and try again.',
    technicalDetail: rawMessage,
    requestId,
    retryable: false,
  };
}

export class TypedApiError extends Error {
  readonly normalized: NormalizedApiError;

  constructor(normalized: NormalizedApiError) {
    super(normalized.userMessage);
    this.name = 'TypedApiError';
    this.normalized = normalized;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  idempotencyKey?: string;
  csrfToken?: string;
}

/**
 * Centralized Fetch client designed for cookie-based auth (credentials: 'include'),
 * CSRF header injection, timeouts, cancellation, and plain-language error normalization.
 * Never reads auth tokens from localStorage.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { baseUrl } = getApiConfig();
  const url = `${baseUrl}${path}`;
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), timeoutMs);

  const onExternalAbort = () => controller.abort(options.signal?.reason);
  if (options.signal) {
    if (options.signal.aborted) {
      clearTimeout(timer);
      throw options.signal.reason ?? new DOMException('Aborted', 'AbortError');
    }
    options.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }
  if (options.csrfToken) {
    headers['X-CSRF-Token'] = options.csrfToken;
  }

  try {
    const res = await fetch(url, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      credentials: 'include',
      signal: controller.signal,
    });

    const requestId = res.headers.get('x-request-id') ?? undefined;
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { message?: string; code?: string };
      throw new TypedApiError(normalizeApiError(res.status, payload.message, payload.code, requestId));
    }

    if (res.status === 204) {
      return undefined as T;
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof TypedApiError) throw err;
    if ((err as { name?: string })?.name === 'AbortError') throw err;
    if ((err as { name?: string })?.name === 'TimeoutError') {
      throw new TypedApiError({
        status: 408,
        code: 'TIMEOUT',
        userMessage: 'The request took too long to respond. Please try again.',
        retryable: true,
      });
    }
    throw new TypedApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      userMessage: 'Unable to connect right now. Check your internet connection and try again.',
      technicalDetail: err instanceof Error ? err.message : undefined,
      retryable: true,
    });
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
}
