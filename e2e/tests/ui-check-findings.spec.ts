import { expect, test } from '@playwright/test';
import { collectFindings, MIN_TARGET } from '../ui-check/page-findings.ts';

// These run on static markup, so they need no Homora container.
const findings = async (page: import('@playwright/test').Page, html: string, touch = true) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.setContent(`<!doctype html><body style="margin:0">${html}</body>`);
  return page.evaluate(collectFindings, { touch, minTarget: MIN_TARGET });
};

test('reports the element that makes the page scroll sideways', async ({ page }) => {
  const result = await findings(
    page,
    '<main><div style="width:200px">fits</div><table aria-label="Wide" style="width:500px"><tr><td>x</td></tr></table></main>',
  );
  expect(result).toEqual([
    expect.objectContaining({ kind: 'overflow', element: expect.stringContaining('table') }),
  ]);
});

test('reports small touch targets, but not inline links, labelled checkboxes or hidden helpers', async ({
  page,
}) => {
  const result = await findings(
    page,
    `<main>
      <button style="width:30px;height:30px">Close</button>
      <button style="width:48px;height:48px">Open</button>
      <p>Read the <a href="/guide">guide</a> first.</p>
      <label style="display:block;height:48px"><input type="checkbox"> Remember me</label>
      <a href="#content" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);padding:8px">Skip</a>
    </main>`,
  );
  expect(result).toEqual([
    { kind: 'small-target', element: 'button "Close" in main', detail: '30×30 px' },
  ]);
});

test('measures a stretched link by the card it covers', async ({ page }) => {
  const result = await findings(
    page,
    `<style>.stretch::after { content: ''; position: absolute; inset: 0; }</style>
    <main>
      <article style="position:relative;width:300px;height:80px"><a class="stretch" href="/a">Card</a></article>
      <article style="position:relative;width:300px;height:20px"><a class="stretch" href="/b">Thin</a></article>
    </main>`,
  );
  expect(result).toEqual([
    expect.objectContaining({ kind: 'small-target', element: 'a "Thin" in main' }),
  ]);
});

test('does not measure targets on a desktop layout', async ({ page }) => {
  const result = await findings(page, '<button style="width:20px;height:20px">x</button>', false);
  expect(result).toEqual([]);
});

test('reports controls without an accessible name and images without alt text', async ({
  page,
}) => {
  const result = await findings(
    page,
    `<main>
      <button style="width:48px;height:48px"><svg width="16" height="16"></svg></button>
      <button style="width:48px;height:48px" aria-label="Search"><svg width="16" height="16"></svg></button>
      <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="40" height="40">
      <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="40" height="40" alt="">
    </main>`,
  );
  expect(result.map(({ kind }) => kind)).toEqual(['unnamed-control', 'image-without-alt']);
});
