import { lazy, Suspense, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { Button } from '@homora/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@homora/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@homora/ui/popover';
import { UploadedIconChoices } from './icons/index';
import { brandIconNames, brandIconUrl, iconNames, iconRegistry } from '@/lib/icons';
import { t } from '@/i18n';
import { isPlaygroundMode } from '@/lib/runtime-mode';

const IconLibraryDialog = lazy(() =>
  import('./icons/icon-library-dialog').then((module) => ({ default: module.IconLibraryDialog })),
);

const portugueseKeywords: Record<string, string> = {
  server: 'servidor',
  database: 'banco dados',
  cloud: 'nuvem',
  house: 'casa',
  film: 'filme cinema',
  music: 'musica',
  camera: 'câmera',
  lock: 'cadeado senha',
  shield: 'escudo segurança',
  network: 'rede',
  settings: 'configurações',
  search: 'busca pesquisa',
  folder: 'pasta',
  book: 'livro',
  image: 'imagem foto',
  mail: 'email correio',
  users: 'usuários pessoas',
  calendar: 'calendário',
  clock: 'relógio',
  download: 'baixar',
  upload: 'enviar',
  printer: 'impressora',
  wifi: 'rede sem fio',
  monitor: 'tela',
  globe: 'internet mundo',
  key: 'chave',
};

export function IconPicker({
  value,
  onChange,
  iconOnly = false,
  builtinOnly = false,
}: {
  value: string;
  onChange: (icon: string) => void;
  /** Compact trigger for tight rows; the label stays available to assistive technology. */
  iconOnly?: boolean;
  /** Leaves out uploaded images, for records whose icon travels in a file without them. */
  builtinOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [managing, setManaging] = useState(false);
  const pick = (icon: string) => {
    onChange(icon);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size={iconOnly ? 'icon' : 'default'}
          aria-label={iconOnly ? t('icon.browse') : undefined}
        >
          <Search data-icon={iconOnly ? undefined : 'inline-start'} />
          {!iconOnly && t('icon.browse')}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-0">
        <Command label={t('icon.search')}>
          <CommandInput placeholder={t('icon.search')} aria-label={t('icon.search')} />
          <CommandList>
            <CommandEmpty>{t('icon.empty')}</CommandEmpty>
            {!builtinOnly && !isPlaygroundMode() && (
              <UploadedIconChoices
                value={value}
                onPick={pick}
                onManage={() => {
                  setOpen(false);
                  setManaging(true);
                }}
              />
            )}
            <CommandGroup heading={t('icon.available')}>
              {iconNames.map((name) => {
                const Icon = iconRegistry[name];
                return (
                  <CommandItem
                    key={name}
                    value={name}
                    keywords={[portugueseKeywords[name] ?? '']}
                    onSelect={() => pick(`lucide:${name}`)}
                  >
                    <Icon aria-hidden="true" />
                    <span className="flex-1">{name}</span>
                    {value === `lucide:${name}` && <Check aria-label={t('icon.selected')} />}
                  </CommandItem>
                );
              })}
            </CommandGroup>
            <CommandGroup heading={t('icon.brands')}>
              {brandIconNames.map((name) => (
                <CommandItem
                  key={`brand-${name}`}
                  value={`brand ${name}`}
                  keywords={[name.replaceAll('-', ' ')]}
                  onSelect={() => pick(`brand:${name}`)}
                >
                  <img
                    src={brandIconUrl(name)}
                    alt=""
                    loading="lazy"
                    aria-hidden="true"
                    className="size-4 object-contain"
                  />
                  <span className="flex-1">{name}</span>
                  {value === `brand:${name}` && <Check aria-label={t('icon.selected')} />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
      {managing && (
        <Suspense fallback={null}>
          <IconLibraryDialog onClose={() => setManaging(false)} />
        </Suspense>
      )}
    </Popover>
  );
}
