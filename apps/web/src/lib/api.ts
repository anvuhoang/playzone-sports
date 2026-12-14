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

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });

  const payload = (await response.json().catch(() => null)) as
    ApiSuccessEnvelope<T> | ApiErrorEnvelope | null;

  if (!response.ok || !payload || !payload.success) {
    const message =
      payload && !payload.success ? payload.error.message : response.statusText || 'API error';
    throw new Error(message);
  }

  return payload.data;
}
