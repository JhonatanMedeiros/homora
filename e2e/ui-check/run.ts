// Renders Homora screens in every theme, width and language, saves a screenshot of each and lists
// what can be checked mechanically. The rest of the UI review (copy, keyboard, contrast as seen)
// is for whoever reads the screenshots. See docs/agent-refs/ui-review.md.
//
//   node e2e/ui-check/run.ts [--url http://localhost:5173] [route ...]
import { chromium, type Browser, type BrowserContextOptions, type Page } from '@playwright/test';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { collectFindings, MIN_TARGET, type Finding } from './page-findings.ts';

// Not a route: opens the backup settings and loads a sample file, so the review step is checked too.
const IMPORT_REVIEW = '/manage/settings/backup#import-review';
const SAMPLE_IMPORT = JSON.stringify({
  version: 1,
  groups: [
    { name: 'Sample', services: [{ name: 'Sample service', url: 'https://sample.example/' }] },
  ],
});
const DEFAULT_ROUTES = [
  '/',
  '/services',
  '/maintenance',
  '/manage/settings',
  '/manage/settings/visual',
  '/manage/settings/pages',
  '/account/see',
  '/manage/settings/backup',
  IMPORT_REVIEW,
  '/account',
];
const SIZES = [
  { device: 'phone', viewport: { width: 360, height: 780 }, touch: true },
  { device: 'desktop', viewport: { width: 1280, height: 800 }, touch: false },
];
const VARIANTS: ((typeof SIZES)[number] & { locale: string; colorScheme: 'light' | 'dark' })[] = [];
for (const locale of ['en-US', 'pt-BR'])
  for (const colorScheme of ['light', 'dark'] as const)
    for (const size of SIZES) VARIANTS.push(Object.assign({ locale, colorScheme }, size));
type Variant = (typeof VARIANTS)[number];
type Result = Variant & {
  route: string;
  screenshot: string;
  findings: Finding[];
  errors: string[];
};

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { url: { type: 'string', default: 'http://localhost:5173' }, out: { type: 'string' } },
});
const base = values.url.replace(/\/$/u, '');
const routes = positionals.length > 0 ? positionals : DEFAULT_ROUTES;
const out = values.out ?? join(import.meta.dirname, 'output');
// Kept between runs because Homora limits sign-in attempts. It holds a session cookie for the
// development server, so it is ignored by git and lives outside the report folder.
const sessionFile = join(
  import.meta.dirname,
  '.session',
  `${new URL(base).host.replaceAll(/[^a-z0-9]+/giu, '-')}.json`,
);

/**
 * Returns a signed-in session for every page: the saved one while it is valid, otherwise a new
 * sign-in. On a Homora without an account, which is what a fresh development database is, it
 * creates a synthetic one.
 */
async function session(browser: Browser): Promise<BrowserContextOptions['storageState']> {
  if (existsSync(sessionFile)) {
    const saved = await browser.newContext({ storageState: sessionFile });
    try {
      const status = await (await saved.request.get(`${base}/api/auth/status`)).json();
      if (status.authenticated) return sessionFile;
    } finally {
      await saved.close();
    }
  }
  const email = process.env.HOMORA_UI_CHECK_EMAIL ?? 'ui-check@homora.test';
  const password = process.env.HOMORA_UI_CHECK_PASSWORD ?? 'ui-check-password-123';
  const context = await browser.newContext();
  try {
    const headers = { origin: base };
    const status = await (await context.request.get(`${base}/api/auth/status`)).json();
    if (!status.configured) {
      // The first account is the administrator: claim only a server on this machine.
      if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname)) {
        throw new Error(`${base} has no account yet; create one there before checking it.`);
      }
      const created = await context.request.post(`${base}/api/auth/setup`, {
        headers,
        data: { name: 'UI check', email, password },
      });
      if (!created.ok())
        throw new Error(`Could not create the account (HTTP ${created.status()}).`);
      console.log(`Created the account ${email} on ${base}.`);
    }
    const signedIn = await context.request.post(`${base}/api/auth/sign-in/email`, {
      headers,
      data: { email, password, rememberMe: false },
    });
    if (signedIn.status() === 429) {
      const wait = signedIn.headers()['retry-after'];
      throw new Error(
        `Homora is limiting sign-in attempts; try again${wait ? ` in ${wait} s` : ' later'}.`,
      );
    }
    if (!signedIn.ok()) {
      throw new Error(
        `Could not sign in as ${email} (HTTP ${signedIn.status()}). Set HOMORA_UI_CHECK_EMAIL and HOMORA_UI_CHECK_PASSWORD.`,
      );
    }
    mkdirSync(join(sessionFile, '..'), { recursive: true });
    return await context.storageState({ path: sessionFile });
  } finally {
    await context.close();
  }
}

