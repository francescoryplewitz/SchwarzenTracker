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

### Authentication

There is no login yet: no session cookie, no CSRF, no OIDC. The production identity provider is still to be decided (see `.ai/features/mobile-login.md`); until then production answers every protected request with `401 AUTHENTICATION_REQUIRED`.

| Variable | Description | Development / Test | Production |
|----------|-------------|--------------------|------------|
| `devUserId` | User id of the mock user that every request without credentials runs as. Override it locally in `.secrets-private.json`, e.g. `{ "devUserId": 3 }` to work with migrated production data. Tests (`NODE_ENV=test` only) pick another user per request with the header `x-dev-user-id` | Required (`1` in `.secrets.json`) | Not used |
| `domain` | In development (`.secrets-private.json`): HTTPS tunnel URL of the local backend for `npm run mobile:ios:device`; the command aborts without an HTTPS URL | Optional, only for a real device | Application domain (see Server) |

---

## Production Only

### Server

| Variable | Description |
|----------|-------------|
| `domain` | Application domain (e.g. `https://app.example.com`) |
| `port` | Server port (default: `5001`) |
| `stage` | Environment label |

---

## App (`app/`, Vite + Capacitor)

Build- and dev-time variables of the mobile app. They are read by `app/vite.config.js`, `app/capacitor.config.js` and `scripts/run-mobile.js`, never at runtime on the device.

| Variable | Description | Development | Production |
|----------|-------------|-------------|------------|
| `APP_API_URL` | Absolute HTTP(S) URL of the backend, baked into the bundle as `__APP_API_URL__` | Optional, default `http://localhost:5001` for `start:mobile`, `mobile:ios` and `mobile:android` | Required for `build:mobile`; the build aborts without it |
| `CAP_SERVER_URL` | Live-reload URL of the Vite dev server loaded by the native web view (`server.url` in `capacitor.config.js`) | Set by `mobile:ios` / `mobile:android` to `http://localhost:<PORT>` | Must not be set; the app then loads the bundled `dist/` |
| `PORT` | Port of the Vite dev server | Optional, default `10000` | Not used |
| `ANDROID_HOME` | Android SDK location; `mobile:android` runs `adb` from `platform-tools` | Required for `mobile:android` | Not used |

### Native development

- `npm run start:mobile` only serves the Vite live-reload dev server that the simulator or emulator loads. The plain browser cannot run the app, because there is no web SQLite (no jeep-sqlite).
- `npm run mobile:ios` / `npm run mobile:android` start the Vite dev server, build the bundle once, set `CAP_SERVER_URL` and run `npx cap run <platform>` in `app/`. Start the backend first (`npm run start:local`).
- The iOS simulator shares the network of the Mac, so `localhost` reaches the dev server and the backend directly.
- The Android emulator reaches the Mac through `adb reverse tcp:<port>` for the dev server port and the backend port; the script repeats it every 2 seconds while the emulator boots.
- The app sends no credentials; the development backend runs every request as the mock user `devUserId`.
- Real iPhone against the local backend: the tunnel URL gives anyone who knows it full access to the development database as the mock user, so stop the tunnel right after testing (and use an ngrok IP allowlist where possible). Open a tunnel to the backend port (`ngrok http 5001`; a paid ngrok account, because the free plan puts a warning page in front of browser requests and the web view would get HTML instead of JSON). Put the tunnel URL into `.secrets-private.json` as `"domain": "https://<name>.ngrok.app"` and run `npm run mobile:ios:device`: it builds the bundle against that URL, syncs it into the iOS project and opens Xcode. In Xcode pick the device and the signing team and press Run. The app loads the bundled `dist/`, so run the command again after code changes.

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
