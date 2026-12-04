import { useCallback, useEffect, useState } from 'react';

import { apiRequest } from '@/api/client';
import { formatDate, useAdminCall, type TabProps } from './shared';

type HistoryEvent = {
  at: string | null;
  title: string;
  detail: string;
  actor: string;
};

type CompletedWork = {
  at: string | null;
  job_title: string;
  category: string;
  shift_type: string;
  business_name: string;
  worker_name: string;
  earned_minor: number | null;
  hourly_rate_minor: number;
  stars: number | null;
  review: string;
  minutes: number | null;
};

type AccountHistoryResponse = { events: HistoryEvent[]; work: CompletedWork[] };

const rupees = (minor: number | null) =>
  minor == null ? 'Pay not recorded' : `₹${(minor / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** Apply, approval, each strike, and who put the account on hold. */
export function AccountHistory({
  token,
  onSessionExpired,
  userId,
  role,
}: TabProps & { userId: string; role: 'worker' | 'business' }) {
  const { error, run } = useAdminCall(onSessionExpired);
  const [events, setEvents] = useState<HistoryEvent[] | null>(null);
  const [work, setWork] = useState<CompletedWork[]>([]);

  const load = useCallback(async () => {
    const query = new URLSearchParams({ role });
    const page = await run(() =>
      apiRequest<AccountHistoryResponse>(
        `/api/v1/admin/accounts/${encodeURIComponent(userId)}/history?${query.toString()}`,
        token,
      ),
    );
    if (page) {
      setEvents(page.events);
      setWork(page.work ?? []);
    }
  }, [role, run, token, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const timeline = [
    ...work.map(item => ({
      at: item.at,
      title: item.job_title,
      detail: [
        item.category || 'Work',
        item.shift_type === 'live' ? 'Live' : 'Scheduled',
        rupees(item.earned_minor),
        item.minutes != null ? `${item.minutes} min` : '',
        item.stars != null ? `${item.stars}/5` : 'No rating',
        item.review,
      ].filter(Boolean).join(' · '),
      actor: [
        role === 'worker' ? item.business_name : item.worker_name,
        item.hourly_rate_minor ? `₹${(item.hourly_rate_minor / 100).toLocaleString('en-IN')} / hour` : '',
      ].filter(Boolean).join(' · '),
    })),
    ...(events ?? []),
  ].sort((left, right) => {
    if (!left.at && !right.at) return 0;
    if (!left.at) return 1;
    if (!right.at) return -1;
    return right.at.localeCompare(left.at);
  });

  return (
    <section className="panel account-history">
      <div>
        <h2>History</h2>
        <p>When they applied, who approved them, each strike, and who put the account on hold.</p>
      </div>
      {error ? <div className="inline-error" role="alert">{error}</div> : null}
      {events && timeline.length === 0 ? <p className="empty-state">Nothing recorded yet.</p> : null}
      {timeline.length > 0 ? (
        <ol className="account-history-list">
          <li className="account-history-item account-history-head">
            <span>When</span>
            <span>What</span>
            <span>Detail</span>
            <span>Who</span>
          </li>
          {timeline.map((event, index) => (
            <li className="account-history-item" key={`${event.title}-${event.at ?? 'open'}-${index}`}>
              <time>{event.at ? formatDate(event.at) : '—'}</time>
              <strong>{event.title}</strong>
              <p>{event.detail}</p>
              <span>{event.actor}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
