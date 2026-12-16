import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { t } from '@/i18n/index';
import { PROFILES, type AgentScope, type Profile } from './agent-model';

/** The name, profile and scopes of an agent being created, and the creation itself. */
export function useNewAgentForm(
  onCreate: (name: string, scopes: AgentScope[]) => Promise<boolean>,
) {
  const [name, setName] = useState('');
  const [profile, setProfile] = useState<Profile>('suggest');
  const [custom, setCustom] = useState<AgentScope[]>([...PROFILES.suggest]);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const scopes = profile === 'custom' ? custom : [...PROFILES[profile]];

  function choose(next: Profile) {
    // Custom starts from what was selected, so switching never loses the choice.
    if (next === 'custom') setCustom(scopes);
    setProfile(next);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFailed(false);
    const created = await onCreate(name.trim(), scopes);
    setSaving(false);
    if (created) {
      setName('');
      setProfile('suggest');
      setCustom([...PROFILES.suggest]);
    } else {
      setFailed(true);
      toast.error(t('agents.createFailed'));
    }
  }

  return { name, setName, profile, custom, setCustom, saving, failed, scopes, choose, submit };
}
