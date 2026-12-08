import { Download } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Card, CardDescription, CardFooter, CardHeader } from '@homora/ui/card';
import { SectionTitle } from '@/components/section-title';
import { t } from '@/i18n';

/** The downloads of the whole configuration, as YAML or JSON. */
export function ConfigExportCard() {
  return (
    <section aria-labelledby="export-title">
      <Card>
        <CardHeader>
          <SectionTitle id="export-title">{t('transfer.exportTitle')}</SectionTitle>
          <CardDescription>{t('transfer.exportHint')}</CardDescription>
        </CardHeader>
        <CardFooter className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <a href="/api/config/export?format=yaml" download>
              <Download data-icon="inline-start" />
              {t('transfer.downloadYaml')}
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href="/api/config/export?format=json" download>
              <Download data-icon="inline-start" />
              {t('transfer.downloadJson')}
            </a>
          </Button>
        </CardFooter>
      </Card>
    </section>
  );
}
