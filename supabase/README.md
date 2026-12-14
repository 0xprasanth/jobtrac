# Supabase

Follow the [database guide](../docs/DATABASE_MIGRATIONS.md) for [hosted targets](../docs/DATABASE_MIGRATIONS.md#configure-hosted-targets), [sample applications](../docs/DATABASE_MIGRATIONS.md#seed-sample-applications), local tests and releases.

Commit reviewed schema migrations in `migrations/` and the non-secret local config. Both hosted projects use the same files. Never commit passwords, local CLI state, account data or exports. Keep samples in the separate dev seed script.
