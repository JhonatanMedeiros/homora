import { OFFICIAL_THEMES, OVERRIDE_FIELDS, type OverrideField } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { SettingRow, SettingsGroup } from '@/components/setting-row';
import { t } from '@/i18n';
import type { PageRow } from '@/features/workspace/home-pages/use-pages';
import { themeLabel } from '../themes/catalog-entries';
import { FIELD_LABELS, fieldText } from './page-fields';
import type { Studio } from './use-studio';

/** The base a page starts from and, field by field, what it shows and where that comes from. */
export function StudioPagePanel({ studio, pages }: { studio: Studio; pages: PageRow[] }) {
  const { page, view, draft } = studio;
  if (!page || !view) return null;
  const nameOf = (id: string) =>
    themeLabel(id, view.state.themes.find((theme) => theme.id === id)?.name);
  const others = view.state.pages.filter((item) => item.pageId !== studio.pageId);
  const origin = (field: OverrideField) => {
    if (field in page.overrides) return t('pageLook.origin.page');
    return page.themeId === null
      ? t('pageLook.origin.default')
      : t('pageLook.origin.theme', { name: nameOf(page.themeId) });
  };
  return (
    <SettingsGroup id="studio-page" title={t('pageLook.fields')} hint={t('pageLook.intro')}>
      <SettingRow htmlFor="page-base" label={t('pageLook.base')}>
        <FormSelect
          id="page-base"
          aria-label={t('pageLook.base')}
          className="sm:w-60"
          value={page.themeId ?? ''}
          onChange={(event) => studio.setBase(event.target.value || null)}
        >
          <FormSelectOption value="">
            {t('pageLook.base.default', {
              name: nameOf(view.state.activeThemeId ?? 'own'),
            })}
          </FormSelectOption>
          {[...OFFICIAL_THEMES, ...view.state.themes].map((theme) => (
            <FormSelectOption key={theme.id} value={theme.id}>
              {nameOf(theme.id)}
            </FormSelectOption>
          ))}
        </FormSelect>
      </SettingRow>
      {others.length > 0 && (
        <SettingRow htmlFor="page-copy" label={t('pageLook.copyFrom')}>
          <FormSelect
            id="page-copy"
            aria-label={t('pageLook.copyFrom')}
            className="sm:w-60"
            value=""
            onChange={(event) => event.target.value && studio.copyFrom(Number(event.target.value))}
          >
            <FormSelectOption value="">{t('pageLook.copyNone')}</FormSelectOption>
            {others.map((item) => (
              <FormSelectOption key={item.pageId} value={item.pageId}>
                {pages.find((row) => row.id === item.pageId)?.name ?? String(item.pageId)}
              </FormSelectOption>
            ))}
          </FormSelect>
        </SettingRow>
      )}
      <ul className="flex flex-col divide-y">
        {OVERRIDE_FIELDS.map((field) => (
          <li
            key={field}
            className="flex min-h-12 flex-wrap items-center gap-x-3 px-4 py-2 text-sm"
          >
            <div className="flex min-w-0 flex-1 flex-col">
              <span>
                <span className="font-medium">{t(FIELD_LABELS[field])}:</span>{' '}
                {fieldText(draft, field)}
              </span>
              <span className="text-muted-foreground">{origin(field)}</span>
            </div>
            {field in page.overrides && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="pointer-coarse:h-11"
                aria-label={t('pageLook.inheritNamed', { field: t(FIELD_LABELS[field]) })}
                onClick={() => studio.inherit(field)}
              >
                {t('pageLook.inherit')}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </SettingsGroup>
  );
}
