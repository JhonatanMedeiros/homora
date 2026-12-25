# Releases

Homora uses short-lived branches and pull requests against `main`. A maintainer runs Release Please on demand to create or refresh a release PR from Conventional Commits. Merging that PR triggers a workflow that creates the GitHub release and tag, then calls the image workflow in the same Actions run. Review the version, changelog, compatibility and backup instructions before merging; security fixes do not need to wait for a batch of features.

With a coding agent, invoke the [`homora-release` skill](https://github.com/JhonatanMedeiros/homora/blob/main/.agents/skills/homora-release/SKILL.md) to walk through these steps; this guide remains the source of truth.

## Prerequisites

- A repository-scoped `RELEASE_PLEASE_TOKEN` Actions secret with permission to write contents, pull requests and issues (labels), and read metadata. Use a fine-grained token with access only to this repository. The built-in `GITHUB_TOKEN` does not trigger CI on PRs it creates. A GitHub App requires a separate token-generation step; a short-lived installation token should not be stored as a static secret. Keep the credential outside the repository and rotate it according to the provider's guidance.
- Allow the token's owner to create pull requests and releases, and make sure required checks can run on its PRs. Check organizational policies and branch protection.
- Enable Actions and package publication. Verify GHCR package visibility independently of repository visibility.

## Workflow

1. Merge changes into `main` using Conventional Commit titles, for example `feat: add ...`, `fix: correct ...`, `security: harden ...` or `deps: update ...`; a breaking change uses `!` or a `BREAKING CHANGE:` footer. Give each pull request a clear Conventional Commit title when creating or renaming it, suitable for a changelog entry. Preserve the generated Release Please PR title. The merged commit message determines the changelog: verify it remains a suitable Conventional Commit for the chosen merge method, since a PR title alone does not guarantee that.
2. When ready to prepare a release, open **Actions → Prepare release → Run workflow**, select `main`, and run it. It creates or updates the release PR with changes accumulated since the last release. Ordinary merges into `main` do not refresh that PR; run the workflow again after any additional merges and before final review. Each manual refresh that changes the PR can trigger its CI checks.
3. Review the proposed version, changelog and release PR checks. Ensure `version.txt`, the backend package version and `.release-please-manifest.json` agree. Recheck curated notes after a refresh because Release Please may regenerate them.
4. Merge the release PR when ready. Release Please creates the tag and a **draft** GitHub Release, which is not visible to the public. The same workflow invokes the image workflow for that exact tag, so it does not rely on a second tag event. The image workflow verifies version consistency, tests, builds and publishes both images for amd64 and arm64. The application image embeds the release tag, letting its account menu link directly to that release.
5. Once both images are verified, the `publish-release` job publishes the draft. Check that the packages are accessible, then test pulling the explicit version and the documented installation. If an image job fails, the release stays a draft, so nobody sees a release without images: fix the cause, run the **Release** workflow for the tag. That rerun does not publish the draft, so publish it manually as a fallback, on the Releases page or with `gh api -X PATCH repos/OWNER/REPO/releases/ID -F draft=false`.

The changelog groups features, fixes, security, performance, dependencies, documentation and refactors by commit type; breaking changes get a separate warning. Sections without entries do not appear. Use `deps:` for dependency changes and `security:` for security changes; Dependabot is configured to use `deps:` for its configured ecosystems. A visible `deps:`, `security:` or other listed commit can propose a patch release even when no `feat:` or `fix:` is present; merging that release PR remains a maintainer decision. Historical `chore(deps):` commits and other unlisted types do not appear automatically; add relevant entries during review. Use clear, user-facing PR titles: generated entries come from merged commit messages, not an independent review. Before merging the release PR, add highlights, migration notes and relevant acknowledgements where useful; contributor credits are not generated automatically. The first release may include a long history, so curate it for readers.

The generated `CHANGELOG.md` is excluded from formatting checks because Release Please uses its own Markdown formatting; this prevents a newly generated release PR from failing formatting checks. For a curated release, update both the changelog entry and the release PR body, preserving the Release Please title and body structure: the PR body supplies the published release notes. A later Release Please run may regenerate these changes, so review both again before merging.

Stable versions produce exact, minor and `latest` image tags. A pre-release such as `v0.2.0-beta.1` receives only its exact tag, never `latest` or the minor alias. The `latest` tag moves; use an explicit version when reproducibility matters.

To retry a failed image publication, run the **Release** workflow manually with the existing tag after correcting the cause. It checks that the tag matches the backend version, manifest and `version.txt`. A retry may republish image tags for the same commit; it does not recreate the GitHub release. Never reuse a version for different source contents.

Before 1.0, fixes normally advance the patch (`0.1.0` to `0.1.1`) and features or breaking changes advance the minor (`0.1.0` to `0.2.0`). Breaking changes still need explicit release notes and migration guidance. After 1.0 the normal SemVer major/minor/patch rules apply.

The manual-preparation and merged-PR triggers were validated on GitHub with the 0.2.0 release: the **Prepare release** run started on its own when the release PR was merged. If it ever does not start, run **Prepare release** manually on `main`; confirm the release and image workflow before announcing it.

Each image carries the standard `org.opencontainers.image.*` labels. `version` (without the leading `v`) and `revision` (the commit of the tag) are set from the released tag, not from the branch that started the workflow, and `title` and `description` differ per image. After a release, `docker image inspect ghcr.io/<owner>/homora:<version>` should show the released version and the tag's commit, the same ones `/api/health` reports.

The release is created as a draft (`draft` and `force-tag-creation` in `release-please-config.json`): the tag must exist immediately because the image workflow checks it out, and GitHub only creates a draft's tag when it is published. The `publish-release` job publishes the draft automatically after the images succeed. It did so for v0.14.0 (Prepare release run 51494030377, job `publish-release`, completed 2026-12-24 02:54 UTC). If it does not publish, use the manual fallback in step 5.

## Approval

Merging the release PR is the only approval step. The merge starts the tag, the draft release, the images, the APKs and the publication, with no further confirmation, so review the release PR before merging.

On a squash merge, GitHub uses the PR title as the commit subject when the PR has several commits, and the commit's own message when it has one (the repository setting is `COMMIT_OR_PR_TITLE`). Release Please reads that subject for the changelog, so keep it a Conventional Commit.

## Phone and watch apps

The `apps` job of **Prepare release** calls the **Release apps** workflow, which builds both Android apps from the tag,
signs them with the project key and attaches `homora-phone-<version>.apk` and `homora-watch-<version>.apk` to the draft.
The app version is the release version. The build runs with a throwaway key; only the signing step sees the project key.

The apps never block a release: `publish-release` waits for them but requires only the images. If they fail, fix the cause
and run **Release apps** manually with the tag; it also attaches APKs to a published release, unless the repository makes
releases immutable. A tag that predates these workflows cannot be built by them. They ran for v0.14.0 (run 51494030377,
job `apps / attach`), and both APKs were attached before the release was published.

### Create the signing key

Once, outside the repository, with a password you keep in a password manager:

```sh
keytool -genkeypair -keystore homora-release.p12 -storetype PKCS12 -alias homora \
  -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Homora"
base64 -w0 homora-release.p12 | gh secret set HOMORA_KEYSTORE_BASE64
gh secret set HOMORA_KEYSTORE_PASSWORD   # asks for the value
```

Keep a backup of `homora-release.p12` and of its password. Android installs an update only when it has the same key, so
losing it forces everyone to uninstall the apps, and whoever obtains it can sign updates that installed apps accept.
Without the two secrets the workflow warns and attaches no APK.

## Workspace packages

Release Please uses `release-type: "simple"` and does not expand globs in `extra-files`, so every `apps/*/package.json` and `packages/*/package.json` that declares a `version` field must be listed explicitly in `release-please-config.json` under `packages["."]["extra-files"]`.

When creating a new workspace app or package with a `version` field:

1. Add `{ "type": "json", "path": "<group>/<name>/package.json", "jsonpath": "$.version" }` to `release-please-config.json`.
2. Set its `version` to match `apps/backend/package.json` and `.release-please-manifest.json`.

`scripts/test/release-packages.test.mjs` (run by `bun run check` and the CI `static` job) fails if any versioned workspace package is missing from `release-please-config.json` or has a divergent `version`.
