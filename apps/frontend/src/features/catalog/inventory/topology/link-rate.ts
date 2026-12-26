/** The traffic drawn on a link and written on the node whose counters it is. */
import type { Topology } from '@homora/contracts';
import { t } from '@/i18n';
import { formatMbps, formatMeasured } from '@/lib/data-units';

export type LinkRate = {
  /** The node whose counters these are; received and sent read from its side. */
  node: string;
  downloadBps: number;
  /** Null when the source measures only what arrives. */
  uploadBps: number | null;
  /** The span the figures average: client counters come in blocks, the interface by the minute. */
  minutes: 1 | 5;
  source: string;
};

export function ratesByLink(data: Topology): Map<string, LinkRate> {
  return new Map(
    data.links.flatMap((link) =>
      link.traffic
        ? [
            [
              String(link.id),
              {
                node: link.traffic.node,
                downloadBps: link.traffic.downloadBps,
                uploadBps: link.traffic.uploadBps,
                minutes: 5,
                source: link.traffic.source.name,
              },
            ] as const,
          ]
        : [],
    ),
  );
}

export function rateText({ downloadBps, uploadBps, minutes }: LinkRate) {
  return t(minutes === 1 ? 'topo.rate.one' : 'topo.rate.five', {
    down: formatMbps(downloadBps),
    up: uploadBps === null ? t('netdev.notMeasured') : formatMbps(uploadBps),
  });
}

/** For the width of a box of the drawing: one decimal. */
const short = (bps: number | null) => (bps === null ? '–' : formatMeasured(bps / 1_000_000, 1));

export const shortRate = ({ downloadBps, uploadBps }: LinkRate) =>
  `↓${short(downloadBps)} ↑${short(uploadBps)} Mbps`;

/** Grows with the root of the rate, so that a few Mbps still show beside hundreds. */
export const bandWidth = (bps: number) => Math.min(9, 1.5 + Math.sqrt(bps / 1_000_000) * 0.75);
