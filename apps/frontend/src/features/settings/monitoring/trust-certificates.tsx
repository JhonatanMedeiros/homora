import type { MonitoringTrust as Trust } from '@homora/contracts';
import { t, dates } from '@/i18n/index';

function listedCertificates(certificates: Trust['certificates']) {
  const seen = new Map<string, number>();
  return certificates.map((certificate) => {
    const base = `${certificate.subject}\n${certificate.validFrom}\n${certificate.validTo}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return { certificate, key: count === 1 ? base : `${base}#${count}` };
  });
}

/** The authorities in the bundle, with when each is valid. */
export function TrustCertificates({ certificates }: { certificates: Trust['certificates'] }) {
  return (
    <>
      {listedCertificates(certificates).map(({ certificate, key }) => (
        <div key={key} className="text-sm">
          <p className="break-all">{certificate.subject}</p>
          <p className="text-muted-foreground">
            {t('settings.trust.validity', {
              from: dates().format(certificate.validFrom, { dateStyle: 'short' }),
              to: dates().format(certificate.validTo, { dateStyle: 'short' }),
            })}
          </p>
        </div>
      ))}
    </>
  );
}
