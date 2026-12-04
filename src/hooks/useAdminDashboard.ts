import { useCallback, useEffect, useMemo, useState } from 'react';

import { ApiError } from '@/api/client';
import {
  mapPayments,
  mapPayouts,
  mapShifts,
  mapSupportTickets,
  type MarketplaceRecords,
} from '@/api/marketplaceMappers';
import { loadMarketplaceRecords, type MarketplaceTotals } from '@/api/marketplaceRecords';
import { getMetricsOverview, type AdminMetricsOverview } from '@/api/metrics';
import { setSupportTicketStatus } from '@/api/supportTickets';
import { ALL_STATUSES } from '@/constants/quickFilters';
import {
  reactivateAdminAccount,
  releaseAdminAccount,
  getAdminUserStatus,
  holdAdminAccount,
  suspendAdminAccount,
  setAdminUserActive,
} from '@/api/adminUsers';
import {
  getBusinesses,
  mapBusinessProfile,
  verifyBusiness,
} from '@/api/businesses';
import { getWorkers, mapWorkerProfile, verifyWorker } from '@/api/workers';
import type { SelectedRecord } from '@/pages/ManagementPage';
import type { AdminVerificationRequest, Business, Worker } from '@/types';

function requireUserActiveStatus(statuses: Map<string, boolean>, userId: string) {
  const isActive = statuses.get(userId);
  if (isActive === undefined) {
    throw new Error('Could not determine the active status for every profile.');
  }
  return isActive;
}

