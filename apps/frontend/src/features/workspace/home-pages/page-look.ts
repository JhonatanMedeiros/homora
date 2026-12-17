import { useSyncExternalStore } from 'react';
import { House, Network, Server, Gamepad2, Music, BookOpen } from 'lucide-react';
import { z } from 'zod';
import { readStorage, writeStorage } from '@/lib/app-storage';

export const tones = ['auto', 'ember', 'blue', 'violet', 'teal', 'pink'] as const;
export const scenes = ['auto', 'houses', 'antennas', 'towers'] as const;
export const intensities = ['soft', 'normal', 'strong'] as const;
export const icons = ['none', 'home', 'network', 'server', 'games', 'music', 'books'] as const;
const symbols = {
  none: null,
  home: House,
  network: Network,
  server: Server,
  games: Gamepad2,
  music: Music,
  books: BookOpen,
};
const schema = z.object({
  tone: z.enum(tones),
  scene: z.enum(scenes),
  intensity: z.enum(intensities),
  icon: z.enum(icons),
  shown: z.boolean(),
});
export type PageLook = z.infer<typeof schema>;
const event = 'homora-page-look';
function subscribe(notify: () => void) {
  window.addEventListener(event, notify);
  window.addEventListener('storage', notify);
  return () => {
    window.removeEventListener(event, notify);
    window.removeEventListener('storage', notify);
  };
}
function parseLook(raw: string | null): PageLook {
  if (raw) {
    try {
      const result = schema.safeParse(JSON.parse(raw));
      if (result.success) return result.data;
    } catch {
      /* Ignore malformed browser preferences. */
    }
  }
  return {
    tone: 'auto',
    scene: 'auto',
    intensity: 'normal',
    icon: 'none',
    shown: readStorage('homora-summary-landscape') !== 'off',
  };
}

export function usePageLook(id: number) {
  const key = `${event}-${id}`;
  const raw = useSyncExternalStore(subscribe, () => readStorage(key));
  const look = parseLook(raw);
  return {
    look,
    Icon: symbols[look.icon],
    tone: look.tone === 'auto' ? (id - 1) % 5 : look.tone,
    variant: look.scene === 'auto' ? (id - 1) % 3 : scenes.indexOf(look.scene) - 1,
    update(patch: Partial<PageLook>) {
      writeStorage(key, JSON.stringify({ ...look, ...patch }));
      window.dispatchEvent(new Event(event));
    },
  };
}
