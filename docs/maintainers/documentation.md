# Maintaining the documentation site

The site is built from the Markdown files in `docs/` with VitePress. The user guide and reference documents remain in the repository, so improving a guide improves the site too. Search is generated locally at build time; it does not require a hosted search service.

## Work locally

Use the Bun version in `.bun-version`, then install dependencies and run:

```bash
bun install --frozen-lockfile
bun run docs:dev
```

The development server prints its local address. To validate a production build and preview it:

```bash
bun run docs:build
bun run docs:preview
```

The static output is written to `docs/.vitepress/dist`. The configuration and navigation are in `docs/.vitepress/config.mts`; the theme is in `docs/.vitepress/theme/`. Add new pages to the appropriate sidebar section and use relative Markdown links where practical, so documents also work on GitHub. Check links, screenshots, and any claims about product behavior against the implementation.

## Writing rules

- English is the default and `docs/pt-BR/` holds the Portuguese guides. When behavior or instructions change, update both, or clearly record what remains untranslated. Label links to English-only references.
- Keep documentation focused on Homora. Name other dashboard projects only to explain compatibility, such as supported import formats or Docker labels, not to compare products.
- The home page checks GitHub for the latest public stable release. Do not replace it with a hard-coded version, a source checkout version or a Docker tag, and keep the link to releases for when no version can be determined.
- After changing content, navigation, theme or configuration, run `bun run docs:build`; use `bun run docs:dev` or `bun run docs:preview` to review. Check links in both languages where affected, and describe any hosting or release behavior you did not verify.

## Languages and releases

English is the default. The language menu also opens the Portuguese site at `docs/pt-BR/`; its user guides cover the main workflows and link to the detailed English references. When changing product behavior, update both language versions or explicitly record any remaining translation work. Links to English-only technical references are labeled. The language menu returns to the selected language's home page so that untranslated pages do not lead to missing routes.

On the home page, the browser requests the latest public stable release from the fixed GitHub API endpoint. GitHub receives the visitor's IP address. If the repository has no accessible release, the request fails, or its tag is not a valid stable version, the site displays a link to the releases page instead of guessing a version. The release number is not taken from the source checkout or Docker `latest` tag.

## Deploy to Vercel or Netlify

Create a project connected to this repository only when ready to publish. Use the repository root as the project root, Bun 1.5.0 (the version pinned in `.bun-version`). The settings are the same for both services:

| Setting                    | Value                           |
| -------------------------- | ------------------------------- |
| Install command            | `bun install --frozen-lockfile` |
| Build command              | `bun run docs:build`            |
| Output / publish directory | `docs/.vitepress/dist`          |

The public address `https://homora-dash.vercel.app` is set once as `siteUrl` in `docs/.vitepress/config.mts` (canonical links, the sitemap and the social preview image) and in `docs/public/robots.txt`; update both if the domain changes. The preview image is `docs/public/og.png` (1200×630). Pages can set a `description` in their frontmatter for search results and link previews.

Use a domain root, such as `docs.example.com`; a subdirectory requires a matching VitePress `base` configuration. On Vercel, `vercel.json` sets the output directory and installs the Bun release from `.bun-version` into `.vercel/bun` using the official installer. Both dependency installation and the site build call that binary directly. On Netlify, use the commands and output directory above and set `BUN_VERSION` to the version in `.bun-version`. The site is static and needs no Homora server, database or secrets. Review the hosting provider's build and publication settings before enabling automatic deployments. The first hosted build with the pinned toolchain still needs validation on the chosen provider.

### Skipped builds on Vercel

`vercel.json` runs `bun scripts/ci/vercel-ignore-build.mjs` before installing dependencies. Vercel selects Bun from `engines.bun` in the root `package.json`, so the command uses the Bun already available in the build environment. The script skips commits that change nothing the site reads. It compares with the last successful deployment of the branch, or, on a branch's first deployment, with the point where it left `main`. It builds whenever it cannot compare, and prints its reason in the build log. When the site starts reading a file outside `docs/`, add it to `siteInputs` in that script. A skipped build is reported as canceled and still counts towards Vercel's deployment quotas. To publish anyway, redeploy from the Vercel dashboard without the Ignored Build Step. Netlify does not use this setting.
