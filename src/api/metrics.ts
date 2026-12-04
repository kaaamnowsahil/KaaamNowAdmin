import { apiRequest } from './client';

export type AdminCount = { key: string; count: number };

export type AdminDay = {
  day: string;
  posted: number;
  live: number;
};

export type AdminMonth = {
  month: string;
  workers: number;
  businesses?: number;
  cancellations?: number;
  work_completed?: number;
  work_pending?: number;
  payments_minor: number;
  payments_succeeded?: number;
  payments_cancelled?: number;
  payments_pending?: number;
  tickets_open?: number;
  tickets_in_progress?: number;
  tickets_closed?: number;
};

/** `GET /api/v1/admin/metrics/overview`; money fields are paise. */
export type AdminMetricsOverview = {
  users_total: number;
  users_active: number;
  workers_total: number;
  workers_by_verification: AdminCount[];
  businesses_total: number;
  businesses_by_verification: AdminCount[];
  shifts_total: number;
  shifts_by_status: AdminCount[];
  open_support_tickets: number;
  pending_withdrawals: number;
  pending_withdrawals_minor: number;
  total_paid_out_minor: number;
  invoiced_paid_minor: number;
  platform_fees_minor: number;
  payments_succeeded_minor: number;
  monthly?: AdminMonth[];
  daily?: AdminDay[];
  currency: string;
};

export function getMetricsOverview(token: string) {
  return apiRequest<AdminMetricsOverview>('/api/v1/admin/metrics/overview', token);
}

export const countFor = (counts: readonly AdminCount[], key: string) =>
  counts.find(item => item.key === key)?.count ?? 0;
