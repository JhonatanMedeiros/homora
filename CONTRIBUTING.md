# Contributing

Homora is in active development and is available under the [MIT license](LICENSE).
Please follow the [code of conduct](CODE_OF_CONDUCT.md) and see [security](SECURITY.md) before reporting a vulnerability.

## Setup and Validation

Adding an integration? Read [docs/adapters.md](docs/adapters.md). Follow the [engineering standards](docs/standards.md) and review current
[architecture](docs/architecture.md) before making changes across modules,
persistence, or integrations.

Install the version pinned in [`.bun-version`](.bun-version) using the [Bun installation guide](https://bun.com/docs/installation#installing-older-versions). Verify it with `bun --version`. Android builds also use Node.js 24 from `.nvmrc`.

When switching a checkout from pnpm, remove the generated `node_modules` directories at the root and in the workspaces before installing. Keep your `.env`, `data/`, backups and Docker volumes.

Run these commands from the repository root.

| Task                                               | Command                                      |
| -------------------------------------------------- | -------------------------------------------- |
| Install from the lockfile                          | `bun install --frozen-lockfile`              |
| Start the development servers                      | `bun run dev`                                |
| Run lint, formatting checks, type checks and tests | `bun run check`                              |
| Check the changes on your branch                   | `bun run check:changed`                      |
| Run a test file or directory                       | `bun run test:unit <path>`                   |
| Build the workspace                                | `bun run build`                              |
| Build and test the Docker image                    | `bun run test:e2e:build && bun run test:e2e` |

`bun install` also installs the Git hooks for staged files and pushes. See the guides for [CI](docs/maintainers/ci.md) and [running Playwright end to end](docs/maintainers/e2e.md).

For local development, copy `.env.example` to `.env` if you need to customize
ports or database path, then run `bun run dev`. Backup tests use temporary files;
do not use personal data or production databases in tests.

### Dependency versions

External versions live in the [Bun catalogs](https://bun.com/docs/pm/catalogs) in the root `package.json`;
`package.json` files only reference them. To update a dependency, edit its catalog entry and run
`bun install`.

- `catalog:` is the default for the root, `apps/` and `packages/`.
- `catalog:expo` holds what the Expo SDK decides for the phone app, including its own React and
  TypeScript, so a web update does not move the phone.
- `catalog:peer` holds the ranges workspace packages accept as peer dependencies.

## Instructions for AI agents

[AGENTS.md](AGENTS.md) holds the shared rules. Some directories add their own `AGENTS.md`, with a
`CLAUDE.md` beside it that only imports it; keep both together. Longer topics live in
`docs/agent-refs/`. `scripts/test/agent-docs.test.mjs` checks their links, pairs and length.

## AI agent skills

The repository ships skills for coding agents. They are optional: they order the steps of common tasks
and point to the documentation, which remains the source of truth.

Each skill lives once in `.agents/skills/`, which Codex and Antigravity read. Claude Code reads
`.claude/skills/` and Hermes reads `.hermes/skills/`, where each skill is a symbolic link to that
folder; `scripts/test/agent-docs.test.mjs` fails when a link is missing. A skill that must be called
explicitly sets `disable-model-invocation: true` in its `SKILL.md` for Claude Code and
`policy.allow_implicit_invocation: false` in `agents/openai.yaml` for Codex.

Third-party skills:

- `shadcn`, `improve-codebase-architecture` and the official Expo skills for the phone app
  (`expo-overview`, `expo-router`, `expo-ui`, `expo-data-fetching`, `expo-module`, `expo-upgrade`)
  are managed by the project-pinned `skills` CLI and recorded in `skills-lock.json`. After `bun install`,
  run `DO_NOT_TRACK=1 DISABLE_TELEMETRY=1 bun run skills:check` to check for updates and local changes.
  To update project skills, run `DO_NOT_TRACK=1 DISABLE_TELEMETRY=1 bun run --bun skills update -p -y`;
  name skills before `-p` to update only those skills. Check the diff and preserve project-specific
  instructions: `shadcn` carries a Homora note that updates overwrite, so restore it after updating.
  The restored note intentionally differs from the upstream hash and may be reported as a local change.
  Add a skill for every agent with
  `DO_NOT_TRACK=1 DISABLE_TELEMETRY=1 bun run --bun skills add <source> -s <skill> -a codex -a claude-code -a antigravity -a hermes-agent`.
  Review the changed files, links and lockfile. Update the pinned CLI with Bun separately when needed.
  The Expo skills defer to [the phone app's rules](clients/mobile/AGENTS.md).
- `playwright-trace` comes from Playwright; see [maintaining the end-to-end tests](docs/maintainers/e2e.md).
- `impeccable` writes a different copy for each agent, because the commands differ (`/impeccable` in
  Claude Code, `$impeccable` in Codex): `.claude/`, `.agents/` (Codex), `.agent/` (Antigravity),
  `.hermes/` and `.github/` (Copilot). Update all of them together, without touching the hooks that
  are already committed, and with telemetry off:
  `DO_NOT_TRACK=1 npx impeccable@<version> install --project --yes --force --no-hooks --providers=claude,codex,antigravity,hermes,copilot`.
  Review the diff before committing, in particular `scripts/impeccable`, which the hooks run.

| Skill                | Use it to                                                        |
| -------------------- | ---------------------------------------------------------------- |
| `homora-pr`          | Validate a change and open a pull request                        |
| `homora-integration` | Create or change a service integration                           |
| `homora-widget`      | Create or change a local widget                                  |
| `homora-migration`   | Change the database schema without losing data                   |
| `homora-e2e`         | Add or debug the end-to-end tests                                |
| `homora-ui-check`    | Check screens in both themes, widths and languages               |
| `homora-verify`      | Run a behavior change and try to break it                        |
| `homora-release`     | Prepare and verify a release (maintainers; invoke it explicitly) |

In Claude Code, type `/homora-pr`, for example; in Codex, `$homora-pr`. With other agents, ask for the skill by name or
point the agent to its `SKILL.md`. When a documented process changes, update the matching skill.

## Submitting Changes

- Open an issue or discussion for large changes before implementing them.
- Keep each proposal focused, include tests for behavioral changes, and update
  documentation when installation, configuration, or security changes.
- Schema changes require an additive migration and tests demonstrating that
  existing data is preserved.
- Do not include secrets, databases, backups, or personal data. Check `git status`
  before submitting.
- Use commit messages following Conventional Commits, for example
  `fix: preserve data on migration`.
- Give pull requests a clear Conventional Commit title, such as `feat: add service alerts`,
  `fix: preserve data on migration`, or `docs: clarify setup`. The merged commit message
  determines the changelog; make sure it remains suitable for the chosen merge method.
- Use `deps:` for dependency updates and `security:` for security changes so
  they appear in the corresponding release notes.

Pull requests follow the [template](.github/pull_request_template.md): problem and solution,
screenshots, validation with known limitations, compatibility and data, and risk and rollback. There is no guaranteed review
turnaround while the project is in early development.

Maintainers can find the versioning and publication workflow in [the release guide](docs/maintainers/releases.md).

## Local widget contributions

Use `bun run widget:create <type>` and follow the [widget creation guide](docs/create-widget.md). Keep definition, logic, translations, tests and UI in the module; do not add widget-specific host branches. Future widget issues must account for the scaffold, module structure, compatibility and validation.
