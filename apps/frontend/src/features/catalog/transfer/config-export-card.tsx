import { Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@homora/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@homora/ui/card';
import { configTransfer } from '@homora/contracts';
import { CircleAlert } from 'lucide-react';
import { useApiQuery } from '@/lib/server-state';
import { CheckboxLabel } from '@/components/checkbox-label';
import { SectionTitle } from '@/components/section-title';
import { t } from '@/i18n';
import { ExportInventory } from './export-inventory';

const FORMATS = [
  ['yaml', 'transfer.downloadYaml'],
  ['json', 'transfer.downloadJson'],
] as const;

/** The downloads of the whole configuration, as YAML or JSON, with runbooks only when asked. */
export function ConfigExportCard() {
  const [runbooks, setRunbooks] = useState(false);
  const [inventory, setInventory] = useState(false);
  const options = {
    runbooks: runbooks ? 'true' : undefined,
    inventory: inventory ? 'true' : undefined,
  };
  // The same file the buttons download, measured first so the warning comes before the download.
  const yamlSize = useApiQuery(configTransfer.exportSize, {
    query: { format: 'yaml', ...options },
  });
  const jsonSize = useApiQuery(configTransfer.exportSize, {
    query: { format: 'json', ...options },
  });
  const tooLarge = yamlSize.data?.reimportable === false || jsonSize.data?.reimportable === false;
  const extras = `${runbooks ? '&runbooks=true' : ''}${inventory ? '&inventory=true' : ''}`;
  return (
    <section aria-labelledby="export-title">
      <Card>
        <CardHeader>
          <SectionTitle id="export-title">{t('transfer.exportTitle')}</SectionTitle>
          <CardDescription>{t('transfer.exportHint')}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-col items-start">
            <CheckboxLabel id="export-runbooks" checked={runbooks} onChange={setRunbooks}>
              {t('transfer.includeRunbooks')}
            </CheckboxLabel>
            <p className="pl-6 text-sm text-muted-foreground">
              {t('transfer.includeRunbooksHint')}
            </p>
          </div>
          <ExportInventory checked={inventory} onChange={setInventory} />
          {tooLarge && (
            <p role="status" className="flex items-start gap-2 text-sm text-warning-text">
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {t('transfer.exportTooLarge')}
            </p>
          )}
        </CardContent>
        <CardFooter className="flex flex-wrap gap-2">
          {FORMATS.map(([format, label]) => (
            <Button key={format} asChild variant="outline">
              <a href={`/api/config/export?format=${format}${extras}`} download>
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
