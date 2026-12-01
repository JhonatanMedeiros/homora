import { useEffect, useState } from 'react';
import type { Profile } from './account-model';
import { objectOf, readJson } from '@/lib/response';

/** Name and email of the signed-in account, for the user menu and the Account page. */
export function useProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    fetch('/api/account')
      .then((response) => {
        if (!response.ok) throw new Error();
        return readJson(response, objectOf<Profile>({ name: 'string', email: 'string' }));
      })
      .then((data) => {
        if (typeof data?.name !== 'string' || typeof data.email !== 'string') throw new TypeError();
        if (active)
          setProfile({
            name: data.name,
            email: data.email,
            twoFactorEnabled: data.twoFactorEnabled === true,
          });
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);
  return { profile, failed, setProfile };
}
