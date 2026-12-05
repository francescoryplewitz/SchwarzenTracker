# Environment Variables

This documentation describes all environment variables required by the application.

## Configuration Architecture

The application loads configuration from:
- `.secrets.json` - Public default values (in Git)
- `.secrets-private.json` - Private values (not in Git, created at runtime)
- `.env` - DATABASE_URL for the Prisma CLI (written by `npm run set:schema`, loaded by `prisma.config.js`). The app itself builds the URL from `.secrets.json` and connects via `@prisma/adapter-pg`

---

## Always Required

### Node Environment

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Runtime environment: `development`, `test`, `production` | - |

### Database

In `.secrets.json` under `db.*`:

| Variable | Description | Dev Default |
|----------|-------------|-------------|
| `db.type` | Database type | `postgresql` |
| `db.host` | Database host | `localhost` |
| `db.port` | Database port | `5432` |
| `db.database` | Database name | `local` |
| `db.schema` | Schema name | `development` |
| `db.username` | Username | `postgres` |
| `db.password` | Password | `postgres` |

### CORS

| Variable | Description | Dev Default |
|----------|-------------|-------------|
| `corswhitelist` | Array of allowed origins | `["localhost"]` |

### Logging

| Variable | Description | Dev Default |
|----------|-------------|-------------|
| `log.level` | Log level (1=minimal, 2=warn+, 3=debug+) | `3` |

### Secrets

Set per environment in `.secrets.json`. There are no hardcoded fallbacks. Production values in `.secrets.json` are placeholders and are overridden via `.secrets-private.json` (`SESSIONSECRET`, `CSRFSECRET` in `scripts/set-private-secrets.js`). Both env vars are **required for production**: `start:container` aborts with a non-zero exit code if either is missing.

| Variable | Env (set-private-secrets) | Required | Description |
|----------|---------------------------|----------|-------------|
| `sessionSecret` | `SESSIONSECRET` | Production | Secret for signing the session cookie |
| `csrfSecret` | `CSRFSECRET` | Production | Secret for CSRF token generation (only used in production) |

---

## Production Only

### Server

| Variable | Description |
|----------|-------------|
| `domain` | Application domain (e.g. `https://app.example.com`) |
| `port` | Server port (default: `5001`) |
| `stage` | Environment label |

### Authentication (OIDC)

In `.secrets.json` under `auth.*`:

| Variable | Description |
|----------|-------------|
| `auth.idpUrl` | OIDC Identity Provider URL (Discovery endpoint base), env `AUTH_URL` |
| `auth.clientId` | OIDC client ID, env `AUTH_CLIENT_ID` |
| `auth.clientSecret` | OIDC client secret, env `AUTH_CLIENT_SECRET` |
| `auth.callbackUrl` | Callback URL after OIDC login, env `AUTH_CALLBACK_URL` |

### Role Mapping

| Variable | Description |
|----------|-------------|
| `roleMapping.USER` | External role for 'USER' |

---

## Frontend (Vue/Quasar)

| Variable | Description | Default |
|----------|-------------|---------|
| `VUE_ROUTER_MODE` | Router mode: `history` or `hash` | `hash` |
| `VUE_ROUTER_BASE` | Base URL path | - |

---

## Setup

### Development

No additional configuration needed. `.secrets.json` contains all default values.

```bash
npm run start:local
```

### Production

All production variables must be set as environment variables. The setup script creates `.secrets-private.json`:

```bash
node scripts/set-private-secrets.js
npm run start
```

Dev users, system exercises and plans are only seeded on startup in `development` and `test`. In production seed the system exercises and plans (no dev users) with the idempotent script:

```bash
npm run db:seed
```
