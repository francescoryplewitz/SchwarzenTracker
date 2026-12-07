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

## App (`app/`, Vite + Capacitor)

Build- and dev-time variables of the mobile app. They are read by `app/vite.config.js`, `app/capacitor.config.js` and `scripts/run-mobile.js`, never at runtime on the device.

| Variable | Description | Development | Production |
|----------|-------------|-------------|------------|
| `APP_API_URL` | Absolute HTTP(S) URL of the backend, baked into the bundle as `__APP_API_URL__` | Optional, default `http://localhost:5001` for `start:mobile`, `mobile:ios` and `mobile:android` | Required for `build:mobile`; the build aborts without it |
| `CAP_SERVER_URL` | Live-reload URL of the Vite dev server loaded by the native web view (`server.url` in `capacitor.config.js`) | Set by `mobile:ios` / `mobile:android` to `http://localhost:<PORT>` | Must not be set; the app then loads the bundled `dist/` |
| `PORT` | Port of the Vite dev server | Optional, default `9001` | Not used |
| `ANDROID_HOME` | Android SDK location; `mobile:android` runs `adb` from `platform-tools` | Required for `mobile:android` | Not used |

### Native development

- `npm run start:mobile` only serves the Vite live-reload dev server that the simulator or emulator loads. The plain browser cannot run the app, because there is no web SQLite (no jeep-sqlite).
- `npm run mobile:ios` / `npm run mobile:android` start the Vite dev server, build the bundle once, set `CAP_SERVER_URL` and run `npx cap run <platform>` in `app/`. Start the backend first (`npm run start:local`).
- The iOS simulator shares the network of the Mac, so `localhost` reaches the dev server and the backend directly.
- The Android emulator reaches the Mac through `adb reverse tcp:<port>` for the dev server port and the backend port; the script repeats it every 2 seconds while the emulator boots.
- The web view and the API both run on `localhost`, so the `sameSite: lax` session cookie of the dev login works. A real device on the local network is not supported until the real login (PKCE, token storage) exists.

## Old frontend (`frontend/`, reference only until Etappe 7)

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
