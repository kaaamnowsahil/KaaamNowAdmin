import { createRecord, listRecords, updateRecord } from './adminResources';
import { apiRequest } from './client';

export type LocalityPostingFields = {
  /** Registered workers required within radius_km before a business can post. */
  min_registered_workers: number;
  radius_km: number;
};

export type EffectiveLocalityPosting = LocalityPostingFields & { source: 'admin' | 'default' };

const RESOURCE = 'locality_posting_settings';

export function getEffectiveLocalityPosting(token: string) {
  return apiRequest<EffectiveLocalityPosting>('/api/v1/admin/settings/locality-posting', token);
}

/** One settings row: updated in place once it exists; every save is audited. */
export async function saveLocalityPosting(
  token: string,
  values: LocalityPostingFields,
  notes: string,
) {
  const existing = (await listRecords<{ id: string }>(token, RESOURCE, { limit: 1 })).items[0];
  const body = { ...values, notes };
  return existing
    ? updateRecord(token, RESOURCE, existing.id, body)
    : createRecord(token, RESOURCE, body);
}
