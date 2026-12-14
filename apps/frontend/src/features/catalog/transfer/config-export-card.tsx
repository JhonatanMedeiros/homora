import { Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@homora/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@homora/ui/card';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { SectionTitle } from '@/components/section-title';
import { t } from '@/i18n';

const FORMATS = [
  ['yaml', 'transfer.downloadYaml'],
  ['json', 'transfer.downloadJson'],
] as const;

/** The downloads of the whole configuration, as YAML or JSON, with runbooks only when asked. */
export function ConfigExportCard() {
  const [runbooks, setRunbooks] = useState(false);
  return (
    <section aria-labelledby="export-title">
      <Card>
        <CardHeader>
          <SectionTitle id="export-title">{t('transfer.exportTitle')}</SectionTitle>
          <CardDescription>{t('transfer.exportHint')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Field orientation="horizontal" className="items-start">
            <Checkbox
              id="export-runbooks"
              checked={runbooks}
              onCheckedChange={(checked) => setRunbooks(checked === true)}
            />
            <div className="flex flex-col gap-1">
              <FieldLabel htmlFor="export-runbooks">{t('transfer.includeRunbooks')}</FieldLabel>
              <FieldDescription>{t('transfer.includeRunbooksHint')}</FieldDescription>
            </div>
          </Field>
        </CardContent>
        <CardFooter className="flex flex-wrap gap-2">
          {FORMATS.map(([format, label]) => (
            <Button key={format} asChild variant="outline">
              <a
                href={`/api/config/export?format=${format}${runbooks ? '&runbooks=true' : ''}`}
                download
              >
                <Download data-icon="inline-start" />
                {t(label)}
              </a>
            </Button>
          ))}
        </CardFooter>
      </Card>
    </section>
  );
}
