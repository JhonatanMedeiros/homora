import type { RefObject } from 'react';
import { Link } from 'react-router';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';

/** Everyday questions and the view that answers each. */
const ANSWERS = [
  ['down', '/network/internet', 'network.tab.internet'],
  ['weak', '/network/wifi', 'network.tab.wifi'],
  ['who', '/network/devices', 'network.tab.devices'],
  ['left', '/network/events', 'network.tab.events'],
  ['path', '/network/topology', 'network.tab.topology'],
] as const;

export function GuideFinish({
  heading,
  onReview,
  onClose,
  closing,
}: {
  heading: RefObject<HTMLHeadingElement | null>;
  onReview: () => void;
  onClose: () => void;
  closing: boolean;
}) {
  return (
    <div className="flex flex-col gap-4 p-4 md:p-5">
      <div className="flex flex-col gap-1">
        <h3 ref={heading} tabIndex={-1} className="m-0 text-lg font-semibold outline-none">
          {t('netguide.finish.title')}
        </h3>
        <p className="m-0 text-sm text-muted-foreground">{t('netguide.finish.text')}</p>
      </div>
      <ul className="m-0 flex list-none flex-col divide-y p-0">
        {ANSWERS.map(([id, to, view]) => (
          <li key={id} className="flex flex-wrap items-center justify-between gap-x-4 py-1">
            <span className="min-w-0 text-sm">{t(`netguide.finish.${id}`)}</span>
            <Link
              to={to}
              className="flex min-h-11 items-center text-sm underline underline-offset-4"
            >
              {t(view)}
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="pointer-coarse:h-11" disabled={closing} onClick={onClose}>
          {t('netguide.finish.close')}
        </Button>
        <Button type="button" variant="ghost" className="pointer-coarse:h-11" onClick={onReview}>
          {t('netguide.finish.review')}
        </Button>
      </div>
    </div>
  );
}
