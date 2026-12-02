import { Pencil, Plus, Trash2 } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useCallback, useEffect, useState } from 'react';

import { ApiError } from '@/api/client';
import {
  createBanner,
  deleteBanner,
  getBanners,
  updateBanner,
  bannerImageSrc,
  uploadBannerImage,
  type BannerAudience,
  type PromoBanner,
  type PromoBannerInput,
} from '@/api/content';
import { AppLoader } from '@/components/AppLoader';

type BannerManagerProps = {
  token: string;
  onSessionExpired: () => void;
};

const EMPTY: PromoBannerInput = {
  surface: 'worker',
  title: '',
  message: '',
  link_url: null,
  image_url: null,
  is_active: true,
  sort_order: 0,
};

const AUDIENCES: { value: BannerAudience; label: string; size: string }[] = [
  { value: 'worker', label: 'Workers — website and phone app', size: '1200 × 240 px' },
  { value: 'business', label: 'Businesses — website and phone app', size: '1200 × 240 px' },
  { value: 'landing', label: 'Landing page', size: '1680 × 260 px' },
];

function audienceOf(audience: BannerAudience) {
  return AUDIENCES.find(item => item.value === audience);
}

function audienceLabel(audience: BannerAudience) {
  return audienceOf(audience)?.label ?? audience;
}

function audienceSize(audience: BannerAudience) {
  return audienceOf(audience)?.size ?? '';
}

