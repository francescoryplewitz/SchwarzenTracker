# Custom Prisma Handler

Use this handler when Prisma Client should stay in use, but Prisma migration history should not be used.

## NPM Scripts

Add these scripts to `package.json`:

```json
{
  "db:diff": "node ./custom-prisma-handler/db-schema.js diff --target development",
  "db:plan": "node ./custom-prisma-handler/db-schema.js plan --target development",
  "db:apply": "node ./custom-prisma-handler/db-schema.js apply --target development",
  "db:apply:test": "node ./custom-prisma-handler/db-schema.js apply --target test",
  "db:reset": "node ./custom-prisma-handler/db-schema.js reset --target development",
  "db:reset:test": "node ./custom-prisma-handler/db-schema.js reset --target test",
  "db:check": "node ./custom-prisma-handler/db-schema.js check --target development"
}
```

Replace existing `prisma migrate dev`, `prisma migrate reset`, and `prisma migrate deploy` calls with `db:plan`, `db:apply`, `db:apply:test`, `db:reset`, or `db:reset:test`.

## Handling

Always review the plan before applying changes:

```bash
npm run db:plan
npm run db:apply
```

For test pipelines, reset the test schema before the test run:

```bash
npm run db:reset:test
```

Server-side test commands should run `db:reset:test` before starting the server or executing integration tests. This prevents old test data from leaking into the next test run.

Run against another configured target:

```bash
node custom-prisma-handler/db-schema.js plan --target test
node custom-prisma-handler/db-schema.js apply --target production
node custom-prisma-handler/db-schema.js reset --target staging
```

Or pass a database URL directly:

```bash
node custom-prisma-handler/db-schema.js plan --url "postgresql://user:password@host:5432/database?schema=target_schema"
```

The handler runs the Prisma 7 CLI (`migrate diff --from-config-datasource --to-schema`, `db execute --stdin`) and passes the target URL as `DATABASE_URL` to `prisma.config.js`. Its own data checks use `@prisma/adapter-pg` with the schema from the URL.

`plan` creates a diff from the target database to the current `prisma/schema.prisma` and reports data risks. `apply` executes the generated SQL only after the same checks.

`--allow-loss` only allows intentional data loss through `DROP TABLE` or `DROP COLUMN`:

```bash
npm run db:apply --allow-loss
```

Hard blockers like invalid casts, duplicate unique values, broken foreign keys, and unknown SQL still block apply.

`reset` drops and recreates the selected schema, then applies the current Prisma schema. It can be used for any target or URL, so only run it when deleting all data in that schema is intended.
