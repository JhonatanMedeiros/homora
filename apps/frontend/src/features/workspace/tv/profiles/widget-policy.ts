import type { PageWidget } from '@homora/contracts';
import { looksLikeAddress } from '../addresses';
import { allows, matches, namesShown } from './privacy';
import type { DetailId, TvPrivacy } from './profile';

/**
 * How a page widget may appear on a presentation:
 * - `shown`: its own view.
 * - `reading`: the weather's figures alone, drawn by TV Mode, because the widget always names the place.
 * - `covered`: what it says about health is drawn by TV Mode from the filtered figures; its own
 *   view reads everything and knows nothing about exclusions.
 * - `hidden`: left out.
 */
export type WidgetAccess = 'shown' | 'reading' | 'covered' | 'hidden';

// Kinds are looked up, never compared one by one: widget host code stays blind to particular types.
const SAFE = new Set(['clock', 'calendar']);
/** What someone is counting down to is a name. */
const NAMING = new Set(['countdown']);
const PLACED = new Set(['weather']);
const COVERED = new Set([
  'homelab-summary',
  'recent-incidents',
  'current-problems',
  'availability',
  'latency-history',
  'maintenance-schedule',
]);
/** Kinds that show one classified detail. */
const DETAIL: Record<string, DetailId> = {
  note: 'notes',
  'quick-links': 'addresses',
  'certificate-expiry': 'addresses',
  'domain-expiry': 'addresses',
  'public-ip': 'publicIp',
};
/** The connectivity references ignore the profile's service exclusions, so they never present. */
const NEVER = new Set(['summary-proposals', 'summary-capacity', 'network-connectivity']);

/** Why a widget is hidden, for the setup to explain. */
export type WidgetExclusion = DetailId | 'discreet' | 'unknown' | 'never';

export function widgetAccess(
  widget: PageWidget,
  privacy: TvPrivacy,
): { access: WidgetAccess; needs?: WidgetExclusion } {
  const { type } = widget;
  const hidden = (needs: WidgetExclusion) => ({ access: 'hidden' as const, needs });
  if (NEVER.has(type)) return hidden('never');
  if (widget.connectionId === null) {
    if (type.startsWith('summary-') || COVERED.has(type)) return { access: 'covered' };
    if (SAFE.has(type)) return { access: 'shown' };
    if (NAMING.has(type))
      return privacy.mode === 'discreet' ? hidden('discreet') : { access: 'shown' };
    if (PLACED.has(type)) return { access: 'reading' };
    const detail = DETAIL[type];
    if (detail) return allows(privacy, detail) ? { access: 'shown' } : hidden(detail);
  }
  // Feeds, containers, integrations and anything this version does not know: one by one.
  if (!allows(privacy, 'integrations')) return hidden('integrations');
  return privacy.widgets.some((ref) => matches(ref, widget.id, widget.name))
    ? { access: 'shown' }
    : hidden('unknown');
}

/** The widget's own title when it says nothing the profile hides, or else null. */
export function widgetTitle(widget: PageWidget, privacy: TvPrivacy): string | null {
  const name = widget.name.trim();
  if (!name || !namesShown(privacy)) return null;
  return looksLikeAddress(name) && !allows(privacy, 'addresses') ? null : name;
}
