import { getSession, setSession } from './session';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
  timestamp: string;
}

interface ApiErrorEnvelope {
  success: false;
  error: {
    statusCode: number;
    message: string;
    details?: unknown;
  };
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Calls the API, attaching the signed-in user's token, and unwraps the response envelope. */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const session = getSession();
  const headers = new Headers(init?.headers);
  headers.set('Content-Type', 'application/json');
  if (session) headers.set('Authorization', `Bearer ${session.accessToken}`);

  const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers }).catch(() => {
    throw new ApiError('Cannot reach the server. Please try again.', 0);
  });

  const payload = (await response.json().catch(() => null)) as
    ApiSuccessEnvelope<T> | ApiErrorEnvelope | null;

  if (!response.ok || !payload || !payload.success) {
    // An expired token or a locked account ends the session.
    if (response.status === 401 && session) setSession(null);
    const error = payload && !payload.success ? payload.error : undefined;
    throw new ApiError(
      error?.message ?? (response.statusText || 'API error'),
      response.status,
      error?.details,
    );
  }

  return payload.data;
}
