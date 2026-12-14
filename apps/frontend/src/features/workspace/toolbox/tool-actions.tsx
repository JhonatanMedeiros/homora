import { useState } from 'react';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { copyToolResult, downloadToolResult } from './transfer-result';

/** Copies the text of the current result and records that this revision left the page. */
export function ToolCopyButton({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          void copyToolResult(text).then((ok) => setState(ok ? 'copied' : 'failed'));
        }}
      >
        {state === 'copied' ? t('tools.copied') : t('tools.copy')}
      </Button>
      {state === 'failed' ? <p role="alert">{t('tools.copyFailed')}</p> : null}
    </div>
  );
}

/** Starts a download of the current result. Starting it is what clears the leave warning. */
export function ToolDownloadButton({
  filename,
  content,
  type,
  label,
}: {
  filename: string;
  content: string | Uint8Array;
  type: string;
  label?: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        variant="outline"
        onClick={() => setFailed(!downloadToolResult(filename, content, type))}
      >
        {label ?? t('tools.download')}
      </Button>
      {failed ? <p role="alert">{t('tools.downloadFailed')}</p> : null}
    </div>
  );
}
