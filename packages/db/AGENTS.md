# Database

Users upgrade with their only copy of the data in place. Use the `homora-migration` skill
([source](../../.agents/skills/homora-migration/SKILL.md)).

- Never edit, rename, reorder or delete a migration that is on `main`: the migrator compares hashes
  and order and refuses to start.
- Generate with `bun run db:generate` (`--custom` for hand-written SQL) and commit the SQL with
  `migrations/meta/`.
- Prefer additive changes. Dropping data or tightening a constraint needs the user's agreement.
- Test from the previous schema with representative rows. Use `:memory:` or a temporary directory,
  never a real database or backup.
- Authorization and product workflows belong in application services, not here.
