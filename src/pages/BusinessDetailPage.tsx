import { useState } from 'react';

import { AccountHistory } from '@/features/marketplace/AccountHistory';

import type { SelectedRecord } from './ManagementPage';
import { RecordDetailPage } from './RecordDetailPage';

type BusinessDetailPageProps = {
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

export function BusinessDetailPage({
  record,
  onBack,
  onToggleAccountStatus,
  onAccountAction,
  accountStatusBusy,
  token,
  onSessionExpired,
}: BusinessDetailPageProps) {
  const [historyTick, setHistoryTick] = useState(0);
  const act: BusinessDetailPageProps['onAccountAction'] = async (userId, role, action, reason) => {
    const saved = await onAccountAction(userId, role, action, reason);
    if (saved) setHistoryTick(current => current + 1);
    return saved;
  };
  return (
    <div className="page-stack">
      <RecordDetailPage
        record={record}
        eyebrow="BUSINESS"
        description="Review the business profile, verification, marketplace activity and outstanding balance."
        onBack={onBack}
        onToggleAccountStatus={onToggleAccountStatus}
        onAccountAction={act}
        accountStatusBusy={accountStatusBusy}
      />
      {record.userId ? (
        <AccountHistory
          key={historyTick}
          token={token}
          onSessionExpired={onSessionExpired}
          userId={record.userId}
          role="business"
        />
      ) : null}
    </div>
  );
}
