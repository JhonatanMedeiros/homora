import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@homora/ui/card';
import { SectionTitle } from '@/components/section-title';
import { t } from '@/i18n';
import { ConfigExportCard } from './config-export-card';
import { ImportKeepPrivate, ImportPageTarget, ImportSourceFields } from './import-fields';
import { ImportPreview } from './import-preview';
import { ImportRunbooks } from './import-runbooks';
import { useConfigTransfer } from './use-config-transfer';

/** Export and import of groups and cards, with mandatory preview before saving. */
export function ConfigTransfer({ onImported }: { onImported: () => void | Promise<void> }) {
  const transfer = useConfigTransfer(onImported);
  const { preview, keepPrivate, setKeepPrivate, message, busy, file, source, target, setTarget } =
    transfer;
  const { pages, hasChanges, reset, clearFile, choose, changeSource, apply } = transfer;
  const { additions, copyRunbooks, setCopyRunbooks } = transfer;
  return (
    <div className="flex flex-col gap-6">
      <ConfigExportCard />
      <section aria-labelledby="import-title">
        <Card>
          <CardHeader>
            <SectionTitle id="import-title">{t('transfer.importTitle')}</SectionTitle>
            <CardDescription>{t('transfer.importHint')}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <ImportSourceFields
              source={source}
              file={file}
              busy={busy}
              onSource={changeSource}
              onFile={(selected) => void choose(selected)}
              onClearFile={clearFile}
            />
            {preview && <ImportPreview plan={preview.plan} />}
            {preview?.plan.runbooks && (
              <ImportRunbooks
                runbooks={preview.plan.runbooks}
                copy={copyRunbooks}
                onCopy={setCopyRunbooks}
              />
            )}
            {preview && pages.length > 1 && (
              <ImportPageTarget pages={pages} target={target} busy={busy} onTarget={setTarget} />
            )}
            {preview && source === 'homora' && (
              <ImportKeepPrivate keep={keepPrivate} onChange={setKeepPrivate} />
            )}
            <div role="status" className="empty:hidden">
              {message && (
                <Alert>
                  <AlertDescription className="text-foreground">{message}</AlertDescription>
                </Alert>
              )}
            </div>
          </CardContent>
          {preview && (
            <CardFooter className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" disabled={busy} onClick={reset}>
                {t('transfer.cancel')}
              </Button>
              <Button type="button" disabled={busy || !hasChanges} onClick={() => void apply()}>
                {hasChanges
                  ? `${t('transfer.apply')} (${additions})`
                  : t('transfer.nothingToImport')}
              </Button>
            </CardFooter>
          )}
        </Card>
      </section>
    </div>
  );
}
