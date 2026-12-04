import type { SelectedRecord } from './ManagementPage';
import { RecordDetailPage } from './RecordDetailPage';

type BusinessDetailPageProps = {
  record: SelectedRecord;
  onBack: () => void;
  onToggleAccountStatus: (userId: string, suspended: boolean) => void;
  onAccountAction: (
    userId: string,
    role: 'worker' | 'business',
    action: 'hold' | 'delete' | 'release',
    reason: string,
  ) => Promise<boolean>;
  accountStatusBusy: boolean;
};

export function BusinessDetailPage({
  record,
  onBack,
  onToggleAccountStatus,
  onAccountAction,
  accountStatusBusy,
}: BusinessDetailPageProps) {
  return (
    <RecordDetailPage
      record={record}
      eyebrow="BUSINESS"
      description="Review the business profile, verification, marketplace activity and outstanding balance."
      onBack={onBack}
      onToggleAccountStatus={onToggleAccountStatus}
      onAccountAction={onAccountAction}
      accountStatusBusy={accountStatusBusy}
    />
  );
}
