import { useEffect, useState } from 'react';
import { QrCode } from '@/components/qr-code';
import { qrPng, qrSvg } from '@/components/qr-picture';
import { t } from '@/i18n';
import { ToolCopyButton, ToolDownloadButton } from '../tool-actions';

/** The code and its local files. A new destination remounts this, so the previous image is gone. */
export function QrFiles({ destination, revision }: { destination: string; revision: number }) {
  const svg = qrSvg(destination);
  const [png, setPng] = useState<Uint8Array | null | 'failed'>(null);
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const next = await qrPng(destination);
        if (active) setPng(next ?? 'failed');
      } catch {
        if (active) setPng('failed');
      }
    })();
    return () => {
      active = false;
    };
  }, [destination]);
  if (!svg) return <p role="alert">{t('tools.qr.error.capacity')}</p>;
  return (
    <div className="flex flex-col gap-3">
      <QrCode value={destination} label={t('tools.qr.image')} />
      <div className="flex flex-wrap gap-2">
        <ToolCopyButton text={destination} key={revision} />
        <ToolDownloadButton
          filename={t('tools.qr.svgName')}
          content={svg}
          type="image/svg+xml"
          label={t('tools.qr.downloadSvg')}
        />
        {png instanceof Uint8Array ? (
          <ToolDownloadButton
            filename={t('tools.qr.pngName')}
            content={png}
            type="image/png"
            label={t('tools.qr.downloadPng')}
          />
        ) : null}
        {png === 'failed' ? <p role="alert">{t('tools.qr.error.capacity')}</p> : null}
        {png === null ? <p>{t('tools.working')}</p> : null}
      </div>
    </div>
  );
}
