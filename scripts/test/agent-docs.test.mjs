import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { test } from 'node:test';

const repo = resolve(import.meta.dirname, '../..');
const read = (file) => readFileSync(join(repo, file), 'utf8');
// Tracked and new files, so a document is checked before it is committed.
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  cwd: repo,
  encoding: 'utf8',
  maxBuffer: 1 << 26,
})
  .split('\n')
  .filter((file) => file && existsSync(join(repo, file)));

const agentFiles = files.filter((file) => basename(file) === 'AGENTS.md');
const skills = readdirSync(join(repo, '.agents/skills'));
const ownSkills = skills.filter((name) => name.startsWith('homora-'));

test('links in agent instructions point to existing files', () => {
  const documents = [
    ...agentFiles,
    ...files.filter((file) => file.startsWith('docs/agent-refs/')),
    ...ownSkills.map((name) => `.agents/skills/${name}/SKILL.md`),
  ];
  const broken = documents.flatMap((file) =>
    [...read(file).matchAll(/\]\(([^)\s]+)\)/g)]
      .map(([, link]) => link.split('#')[0])
      .filter((path) => path && !/^[a-z]+:/i.test(path))
      .filter((path) => !existsSync(resolve(repo, dirname(file), path)))
      .map((path) => `${file} -> ${path}`),
  );
  assert.deepEqual(broken, []);
});

// Claude Code reads AGENTS.md through the CLAUDE.md next to it.
test('every AGENTS.md has a CLAUDE.md that only imports it', () => {
  assert.ok(agentFiles.includes('AGENTS.md'));
  for (const file of agentFiles) {
    const claude = join(dirname(file), 'CLAUDE.md');
    assert.ok(existsSync(join(repo, claude)), `missing ${claude}`);
    assert.equal(read(claude).trim(), '@AGENTS.md', claude);
  }
});

// Instructions are loaded into every session that touches them: move detail to a linked document.
test('agent instructions stay short', () => {
  for (const file of agentFiles) {
    const limit = file === 'AGENTS.md' ? 130 : 40;
    const lines = read(file).trimEnd().split('\n').length;
    assert.ok(lines <= limit, `${file} has ${lines} lines, the limit is ${limit}`);
  }
});

test('repository skills are linked for the agents that look elsewhere', () => {
  for (const directory of ['.claude/skills', '.hermes/skills']) {
    for (const name of skills) {
      assert.ok(existsSync(join(repo, directory, name, 'SKILL.md')), `${directory}/${name}`);
    }
  }
});
