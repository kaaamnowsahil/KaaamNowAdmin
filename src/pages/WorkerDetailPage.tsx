import { useState } from 'react';

import { AccountHistory } from '@/features/marketplace/AccountHistory';
import { WorkerHoldPanel } from '@/features/marketplace/WorkerHoldPanel';

import type { SelectedRecord } from './ManagementPage';
import { RecordDetailPage } from './RecordDetailPage';

type WorkerDetailPageProps = {
  record: SelectedRecord;
  onBack: () => void;
  onToggleAccountStatus: (userId: string, suspended: boolean) => void;
  onAccountAction: (
    userId: string,
    role: 'worker' | 'business',
    action: 'hold' | 'suspend' | 'reactivate' | 'release',
    reason: string,
  ) => Promise<boolean>;
  accountStatusBusy: boolean;
  token: string;
  onSessionExpired: () => void;
};

export function WorkerDetailPage({
  record,
  onBack,
  onToggleAccountStatus,
  onAccountAction,
  accountStatusBusy,
  token,
  onSessionExpired,
}: WorkerDetailPageProps) {
  const [holdTick, setHoldTick] = useState(0);
  const act: WorkerDetailPageProps['onAccountAction'] = async (userId, role, action, reason) => {
    const saved = await onAccountAction(userId, role, action, reason);
    if (saved) setHoldTick(current => current + 1);
    return saved;
  };
  return (
    <div className="page-stack">
    <RecordDetailPage
      record={record}
      eyebrow="WORKER"
      description="Review the worker’s profile, verification status, work categories and activity."
      onBack={onBack}
      onToggleAccountStatus={onToggleAccountStatus}
      onAccountAction={act}
      accountStatusBusy={accountStatusBusy}
    />
    {record.userId ? (
      <AccountHistory key={`history-${holdTick}`} token={token} onSessionExpired={onSessionExpired} userId={record.userId} role="worker" />
    ) : null}
    {record.userId ? (
      <WorkerHoldPanel token={token} onSessionExpired={onSessionExpired} userId={record.userId} onChanged={() => setHoldTick(current => current + 1)} />
    ) : null}
    </div>
  );
}
