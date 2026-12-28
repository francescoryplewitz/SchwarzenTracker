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

The app signs in with Apple or Google. The backend verifies the ID token and issues its own session key (`Authorization: Bearer`, valid until 90 days without use). A request without this header runs as the mock user in development and test and gets `401 AUTHENTICATION_REQUIRED` in production.

| Variable | Description | Development / Test | Production |
|----------|-------------|--------------------|------------|
| `devUserId` | User id of the mock user that every request without credentials runs as. Override it locally in `.secrets-private.json`, e.g. `{ "devUserId": 3 }` to work with migrated production data. Tests (`NODE_ENV=test` only) pick another user per request with the header `x-dev-user-id` | Required (`1` in `.secrets.json`) | Not used |
| `domain` | In development (`.secrets-private.json`): HTTPS tunnel URL of the local backend for `npm run mobile:ios:device`; the command aborts without an HTTPS URL | Optional, only for a real device | Application domain (see Server) |
| `appleUrl` | Apple's sign-in server. The tests point it to their stand-in | Set in `.secrets.json` | Set in `.secrets.json` |
| `appleBundleId` | Audience of Apple ID tokens from iOS | Set in `.secrets.json` | Set in `.secrets.json` |
| `appleServiceId` | Audience of Apple ID tokens from Android (Services ID) | Set in `.secrets.json` | Set in `.secrets.json` |
| `appleRedirectUrl` | HTTPS return URL registered at the Services ID, the same value as in `app/src/session/providerIds.js` | Only to revoke the Apple access of an Android login | Required for Android |
| `appleTeamId` | Apple team of the sign-in key | Set in `.secrets.json` | Set in `.secrets.json` |
| `appleKeyId` (`APPLE_KEY_ID`) | Id of the "Sign in with Apple" key | Only to revoke the Apple access when an account is deleted | Required |
| `appleSignInKey` (`APPLE_SIGN_IN_KEY`) | **Secret.** Private key (`.p8`, PEM) with that id. Only in `.secrets-private.json`, never in Git | Same as `appleKeyId` | Required |
| `googleKeysUrl` | Google's signing keys. The tests point it to their stand-in | Set in `.secrets.json` | Set in `.secrets.json` |
| `googleClientId` (`GOOGLE_CLIENT_ID`) | Web client id, audience of all Google ID tokens; the same value as in `app/src/session/providerIds.js`. Empty: Google login is off | Required for Google login | Required |

Setup at the providers:

- Apple Developer: App ID `com.schwarzentracker.app` with "Sign in with Apple"; Services ID `com.schwarzentracker.app.signin` grouped with it, with an HTTPS return URL on the own domain (Android only, nothing has to answer there); a "Sign in with Apple" key.
- Google Cloud: OAuth clients for Web, iOS (bundle id) and Android (package name and SHA-1 of every signing key, also the Play app signing key). The iOS client id goes into `app/ios/App/App/Info.plist` as `GIDClientID` plus the reversed id as URL scheme; without the scheme the Google SDK crashes the app, so add both together.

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
- Dev builds offer "Als Testnutzer starten" on the start page; the development backend then runs every request as the mock user `devUserId`.
- Real iPhone against the local backend: the tunnel URL gives anyone who knows it full access to the development database as the mock user, so stop the tunnel right after testing (and use an ngrok IP allowlist where possible). Open a tunnel to the backend port (`ngrok http 5001`; a paid ngrok account, because the free plan puts a warning page in front of browser requests and the web view would get HTML instead of JSON). Put the tunnel URL into `.secrets-private.json` as `"domain": "https://<name>.ngrok.app"` and run `npm run mobile:ios:device`: it builds the bundle against that URL, syncs it into the iOS project and opens Xcode. In Xcode pick the device and the signing team and press Run. The app loads the bundled `dist/`, so run the command again after code changes.

## Worktrees (`wt`)

Set by the worktree CLI (`wt-cli/`, commands and port mapping in [worktree-commands.md](../wt-cli/worktree-commands.md)). `.wt.env` in a worktree holds `WT_NAME` and `WT_SLOT`; `wt` derives everything else from them and passes it to the wrapped command. Development only; production never sets them.

| Variable | Description | Development | Production |
|----------|-------------|-------------|------------|
| `WT_SLOT` | Slot of the worktree; every port is `base port + 20 × slot` | Set in `.wt.env`, `0` (main repo) without it | Not used |
| `WT_NAME` | Worktree name used in the schema names | Set in `.wt.env`, default folder name | Not used |
| `WT_ENABLED` | Makes `srv/server/enviroment.js` take `PORT`, `WT_APP_URL` and `WT_DB_SCHEMA` instead of `.secrets.json` | Set by `wt` | Not used |
| `WT_APP_URL` | Backend URL of the worktree (`env.url`, used by the tests and as `APP_API_URL` for the app) | Set by `wt` | Not used |
| `WT_DB_SCHEMA` | Schema of the current run (`st_<name>_dev` or `st_<name>_test`) | Set by `wt`, optional override | Not used |
| `WT_DEV_SCHEMA` / `WT_TEST_SCHEMA` | Override the generated dev and test schema names | Optional | Not used |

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

### Seed data

The server starts without loading any data, in every environment. The idempotent script loads the system exercises and plans and creates the standard user if the database has no user (in a worktree: `wt db:seed`):

```bash
npm run db:seed
```
