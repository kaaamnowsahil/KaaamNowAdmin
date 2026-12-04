import { useState } from 'react';

import { formatText } from '@/utils/text';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';

import { ProfileAvatar } from '@/components/ProfileAvatar';
import { ManualPayoutPanel } from '@/features/payouts/ManualPayoutPanel';
import type { SelectedRecord } from './ManagementPage';

type RecordDetailPageProps = {
  record: SelectedRecord;
  eyebrow: string;
  description: string;
  onBack: () => void;
  onToggleAccountStatus?: (userId: string, suspended: boolean) => void;
  onAccountAction?: (
    userId: string,
    role: 'worker' | 'business',
    action: 'hold' | 'suspend' | 'reactivate' | 'release',
    reason: string,
  ) => Promise<boolean>;
  accountStatusBusy?: boolean;
  token?: string;
  onSessionExpired?: () => void;
  onRecordChanged?: () => void;
};

export function RecordDetailPage({
  record,
  eyebrow,
  description,
  onBack,
  onToggleAccountStatus,
  onAccountAction,
  accountStatusBusy = false,
  token,
  onSessionExpired,
  onRecordChanged,
}: RecordDetailPageProps) {
  const [action, setAction] = useState<'hold' | 'suspend' | 'reactivate' | null>(null);
  const [reason, setReason] = useState('');
  const reasonOk = reason.trim().length >= 5;
  const canAct = Boolean(
    record.userId
    && (record.type === 'worker' || record.type === 'business')
    && onAccountAction,
  );

  const toggleAccountStatus = () => {
    if (record.userId === undefined || record.accountIsActive === undefined) return;
    onToggleAccountStatus?.(record.userId, record.accountIsActive);
  };

  const submitAction = async () => {
    if (!action || !record.userId || (record.type !== 'worker' && record.type !== 'business')) return;
    const saved = await onAccountAction?.(record.userId, record.type, action, reason.trim());
    if (saved) {
      setAction(null);
      setReason('');
    }
  };

  return (
    <div className="page-stack">
      <section className="page-title-row detail-page-heading">
        <div>
          <button className="text-action detail-back-button" onClick={onBack}>
            <ArrowLeft size={15} />
            {'Back to records'}
          </button>
          <div className="eyebrow-row">
            <span className="eyebrow">{eyebrow.toUpperCase()}</span>
            <span className="title-divider">/</span>
            <span className="eyebrow-sub">{record.subtitle}</span>
          </div>
          <h1>{record.title}</h1>
          <p className="page-description">{description}</p>
        </div>
      </section>

      <section className="detail-hero panel">
        <ProfileAvatar
          className="detail-hero-avatar"
          imageUrl={record.imageUrl}
          name={record.title}
        />
        <div className="detail-hero-copy">
          <span className="eyebrow">{formatText('{{type}} profile', { type: eyebrow.toLowerCase() })}</span>
          <h2>{record.title}</h2>
          <p>{record.subtitle}</p>
        </div>
        <span className="detail-open-label">
          <ArrowUpRight size={14} />
          {'Marketplace record'}
        </span>
        {record.userId && record.accountIsActive !== undefined && onToggleAccountStatus ? (
          <button
            className="detail-account-toggle"
            role="switch"
            aria-checked={record.accountIsActive}
            aria-label={`${record.accountIsActive ? 'Suspend' : 'Reactivate'} ${record.title}`}
            disabled={accountStatusBusy}
            onClick={toggleAccountStatus}
          >
            <span className="account-toggle-track" aria-hidden="true">
              {accountStatusBusy ? (
                <span className="loading-spinner detail-toggle-spinner" />
              ) : <span className="account-toggle-thumb" />}
            </span>
            <span>{accountStatusBusy ? 'Updating…' : record.accountIsActive ? 'Active' : 'Suspended'}</span>
          </button>
        ) : null}
      </section>

      {canAct ? (
        <section className="panel account-actions">
          <div>
            <h2>Account actions</h2>
            <p>Hold stops new work and emails them the reason. Suspend blocks sign-in. Both stay in the history.</p>
          </div>
          <div className="account-actions-buttons">
            <button className="secondary-button" disabled={accountStatusBusy} onClick={() => { setReason(''); setAction('hold'); }} type="button">
              Put on hold
            </button>
            <button className="reject-action" disabled={accountStatusBusy} onClick={() => { setReason(''); setAction(record.accountIsActive === false ? 'reactivate' : 'suspend'); }} type="button">
              {record.accountIsActive === false ? 'Reactivate account' : 'Suspend account'}
            </button>
          </div>
        </section>
      ) : null}

      {action ? (
        <div className="auth-dialog-backdrop" role="presentation">
          <div className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="account-action-title">
            <h2 id="account-action-title">
              {action === 'hold' ? 'Put this account on hold' : action === 'reactivate' ? 'Reactivate this account' : 'Suspend this account'}
            </h2>
            <p>
              {action === 'hold'
                ? 'They get an email with this reason and cannot take new work until the hold is lifted. The hold stays in the history.'
                : action === 'reactivate'
                  ? 'They can sign in again. This reason stays in the history.'
                  : 'They cannot sign in until the account is reactivated. This reason stays in the history.'}
            </p>
            <label className="hold-form" htmlFor="account-action-reason">
              Reason
              <textarea
                id="account-action-reason"
                maxLength={500}
                value={reason}
                onChange={event => setReason(event.target.value)}
                placeholder="Write the reason. It stays in the history."
              />
            </label>
            {reason.trim().length > 0 && !reasonOk ? <p className="field-error">Write at least 5 characters.</p> : null}
            <div className="auth-dialog-actions">
              <button className="secondary-button" disabled={accountStatusBusy} onClick={() => setAction(null)} type="button">Cancel</button>
              <button
                className={action === 'suspend' ? 'reject-action' : 'primary-button'}
                disabled={accountStatusBusy || !reasonOk}
                onClick={() => void submitAction()}
                type="button"
              >
                {accountStatusBusy ? 'Saving…' : action === 'hold' ? 'Hold and email' : action === 'reactivate' ? 'Reactivate' : 'Suspend'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {record.payout && token && onSessionExpired ? (
        <ManualPayoutPanel
          onSessionExpired={onSessionExpired}
          onSettled={() => onRecordChanged?.()}
          payout={record.payout}
          token={token}
        />
      ) : null}

      <section className="detail-fields-grid" aria-label={formatText('{{type}} details', { type: eyebrow.toLowerCase() })}>
        {record.details.map((item, index) => (
          <article className="panel detail-field-card" key={`${item.label}-${index}`}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
          </article>
        ))}
      </section>
    </div>
  );
}
