import { apiEncryptionEnabled, encryptJson, readApiJson } from './payloadCrypto';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly code?: string,
    public readonly details?: unknown,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Per-field messages from `details.fields`, when the server sent a field map. */
  get fieldErrors(): Record<string, string> {
    const fields = (this.details as { fields?: unknown } | null | undefined)?.fields;
    return fields && typeof fields === 'object' && !Array.isArray(fields)
      ? (fields as Record<string, string>)
      : {};
  }
}

const API_BASE_URL = import.meta.env.KAAAMNOW_API_BASE_URL?.replace(/\/+$/, '');

type AdminSession = 'unknown' | 'in' | 'out';

let adminSession: AdminSession = 'unknown';
let sessionEpoch = 0;
let refreshInFlight: Promise<boolean> | null = null;

export function getApiBaseUrl() {
  return API_BASE_URL;
}

function isAuthPath(path: string) {
  return path.includes('/api/v1/auth/');
}

export function adminSessionState() {
  return adminSession;
}

/** Login succeeded and the auth cookies are set. */
export function noteAdminSignedIn() {
  sessionEpoch += 1;
  adminSession = 'in';
}

/** Drop the session. Returns false when a sign-out is already in progress. */
export function endAdminSession() {
  if (adminSession === 'out') return false;
  sessionEpoch += 1;
  adminSession = 'out';
  return true;
}

/** Test helper. Production code reaches the same states through login and refresh. */
export function resetAdminSessionState() {
  adminSession = 'unknown';
  sessionEpoch += 1;
  refreshInFlight = null;
}

export async function apiRequest<T>(
  path: string,
  token: string | null = null,
  init: RequestInit = {},
  retried = false,
): Promise<T> {
  void token;
  if (!API_BASE_URL) {
    throw new ApiError('KAAAMNOW_API_BASE_URL is not configured.');
  }
  if (adminSession === 'out' && !isAuthPath(path)) {
    throw new ApiError('Sign in required.', 401, 'session_expired');
  }

  const encrypt = apiEncryptionEnabled();
  let requestBody: BodyInit | null | undefined = init.body;
  if (encrypt && typeof requestBody === 'string') {
    requestBody = JSON.stringify(await encryptJson(JSON.parse(requestBody)));
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: 'include',
      body: requestBody,
      headers: {
        Accept: 'application/json',
        'X-Auth-Mode': 'cookie',
        'X-Auth-Scope': 'admin',
        ...(requestBody && !(requestBody instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
        ...(encrypt ? { 'X-Encrypted': 'true' } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError('Unable to reach the server. Check your connection and try again.');
  }

  if (response.status === 401 && !retried && !isAuthPath(path)) {
    if (await refreshAdminSession()) return apiRequest<T>(path, null, init, true);
  }
  if (response.status === 204) return undefined as T;
  const payload = (await readApiJson(response)) as
    | {
        message?: string;
        detail?: string | { message?: string };
        error?: string;
        code?: string;
        details?: unknown;
        request_id?: string;
      }
    | null;
  if (!response.ok) {
    const detail = typeof payload?.detail === 'string' ? payload.detail : payload?.detail?.message;
    throw new ApiError(
      payload?.message ?? detail ?? payload?.error ?? `Request failed (${response.status}).`,
      response.status,
      payload?.code,
      payload?.details,
      payload?.request_id ?? response.headers.get('x-request-id') ?? undefined,
    );
  }
  return payload as T;
}

export function refreshAdminSession() {
  if (adminSession === 'out') return Promise.resolve(false);
  if (refreshInFlight) return refreshInFlight;
  const epoch = sessionEpoch;
  refreshInFlight = apiRequest<{ access_token?: string }>(
    '/api/v1/auth/token/refresh',
    null,
    { method: 'POST', body: JSON.stringify({}) },
    true,
  ).then(tokens => {
    const signedIn = Boolean(tokens?.access_token);
    if (epoch === sessionEpoch) adminSession = signedIn ? 'in' : 'out';
    return epoch === sessionEpoch && signedIn;
  }).catch((error: unknown) => {
    const status = error instanceof ApiError ? error.status : undefined;
    const unreachable = error instanceof ApiError
      && status === undefined
      && error.message.startsWith('Unable to reach');
    if (epoch === sessionEpoch && !unreachable) adminSession = 'out';
    return false;
  }).finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}
