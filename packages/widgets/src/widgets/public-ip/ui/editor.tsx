import { Label } from '@homora/ui/label';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { FormSelect } from '@homora/ui/form-select';
import { SelectItem } from '@homora/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { useWidgetHost } from '../../../ui/host.js';
import {
  PUBLIC_IP_FAMILIES,
  PUBLIC_IP_PROVIDERS,
  type PublicIpConfig,
  type PublicIpFamily,
  type PublicIpProvider,
} from '../definition.js';

export function Editor({
  config,
  onChange,
}: {
  config: PublicIpConfig;
  onChange: (next: PublicIpConfig) => void;
}) {
  const { t } = useWidgetHost();
  return (
    <>
      <Field>
        <FieldLabel htmlFor="public-ip-provider">{t('publicIpWidget.provider')}</FieldLabel>
        <FormSelect
          id="public-ip-provider"
          aria-label={t('publicIpWidget.provider')}
          value={config.provider}
          onChange={(event) =>
            onChange({ ...config, provider: event.target.value as PublicIpProvider })
          }
        >
          {PUBLIC_IP_PROVIDERS.map((provider) => (
            <SelectItem key={provider} value={`homora-option:${provider}`}>
              {t(`publicIpWidget.provider.${provider}`)}
            </SelectItem>
          ))}
        </FormSelect>
      </Field>

      <Field>
        <FieldLabel>{t('publicIpWidget.addressFamily')}</FieldLabel>
        <ToggleGroup
          type="single"
          variant="outline"
          aria-label={t('publicIpWidget.addressFamily')}
          value={config.addressFamily}
          onValueChange={(value) => {
            if ((PUBLIC_IP_FAMILIES as readonly string[]).includes(value)) {
              onChange({ ...config, addressFamily: value as PublicIpFamily });
            }
          }}
        >
          {PUBLIC_IP_FAMILIES.map((family) => (
            <ToggleGroupItem key={family} value={family}>
              {t(`publicIpWidget.family.${family}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Field>

      <Field>
        <Label className="flex items-start gap-2.5 text-sm">
          <Checkbox
            id="public-ip-opt-in"
            checked={config.optIn}
            onCheckedChange={(checked) => onChange({ ...config, optIn: checked === true })}
          />
          <span className="leading-snug">{t('publicIpWidget.optIn')}</span>
        </Label>
        <FieldDescription>{t('publicIpWidget.optInHint')}</FieldDescription>
      </Field>

      <Field>
        <Label className="flex items-start gap-2.5 text-sm">
          <Checkbox
            id="public-ip-mask"
            checked={config.maskByDefault}
            onCheckedChange={(checked) => onChange({ ...config, maskByDefault: checked === true })}
          />
          <span className="leading-snug">{t('publicIpWidget.maskByDefault')}</span>
        </Label>
        <FieldDescription>{t('publicIpWidget.maskByDefaultHint')}</FieldDescription>
      </Field>
    </>
  );
}
