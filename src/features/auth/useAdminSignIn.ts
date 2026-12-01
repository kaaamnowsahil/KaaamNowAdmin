import { useState, type FormEvent } from 'react';

import { confirmAdminOtherDevice, loginAdmin } from '@/api/auth';
import { ApiError, getApiBaseUrl } from '@/api/client';

type UseAdminSignInOptions = {
  onSignedIn: () => void;
};

export function useAdminSignIn({ onSignedIn }: UseAdminSignInOptions) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [otherDeviceTicket, setOtherDeviceTicket] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const ticket = await loginAdmin(email.trim(), password);
      if (ticket) {
        setOtherDeviceTicket(ticket);
        return;
      }
      onSignedIn();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Unable to sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const replaceOtherDevice = async () => {
    if (!otherDeviceTicket) return;
    setBusy(true);
    setError('');
    try {
      await confirmAdminOtherDevice(otherDeviceTicket);
      setOtherDeviceTicket(null);
      onSignedIn();
    } catch (cause) {
      setOtherDeviceTicket(null);
      setError(cause instanceof ApiError ? cause.message : 'Unable to sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const keepOtherDevice = () => {
    setOtherDeviceTicket(null);
    setError('This account stays signed in on the other device.');
  };

  return {
    busy,
    email,
    error,
    getApiBaseUrl,
    handleSubmit,
    keepOtherDevice,
    otherDeviceOpen: otherDeviceTicket !== null,
    password,
    replaceOtherDevice,
    setEmail,
    setPassword,
    setShowPassword,
    showPassword,
  };
}
