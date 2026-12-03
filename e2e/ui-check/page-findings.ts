/* oxlint-disable max-lines-per-function, unicorn/consistent-function-scoping -- collectFindings is
   serialized into the page, so its helpers must live inside it. */
/** What the UI check reports about one rendered page. Runs inside the browser. */
export type Finding = {
  kind: 'overflow' | 'small-target' | 'unnamed-control' | 'image-without-alt';
  element: string;
  detail?: string;
};

/** WCAG 2.5.5 and the project's UI review ask for 44 px touch targets. */
export const MIN_TARGET = 44;

/**
 * Collects the findings of the current page. It is serialized into the page, so it must not use
 * anything from the enclosing module.
 */
export function collectFindings({ touch, minTarget }: { touch: boolean; minTarget: number }) {
  const findings: Finding[] = [];
  const viewport = document.documentElement.clientWidth;

  const visible = (element: Element) => {
    if (element.closest('[aria-hidden="true"], [inert], [hidden]')) return false;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 1 || rect.height <= 1) return false;
    const style = getComputedStyle(element);
    // Visually hidden helpers, such as a skip link before it takes focus, are clipped away.
    if (style.clip === 'rect(0px, 0px, 0px, 0px)' || style.clipPath === 'inset(50%)') return false;
    return style.visibility !== 'hidden' && style.display !== 'none' && style.opacity !== '0';
  };
  const describe = (element: Element) => {
    const role = element.getAttribute('role') ?? element.tagName.toLowerCase();
    const name = accessibleName(element) || (element.textContent ?? '').trim();
    const where = element.closest('main, nav, header, aside, footer, [role="dialog"]');
    const region = where
      ? ` in ${where.getAttribute('aria-label') ?? where.tagName.toLowerCase()}`
      : '';
    return `${role}${name ? ` "${name.replaceAll(/\s+/gu, ' ').slice(0, 60)}"` : ''}${region}`;
  };
  function accessibleName(element: Element): string {
    const labelledBy = element.getAttribute('aria-labelledby');
    if (labelledBy) {
      return labelledBy
        .split(/\s+/u)
        .map((id) => document.querySelector(`#${CSS.escape(id)}`)?.textContent?.trim() ?? '')
        .join(' ')
        .trim();
    }
    const label = element.getAttribute('aria-label') ?? element.getAttribute('title');
    if (label?.trim()) return label.trim();
    if (element instanceof HTMLInputElement && element.type === 'submit') return element.value;
    const labels =
      'labels' in element ? (element.labels as NodeListOf<HTMLLabelElement> | null) : null;
    const fromLabel = [...(labels ?? [])].map((item) => item.textContent?.trim()).join(' ');
    if (fromLabel.trim()) return fromLabel.trim();
    const text = (element.textContent ?? '').trim();
    if (text) return text;
    const image = element.querySelector('img[alt], svg title');
    return (image?.getAttribute('alt') ?? image?.textContent ?? '').trim();
  }

  const scroller = document.scrollingElement ?? document.documentElement;
  if (scroller.scrollWidth > viewport + 1) {
    const wide = [...document.body.querySelectorAll('*')].filter(
      (element) => visible(element) && element.getBoundingClientRect().right > viewport + 1,
    );
    // The cause is where the overflow starts: an element whose parent still fits. Its children
    // only inherit the width.
    const causes = wide
      .filter((element) => !wide.includes(element.parentElement as Element))
      .slice(0, 5);
    for (const element of causes) {
      findings.push({
        kind: 'overflow',
        element: describe(element),
        detail: `ends at ${Math.round(element.getBoundingClientRect().right)} px of ${viewport}`,
      });
    }
    if (causes.length === 0) {
      findings.push({
        kind: 'overflow',
        element: 'page',
        detail: `${scroller.scrollWidth} px wide`,
      });
    }
  }

  const controls = document.querySelectorAll(
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="checkbox"], [role="switch"], [role="radio"], [role="tab"], [role="menuitem"], [role="combobox"], [role="option"]',
  );
  for (const element of controls) {
    if (!visible(element)) continue;
    if (!accessibleName(element))
      findings.push({ kind: 'unnamed-control', element: describe(element) });
    if (!touch) continue;
    // A stretched link (`after:absolute after:inset-0`) is as large as its positioned ancestor.
    const after = getComputedStyle(element, '::after');
    const stretched =
      after.position === 'absolute' && after.content !== 'none' && element instanceof HTMLElement;
    // A link inside a sentence is exempt from target size (WCAG 2.5.8).
    const inline = element.tagName === 'A' && getComputedStyle(element).display === 'inline';
    if (inline && !stretched) continue;
    // A checkbox or radio inside its label takes the label's size.
    if (element.closest('label') && element !== element.closest('label')) continue;
    const rect = (stretched ? (element.offsetParent ?? element) : element).getBoundingClientRect();
    if (rect.width < minTarget || rect.height < minTarget) {
      findings.push({
        kind: 'small-target',
        element: describe(element),
        detail: `${Math.round(rect.width)}×${Math.round(rect.height)} px`,
      });
    }
  }

  for (const image of document.querySelectorAll('img:not([alt])')) {
    if (visible(image)) findings.push({ kind: 'image-without-alt', element: describe(image) });
  }
  return findings;
}
