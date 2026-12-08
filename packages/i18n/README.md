# Translation catalogs

This package contains Homora's application messages and server notification text. It has no runtime dependency on React, i18next or the integration SDK.

- `src/messages/` holds the text every web screen shares (`core.*.ts`) and the API error messages (`api-errors.*.ts`), one file per language. Add each key and its interpolation placeholders to every language.
- `src/frontend-en.ts` and `src/frontend-pt-br.ts` assemble those catalogs. English defines the key type; Portuguese must provide the same keys.
- The text of one web screen lives with its domain, in `apps/frontend/src/features/<domain>/messages/`: one file per capability with both languages, gathered by `en.ts` and `pt-BR.ts`. `apps/frontend/src/i18n/` joins them with this package.
- `src/notifications.ts` contains the text sent to human-facing notification channels. The English reason codes intentionally remain stable.
- `src/index.ts` defines supported language identifiers and labels.

Integration-specific translations remain with each integration under `packages/integrations/src/integrations/<type>/messages.<language>.ts`. The frontend combines those catalogs with this package when it loads a language.

To add a language, add every application and notification translation, update the catalog exports and language metadata, and configure both frontend and backend i18next resources and frontend detection. Add translations to integration catalogs, then extend the locale and behavior tests. Review plural categories, formatting and text direction for that language; the current setup supports English and Brazilian Portuguese only.
