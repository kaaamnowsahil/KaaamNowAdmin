import { useEffect, useRef, useState } from 'react';

import { formatText } from '@/utils/text';
import {
  ArrowDownLeft,
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  CircleDollarSign,
  CircleHelp,
  Clock3,
  Download,
  Plus,
  UsersRound,
} from 'lucide-react';

import { countFor, type AdminMetricsOverview } from '@/api/metrics';
import { DailyChart, ForecastChart } from '@/components/AreaChart';
import { MetricCard } from '@/components/MetricCard';
import { ProfileAvatar } from '@/components/ProfileAvatar';
import { StatusBadge } from '@/components/StatusBadge';
import type { AdminShift, Payment, Payout, SupportTicket, Worker } from '@/types';
import { downloadCsv } from '@/utils/csv';
import { formatCount, formatMinorRupees } from '@/utils/format';
import { recentActivity, shiftsNeedingWorkers } from './overviewLogic';

type OverviewPageProps = {
  workers: Worker[];
  shifts: AdminShift[];
  payments: Payment[];
  payouts: Payout[];
  supportTickets: SupportTicket[];
  pendingApprovals: number;
  metrics: AdminMetricsOverview | null;
  metricsError: string;
  onRetryMetrics: () => void;
  onOpenSection: (section: 'workers' | 'businesses' | 'shifts' | 'payments' | 'payouts' | 'approvals' | 'support') => void;
};

const UNAVAILABLE = '—';

const greeting = (hour: number) =>
  hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

const titleCase = (value: string) =>
  value.replace(/_/g, ' ').replace(/\b\w/g, character => character.toUpperCase());

const formatWhen = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

