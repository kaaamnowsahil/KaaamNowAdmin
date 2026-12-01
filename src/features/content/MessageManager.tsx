import { Pencil, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';

import { ApiError } from '@/api/client';
import {
  createRecord,
  deleteRecord,
  listAllRecords,
  updateRecord,
} from '@/api/adminResources';
import { AppLoader } from '@/components/AppLoader';

type MessageEvent = 'login' | 'signup' | 'order_complete' | 'account_approved' | 'account_rejected';
type MessageChannel = 'whatsapp' | 'email';
type MessageAudience = 'worker' | 'business' | 'all';

type CustomerMessage = {
  id: string;
  event: MessageEvent;
  language_code: string;
  channel: MessageChannel;
  audience: MessageAudience;
  subject: string;
  body: string;
  is_active: boolean;
};

type Draft = {
  event: MessageEvent;
  language_code: string;
  channel: MessageChannel;
  audience: MessageAudience;
  subject: string;
  body: string;
  is_active: boolean;
};

const EVENTS: { id: MessageEvent; label: string }[] = [
  { id: 'login', label: 'Login' },
  { id: 'signup', label: 'Signup' },
  { id: 'order_complete', label: 'Order complete' },
  { id: 'account_approved', label: 'Account approved' },
  { id: 'account_rejected', label: 'Account rejected' },
];

const LANGUAGES = ['en', 'hi', 'ta', 'te', 'kn', 'ml', 'mr', 'bn', 'gu', 'pa', 'or', 'ur'];

const AUDIENCES: { id: MessageAudience; label: string }[] = [
  { id: 'worker', label: 'Worker' },
  { id: 'business', label: 'Business' },
  { id: 'all', label: 'Worker and Business' },
];

const EMPTY: Draft = {
  event: 'login',
  language_code: 'en',
  channel: 'whatsapp',
  audience: 'worker',
  subject: '',
  body: '',
  is_active: true,
};

type MessageManagerProps = {
  token: string;
  onSessionExpired: () => void;
};

export function MessageManager({ token, onSessionExpired }: MessageManagerProps) {
  const [rows, setRows] = useState<CustomerMessage[]>([]);
  const [filter, setFilter] = useState<MessageEvent | 'every'>('every');
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const items = await listAllRecords<CustomerMessage>(token, 'customer_messages', {
        sort: 'event',
      });
      setRows(items);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof Error ? cause.message : 'Could not load messages.');
    } finally {
      setLoading(false);
    }
  }, [onSessionExpired, token]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = rows.filter(row => filter === 'every' || row.event === filter);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    const body = {
      event: draft.event,
      language_code: draft.language_code.trim().toLowerCase(),
      channel: draft.channel,
      audience: draft.audience,
      subject: draft.subject.trim(),
      body: draft.body.trim(),
      is_active: draft.is_active,
    };
    try {
      if (editingId) await updateRecord(token, 'customer_messages', editingId, body);
      else await createRecord(token, 'customer_messages', body);
      setDraft(EMPTY);
      setEditingId(null);
      setNotice(editingId ? 'Message updated.' : 'Message added.');
      await load();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof Error ? cause.message : 'Could not save the message.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: CustomerMessage) {
    if (!window.confirm('Delete this message? The built-in KaaamNow message will be used again.')) return;
    setBusy(true);
    setError('');
    try {
      await deleteRecord(token, 'customer_messages', row.id);
      if (editingId === row.id) {
        setEditingId(null);
        setDraft(EMPTY);
      }
      await load();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof Error ? cause.message : 'Could not delete the message.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="content-manager">
      <header className="content-manager-head">
        <div>
          <h2>Customer messages</h2>
          <p>
            Sent on login, signup, account approval, account rejection, and when a job is completed. Use {'{name}'} {'{role}'} {'{when}'}{' '}
            {'{support}'} {'{job}'} {'{reason}'} {'{greeting}'} {'{hype}'} {'{voice}'} {'{closer}'}. WhatsApp and email, and Worker and
            Business, are separate. Deleting one brings back the built-in message.
          </p>
        </div>
        <select
          className="button button-select"
          onChange={event => setFilter(event.target.value as MessageEvent | 'every')}
          value={filter}
        >
          <option value="every">All moments</option>
          {EVENTS.map(item => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </header>

      {error ? <div className="inline-error" role="alert">{error}</div> : null}
      {notice ? <div className="inline-notice" role="status">{notice}</div> : null}

      {loading ? (
        <AppLoader label="Loading messages…" />
      ) : visible.length === 0 ? (
        <p className="content-empty">No messages yet.</p>
      ) : (
        <ul className="content-list">
          {visible.map(row => (
            <li className={row.is_active ? '' : 'content-list-inactive'} key={row.id}>
              <div>
                <span className="content-tag">{row.event}</span>
                <span className="content-tag">{row.language_code}</span>
                <span className="content-tag">{row.channel}</span>
                <span className="content-tag">{row.audience || 'all'}</span>
                {!row.is_active ? <span className="content-tag">Off</span> : null}
                {row.subject ? <strong>{row.subject}</strong> : null}
                <p>{row.body}</p>
              </div>
              <div className="content-list-actions">
                <button
                  aria-label="Edit message"
                  className="button button-secondary"
                  disabled={busy}
                  onClick={() => {
                    setEditingId(row.id);
                    setDraft({
                      event: row.event,
                      language_code: row.language_code,
                      channel: row.channel,
                      audience: row.audience || 'all',
                      subject: row.subject,
                      body: row.body,
                      is_active: row.is_active,
                    });
                  }}
                  type="button"
                >
                  <Pencil size={14} />
                </button>
                <button
                  aria-label="Delete message"
                  className="button button-secondary"
                  disabled={busy}
                  onClick={() => void remove(row)}
                  type="button"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form className="content-form" onSubmit={event => void submit(event)}>
        <label>
          Moment
          <select
            onChange={event => setDraft({ ...draft, event: event.target.value as MessageEvent })}
            value={draft.event}
          >
            {EVENTS.map(item => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Language
          <input
            list="message-languages"
            maxLength={8}
            onChange={event => setDraft({ ...draft, language_code: event.target.value })}
            required
            value={draft.language_code}
          />
          <datalist id="message-languages">
            {LANGUAGES.map(code => (
              <option key={code} value={code} />
            ))}
          </datalist>
        </label>
        <label>
          Who
          <select
            onChange={event =>
              setDraft({ ...draft, audience: event.target.value as MessageAudience })
            }
            value={draft.audience}
          >
            {AUDIENCES.map(item => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Channel
          <select
            onChange={event => setDraft({ ...draft, channel: event.target.value as MessageChannel })}
            value={draft.channel}
          >
            <option value="whatsapp">WhatsApp</option>
            <option value="email">Email</option>
          </select>
        </label>
        <label className="content-form-wide">
          Email subject
          <input
            maxLength={160}
            onChange={event => setDraft({ ...draft, subject: event.target.value })}
            value={draft.subject}
          />
        </label>
        <label className="content-form-wide">
          Message
          <textarea
            minLength={3}
            onChange={event => setDraft({ ...draft, body: event.target.value })}
            required
            rows={4}
            value={draft.body}
          />
        </label>
        <label>
          <input
            checked={draft.is_active}
            onChange={event => setDraft({ ...draft, is_active: event.target.checked })}
            type="checkbox"
          />
          Active
        </label>
        <div className="content-form-actions">
          {editingId ? (
            <button
              className="button button-secondary"
              onClick={() => {
                setEditingId(null);
                setDraft(EMPTY);
              }}
              type="button"
            >
              Cancel
            </button>
          ) : null}
          <button className="button" disabled={busy} type="submit">
            {editingId ? <Pencil size={16} /> : <Plus size={16} />}
            {editingId ? 'Save message' : 'Add message'}
          </button>
        </div>
      </form>
    </section>
  );
}