export function BannerManager({ token, onSessionExpired }: BannerManagerProps) {
  const [banners, setBanners] = useState<PromoBanner[]>([]);
  const [draft, setDraft] = useState<PromoBannerInput>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setBanners(await getBanners(token));
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof Error ? cause.message : 'Could not load banners.');
    } finally {
      setLoading(false);
    }
  }, [onSessionExpired, token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onImages(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = '';
    if (!files.length) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const start = banners.reduce((max, banner) => Math.max(max, banner.sort_order), 0);
      const created: PromoBanner[] = [];
      for (const [offset, file] of files.entries()) {
        const imageUrl = await uploadBannerImage(token, file);
        if (offset === 0 && editingId) {
          setDraft(current => ({ ...current, image_url: imageUrl }));
          continue;
        }
        const name = file.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Slide';
        const baseTitle = (draft.title.trim() || name).slice(0, 80);
        const title = files.length > 1 && draft.title.trim()
          ? `${baseTitle} ${start + offset + 1}`.slice(0, 80)
          : baseTitle;
        created.push(
          await createBanner(token, {
            ...draft,
            title,
            message: (draft.message.trim() || name).slice(0, 240),
            link_url: draft.link_url?.trim() || null,
            image_url: imageUrl,
            sort_order: start + offset + 1,
          }),
        );
      }
      if (created.length) {
        setBanners(current => [...current, ...created]);
        setNotice(created.length === 1 ? 'Slide added.' : `${created.length} slides added.`);
      }
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof Error ? cause.message : 'Could not upload the images.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    const input = { ...draft, link_url: draft.link_url?.trim() || null };
    try {
      if (editingId) {
        const updated = await updateBanner(token, editingId, input);
        setBanners(current => current.map(item => (item.id === updated.id ? updated : item)));
        setNotice('Slide updated.');
      } else {
        const created = await createBanner(token, input);
        setBanners(current => [...current, created]);
        setNotice('Slide added.');
      }
      setDraft(EMPTY);
      setEditingId(null);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof Error ? cause.message : 'Could not save the slide.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(banner: PromoBanner) {
    setBusy(true);
    setError('');
    try {
      await deleteBanner(token, banner.id);
      setBanners(current => current.filter(item => item.id !== banner.id));
      if (editingId === banner.id) {
        setEditingId(null);
        setDraft(EMPTY);
      }
      setNotice('Slide deleted.');
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof Error ? cause.message : 'Could not delete the slide.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <AppLoader />;

  return (
    <section className="panel content-panel">
      <div className="panel-heading">
        <div>
          <h2>Carousel slides</h2>
          <p>
            Add as many slides as you need — two, three, five, or more. They rotate in one carousel on the website and the phone app. An image is optional; a title and message are enough. The picture is shown full width: 80px tall for workers and businesses, 260px tall on the landing page. Landing slides rotate in one carousel.
          </p>
        </div>
      </div>
      {error ? <div className="inline-error" role="alert">{error}</div> : null}
      {notice ? <div className="inline-notice" role="status">{notice}</div> : null}
      <form className="content-form" onSubmit={submit}>
        <label>
          Who is this for?
          <select
            onChange={event => setDraft({ ...draft, surface: event.target.value as BannerAudience })}
            value={draft.surface}
          >
            {AUDIENCES.map(audience => (
              <option key={audience.value} value={audience.value}>{audience.label}</option>
            ))}
          </select>
          <span className="field-hint">Image size for this one: {audienceSize(draft.surface)}. It is shown full width and {draft.surface === 'landing' ? '260px' : '80px'} tall.</span>
        </label>
        <label>
          Order
          <input
            onChange={event => setDraft({ ...draft, sort_order: Number(event.target.value) || 0 })}
            type="number"
            value={draft.sort_order}
          />
        </label>
        <label className="content-form-wide">
          Title
          <input
            maxLength={80}
            onChange={event => setDraft({ ...draft, title: event.target.value })}
            required
            value={draft.title}
          />
        </label>
        <label className="content-form-wide">
          Message
          <textarea
            maxLength={240}
            onChange={event => setDraft({ ...draft, message: event.target.value })}
            required
            rows={3}
            value={draft.message}
          />
        </label>
        <label className="content-form-wide">
          Images for new slides
          <input
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={event => void onImages(event)}
            type="file"
          />
          <span className="field-hint">Each image becomes its own slide. Pick several at once. Use {audienceSize(draft.surface)} for {audienceLabel(draft.surface)}.</span>
        </label>
        {draft.image_url ? (
          <div className="content-form-wide">
            <img alt="" className="content-banner-preview" src={bannerImageSrc(draft.image_url)} />
            <button
              className="button"
              onClick={() => setDraft(current => ({ ...current, image_url: null }))}
              type="button"
            >
              Remove image
            </button>
          </div>
        ) : null}
        <label className="content-form-wide">
          Link (optional)
          <input
            onChange={event => setDraft({ ...draft, link_url: event.target.value })}
            value={draft.link_url ?? ''}
          />
        </label>
        <label className="content-form-check">
          <input
            checked={draft.is_active}
            onChange={event => setDraft({ ...draft, is_active: event.target.checked })}
            type="checkbox"
          />
          Active
        </label>
        <button className="button button-primary" disabled={busy} type="submit">
          {editingId ? <Pencil size={16} /> : <Plus size={16} />}
          {editingId ? 'Save slide' : 'Add slide'}
        </button>
      </form>
      <ul className="content-list">
        {banners.map(banner => (
          <li key={banner.id}>
            <div>
              {banner.image_url ? <img alt="" className="content-banner-thumb" src={bannerImageSrc(banner.image_url)} /> : null}
              <strong>{banner.title}</strong>
              <p>{audienceLabel(banner.surface)} · {audienceSize(banner.surface)} · {banner.is_active ? 'shown' : 'hidden'} · {banner.message}</p>
            </div>
            <div className="content-list-actions">
              <button
                className="button"
                onClick={() => {
                  setEditingId(banner.id);
                  setDraft({
                    surface: banner.surface,
                    title: banner.title,
                    message: banner.message,
                    link_url: banner.link_url,
                    image_url: banner.image_url,
                    is_active: banner.is_active,
                    sort_order: banner.sort_order,
                  });
                }}
                type="button"
              >
                <Pencil size={16} />
              </button>
              <button className="button" onClick={() => void remove(banner)} type="button">
                <Trash2 size={16} />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
