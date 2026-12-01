import { Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';

import { ApiError } from '@/api/client';
import {
  deleteTerms,
  getTerms,
  saveTerms,
  type ContentAudience,
  type Terms,
  type TermsInput,
} from '@/api/content';
import { AppLoader } from '@/components/AppLoader';

import { AUDIENCE_LABELS, AUDIENCES } from './contentAudiences';

type TermsManagerProps = {
  token: string;
  onSessionExpired: () => void;
};

const copy = { title: 'Terms & Conditions', placeholder: '## 1. Introduction\nThese terms…' };

const today = () => new Date().toISOString().slice(0, 10);

const emptyTerms = (title: string): TermsInput => ({
  title,
  body_markdown: '',
  effective_date: today(),
});

export function TermsManager({ token, onSessionExpired }: TermsManagerProps) {
  const [pages, setPages] = useState<Terms[]>([]);
  const [audience, setAudience] = useState<ContentAudience>('all');
  const [draft, setDraft] = useState<TermsInput>(() => emptyTerms(copy.title));
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fail = useCallback(
    (cause: unknown, fallback: string) => {
      if (cause instanceof ApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof Error ? cause.message : fallback);
    },
    [onSessionExpired],
  );

  useEffect(() => {
    let active = true;
    getTerms(token)
      .then(result => {
        if (active) setPages(result);
      })
      .catch(cause => {
        if (active) fail(cause, `Could not load ${copy.title}.`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fail, token]);

  const current = pages.find(page => page.audience === audience) ?? null;

  useEffect(() => {
    setDraft(
      current
        ? {
            title: current.title,
            body_markdown: current.body_markdown,
            effective_date: current.effective_date,
          }
        : emptyTerms(copy.title),
    );
  }, [current]);

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (cause) {
      fail(cause, fallback);
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const saved = await saveTerms(token, audience, draft);
      setPages(existing => [...existing.filter(page => page.audience !== audience), saved]);
      setEditing(false);
      setNotice(`${copy.title} saved.`);
    }, `Could not save ${copy.title}.`);
  };

  const remove = () => {
    if (!window.confirm(`Delete ${copy.title} for ${AUDIENCE_LABELS[audience]}?`)) return;
    void run(async () => {
      await deleteTerms(token, audience);
      setPages(existing => existing.filter(page => page.audience !== audience));
      setEditing(false);
      setNotice(`${copy.title} deleted.`);
    }, `Could not delete ${copy.title}.`);
  };

  const saved = [...pages].sort((left, right) => left.audience.localeCompare(right.audience));
  const unused = AUDIENCES.filter(option => !pages.some(page => page.audience === option));
  const nextAudience = unused[0];

  const openTerms = (next: ContentAudience) => {
    setAudience(next);
    setEditing(true);
    setError('');
    setNotice('');
  };

  return (
    <section className="panel content-panel">
      <div className="panel-heading">
        <div>
          <h2>{copy.title}</h2>
          <p>
            One page for everyone, workers, or businesses. A specific page overrides “Everyone”.
          </p>
        </div>
        {nextAudience && !editing ? (
          <button className="button button-primary" onClick={() => openTerms(nextAudience)} type="button">
            <Plus size={14} />
            Add terms
          </button>
        ) : null}
      </div>

      {error ? <div className="inline-error" role="alert">{error}</div> : null}
      {notice ? <div className="inline-notice" role="status">{notice}</div> : null}

      {loading ? (
        <AppLoader label={`Loading ${copy.title}…`} />
      ) : saved.length === 0 ? (
        <p className="content-empty">No terms yet.</p>
      ) : (
        <ul className="content-list">
          {saved.map(page => (
            <li className="content-terms-item" key={page.id}>
              <div className="content-list-row">
                <div>
                  <span className="content-tag">{AUDIENCE_LABELS[page.audience]}</span>
                  <strong>{page.title}</strong>
                  <p>Effective {page.effective_date}</p>
                </div>
                <div className="content-list-actions">
                  <button
                    className="button button-secondary"
                    disabled={busy}
                    onClick={() => openTerms(page.audience)}
                    type="button"
                  >
                    <Pencil size={14} />
                    Edit
                  </button>
                </div>
              </div>
              <div className="content-terms-body">{page.body_markdown}</div>
            </li>
          ))}
        </ul>
      )}

      {editing ? (
        <form className="content-form" onSubmit={submit}>
          <label>
            Audience
            <select
              disabled={Boolean(current)}
              onChange={event => setAudience(event.target.value as ContentAudience)}
              value={audience}
            >
              {(current ? [audience] : unused).map(option => (
                <option key={option} value={option}>
                  {AUDIENCE_LABELS[option]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Title
            <input
              maxLength={200}
              onChange={event => setDraft({ ...draft, title: event.target.value })}
              required
              value={draft.title}
            />
          </label>
          <label>
            Effective date
            <input
              onChange={event => setDraft({ ...draft, effective_date: event.target.value })}
              required
              type="date"
              value={draft.effective_date}
            />
          </label>
          <label className="content-form-wide">
            Body
            <textarea
              onChange={event => setDraft({ ...draft, body_markdown: event.target.value })}
              placeholder={copy.placeholder}
              required
              rows={16}
              value={draft.body_markdown}
            />
          </label>
          <div className="content-form-actions">
            <button
              className="button button-secondary"
              disabled={busy}
              onClick={() => setEditing(false)}
              type="button"
            >
              Cancel
            </button>
            {current ? (
              <button
                className="button button-secondary"
                disabled={busy}
                onClick={remove}
                type="button"
              >
                <Trash2 size={14} />
                Delete
              </button>
            ) : null}
            <button className="button button-primary" disabled={busy} type="submit">
              <Save size={14} />
              Save
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