/**
 * Lets data arrive before measuring; a page still loading after that is measured as it is, which
 * the screenshot shows. Network idle never comes, because the page polls, and the clock keeps
 * changing text, so "settled" means no loading markers (busy regions, skeletons, spinners) and the
 * same number of elements in three samples.
 */
async function settled(page: Page) {
  try {
    await page.waitForFunction(
      () => {
        // The session gate (`.auth-loading`) or a spinner on a page that was only opened is a
        // load in progress, such as the session check while the development server rebuilds.
        const loading = document.querySelector(
          '[aria-busy="true"], [data-slot="skeleton"], .animate-spin, .auth-loading',
        );
        const count = document.querySelectorAll('main *').length;
        const state = window as unknown as { uiCheckCounts?: number[] };
        state.uiCheckCounts = [...(state.uiCheckCounts ?? []), count].slice(-3);
        return (
          !loading &&
          count > 0 &&
          state.uiCheckCounts.length === 3 &&
          state.uiCheckCounts.every((value) => value === count)
        );
      },
      null,
      { polling: 300, timeout: 10_000 },
    );
    return true;
  } catch {
    return false;
  }
}

async function check(
  browser: Browser,
  storageState: BrowserContextOptions['storageState'],
  route: string,
  variant: Variant,
) {
  const context = await browser.newContext({
    storageState,
    locale: variant.locale,
    colorScheme: variant.colorScheme,
    viewport: variant.viewport,
    hasTouch: variant.touch,
    isMobile: variant.touch,
    reducedMotion: 'reduce',
  });
  const errors: string[] = [];
  try {
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(`page error: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console: ${message.text()}`);
    });
    page.on('response', (response) => {
      if (response.status() >= 400)
        errors.push(`HTTP ${response.status()} ${new URL(response.url()).pathname}`);
    });
    await page.goto(`${base}${route.replace('#import-review', '')}`);
    await page.locator('main').first().waitFor();
    if (route === IMPORT_REVIEW) {
      await page
        .locator('input[type="file"]')
        .first()
        .setInputFiles({
          name: 'sample.json',
          mimeType: 'application/json',
          buffer: Buffer.from(SAMPLE_IMPORT),
        });
      await page.getByRole('button', { name: /^(Import|Importar)/u }).waitFor();
    }
    if (!(await settled(page))) errors.push('still loading after 10 s');
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const name = `${route.replaceAll(/[^a-z0-9]+/giu, '-').replaceAll(/^-|-$/gu, '') || 'home'}-${variant.locale}-${variant.colorScheme}-${variant.device}.png`;
    const screenshot = join(out, name);
    await page.screenshot({ path: screenshot, fullPage: true });
    const findings = await page.evaluate(collectFindings, {
      touch: variant.touch,
      minTarget: MIN_TARGET,
    });
    return { ...variant, route, screenshot, findings, errors } satisfies Result;
  } finally {
    await context.close();
  }
}

/**
 * Lists each problem once with the screens it appears on, because the header and other shared
 * parts would otherwise repeat on every screen. Screenshots follow, one per screen.
 */
function report(results: Result[]) {
  const screens = new Map<string, string[]>();
  for (const result of results) {
    const screen = relative(out, result.screenshot);
    const problems = [
      ...result.findings.map(
        (item) => `${item.kind}: ${item.element}${item.detail ? ` (${item.detail})` : ''}`,
      ),
      ...result.errors,
    ];
    for (const problem of problems) screens.set(problem, [...(screens.get(problem) ?? []), screen]);
  }
  const problems = [...screens].map(
    ([problem, where]) => `- ${problem}\n  - ${where.join('\n  - ')}`,
  );
  return [
    `# UI check of ${base}`,
    '',
    `${results.length} screens: ${routes.join(', ')} in ${VARIANTS.length} variants.`,
    '',
    '## Found mechanically',
    '',
    ...(problems.length > 0 ? problems : ['Nothing.']),
    '',
    '## Screenshots to review',
    '',
    ...results.map((result) => `- ${relative(out, result.screenshot)}`),
    '',
  ].join('\n');
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
try {
  const storageState = await session(browser);
  const results: Result[] = [];
  for (const route of routes) {
    // One route at a time keeps eight browser contexts open, not one per route and variant.
    // oxlint-disable-next-line no-await-in-loop
    const batch = await Promise.all(
      VARIANTS.map((variant) => check(browser, storageState, route, variant)),
    );
    results.push(...batch);
  }
  writeFileSync(join(out, 'report.md'), report(results));
  writeFileSync(join(out, 'report.json'), JSON.stringify(results, null, 2));
  const flagged = results.filter(
    (result) => result.findings.length > 0 || result.errors.length > 0,
  );
  console.log(
    `${results.length} screenshots, ${flagged.length} with findings. Report: ${relative(process.cwd(), join(out, 'report.md'))}`,
  );
  process.exitCode = flagged.length > 0 ? 1 : 0;
} finally {
  await browser.close();
}
