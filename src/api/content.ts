import { apiRequest, getApiBaseUrl } from './client';

export type ContentAudience = 'worker' | 'business' | 'all';

export type Faq = {
  id: string;
  audience: ContentAudience;
  slug: string | null;
  question: string;
  answer: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type FaqInput = Pick<
  Faq,
  'audience' | 'slug' | 'question' | 'answer' | 'sort_order' | 'is_active'
>;

export type Terms = {
  id: string;
  audience: ContentAudience;
  title: string;
  body_markdown: string;
  effective_date: string;
  created_at: string;
  updated_at: string;
};

export type TermsInput = Pick<Terms, 'title' | 'body_markdown' | 'effective_date'>;

export type BannerAudience = 'landing' | 'worker' | 'business';

export type PromoBanner = {
  id: string;
  surface: BannerAudience;
  title: string;
  message: string;
  link_url: string | null;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type PromoBannerInput = Pick<
  PromoBanner,
  'surface' | 'title' | 'message' | 'link_url' | 'image_url' | 'is_active' | 'sort_order'
>;

const BANNERS_URL = '/api/v1/admin/banners';
const FAQS_URL = '/api/v1/admin/faqs';
const TERMS_URL = '/api/v1/admin/terms';

export function getBanners(token: string): Promise<PromoBanner[]> {
  return apiRequest<PromoBanner[]>(BANNERS_URL, token);
}

/** Stored upload path, served from the API (`/media/banners/...` or a full blob URL). */
export function bannerImageSrc(path: string | null | undefined) {
  if (!path) return '';
  if (/^https?:\/\//.test(path)) return path;
  const base = getApiBaseUrl();
  return base ? `${base}${path.startsWith('/') ? path : `/${path}`}` : path;
}

export async function uploadBannerImage(token: string, file: File): Promise<string> {
  const body = new FormData();
  body.append('file', file);
  const uploaded = await apiRequest<{ image_url: string }>(`${BANNERS_URL}/image`, token, {
    method: 'POST',
    body,
  });
  return uploaded.image_url;
}

export function createBanner(token: string, input: PromoBannerInput): Promise<PromoBanner> {
  return apiRequest<PromoBanner>(BANNERS_URL, token, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateBanner(
  token: string,
  id: string,
  input: PromoBannerInput,
): Promise<PromoBanner> {
  return apiRequest<PromoBanner>(`${BANNERS_URL}/${encodeURIComponent(id)}`, token, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export async function deleteBanner(token: string, id: string): Promise<void> {
  await apiRequest<void>(`${BANNERS_URL}/${encodeURIComponent(id)}`, token, { method: 'DELETE' });
}

export function getFaqs(token: string): Promise<Faq[]> {
  return apiRequest<Faq[]>(`${FAQS_URL}?include_inactive=true`, token);
}

export function createFaq(token: string, input: FaqInput): Promise<Faq> {
  return apiRequest<Faq>(FAQS_URL, token, { method: 'POST', body: JSON.stringify(input) });
}

export function updateFaq(token: string, id: string, input: Partial<FaqInput>): Promise<Faq> {
  return apiRequest<Faq>(`${FAQS_URL}/${encodeURIComponent(id)}`, token, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function deleteFaq(token: string, id: string): Promise<void> {
  await apiRequest<void>(`${FAQS_URL}/${encodeURIComponent(id)}`, token, { method: 'DELETE' });
}

export function getTerms(token: string): Promise<Terms[]> {
  return apiRequest<Terms[]>(TERMS_URL, token);
}

export function saveTerms(
  token: string,
  audience: ContentAudience,
  input: TermsInput,
): Promise<Terms> {
  return apiRequest<Terms>(`${TERMS_URL}/${audience}`, token, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export async function deleteTerms(token: string, audience: ContentAudience): Promise<void> {
  await apiRequest<void>(`${TERMS_URL}/${audience}`, token, { method: 'DELETE' });
}