export function OverviewPage({
  workers,
  shifts,
  payments,
  payouts,
  supportTickets,
  pendingApprovals,
  metrics,
  metricsError,
  onRetryMetrics,
  onOpenSection,
}: OverviewPageProps) {
  const verifiedBusinesses = metrics ? countFor(metrics.businesses_by_verification, 'verified') : null;
  const understaffed = shiftsNeedingWorkers(shifts).length;
  const activity = recentActivity({ shifts, payments, payouts, supportTickets }, 5);
  const monthly = metrics?.monthly ?? [];
  const paymentSuccess = monthly.reduce((sum, item) => sum + (item.payments_succeeded ?? 0), 0);
  const paymentCancelled = monthly.reduce((sum, item) => sum + (item.payments_cancelled ?? 0), 0);
  const paymentPending = monthly.reduce((sum, item) => sum + (item.payments_pending ?? 0), 0);
  const workCompleted = monthly.reduce((sum, item) => sum + (item.work_completed ?? 0), 0);
  const workCancelled = monthly.reduce((sum, item) => sum + (item.cancellations ?? 0), 0);
  const workPending = monthly.reduce((sum, item) => sum + (item.work_pending ?? 0), 0);
  const ticketsOpen = monthly.reduce((sum, item) => sum + (item.tickets_open ?? 0), 0);
  const ticketsProgress = monthly.reduce((sum, item) => sum + (item.tickets_in_progress ?? 0), 0);
  const ticketsClosed = monthly.reduce((sum, item) => sum + (item.tickets_closed ?? 0), 0);
  const daily = metrics?.daily ?? [];
  const firstMonth = monthly[0]?.month ?? '';
  const lastMonth = monthly[monthly.length - 1]?.month ?? '';
  const [rangeFrom, setRangeFrom] = useState('');
  const [rangeTo, setRangeTo] = useState('');
  const selectedFrom = rangeFrom || firstMonth;
  const selectedTo = rangeTo || lastMonth;
  const cappedFrom = selectedFrom && selectedTo && selectedFrom < addMonths(selectedTo, -5) ? addMonths(selectedTo, -5) : selectedFrom;
  const shiftsPosted = daily.filter(item => item.day.slice(0, 7) >= cappedFrom && item.day.slice(0, 7) <= selectedTo).reduce((sum, item) => sum + item.posted, 0);
  const shiftsLive = daily.filter(item => item.day.slice(0, 7) >= cappedFrom && item.day.slice(0, 7) <= selectedTo).reduce((sum, item) => sum + item.live, 0);
  useEffect(() => {
    if (!firstMonth || !lastMonth || rangeFrom) return;
    const start = addMonths(lastMonth, -5);
    setRangeFrom(start < firstMonth ? firstMonth : start);
    setRangeTo(lastMonth);
  }, [firstMonth, lastMonth, rangeFrom]);

  const exportReport = () => {
    if (!metrics) return;
    downloadCsv(
      'kaaamnow-marketplace-overview',
      ['Metric', 'Value'],
      [
        ['Total users', metrics.users_total],
        ['Active users', metrics.users_active],
        ['Total workers', metrics.workers_total],
        ['Total businesses', metrics.businesses_total],
        ['Verified businesses', verifiedBusinesses ?? 0],
        ['Total shifts', metrics.shifts_total],
        ...metrics.shifts_by_status.map(item => [`Shifts ${item.key}`, item.count] as [string, number]),
        ...monthly.flatMap(item => [
          [`New workers ${item.month}`, item.workers] as [string, number],
          [`Payments ${item.month} (INR)`, item.payments_minor / 100] as [string, number],
        ]),
        ['Succeeded payments (INR)', metrics.payments_succeeded_minor / 100],
        ['Paid invoices (INR)', metrics.invoiced_paid_minor / 100],
        ['Platform fees on paid invoices (INR)', metrics.platform_fees_minor / 100],
        ['Withdrawals in flight', metrics.pending_withdrawals],
        ['Withdrawals in flight (INR)', metrics.pending_withdrawals_minor / 100],
        ['Paid out to workers (INR)', metrics.total_paid_out_minor / 100],
        ['Open support tickets', metrics.open_support_tickets],
        ['Pending verifications', pendingApprovals],
      ],
    );
  };

  return (
    <div className="page-stack">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">{new Intl.DateTimeFormat('en-IN', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date()).toUpperCase()}</p>
          <h1>{greeting(new Date().getHours())}</h1>
          <p className="page-description">{'Here’s what’s happening across your marketplace.'}</p>
        </div>
        <div className="welcome-actions">
          <button className="button button-secondary" onClick={exportReport} disabled={!metrics}>
            <Download size={16} />
            {'Export report'}
          </button>
          <button className="button button-primary" onClick={() => onOpenSection('approvals')}>
            <Plus size={17} />
            {'Review queue'}
            <span className="button-count">{pendingApprovals}</span>
          </button>
        </div>
      </section>

      {metricsError ? (
        <div className="inline-error" role="alert">
          {metricsError}{' '}
          <button className="text-action" onClick={onRetryMetrics}>{'Retry'}</button>
        </div>
      ) : null}

      <section className="metric-grid" aria-label={'Marketplace metrics'}>
        <MetricCard label="Total workers" value={metrics ? formatCount(metrics.workers_total) : UNAVAILABLE} note="Worker profiles in the database" icon={UsersRound} iconTone="tone-purple" />
        <MetricCard label="Verified businesses" value={verifiedBusinesses === null ? UNAVAILABLE : formatCount(verifiedBusinesses)} note="of {{count}} business profiles" noteValues={{ count: metrics?.businesses_total ?? UNAVAILABLE }} icon={Building2} iconTone="tone-blue" />
        <MetricCard label="Shifts in marketplace" value={metrics ? formatCount(metrics.shifts_total) : UNAVAILABLE} note="{{count}} open shifts need more workers" noteValues={{ count: understaffed }} icon={BriefcaseBusiness} iconTone="tone-orange" />
        <MetricCard label="Succeeded payments" value={metrics ? formatMinorRupees(metrics.payments_succeeded_minor) : UNAVAILABLE} note="Razorpay-confirmed business charges" icon={CircleDollarSign} iconTone="tone-green" />
      </section>

      <section className="panel chart-group">
        <div className="forecast-section-head">
          <div>
            <h2>Forecast</h2>
            <p>Up to 6 months. Hover a point to see the number.</p>
          </div>
          <MonthRange
            from={rangeFrom || firstMonth}
            to={rangeTo || lastMonth}
            onFrom={setRangeFrom}
            onTo={setRangeTo}
          />
        </div>
        <div className="forecast-board">
          <ForecastPanel
            title="Workers"
            total={formatCount(monthly.reduce((sum, item) => sum + item.workers, 0))}
            totalLabel="joined in 12 months"
            color="#8a5ce9"
            label="workers"
            from={rangeFrom || firstMonth}
            to={rangeTo || lastMonth}
            points={monthly.map(item => ({ month: item.month, value: item.workers }))}
            empty={metrics ? 'Monthly totals are not available yet.' : 'Monthly totals are unavailable.'}
          />
          <ForecastPanel
            title="Businesses"
            total={formatCount(monthly.reduce((sum, item) => sum + (item.businesses ?? 0), 0))}
            totalLabel="joined in 12 months"
            color="#3d8fd4"
            label="businesses"
            from={rangeFrom || firstMonth}
            to={rangeTo || lastMonth}
            points={monthly.map(item => ({ month: item.month, value: item.businesses ?? 0 }))}
            empty={metrics ? 'Monthly totals are not available yet.' : 'Monthly totals are unavailable.'}
          />
        </div>
      </section>

      <section className="panel chart-group">
        <div className="panel-heading">
          <div>
            <h2>Payments</h2>
            <p>Success, cancelled, pending, and the summary.</p>
          </div>
        </div>
        <div className="payment-charts">
        <article className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Success</h2>
              <p>Payments that went through. Hover a day to see the number.</p>
            </div>
            <strong className="split-total">{formatCount(paymentSuccess)}</strong>
          </div>
          {monthly.length ? <ForecastChart color="#1f9d6a" from={rangeFrom || firstMonth} label="success" points={monthly.map(item => ({ month: item.month, value: item.payments_succeeded ?? 0 }))} to={rangeTo || lastMonth} /> : <p className="empty-state">{metrics ? 'Payment totals are not available yet.' : 'Payment totals are unavailable.'}</p>}
        </article>
        <article className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Cancelled</h2>
              <p>Payments that were cancelled. Hover a day to see the number.</p>
            </div>
            <strong className="split-total">{formatCount(paymentCancelled)}</strong>
          </div>
          {monthly.length ? <ForecastChart color="#d45861" from={rangeFrom || firstMonth} label="cancelled" points={monthly.map(item => ({ month: item.month, value: item.payments_cancelled ?? 0 }))} to={rangeTo || lastMonth} /> : null}
        </article>
        <article className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Pending</h2>
              <p>Payments still waiting. Hover a day to see the number.</p>
            </div>
            <strong className="split-total">{formatCount(paymentPending)}</strong>
          </div>
          {monthly.length ? <ForecastChart color="#e0a33a" from={rangeFrom || firstMonth} label="pending" points={monthly.map(item => ({ month: item.month, value: item.payments_pending ?? 0 }))} to={rangeTo || lastMonth} /> : null}
        </article>
        <article className="panel payment-mix-card">
          <div className="panel-heading">
            <div>
              <h2>Summary</h2>
              <p>Success, cancelled, and pending together.</p>
            </div>
            <strong className="split-total">{formatCount(paymentSuccess + paymentCancelled + paymentPending)}</strong>
          </div>
          <div className="payment-mix">
            <div className="payment-mix-row is-success"><i /><span>Success</span><strong>{formatCount(paymentSuccess)}</strong></div>
            <div className="payment-mix-row is-cancelled"><i /><span>Cancelled</span><strong>{formatCount(paymentCancelled)}</strong></div>
            <div className="payment-mix-row is-pending"><i /><span>Pending</span><strong>{formatCount(paymentPending)}</strong></div>
          </div>
        </article>
        </div>
      </section>

      <section className="panel chart-group">
        <div className="panel-heading">
          <div>
            <h2>Support tickets</h2>
            <p>Open, in progress, closed, and the summary.</p>
          </div>
        </div>
        <div className="payment-charts">
        <article className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Open tickets</h2>
              <p>Support tickets still open. Hover a day to see the number.</p>
            </div>
            <strong className="split-total">{formatCount(ticketsOpen)}</strong>
          </div>
          {monthly.length ? <ForecastChart color="#e0a33a" from={rangeFrom || firstMonth} label="open tickets" points={monthly.map(item => ({ month: item.month, value: item.tickets_open ?? 0 }))} to={rangeTo || lastMonth} /> : <p className="empty-state">{metrics ? 'Ticket totals are not available yet.' : 'Ticket totals are unavailable.'}</p>}
        </article>
        <article className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>In progress</h2>
              <p>Support tickets being handled. Hover a day to see the number.</p>
            </div>
            <strong className="split-total">{formatCount(ticketsProgress)}</strong>
          </div>
          {monthly.length ? <ForecastChart color="#3d8fd4" from={rangeFrom || firstMonth} label="in progress" points={monthly.map(item => ({ month: item.month, value: item.tickets_in_progress ?? 0 }))} to={rangeTo || lastMonth} /> : null}
        </article>
        <article className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Closed tickets</h2>
              <p>Support tickets closed that month. Hover a day to see the number.</p>
            </div>
            <strong className="split-total">{formatCount(ticketsClosed)}</strong>
          </div>
          {monthly.length ? <ForecastChart color="#1f9d6a" from={rangeFrom || firstMonth} label="closed tickets" points={monthly.map(item => ({ month: item.month, value: item.tickets_closed ?? 0 }))} to={rangeTo || lastMonth} /> : null}
        </article>
        <article className="panel payment-mix-card">
          <div className="panel-heading">
            <div>
              <h2>Summary</h2>
              <p>Open, in progress, and closed together.</p>
            </div>
            <strong className="split-total">{formatCount(ticketsOpen + ticketsProgress + ticketsClosed)}</strong>
          </div>
          <div className="payment-mix">
            <div className="payment-mix-row is-pending"><i /><span>Open</span><strong>{formatCount(ticketsOpen)}</strong></div>
            <div className="payment-mix-row is-progress"><i /><span>In progress</span><strong>{formatCount(ticketsProgress)}</strong></div>
            <div className="payment-mix-row is-success"><i /><span>Closed</span><strong>{formatCount(ticketsClosed)}</strong></div>
          </div>
        </article>
        </div>
      </section>

      <section className="panel chart-group">
        <div className="panel-heading">
          <div>
            <h2>Work</h2>
            <p>Completed, cancelled, pending, and the summary.</p>
          </div>
        </div>
        <div className="payment-charts">
          <article className="panel chart-panel">
            <div className="panel-heading">
              <div>
                <h2>Completed</h2>
                <p>Work finished. Hover a day to see the number.</p>
              </div>
              <strong className="split-total">{formatCount(workCompleted)}</strong>
            </div>
            {monthly.length ? <ForecastChart color="#1f9d6a" from={rangeFrom || firstMonth} label="completed" points={monthly.map(item => ({ month: item.month, value: item.work_completed ?? 0 }))} to={rangeTo || lastMonth} /> : <p className="empty-state">{metrics ? 'Work totals are not available yet.' : 'Work totals are unavailable.'}</p>}
          </article>
          <article className="panel chart-panel">
            <div className="panel-heading">
              <div>
                <h2>Cancelled</h2>
                <p>Work that was cancelled. Hover a day to see the number.</p>
              </div>
              <strong className="split-total">{formatCount(workCancelled)}</strong>
            </div>
            {monthly.length ? <ForecastChart color="#d45861" from={rangeFrom || firstMonth} label="work cancelled" points={monthly.map(item => ({ month: item.month, value: item.cancellations ?? 0 }))} to={rangeTo || lastMonth} /> : null}
          </article>
          <article className="panel chart-panel">
            <div className="panel-heading">
              <div>
                <h2>Pending</h2>
                <p>Work still open. Hover a day to see the number.</p>
              </div>
              <strong className="split-total">{formatCount(workPending)}</strong>
            </div>
            {monthly.length ? <ForecastChart color="#e0a33a" from={rangeFrom || firstMonth} label="work pending" points={monthly.map(item => ({ month: item.month, value: item.work_pending ?? 0 }))} to={rangeTo || lastMonth} /> : null}
          </article>
          <article className="panel payment-mix-card">
            <div className="panel-heading">
              <div>
                <h2>Summary</h2>
                <p>Completed, cancelled, and pending together.</p>
              </div>
              <strong className="split-total">{formatCount(workCompleted + workCancelled + workPending)}</strong>
            </div>
            <div className="payment-mix">
              <div className="payment-mix-row is-success"><i /><span>Completed</span><strong>{formatCount(workCompleted)}</strong></div>
              <div className="payment-mix-row is-cancelled"><i /><span>Cancelled</span><strong>{formatCount(workCancelled)}</strong></div>
              <div className="payment-mix-row is-pending"><i /><span>Pending</span><strong>{formatCount(workPending)}</strong></div>
            </div>
          </article>
        </div>
      </section>

      <section className="panel chart-group">
        <div className="panel-heading">
          <div>
            <h2>Shifts</h2>
            <p>Posted and live each day, up to 6 months.</p>
          </div>
        </div>
        <div className="payment-charts">
          <article className="panel chart-panel">
            <div className="panel-heading">
              <div>
                <h2>Posted</h2>
                <p>Shifts posted that day. Hover to see the number.</p>
              </div>
              <strong className="split-total">{formatCount(shiftsPosted)}</strong>
            </div>
            {daily.length ? <DailyChart from={cappedFrom} to={selectedTo} series={[{ label: 'Posted', color: '#8a5ce9', points: daily.map(item => ({ day: item.day, value: item.posted })) }]} /> : <p className="empty-state">{metrics ? 'Daily shift totals are not available yet.' : 'Daily shift totals are unavailable.'}</p>}
          </article>
          <article className="panel chart-panel">
            <div className="panel-heading">
              <div>
                <h2>Live</h2>
                <p>Shifts that went live that day. Hover to see the number.</p>
              </div>
              <strong className="split-total">{formatCount(shiftsLive)}</strong>
            </div>
            {daily.length ? <DailyChart from={cappedFrom} to={selectedTo} series={[{ label: 'Live', color: '#3d8fd4', points: daily.map(item => ({ day: item.day, value: item.live })) }]} /> : null}
          </article>
        </div>
      </section>

      <section className="overview-main-grid">
        <article className="panel approvals-panel">
          <div className="panel-heading">
            <div>
              <h2>{'Needs your attention'}</h2>
              <p>{'Keep the marketplace moving'}</p>
            </div>
            <span className="attention-count">{pendingApprovals}</span>
          </div>
          <button className="attention-item" onClick={() => onOpenSection('approvals')}>
            <span className="attention-icon warning-icon"><Clock3 size={17} /></span>
            <span className="attention-copy"><strong>{'Verification requests'}</strong><small>{formatText('{{count}} waiting for review', { count: pendingApprovals })}</small></span>
            <ArrowRight size={16} />
          </button>
          <button className="attention-item" onClick={() => onOpenSection('payouts')}>
            <span className="attention-icon purple-icon"><ArrowDownLeft size={17} /></span>
            <span className="attention-copy"><strong>{'Withdrawals in flight'}</strong><small>{metrics ? formatText('{{count}} awaiting the payout provider ({{amount}})', { count: metrics.pending_withdrawals, amount: formatMinorRupees(metrics.pending_withdrawals_minor) }) : UNAVAILABLE}</small></span>
            <ArrowRight size={16} />
          </button>
          <button className="attention-item" onClick={() => onOpenSection('shifts')}>
            <span className="attention-icon blue-icon"><BriefcaseBusiness size={17} /></span>
            <span className="attention-copy"><strong>{'Shifts needing workers'}</strong><small>{formatText('{{count}} open shifts are not fully staffed', { count: understaffed })}</small></span>
            <ArrowRight size={16} />
          </button>
          <button className="attention-item" onClick={() => onOpenSection('support')}>
            <span className="attention-icon orange-icon"><CircleHelp size={17} /></span>
            <span className="attention-copy"><strong>{'Support tickets'}</strong><small>{metrics ? formatText('{{count}} open tickets', { count: metrics.open_support_tickets }) : UNAVAILABLE}</small></span>
            <ArrowRight size={16} />
          </button>
          <div className="attention-footer">
            <span />
            <button className="text-action" onClick={() => onOpenSection('support')}>{'Open support'} <ArrowRight size={14} /></button>
          </div>
        </article>
      </section>

      <section className="overview-bottom-grid">
        <article className="panel table-panel">
          <div className="panel-heading">
            <div>
              <h2>{'Worker profiles'}</h2>
              <p>{'Profiles loaded from the live worker API'}</p>
            </div>
            <button className="text-action" onClick={() => onOpenSection('workers')}>{'View all'} <ArrowRight size={14} /></button>
          </div>
          <div className="compact-list">
            {workers.slice(0, 4).map((worker, index) => (
              <div className="compact-row" key={worker.id}>
                <ProfileAvatar
                  className={`user-avatar avatar-${index % 5}`}
                  imageUrl={worker.photoUrl}
                  name={worker.name}
                />
                <span className="compact-primary"><strong>{worker.name}</strong><small>{worker.categories[0] ?? 'No category'} · {worker.locality || worker.address}</small></span>
                <span className="compact-rating">{worker.ratingCount ? `★ ${worker.rating.toFixed(1)}` : '—'}</span>
                <div className="compact-worker-status">
                  <StatusBadge tone={worker.isActive ? 'success' : 'danger'}>
                    {worker.isActive ? 'Active' : 'Suspended'}
                  </StatusBadge>
                  <StatusBadge tone={worker.verificationStatus === 'verified' ? 'success' : worker.verificationStatus === 'pending' ? 'warning' : 'danger'}>
                    {worker.verificationStatus}
                  </StatusBadge>
                  <StatusBadge tone={worker.isAvailable ? 'blue' : 'neutral'}>
                    {worker.isAvailable ? 'Online' : 'Offline'}
                  </StatusBadge>
                </div>
              </div>
            ))}
            {workers.length === 0 ? <p className="empty-state">No worker profiles found.</p> : null}
          </div>
        </article>

        <article className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <h2>{'Recent activity'}</h2>
              <p>{'Newest shifts, payments, withdrawals and tickets'}</p>
            </div>
          </div>
          <div className="activity-list">
            {activity.map(item => (
              <div className="activity-item" key={`${item.kind}-${item.id}`}>
                <span className={`activity-avatar activity-${item.tone}`}>{item.initials}</span>
                <span className="activity-copy"><strong>{item.text}</strong><small>{`${item.detail} · ${formatWhen(item.at)}`}</small></span>
              </div>
            ))}
            {activity.length === 0 ? <p className="empty-state">No marketplace activity yet.</p> : null}
          </div>
        </article>
      </section>

      <section className="panel payments-strip">
        <div className="panel-heading">
          <div>
              <h2>{'Latest transactions'}</h2>
              <p>{'Recent payment activity across the platform'}</p>
          </div>
          <button className="button button-secondary compact-button" onClick={() => onOpenSection('payments')}>{'All payments'} <ArrowRight size={15} /></button>
        </div>
        <div className="payment-summary-row">
          {payments.slice(0, 3).map(payment => (
            <div className="payment-summary" key={payment.id}>
              <span className="payment-summary-icon"><CircleDollarSign size={18} /></span>
              <span><strong>{payment.businessName}</strong><small>{payment.reference} · {titleCase(payment.method)}</small></span>
              <strong>{formatMinorRupees(payment.amountMinor)}</strong>
              <StatusBadge tone={payment.status === 'succeeded' ? 'success' : payment.status === 'pending' ? 'warning' : 'danger'}>{payment.status}</StatusBadge>
            </div>
          ))}
          {payments.length === 0 ? <p className="empty-state">No payments yet.</p> : null}
        </div>
      </section>
    </div>
  );
}

