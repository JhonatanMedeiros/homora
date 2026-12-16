import { lazy, Suspense } from 'react';
import type { Service } from '@homora/shared';
import { SectionSkeleton } from '@/components/skeletons';
import { t } from '@/i18n';

const CidrTool = lazy(() => import('./cidr/index'));
const StorageTool = lazy(() => import('./storage/index'));
const CronTool = lazy(() => import('./cron/index'));
const TimestampTool = lazy(() => import('./timestamp/index'));
const JsonTool = lazy(() => import('./json/index'));
const YamlTool = lazy(() => import('./yaml/index'));
const RegexTool = lazy(() => import('./regex/index'));
const ComposeTool = lazy(() => import('./compose/index'));
const QrTool = lazy(() => import('./qr/index'));

/**
 * One static branch per tool. A component chosen from a map during render is rejected by the
 * compiler lint, and each branch still loads its module only when the route opens.
 */
export function ToolSlot({ slug, services }: { slug: string; services: readonly Service[] }) {
  const fallback = <SectionSkeleton label={t('common.loading')} />;
  if (slug === 'cidr') {
    return (
      <Suspense fallback={fallback}>
        <CidrTool services={services} />
      </Suspense>
    );
  }
  if (slug === 'storage') {
    return (
      <Suspense fallback={fallback}>
        <StorageTool services={services} />
      </Suspense>
    );
  }
  if (slug === 'cron') {
    return (
      <Suspense fallback={fallback}>
        <CronTool services={services} />
      </Suspense>
    );
  }
  if (slug === 'timestamp') {
    return (
      <Suspense fallback={fallback}>
        <TimestampTool services={services} />
      </Suspense>
    );
  }
  if (slug === 'json') {
    return (
      <Suspense fallback={fallback}>
        <JsonTool services={services} />
      </Suspense>
    );
  }
  if (slug === 'yaml') {
    return (
      <Suspense fallback={fallback}>
        <YamlTool services={services} />
      </Suspense>
    );
  }
  if (slug === 'regex') {
    return (
      <Suspense fallback={fallback}>
        <RegexTool services={services} />
      </Suspense>
    );
  }
  if (slug === 'compose') {
    return (
      <Suspense fallback={fallback}>
        <ComposeTool services={services} />
      </Suspense>
    );
  }
  if (slug === 'qr') {
    return (
      <Suspense fallback={fallback}>
        <QrTool services={services} />
      </Suspense>
    );
  }
  return null;
}
