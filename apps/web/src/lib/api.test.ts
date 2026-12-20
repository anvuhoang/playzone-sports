import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UserRole } from '@playzone/shared';
import { ApiError, apiFetch } from './api';
import { getSession, setSession } from './session';

const user = {
  id: '1',
  fullName: 'Member',
  email: 'member@playzone.vn',
  phone: '0901234567',
  role: UserRole.MEMBER,
  loyaltyPoints: 0,
};

const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown) =>
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
const sentHeaders = () => fetchMock.mock.calls[0][1]!.headers as Headers;

describe('apiFetch', () => {
  beforeEach(() => {
    window.localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('unwraps the envelope and sends no token when signed out', async () => {
    reply(200, { success: true, data: { ok: 1 } });

    await expect(apiFetch('/things')).resolves.toEqual({ ok: 1 });
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:4000/api/v1/things');
    expect(sentHeaders().has('Authorization')).toBe(false);
  });

  it('sends the token of the signed-in user', async () => {
    setSession({ accessToken: 'abc', user });
    reply(200, { success: true, data: null });

    await apiFetch('/things');

    expect(sentHeaders().get('Authorization')).toBe('Bearer abc');
  });

  it('throws the message, status and details of an API error', async () => {
    const details = { email: ['Invalid email format'] };
    reply(400, {
      success: false,
      error: { statusCode: 400, message: 'Validation failed', details },
    });

    const error = await apiFetch('/things').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ message: 'Validation failed', status: 400, details });
  });

  it('ends the session when the token is refused', async () => {
    setSession({ accessToken: 'old', user });
    reply(401, { success: false, error: { statusCode: 401, message: 'Session has ended' } });

    await expect(apiFetch('/things')).rejects.toThrow('Session has ended');
    expect(getSession()).toBeNull();
  });

  it('keeps the session when the user is only forbidden', async () => {
    setSession({ accessToken: 'abc', user });
    reply(403, { success: false, error: { statusCode: 403, message: 'Forbidden' } });

    await expect(apiFetch('/things')).rejects.toThrow('Forbidden');
    expect(getSession()).not.toBeNull();
  });

  it('says so when the server cannot be reached', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));

    await expect(apiFetch('/things')).rejects.toMatchObject({
      message: 'Cannot reach the server. Please try again.',
      status: 0,
    });
  });

  it('copes with a reply that is not JSON', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('<html>', { status: 502, statusText: 'Bad Gateway' }),
    );

    await expect(apiFetch('/things')).rejects.toMatchObject({
      message: 'Bad Gateway',
      status: 502,
    });
  });
});
