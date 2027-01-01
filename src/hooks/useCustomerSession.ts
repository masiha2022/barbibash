/**
 * نشست مشتری / باشگاه — همگام با پروفایل پستی پس از checkout
 */
import { useEffect, useState } from 'react';
import {
  getSession,
  POSTAL_PROFILE_SYNC_EVENT,
  type CustomerSession,
} from '../utils/referral';

export function useCustomerSession() {
  const [customerSession, setCustomerSession] = useState<CustomerSession | null>(() =>
    typeof window !== 'undefined' ? getSession() : null
  );

  useEffect(() => {
    const onPostal = (ev: Event) => {
      const detail = (ev as CustomEvent<CustomerSession>).detail;
      if (!detail?.phone) return;
      setCustomerSession((prev) => ({ ...(prev || detail), ...detail }));
    };
    window.addEventListener(POSTAL_PROFILE_SYNC_EVENT, onPostal);
    return () => window.removeEventListener(POSTAL_PROFILE_SYNC_EVENT, onPostal);
  }, []);

  return { customerSession, setCustomerSession };
}
