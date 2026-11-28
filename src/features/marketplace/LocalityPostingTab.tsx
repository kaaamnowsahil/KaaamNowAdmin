import { type FormEvent, useCallback, useEffect, useState } from 'react';

import {
  getEffectiveLocalityPosting,
  saveLocalityPosting,
  type EffectiveLocalityPosting,
} from '@/api/localityPosting';

import { useAdminCall, type TabProps } from './shared';

type Form = { workers: string; radius: string; notes: string };
type FormErrors = Partial<Record<keyof Form, string>>;

const WORKERS_PATTERN = /^\d{1,3}$/;
const KM_PATTERN = /^\d{1,3}(\.\d)?$/;

export function validateLocalityPosting(form: Form): FormErrors {
  const errors: FormErrors = {};
  const workers = Number(form.workers.trim());
  const radiusText = form.radius.trim();
  const radius = Number(radiusText);
  if (!WORKERS_PATTERN.test(form.workers.trim()) || workers < 1 || workers > 100) {
    errors.workers = 'Enter a whole number from 1 to 100.';
  }
  if (!KM_PATTERN.test(radiusText) || radius < 0.5 || radius > 100) {
    errors.radius = 'Enter km from 0.5 to 100, e.g. 5.';
  }
  if (!form.notes.trim()) errors.notes = 'Say why this is changing.';
  return errors;
}

/** How many registered workers must be nearby before a business can post (audited). */
export function LocalityPostingTab({ token, onSessionExpired }: TabProps) {
  const { busy, error, run } = useAdminCall(onSessionExpired);
  const [current, setCurrent] = useState<EffectiveLocalityPosting | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const next = await run(() => getEffectiveLocalityPosting(token));
    if (next) {
      setCurrent(next);
      setForm({
        workers: String(next.min_registered_workers),
        radius: String(next.radius_km),
        notes: '',
      });
    }
  }, [run, token]);

  useEffect(() => {
    void load();
  }, [load]);

  const set = (key: keyof Form, value: string) => {
    setForm((existing) => (existing ? { ...existing, [key]: value } : existing));
    setErrors((existing) => ({ ...existing, [key]: undefined }));
    setNotice('');
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    const nextErrors = validateLocalityPosting(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const saved = await run(async () => {
      await saveLocalityPosting(
        token,
        { min_registered_workers: Number(form.workers), radius_km: Number(form.radius) },
        form.notes.trim(),
      );
      return true;
    });
    if (saved) {
      setNotice('Saved. The next shift or Live Work post uses this number.');
      void load();
    }
  };

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Workers nearby before posting</h2>
            <p>
              {current
                ? `A business can post a shift or Live Work only when at least ${current.min_registered_workers} worker${
                    current.min_registered_workers === 1 ? '' : 's'
                  } ${current.min_registered_workers === 1 ? 'is' : 'are'} registered within ${current.radius_km} km. ${
                    current.source === 'admin'
                      ? 'Set by an admin. Every change is recorded in the audit log.'
                      : 'Using the server default of 1 worker within 5 km. Saving here overrides it.'
                  }`
                : 'Loading…'}
            </p>
          </div>
        </div>
        {form ? (
          <form className="hold-form" noValidate onSubmit={(event) => void submit(event)}>
            <label>
              Registered workers required
              <input
                aria-invalid={Boolean(errors.workers)}
                inputMode="numeric"
                onChange={(event) => set('workers', event.target.value)}
                value={form.workers}
              />
              <span className="field-hint">Start at 1. Raise this to 5 when more workers have joined.</span>
              {errors.workers ? <span className="field-error">{errors.workers}</span> : null}
            </label>
            <label>
              Distance (km)
              <input
                aria-invalid={Boolean(errors.radius)}
                inputMode="decimal"
                onChange={(event) => set('radius', event.target.value)}
                value={form.radius}
              />
              {errors.radius ? <span className="field-error">{errors.radius}</span> : null}
            </label>
            <label>
              Reason for change
              <input maxLength={300} onChange={(event) => set('notes', event.target.value)} value={form.notes} />
              {errors.notes ? <span className="field-error">{errors.notes}</span> : null}
            </label>
            <button className="primary-button" disabled={busy} type="submit">
              Save
            </button>
          </form>
        ) : null}
        {notice ? <div className="inline-notice" role="status">{notice}</div> : null}
        {error ? <div className="inline-error" role="alert">{error}</div> : null}
      </section>
    </div>
  );
}
