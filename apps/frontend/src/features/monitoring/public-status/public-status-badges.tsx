import { CopyButton } from '@/components/copy-button';
import { SettingsGroup } from '@/components/setting-row';
import { t } from '@/i18n';

export function PublicStatusBadges({
  badges,
  onCopyFailed,
}: {
  badges: { id: number; name: string; slug: string }[];
  onCopyFailed: () => void;
}) {
  if (badges.length === 0) return null;
  return (
    <SettingsGroup id="public-badges" title={t('settings.public.badges')}>
      {badges.map((badge) => {
        const url = `${window.location.origin}/api/public/badge/${badge.slug}.svg`;
        const htmlName = badge.name
          .replaceAll('&', '&amp;')
          .replaceAll('"', '&quot;')
          .replaceAll('<', '&lt;')
          .replaceAll('>', '&gt;');
        const html = `<img src="${url}" alt="${htmlName}" />`;
        const markdown = `![${badge.name.replaceAll('\\', '\\\\').replaceAll(']', '\\]')}](${url})`;
        return (
          <div key={badge.id} className="flex flex-col gap-2 p-4">
            <p className="break-words text-sm font-medium">{badge.name}</p>
            {[
              ['Markdown', markdown],
              ['HTML', html],
            ].map(([format, snippet]) => (
              <div key={format} className="flex flex-wrap gap-2">
                <code className="w-full min-w-0 break-all text-sm sm:w-auto sm:flex-1">
                  {snippet}
                </code>
                <CopyButton
                  text={snippet}
                  label={`${t('settings.public.copySnippet')} ${format}`}
                  onFailed={onCopyFailed}
                />
              </div>
            ))}
          </div>
        );
      })}
    </SettingsGroup>
  );
}
