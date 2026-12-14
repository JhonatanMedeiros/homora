import { Check, Shapes } from 'lucide-react';
import { iconLibrary } from '@homora/contracts';
import { CommandGroup, CommandItem } from '@homora/ui/command';
import { ServiceIcon } from '@/components/service-icon';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';

/** The uploaded icons inside the icon search, and the way into their library. */
export function UploadedIconChoices({
  value,
  onPick,
  onManage,
}: {
  value: string;
  onPick: (icon: string) => void;
  onManage: () => void;
}) {
  const { data } = useApiQuery(iconLibrary.list);
  return (
    <CommandGroup heading={t('icon.yours')}>
      {data?.icons.map((icon) => (
        <CommandItem
          key={icon.id}
          value={`upload ${icon.id}`}
          keywords={[icon.name]}
          onSelect={() => onPick(`upload:${icon.id}`)}
        >
          <span className="grid size-6 place-items-center" aria-hidden="true">
            <ServiceIcon icon={`upload:${icon.id}`} name={icon.name} />
          </span>
          <span className="flex-1 truncate">{icon.name}</span>
          {value === `upload:${icon.id}` && <Check aria-label={t('icon.selected')} />}
        </CommandItem>
      ))}
      <CommandItem value="manage-uploaded-icons" keywords={[t('icon.manage')]} onSelect={onManage}>
        <Shapes aria-hidden="true" />
        {t('icon.manage')}
      </CommandItem>
    </CommandGroup>
  );
}
