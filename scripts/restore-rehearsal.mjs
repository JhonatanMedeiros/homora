// Checks a backup copy without restoring it: file, integrity, migrations, key, pictures and pending
// alerts. It works on a private temporary copy, starts nothing and sends nothing. The checks live in
// the backend build (apps/backend/dist), so run `bun run build` first in a source checkout.
const { runRehearsalCommand } = await import('../apps/backend/dist/modules/restore/index.js');
process.exitCode = await runRehearsalCommand(process.argv.slice(2));
