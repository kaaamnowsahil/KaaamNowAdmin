import { KeyRound, LogOut, Server, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';

import { getApiBaseUrl } from '@/api/client';
import { StatusBadge } from '@/components/StatusBadge';
import { BRAND } from '@/constants/brand';

type SettingsPageProps = {
  accessToken: string;
  onSignOut: () => void;
};

function SettingRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="settings-row">
      <span>{label}</span>
      <strong>{children}</strong>
    </div>
  );
}

export function SettingsPage({ onSignOut }: SettingsPageProps) {
  return (
    <div className="page-stack">
      <section className="page-title-row">
        <div>
          <div className="eyebrow-row">
            <span className="eyebrow">CONSOLE</span>
            <span className="title-divider">/</span>
            <span className="eyebrow-sub">Preferences</span>
          </div>
          <h1>Settings</h1>
          <p className="page-description">Your admin session and the environment this console is connected to.</p>
        </div>
      </section>

      <div className="settings-grid">
        <section className="panel settings-card">
          <div className="settings-card-heading">
            <span className="settings-icon"><ShieldCheck size={16} /></span>
            <div><h2>Admin session</h2><p>Signed in with a secure browser cookie.</p></div>
          </div>
          <SettingRow label="Status">
            <StatusBadge tone="success">Active</StatusBadge>
          </SettingRow>
          <SettingRow label="Sign-in">HttpOnly cookie</SettingRow>
        </section>

        <section className="panel settings-card">
          <div className="settings-card-heading">
            <span className="settings-icon"><Server size={16} /></span>
            <div><h2>Environment</h2><p>Where this console sends its requests.</p></div>
          </div>
          <SettingRow label="Mode">
            <StatusBadge tone={import.meta.env.PROD ? 'purple' : 'warning'}>
              {import.meta.env.PROD ? 'Production' : 'Development'}
            </StatusBadge>
          </SettingRow>
          <SettingRow label="API base URL"><code>{getApiBaseUrl() ?? 'Not configured'}</code></SettingRow>
          <SettingRow label="Console">{BRAND.PRODUCT}</SettingRow>
        </section>

        <section className="panel settings-card">
          <div className="settings-card-heading">
            <span className="settings-icon"><KeyRound size={16} /></span>
            <div><h2>Security</h2><p>The admin token stays in an HttpOnly cookie.</p></div>
          </div>
          <p className="settings-note">
            The page cannot read the token. Signing out clears the cookie. Another sign-in asks before logging the other device out.
          </p>
          <button className="button button-secondary settings-signout" onClick={onSignOut} type="button">
            <LogOut size={15} />
            Sign out
          </button>
        </section>
      </div>
    </div>
  );
}