function addMonths(month: string, count: number) {
  const [year, index] = month.split('-').map(Number);
  if (!year || !index) return month;
  const date = new Date(year, index - 1 + count, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function monthIndex(month: string) {
  const [year, index] = month.split('-').map(Number);
  if (!year || !index) return 0;
  return year * 12 + index;
}

function withinSixMonths(from: string, to: string, edited: 'from' | 'to') {
  const start = from <= to ? from : to;
  const end = from <= to ? to : from;
  if (monthIndex(end) - monthIndex(start) <= 5) return { from: start, to: end };
  if (edited === 'from') return { from: start, to: addMonths(start, 5) };
  return { from: addMonths(end, -5), to: end };
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function currentMonth() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  const year = parts.find(part => part.type === 'year')?.value ?? '';
  const month = parts.find(part => part.type === 'month')?.value ?? '';
  return `${year}-${month}`;
}

function prettyMonth(month: string) {
  const [year, index] = month.split('-').map(Number);
  if (!year || !index) return month;
  return `${MONTH_NAMES[index - 1]} ${year}`;
}

function MonthRange({
  from,
  to,
  onFrom,
  onTo,
}: {
  from: string;
  to: string;
  onFrom: (month: string) => void;
  onTo: (month: string) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  const latest = currentMonth();
  const latestYear = Number(latest.slice(0, 4));
  const [year, setYear] = useState(() => Number((from || to).slice(0, 4)) || latestYear);
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => {
    if (year > latestYear) setYear(latestYear);
  }, [year, latestYear]);
  const start = from <= to ? from : to;
  const end = from <= to ? to : from;

  const pick = (month: string) => {
    if (month > latest) return;
    if (!pending) {
      setPending(month);
      onFrom(month);
      onTo(month);
      return;
    }
    const next = withinSixMonths(pending, month, 'to');
    onFrom(next.from);
    onTo(next.to);
    setPending(null);
    setOpen(false);
  };

  return (
    <div className="month-range-wrap" ref={wrapRef}>
      <button className="month-range" onClick={() => setOpen(current => !current)} type="button">
        <strong>{from ? prettyMonth(from) : 'Start'}</strong>
        <span>—</span>
        <strong>{to ? prettyMonth(to) : 'End'}</strong>
      </button>
      {open ? (
        <div className="month-popover" role="dialog" aria-label="Choose up to 6 months">
          <div className="month-popover-year">
            <button onClick={() => setYear(current => current - 1)} type="button" aria-label="Previous year">‹</button>
            <strong>{year}</strong>
            <button disabled={year >= latestYear} onClick={() => setYear(current => Math.min(current + 1, latestYear))} type="button" aria-label="Next year">›</button>
          </div>
          <div className="month-grid">
            {MONTH_NAMES.map((name, index) => {
              const month = `${year}-${String(index + 1).padStart(2, '0')}`;
              const future = month > latest;
              const selected = !future && month >= start && month <= end && Boolean(start);
              const edge = !future && (month === start || month === end);
              return (
                <button
                  className={edge ? 'is-edge' : selected ? 'is-in' : ''}
                  disabled={future}
                  key={month}
                  onClick={() => pick(month)}
                  type="button"
                >
                  {name}
                </button>
              );
            })}
          </div>
          <p>{pending ? 'Now pick the end. 6 months max.' : 'Pick the start month.'}</p>
        </div>
      ) : null}
    </div>
  );
}

function ForecastPanel({
  title,
  total,
  totalLabel,
  color,
  label,
  from,
  to,
  points,
  empty,
}: {
  title: string;
  total: string;
  totalLabel: string;
  color: string;
  label: string;
  from: string;
  to: string;
  points: { month: string; value: number }[];
  empty: string;
}) {
  return (
    <article className="panel chart-panel">
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          <p>Actual line, then forecast when the range goes past this month.</p>
        </div>
      </div>
      {points.length ? (
        <>
          <div className="chart-summary">
            <div>
              <strong>{total}</strong>
              <span>{totalLabel}</span>
            </div>
          </div>
          <ForecastChart color={color} from={from} label={label} points={points} to={to} />
        </>
      ) : (
        <p className="empty-state">{empty}</p>
      )}
      <div className="chart-legend">
        <span><i className="legend-line" style={{ background: color }} /> Actual</span>
        <span><i className="legend-line legend-line-dashed" style={{ borderColor: color }} /> Forecast</span>
      </div>
    </article>
  );
}
