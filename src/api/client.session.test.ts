import { afterEach, describe, expect, it, vi } from 'vitest';

import { logoutAdmin } from './auth';
import { apiRequest, refreshAdminSession, resetAdminSessionState } from './client';

function jsonResponse(status: number, body: unknown = {}) {
  return new Response(JSON.stringify(body), { status });
}

afterEach(() => {
  vi.unstubAllGlobals();
  resetAdminSessionState();
});

describe('admin cookie session', () => {
  it('tries to resume the session once, then stops calling the API', async () => {
    const fetchMock = vi.fn(async (input: string) => {
      const path = String(input);
      if (path.includes('/token/refresh')) return jsonResponse(401, { message: 'Sign in required.' });
      if (path.includes('/logout')) return jsonResponse(401, { message: 'Sign in required.' });
      return jsonResponse(401, { message: 'Sign in required.' });
    });
    vi.stubGlobal('fetch', fetchMock);

    const [first, second] = await Promise.all([refreshAdminSession(), refreshAdminSession()]);
    expect(first).toBe(false);
    expect(second).toBe(false);
    await expect(apiRequest('/api/v1/admin/workers')).rejects.toMatchObject({ status: 401 });
    await logoutAdmin();
    await logoutAdmin();

    const paths = fetchMock.mock.calls.map(call => String(call[0]));
    expect(paths.filter(path => path.includes('/token/refresh'))).toHaveLength(1);
    expect(paths.filter(path => path.includes('/logout'))).toHaveLength(0);
    expect(paths.filter(path => path.includes('/workers'))).toHaveLength(0);
  });

  it('signs out with one logout call', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(204)));
    await Promise.all([logoutAdmin(), logoutAdmin()]);
    await logoutAdmin();
    expect(vi.mocked(fetch).mock.calls.map(call => String(call[0])).filter(path => path.includes('/logout'))).toHaveLength(1);
  });
});
