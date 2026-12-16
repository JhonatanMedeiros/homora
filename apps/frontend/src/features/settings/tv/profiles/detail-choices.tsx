import { Label } from '@homora/ui/label';
import { Checkbox } from '@homora/ui/checkbox';
import { DETAIL_IDS, type DetailId } from '@/features/workspace/tv/index';
import { t } from '@/i18n/index';

/** What Technical shows, each one asked for by name. */
export function DetailChoices({
  value,
  onChange,
}: {
  value: DetailId[];
  onChange: (value: DetailId[]) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-sm font-medium">{t('tvSetup.privacy.details')}</legend>
      {DETAIL_IDS.map((detail) => (
        <Label key={detail} className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={value.includes(detail)}
            onCheckedChange={(on) =>
              onChange(on === true ? [...value, detail] : value.filter((item) => item !== detail))
            }
          />
          {t(`tvSetup.privacy.detail.${detail}`)}
        </Label>
      ))}
    </fieldset>
  );
}
