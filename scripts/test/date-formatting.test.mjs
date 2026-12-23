import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { test } from 'node:test';

const repo = resolve(import.meta.dirname, '../..');
const roots = ['apps/frontend/src', 'apps/playground/src', 'packages/widgets/src'];

// Each of these works in a zone the person picks on that screen, or compares instants internally.
const allowed = new Set([
  'apps/frontend/src/features/monitoring/rulers/ruler-view.ts',
  'apps/frontend/src/features/settings/backgrounds/wallpaper-runtime.ts',
  'apps/frontend/src/features/settings/interface/date-time-settings-group.tsx',
  'apps/frontend/src/features/workspace/toolbox/cron/cron.ts',
  'apps/frontend/src/features/workspace/toolbox/timestamp/timestamp.ts',
  'apps/frontend/src/features/workspace/toolbox/timestamp/timestamp-tool.tsx',
  'packages/widgets/src/widgets/calendar/definition.ts',
  'packages/widgets/src/widgets/clock/definition.ts',
  'packages/widgets/src/widgets/countdown/definition.ts',
  'packages/widgets/src/widgets/countdown/ui/editor.tsx',
  'packages/widgets/src/widgets/countdown/ui/index.tsx',
]);
const direct = /Intl\.DateTimeFormat\b(?!PartTypes|Options)|\.toLocale(?:Date|Time)String\(/;

test('the check recognizes direct date formatting', () => {
  assert.match("new Intl.DateTimeFormat('en').format(at)", direct);
  assert.match('at.toLocaleDateString()', direct);
  assert.doesNotMatch('const options: Intl.DateTimeFormatOptions = {}', direct);
});

test('screens format dates through the shared formatter', () => {
  const found = roots.flatMap((root) =>
    readdirSync(join(repo, root), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && /(?<!\.test)\.tsx?$/.test(entry.name))
      .map((entry) => join(entry.parentPath, entry.name))
      .filter((file) => direct.test(readFileSync(file, 'utf8')))
      .map((file) => relative(repo, file))
      .filter((file) => !allowed.has(file)),
  );
  assert.deepEqual(
    found,
    [],
    'use `dates()` (app) or `useWidgetHost().dates` (widgets), so the date preferences apply',
  );
});
