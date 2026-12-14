import type { Page } from '@playwright/test';
import { addService, createAccount, expectStatusCount } from '../support/actions.js';
import type { Instance } from '../support/docker.js';
import { expect, test } from '../support/fixtures.js';

test.use({ monitoringTarget: true });

const SOLUTION = 'Remounted the synthetic media volume';
const RUNBOOK = 'Recover media 502';
const STEP = 'Check the media mount';

/**
 * Changes what the target answers, has Homora check it at once and waits for the new status. An
 * edited monitor is checked immediately, so saving the card with another path does that without
 * waiting for the interval. Restarting would too, but each restart changes the host's network and
 * makes Chromium abort requests of the tests running beside this one.
 */
async function answer(page: Page, homora: Instance, status: number) {
  await homora.setTargetStatus(status);
  const [service] = (await (await page.request.get('/api/services')).json()) as [
    { id: number; checkPath: string | null },
  ];
  const saved = await page.request.put(`/api/services/${service.id}`, {
    headers: { origin: homora.url },
    data: {
      name: 'Media',
      url: `http://${homora.targetHost}:8000`,
      category: 'E2E',
      allowPrivate: true,
      checkPath: service.checkPath === '/a' ? '/b' : '/a',
    },
  });
  expect(saved.ok()).toBe(true);
  await expectOutcome(page, status);
}

const expectOutcome = async (page: Page, status: number) => {
  await page.goto('/services');
  await expectStatusCount(page, status === 200 ? 'Online' : 'Offline', 1);
};

/** Opens Knowledge from the incident that is still open, as an operator would from Alerts. */
async function openIncidentKnowledge(page: Page) {
  await page.goto('/manage/alerts');
  await page
    .getByRole('listitem')
    .filter({ has: page.getByText('Open', { exact: true }) })
    .getByRole('link', { name: /^Knowledge for incident/u })
    .click();
  await expect(page.getByRole('heading', { name: 'Incident of Media' })).toBeVisible();
}

async function recordSolutionAndRunbook(page: Page) {
  await page.goto('/manage/knowledge/memory');
  await page.getByRole('link', { name: /^Record the solution for Media/u }).click();
  await page.getByRole('button', { name: 'Record solution' }).click();
  await page.getByRole('textbox', { name: 'Solution' }).fill(SOLUTION);
  await page.getByRole('button', { name: 'Save solution' }).click();
  await page.getByRole('link', { name: 'Turn into a runbook' }).click();
  await page.getByRole('button', { name: 'Review the draft' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill(RUNBOOK);
  await page.getByRole('button', { name: 'Add step' }).click();
  await page.getByRole('textbox', { name: 'Step 1', exact: true }).fill(STEP);
  await page.getByRole('checkbox', { name: 'Media', exact: true }).check();
  await page.getByRole('button', { name: 'Save runbook' }).click();
  await expect(page.getByRole('heading', { name: RUNBOOK })).toBeVisible();
}

/** Publishes the monitor, then looks for private text in what an anonymous visitor receives. */
async function expectNothingPublic(page: Page, homora: Instance) {
  const headers = { origin: homora.url };
  const services = (await (await page.request.get('/api/services')).json()) as { id: number }[];
  const published = await page.request.put(`/api/services/${services[0]!.id}/public`, {
    headers,
    data: { isPublic: true },
  });
  expect(published.ok()).toBe(true);
  const enabled = await page.request.put('/api/public-status/admin', {
    headers,
    data: { enabled: true },
  });
  expect(enabled.ok()).toBe(true);
  const visitor = await fetch(`${homora.url}/api/public/status`);
  const body = await visitor.text();
  expect(visitor.ok).toBe(true);
  expect(body).toContain('Media');
  for (const secret of [SOLUTION, RUNBOOK, STEP]) expect(body).not.toContain(secret);
  const anonymous = await fetch(`${homora.url}/api/knowledge/resolutions`);
  expect(anonymous.status).toBe(401);
}

test('recalls a documented 502 and resumes its runbook when it happens again', async ({
  page,
  homora,
}) => {
  // A long journey: two incidents, a restart and two recoveries, each awaited on the page.
  test.setTimeout(90_000);
  await createAccount(page);
  await addService(page, {
    name: 'Media',
    url: `http://${homora.targetHost}:8000`,
    category: 'E2E',
    allowPrivate: true,
  });
  const [{ id }] = (await (await page.request.get('/api/services')).json()) as [{ id: number }];
  // One failed check opens the incident, so each restart is enough to change state.
  const thresholds = await page.request.put(`/api/services/${id}/monitoring`, {
    headers: { origin: homora.url },
    data: { failureThreshold: 1, recoveryThreshold: 1, degradedLatencyMs: null },
  });
  expect(thresholds.ok()).toBe(true);

  await answer(page, homora, 502);
  await answer(page, homora, 200);
  await recordSolutionAndRunbook(page);

  // The second occurrence arrives after Homora restarts, which checks every monitor as it starts.
  await homora.setTargetStatus(502);
  await homora.restart();
  await expectOutcome(page, 502);
  await openIncidentKnowledge(page);
  const similar = page.getByRole('list', { name: 'Shared facts' });
  await expect(similar.getByText('Same monitor')).toBeVisible();
  await expect(similar.getByText('Same HTTP status')).toBeVisible();
  await expect(page.getByText(SOLUTION)).toBeVisible();
  await expect(page.getByText('Linked to this monitor')).toBeVisible();

  await page.getByRole('button', { name: `Start the checklist of ${RUNBOOK}` }).click();
  await page.getByRole('checkbox', { name: STEP }).click();
  await expect(page.getByRole('checkbox', { name: STEP })).toBeChecked();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: STEP })).toBeChecked();
  const run = page.url();

  // The run survives the recovery, and only a person says how it went.
  await answer(page, homora, 200);
  await page.goto(run);
  await expect(page.getByRole('checkbox', { name: STEP })).toBeChecked();
  await page.getByRole('button', { name: 'Finish checklist' }).click();
  await expect(page.getByRole('button', { name: 'Finish checklist' })).toBeHidden();
  await page.goto('/manage/knowledge/activity');
  await expect(page.getByText('Helped')).toBeVisible();

  await expectNothingPublic(page, homora);
});