export function useAdminDashboard(accessToken: string, onSessionExpired: () => void) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(ALL_STATUSES);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [workersLoading, setWorkersLoading] = useState(true);
  const [workersError, setWorkersError] = useState('');
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [businessesLoading, setBusinessesLoading] = useState(true);
  const [businessesError, setBusinessesError] = useState('');
  const [directoryActionError, setDirectoryActionError] = useState('');
  const [busyDirectoryId, setBusyDirectoryId] = useState('');
  const [busyVerificationDecision, setBusyVerificationDecision] = useState<'verified' | 'rejected' | ''>('');
  const [records, setRecords] = useState<MarketplaceRecords | null>(null);
  const [recordTotals, setRecordTotals] = useState<MarketplaceTotals | null>(null);
  const [recordsLoading, setRecordsLoading] = useState(true);
  const [recordsError, setRecordsError] = useState('');
  const [metrics, setMetrics] = useState<AdminMetricsOverview | null>(null);
  const [metricsError, setMetricsError] = useState('');
  const [busyTicketId, setBusyTicketId] = useState('');
  const [ticketError, setTicketError] = useState('');
  const [selectedRecord, setSelectedRecord] = useState<SelectedRecord | null>(null);
  const [toast, setToast] = useState('');

  const loadDirectory = useCallback(async () => {
    setWorkersLoading(true);
    setBusinessesLoading(true);
    setWorkersError('');
    setBusinessesError('');
    setDirectoryActionError('');
    try {
      const [workerProfiles, businessProfiles, userStatuses] = await Promise.all([
        getWorkers(accessToken),
        getBusinesses(accessToken),
        getAdminUserStatus(accessToken),
      ]);
      const nextWorkers = workerProfiles.map(worker => ({
        ...worker,
        isActive: requireUserActiveStatus(userStatuses, worker.userId),
      }));
      const nextBusinesses = businessProfiles.map(business => ({
        ...business,
        isActive: requireUserActiveStatus(userStatuses, business.userId),
      }));
      setWorkers(nextWorkers);
      setBusinesses(nextBusinesses);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not load marketplace profiles.';
      setWorkers([]);
      setBusinesses([]);
      setWorkersError(message);
      setBusinessesError(message);
    } finally {
      setWorkersLoading(false);
      setBusinessesLoading(false);
    }
  }, [accessToken]);

  const loadRecords = useCallback(async () => {
    setRecordsLoading(true);
    setRecordsError('');
    setMetricsError('');
    const failureMessage = (cause: unknown, fallback: string) =>
      cause instanceof Error ? cause.message : fallback;
    const [loaded, overview] = await Promise.allSettled([
      loadMarketplaceRecords(accessToken),
      getMetricsOverview(accessToken),
    ]);
    if (loaded.status === 'fulfilled') {
      setRecords(loaded.value.records);
      setRecordTotals(loaded.value.totals);
    } else {
      setRecords(null);
      setRecordTotals(null);
      setRecordsError(failureMessage(loaded.reason, 'Could not load marketplace records.'));
    }
    if (overview.status === 'fulfilled') {
      setMetrics(overview.value);
    } else {
      setMetrics(null);
      setMetricsError(failureMessage(overview.reason, 'Could not load dashboard metrics.'));
    }
    setRecordsLoading(false);
  }, [accessToken]);

  const shifts = useMemo(
    () => (records ? mapShifts(records.shifts, records.assignments, businesses) : []),
    [records, businesses],
  );
  const paymentRows = useMemo(
    () => (records ? mapPayments(records.payments, records.invoices, businesses) : []),
    [records, businesses],
  );
  const payoutRows = useMemo(
    () => (records ? mapPayouts(records.withdrawals, records.payoutAccounts, workers) : []),
    [records, workers],
  );
  const supportTickets = useMemo(
    () => (records ? mapSupportTickets(records.supportTickets, records.users) : []),
    [records],
  );

  const pendingApprovals = useMemo<AdminVerificationRequest[]>(() => [
    ...workers
      .filter(worker => worker.verificationStatus === 'pending' || worker.verificationStatus === 'rejected')
      .map(worker => ({
        id: worker.id,
        subject: 'worker' as const,
        name: worker.name,
        phone: worker.phone,
        area: worker.locality || worker.address,
        imageUrl: worker.photoUrl,
        status: worker.verificationStatus,
        details: [
          { label: 'Phone', value: worker.phone },
          { label: 'Email', value: worker.email ?? 'Not provided' },
          { label: 'Age', value: worker.age === null ? 'Not provided' : String(worker.age) },
          { label: 'PIN code', value: worker.pinCode.trim() || '—' },
          { label: 'State', value: worker.state.trim() || '—' },
          { label: 'City', value: worker.city.trim() || '—' },
          { label: 'Locality', value: worker.locality.trim() || '—' },
          { label: 'Address', value: worker.address || '—' },
          { label: 'Work categories', value: worker.categories.join(', ') || 'Not provided' },
          { label: 'Account status', value: worker.isActive ? 'Active' : 'Suspended' },
          { label: 'Availability', value: worker.isAvailable ? 'Online' : 'Offline' },
          { label: 'Rating', value: worker.ratingCount ? `${worker.rating.toFixed(1)} (${worker.ratingCount})` : 'No reviews' },
          { label: 'Completed shifts', value: String(worker.completedShifts) },
          { label: worker.verificationStatus === 'rejected' ? 'Rejection note' : 'Verification note', value: worker.verificationNote ?? 'None' },
        ],
      })),
    ...businesses
      .filter(business => business.verificationStatus === 'pending' || business.verificationStatus === 'rejected')
      .map(business => ({
        id: business.id,
        subject: 'business' as const,
        name: business.name,
        phone: business.phone,
        area: business.locality || business.address,
        imageUrl: business.logoUrl,
        status: business.verificationStatus,
        details: [
          { label: 'Owner', value: business.ownerName },
          { label: 'Primary contact', value: business.contactName },
          { label: 'Phone', value: business.phone },
          { label: 'Email', value: business.email ?? 'Not provided' },
          { label: 'Business category', value: business.category ?? 'Not provided' },
          { label: 'Business types', value: business.businessTypes.join(', ') || 'Not provided' },
          { label: 'PIN code', value: business.pinCode.trim() || '—' },
          { label: 'State', value: business.state.trim() || '—' },
          { label: 'City', value: business.city.trim() || '—' },
          { label: 'Locality', value: business.locality.trim() || '—' },
          { label: 'Address', value: business.address || '—' },
          { label: 'Account status', value: business.isActive ? 'Active' : 'Suspended' },
          { label: 'Rating', value: business.ratingCount ? `${business.rating.toFixed(1)} (${business.ratingCount})` : 'No reviews' },
          { label: business.verificationStatus === 'rejected' ? 'Rejection note' : 'Verification note', value: business.verificationNote ?? 'None' },
        ],
      })),
  ].sort((left, right) => Number(left.status !== 'pending') - Number(right.status !== 'pending')), [businesses, workers]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    if (!workersError.includes('Unable to reach the server')) return undefined;
    const timer = window.setTimeout(() => {
      void loadDirectory();
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [loadDirectory, workersError]);

  useEffect(() => {
    if (!recordsError.includes('Unable to reach the server') && !metricsError.includes('Unable to reach the server')) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      void loadRecords();
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [loadRecords, metricsError, recordsError]);

  const verifyProfile = useCallback(async (
    type: 'worker' | 'business',
    profileId: string,
    status: 'verified' | 'rejected',
    note?: string | null,
  ) => {
    setBusyDirectoryId(profileId);
    setBusyVerificationDecision(status);
    setDirectoryActionError('');
    try {
      if (type === 'worker') {
        const profile = await verifyWorker(accessToken, profileId, status, note);
        setWorkers(current => current.map(worker =>
          worker.id === profile.id
            ? mapWorkerProfile(profile, worker.isActive)
            : worker,
        ));
      } else {
        const profile = await verifyBusiness(accessToken, profileId, status, note);
        setBusinesses(current => current.map(business =>
          business.id === profile.id
            ? mapBusinessProfile(profile, business.isActive)
            : business,
        ));
      }
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) {
        onSessionExpired();
      } else {
        setDirectoryActionError(cause instanceof Error ? cause.message : 'Could not verify profile.');
      }
    } finally {
      setBusyDirectoryId('');
      setBusyVerificationDecision('');
    }
  }, [accessToken, onSessionExpired]);

  const setUserSuspended = useCallback(async (userId: string, suspended: boolean) => {
    setBusyDirectoryId(userId);
    setDirectoryActionError('');
    try {
      const updatedUser = await setAdminUserActive(accessToken, userId, !suspended);
      setWorkers(current => current.map(worker =>
        worker.userId === userId ? { ...worker, isActive: updatedUser.is_active } : worker,
      ));
      setBusinesses(current => current.map(business =>
        business.userId === userId
          ? { ...business, isActive: updatedUser.is_active }
          : business,
      ));
      setSelectedRecord(current => {
        if (!current || current.userId !== userId) return current;
        return {
          ...current,
          accountIsActive: updatedUser.is_active,
          details: current.details.map(item =>
            item.label === 'Account status'
              ? { ...item, value: updatedUser.is_active ? 'Active' : 'Suspended' }
              : item,
          ),
        };
      });
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) {
        onSessionExpired();
      } else {
        setDirectoryActionError(cause instanceof Error ? cause.message : 'Could not update account status.');
      }
    } finally {
      setBusyDirectoryId('');
    }
  }, [accessToken, onSessionExpired]);

  const runAccountAction = useCallback(async (
    userId: string,
    role: 'worker' | 'business',
    action: 'hold' | 'suspend' | 'reactivate' | 'release',
    reason: string,
  ) => {
    setBusyDirectoryId(userId);
    setDirectoryActionError('');
    try {
      if (action === 'hold') {
        await holdAdminAccount(accessToken, userId, role, reason);
        if (role === 'worker') {
          const heldAt = new Date().toISOString();
          setWorkers(current => current.map(worker =>
            worker.userId === userId ? { ...worker, bannedAt: worker.bannedAt || heldAt } : worker,
          ));
        }
        setSelectedRecord(current => {
          if (!current || current.userId !== userId) return current;
          return {
            ...current,
            details: current.details.map(item =>
              item.label === 'Account hold' ? { ...item, value: `On hold. ${reason}` } : item,
            ),
          };
        });
        setToast('Account is on hold. The email was sent.');
      } else if (action === 'suspend' || action === 'reactivate') {
        const active = action === 'reactivate';
        if (active) await reactivateAdminAccount(accessToken, userId, role, reason);
        else await suspendAdminAccount(accessToken, userId, role, reason);
        setWorkers(current => current.map(worker =>
          worker.userId === userId ? { ...worker, isActive: active } : worker,
        ));
        setBusinesses(current => current.map(business =>
          business.userId === userId ? { ...business, isActive: active } : business,
        ));
        setSelectedRecord(current => {
          if (!current || current.userId !== userId) return current;
          return {
            ...current,
            accountIsActive: active,
            details: current.details.map(item =>
              item.label === 'Account status' ? { ...item, value: active ? 'Active' : 'Suspended' } : item,
            ),
          };
        });
        setToast(active ? 'Account reactivated.' : 'Account suspended.');
      } else {
        await releaseAdminAccount(accessToken, userId, role);
        if (role === 'worker') {
          setWorkers(current => current.map(worker =>
            worker.userId === userId ? { ...worker, bannedAt: null } : worker,
          ));
        }
        setSelectedRecord(current => {
          if (!current || current.userId !== userId) return current;
          return {
            ...current,
            details: current.details.map(item =>
              item.label === 'Account hold' ? { ...item, value: 'Not on hold' } : item,
            ),
          };
        });
        setToast('Hold lifted.');
      }
      window.setTimeout(() => setToast(''), 3200);
      return true;
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) {
        onSessionExpired();
      } else {
        setDirectoryActionError(cause instanceof Error ? cause.message : 'Could not update the account.');
      }
      return false;
    } finally {
      setBusyDirectoryId('');
    }
  }, [accessToken, onSessionExpired]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3200);
  };

  const resolveTicket = async (ticketId: string) => {
    const ticket = records?.supportTickets.find(item => item.id === ticketId);
    if (!ticket || ticket.status === 'closed' || busyTicketId) return;
    setBusyTicketId(ticketId);
    setTicketError('');
    try {
      const saved = await setSupportTicketStatus(accessToken, ticketId, { status: 'closed' });
      setRecords(current => current && {
        ...current,
        supportTickets: current.supportTickets.map(item => (item.id === saved.id ? saved : item)),
      });
      showToast('Support ticket closed.');
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) {
        onSessionExpired();
      } else {
        setTicketError(cause instanceof Error ? cause.message : 'Could not close the support ticket.');
      }
    } finally {
      setBusyTicketId('');
    }
  };

  const resetSelection = () => {
    setSearch('');
    setStatusFilter(ALL_STATUSES);
    setSelectedRecord(null);
  };

  return {
    approvalRows: pendingApprovals,
    pendingApprovals: pendingApprovals.filter(item => item.status === 'pending').length,
    businesses,
    businessesError,
    directoryActionError,
    businessesLoading,
    busyDirectoryId,
    busyVerificationDecision,
    resetSelection,
    paymentRows,
    payoutRows,
    resolveTicket,
    busyTicketId,
    ticketError,
    metrics,
    metricsError,
    recordTotals,
    recordsError,
    recordsLoading,
    reloadRecords: loadRecords,
    directoryLoading: workersLoading || businessesLoading,
    verifyProfile,
    search,
    statusFilter,
    setStatusFilter,
    selectedRecord,
    setSearch,
    setSelectedRecord,
    setToast,
    supportTickets,
    toast,
    workers,
    workersError,
    workersLoading,
    reloadWorkers: loadDirectory,
    reloadBusinesses: loadDirectory,
    reloadDirectory: loadDirectory,
    setUserSuspended,
    runAccountAction,
    shifts,
  };
}
