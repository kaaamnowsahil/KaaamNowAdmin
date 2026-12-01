import {
  adminSessionState,
  apiRequest,
  endAdminSession,
  noteAdminSignedIn,
  refreshAdminSession,
} from '@/api/client';

type AdminLoginResponse = {
  tokens?: { access_token?: string };
  other_device?: boolean;
  login_ticket?: string | null;
};

/** Ticket to show the other-device question, or null when this browser is already signed in. */
export async function loginAdmin(email: string, password: string): Promise<string | null> {
  const response = await apiRequest<AdminLoginResponse>('/api/v1/auth/admin/login', null, {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (response.other_device && response.login_ticket) return response.login_ticket;
  noteAdminSignedIn();
  return null;
}

export async function confirmAdminOtherDevice(loginTicket: string) {
  await apiRequest<AdminLoginResponse>('/api/v1/auth/session/confirm', null, {
    method: 'POST',
    body: JSON.stringify({ login_ticket: loginTicket }),
  });
  noteAdminSignedIn();
}

let logoutInFlight: Promise<void> | null = null;

export async function restoreAdminSession(): Promise<'in' | 'out' | 'retry'> {
  const signedIn = await refreshAdminSession();
  if (signedIn) return 'in';
  return adminSessionState() === 'out' ? 'out' : 'retry';
}

export function logoutAdmin() {
  if (!endAdminSession()) return Promise.resolve();
  logoutInFlight ??= apiRequest<void>('/api/v1/auth/logout', null, {
    method: 'POST',
    body: JSON.stringify({}),
  }).catch(() => undefined).finally(() => {
    logoutInFlight = null;
  });
  return logoutInFlight;
}
