import { BannerManager } from '@/features/content/BannerManager';

type PromoBannersPageProps = {
  token: string;
  onSessionExpired: () => void;
};

export function PromoBannersPage({ token, onSessionExpired }: PromoBannersPageProps) {
  return <BannerManager onSessionExpired={onSessionExpired} token={token} />;
}
