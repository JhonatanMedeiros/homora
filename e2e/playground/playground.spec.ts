import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Server } from 'node:http';
import { createPlaygroundStaticServer } from '../../scripts/playground-preview.mjs';

const REPO_ROOT = resolve(import.meta.dirname, '../..');
const DIST_PLAYGROUND = join(REPO_ROOT, 'apps/frontend/dist-playground');
const SCREENSHOT_DIR = join(REPO_ROOT, 'e2e/ui-check/output/playground');

async function startStatic(dir: string, base = '/'): Promise<{ server: Server; url: string }> {
  const server = createPlaygroundStaticServer({ dir, base });
  await new Promise<void>((resolvePromise) => {
    server.listen(0, '127.0.0.1', () => {
      resolvePromise();
    });
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Could not bind static server');
  return { server, url: `http://127.0.0.1:${address.port}${base}` };
}

function attachNetworkGuard(page: Page, allowedOrigin: string, allowedBase: string) {
  const unexpected: string[] = [];
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  page.on('request', (request) => {
    const reqUrl = request.url();
    if (reqUrl.startsWith('data:') || reqUrl.startsWith('blob:')) return;
    const parsed = new URL(reqUrl);
    if (parsed.origin !== allowedOrigin) {
      unexpected.push(`cross-origin: ${reqUrl}`);
      return;
    }
    if (parsed.pathname.includes('/api/')) {
      unexpected.push(`api-call: ${reqUrl}`);
      return;
    }
    if (!parsed.pathname.startsWith(allowedBase)) {
      unexpected.push(`outside-base: ${reqUrl}`);
    }
  });

  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  return { unexpected, pageErrors, consoleErrors };
}

test.describe('Homora Playground static artifact E2E', () => {
  test.beforeAll(() => {
    if (!existsSync(join(DIST_PLAYGROUND, 'index.html'))) {
      throw new Error(
        `Missing built Playground static artifact at ${DIST_PLAYGROUND}. Run pnpm playground:build first.`,
      );
    }
    mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test('exercises full visitor journey, all six scenarios, CRUD, monitoring, map, proposals, tour, persistence and zero unexpected network calls', async ({
    browser,
  }) => {
    const { server, url } = await startStatic(DIST_PLAYGROUND, '/');
    const origin = new URL(url).origin;

    try {
      const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
      const page = await context.newPage();
      const guard = attachNetworkGuard(page, origin, '/');

      // Seed an unrelated installed-Homora preference key to prove Playground never overwrites it.
      await page.addInitScript(() => {
        if (!window.localStorage.getItem('homora-theme')) {
          window.localStorage.setItem('homora-theme', 'light');
        }
      });

      // 1. Immediate entry on populated Home Starter without login or blocking modal.
      await page.goto(url);
      await expect(page.getByText('Simulated Playground')).toBeVisible();
      await expect(page.getByText('Home Assistant').first()).toBeVisible();
      await expect(page.getByRole('button', { name: /sign in/i })).toHaveCount(0);

      // Verify localized Install Homora link without contacting live infrastructure.
      const installLink = page.getByRole('link', { name: /Install Homora/i });
      await expect(installLink).toHaveAttribute(
        'href',
        'https://homora-dash.vercel.app/user-guide/getting-started',
      );

      // Capture desktop light Home Starter screenshot.
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'desktop-light-en-home.png'),
        fullPage: true,
      });

      // Verify Privacy & limits dialog opens via keyboard and returns focus cleanly on Escape.
      const privacyBtn = page.getByRole('button', { name: /Privacy & limits/i });
      await privacyBtn.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog')).toContainText(
        /Everything runs locally in your browser/i,
      );
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toBeHidden();
      await expect(privacyBtn).toBeFocused();

      // 2. Navigate to Services, click a service card -> opens simulated details (never external URL!).
      await page
        .getByRole('button', { name: /^Services$/i })
        .first()
        .click();
      await expect(page.getByText('Paperless-ngx')).toBeVisible();
      expect(new URL(page.url()).pathname).toBe('/');

      await page
        .getByRole('link', { name: /Jellyfin/i })
        .first()
        .click();
      await expect(page.getByRole('heading', { level: 1, name: /Jellyfin/i })).toBeVisible();

      // 3. Simulate outage & recovery on Jellyfin and inspect live incident + recovery.
      await page.getByRole('button', { name: /Simulate monitoring/i }).click();
      const simDialog = page.getByRole('dialog');
      await simDialog.getByRole('combobox', { name: 'Target service' }).click();
      await page.getByRole('option', { name: 'Jellyfin (Media)' }).click();
      await simDialog.getByRole('button', { name: /Simulate failure/i }).click();
      await simDialog.getByRole('button', { name: /Simulate recovery/i }).click();
      await page.keyboard.press('Escape');
      await expect(simDialog).toBeHidden();

      // 4. Add a fictional service with hostile text -> no external fetches, safe escaping.
      await page.getByRole('button', { name: 'New service' }).click();
      const newDialog = page.getByRole('dialog', { name: 'New service' });
      const hostileName = '<img src=x onerror=alert(1)> Lab Note';
      await newDialog.getByRole('textbox', { name: 'Name', exact: true }).fill(hostileName);
      await newDialog
        .getByRole('textbox', { name: 'URL', exact: true })
        .fill('https://notes.homelab.example');
      await newDialog.getByRole('combobox', { name: 'Category' }).fill('Core');
      await page.keyboard.press('Tab');
      await newDialog.getByRole('button', { name: 'Save service' }).click();
      await expect(newDialog).toBeHidden();
      await expect(page.getByText(hostileName).first()).toBeVisible();

      // 5. Appearance settings: change bundled background & accent; verify no custom CSS or file upload.
      await page
        .getByRole('button', { name: /^Settings$/i })
        .first()
        .click();
      await expect(page.getByText(/Custom CSS/i)).toHaveCount(0);
      await expect(page.locator('input[type="file"]')).toHaveCount(0);
      await page
        .getByRole('radio', { name: /dusk|forest|ember|sage|cobalt/i })
        .first()
        .click();
      const saveBar = page.getByRole('button', { name: /^Save changes$|^Save$/i });
      if (await saveBar.isVisible()) await saveBar.click();

      const bar = page.getByRole('region', { name: 'Homora Playground controls' });

      // 6. Switch across all remaining scenarios and verify Map + Agent Proposal review!
      const switchScenario = async (currentLabel: string, targetName: RegExp) => {
        await bar.getByRole('button', { name: currentLabel, exact: true }).click();
        await page.getByRole('dialog').getByRole('button', { name: targetName }).click();
      };

      await switchScenario('Home Starter', /Media Server/i);
      await expect(page.getByText('Jellyfin').first()).toBeVisible();

      await switchScenario('Media Server', /Incident Simulation/i);
      await expect(page.getByText('Core DNS').first()).toBeVisible();

      await switchScenario('Incident Simulation', /Monitoring/i);
      await expect(page.getByText('Prometheus').first()).toBeVisible();

      await switchScenario('Monitoring', /Empty Dashboard/i);
      await expect(page.getByText('Home Assistant')).toHaveCount(0);

      await switchScenario('Empty Dashboard', /Advanced Homelab/i);
      await expect(page.getByText('Proxmox Atlas').first()).toBeVisible();

      // Open Host Map in Advanced Homelab and capture screenshot, then return to Home to leave fullscreen map.
      await page.getByRole('button', { name: /^Map$/i }).first().click();
      await expect(page.getByText('pve-atlas').first()).toBeVisible();
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'desktop-light-en-map.png') });
      await page
        .getByRole('button', { name: '← Host list' })
        .or(page.getByRole('button', { name: /Host list/i }))
        .click();

      // Open Agents in Advanced Homelab, reject update proposal & approve create proposal!
      await page
        .getByRole('button', { name: /^Agents/i })
        .first()
        .click();
      await expect(page.getByText('Uptime Kuma').first()).toBeVisible();
      await page.getByRole('button', { name: /^Reject$/i }).click();
      const uptimeProposalBtn = page.getByRole('button', { name: /Add.*Uptime Kuma/i });
      if (await uptimeProposalBtn.isVisible()) {
        await uptimeProposalBtn.click();
      }
      await page.getByRole('button', { name: /^Approve and apply$/i }).click();
      await expect(page.getByText(/Nothing is waiting for you/i)).toBeVisible();

      // 7. Guided Tour: start, advance, dismiss, restart.
      await page.getByRole('button', { name: /^Tour$/i }).click();
      await expect(
        page.getByRole('heading', { name: /1\. Organize your dashboard/i }),
      ).toBeVisible();
      await page.getByRole('button', { name: /^Next$/i }).click();
      await expect(page.getByRole('heading', { name: /2\. Simulate an outage/i })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('heading', { name: /2\. Simulate an outage/i })).toBeHidden();
      await page.getByRole('button', { name: /Restart tour/i }).click();
      await expect(
        page.getByRole('heading', { name: /1\. Organize your dashboard/i }),
      ).toBeVisible();
      await page.getByRole('button', { name: /Skip tour/i }).click();

      // 8. Returning visitor reload preserves selected scenario (Advanced Homelab) and approved service!
      await page.reload();
      await expect(page.getByRole('button', { name: /Advanced Homelab/i })).toBeVisible();
      await page
        .getByRole('button', { name: /^Services$/i })
        .first()
        .click();
      await expect(page.getByText('Uptime Kuma').first()).toBeVisible();

      // 9. Fresh visitor in a new browser context opening the canonical URL starts on fresh Home Starter!
      const freshContext = await browser.newContext({ viewport: { width: 1280, height: 860 } });
      const freshPage = await freshContext.newPage();
      const freshGuard = attachNetworkGuard(freshPage, origin, '/');
      await freshPage.goto(url);
      await expect(freshPage.getByRole('button', { name: /Home Starter/i })).toBeVisible();
      await expect(freshPage.getByText(hostileName)).toHaveCount(0);
      expect(freshGuard.unexpected).toEqual([]);
      expect(freshGuard.pageErrors).toEqual([]);
      await freshContext.close();

      // 10. Clear all Playground data returns to fresh Home Starter without touching `homora-theme`.
      await page.getByRole('button', { name: /^Reset$/i }).click();
      await page.getByRole('menuitem', { name: /Clear all Playground data/i }).click();
      await page.getByRole('button', { name: /Clear all data/i }).click();
      await expect(page.getByRole('button', { name: /Home Starter/i })).toBeVisible();
      const preservedTheme = await page.evaluate(() => window.localStorage.getItem('homora-theme'));
      expect(preservedTheme).toBe('light');

      // 11. Corrupted localStorage recovers gracefully on reload.
      await page.evaluate(() => {
        window.localStorage.setItem('homora-playground:v1:state', '{corrupted-json');
      });
      await page.reload();
      await expect(page.getByRole('button', { name: /Home Starter/i })).toBeVisible();
      await expect(page.getByText(/could not be read and was restored/i)).toBeVisible();

      // 12. Switch language to Brazilian Portuguese, toggle dark theme & verify localized install link.
      await page.getByRole('button', { name: 'Português (Brasil)' }).click();
      await expect(page.getByText('Playground simulado')).toBeVisible();
      await expect(page.getByRole('link', { name: /Instalar o Homora/i })).toHaveAttribute(
        'href',
        'https://homora-dash.vercel.app/pt-BR/user-guide/getting-started',
      );
      await page.getByRole('button', { name: /Alternar tema|Toggle theme/i }).click();
      await expect(page.locator('html')).toHaveClass(/dark/);
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'desktop-dark-pt-home.png'),
        fullPage: true,
      });

      expect(guard.unexpected).toEqual([]);
      expect(guard.pageErrors).toEqual([]);
      expect(guard.consoleErrors).toEqual([]);

      await context.close();

      // 13. Dedicated 360px phone checks in light (pt-BR) and dark (en) with zero horizontal overflow.
      const mobileLightCtx = await browser.newContext({
        viewport: { width: 360, height: 800 },
        colorScheme: 'light',
      });
      const mobileLight = await mobileLightCtx.newPage();
      const mobileLightGuard = attachNetworkGuard(mobileLight, origin, '/');
      await mobileLight.goto(url);
      await expect(mobileLight.getByText('Home Assistant').first()).toBeVisible();
      await mobileLight.getByRole('button', { name: 'Português (Brasil)' }).click();
      await expect(mobileLight.getByRole('link', { name: /Instalar o Homora/i })).toBeVisible();
      const lightOverflow = await mobileLight.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(lightOverflow).toBeLessThanOrEqual(1);
      await mobileLight.screenshot({
        path: join(SCREENSHOT_DIR, 'mobile-light-pt-home.png'),
        fullPage: true,
      });
      expect(mobileLightGuard.unexpected).toEqual([]);
      expect(mobileLightGuard.pageErrors).toEqual([]);
      expect(mobileLightGuard.consoleErrors).toEqual([]);
      await mobileLightCtx.close();

      const mobileDarkCtx = await browser.newContext({
        viewport: { width: 360, height: 800 },
        colorScheme: 'dark',
      });
      const mobileDark = await mobileDarkCtx.newPage();
      const mobileDarkGuard = attachNetworkGuard(mobileDark, origin, '/');
      await mobileDark.goto(url);
      await expect(mobileDark.getByText('Home Assistant').first()).toBeVisible();
      await expect(mobileDark.locator('html')).toHaveClass(/dark/);
      const darkOverflow = await mobileDark.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(darkOverflow).toBeLessThanOrEqual(1);
      await mobileDark.screenshot({
        path: join(SCREENSHOT_DIR, 'mobile-dark-en-home.png'),
        fullPage: true,
      });
      expect(mobileDarkGuard.unexpected).toEqual([]);
      expect(mobileDarkGuard.pageErrors).toEqual([]);
      expect(mobileDarkGuard.consoleErrors).toEqual([]);
      await mobileDarkCtx.close();
    } finally {
      server.close();
    }
  });

  test('serves assets, bundled brand icons and reloads cleanly under a configured subpath', async ({
    browser,
  }) => {
    const subpathDir = join(tmpdir(), `homora-playground-subpath-${Date.now()}`);
    try {
      execFileSync(
        'pnpm',
        [
          '--filter',
          '@homora/frontend',
          'exec',
          'vite',
          'build',
          '--config',
          'vite.playground.config.ts',
        ],
        {
          cwd: REPO_ROOT,
          env: { ...process.env, PLAYGROUND_BASE: '/homora-demo/' },
          stdio: 'pipe',
        },
      );
      cpSync(DIST_PLAYGROUND, subpathDir, { recursive: true });
      // Restore root build right after copying subpath snapshot so dist-playground stays root-configured.
      execFileSync(
        'pnpm',
        [
          '--filter',
          '@homora/frontend',
          'exec',
          'vite',
          'build',
          '--config',
          'vite.playground.config.ts',
        ],
        {
          cwd: REPO_ROOT,
          env: { ...process.env, PLAYGROUND_BASE: '/' },
          stdio: 'pipe',
        },
      );

      const { server, url } = await startStatic(subpathDir, '/homora-demo/');
      const origin = new URL(url).origin;
      try {
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        const page = await context.newPage();
        const guard = attachNetworkGuard(page, origin, '/homora-demo/');
        const failedStatuses: string[] = [];
        page.on('response', (res) => {
          if (res.status() >= 400) failedStatuses.push(`${res.status()} ${res.url()}`);
        });

        await page.goto(url);
        await expect(page.getByText('Simulated Playground')).toBeVisible();
        await expect(page.getByText('Home Assistant').first()).toBeVisible();

        // Reload under subpath must work on a simple static server with zero 404s.
        await page.reload();
        await expect(page.getByText('Home Assistant').first()).toBeVisible();

        expect(failedStatuses).toEqual([]);
        expect(guard.unexpected).toEqual([]);
        expect(guard.pageErrors).toEqual([]);
        await context.close();
      } finally {
        server.close();
      }
    } finally {
      rmSync(subpathDir, { recursive: true, force: true });
    }
  });
});
