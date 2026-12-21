# CropCare Insight

Explainable crop-health decision support for small and marginal farmers.

CropCare Insight is a one-month MVP that turns structured field observations into a
transparent early-warning signal. A farmer records what they can see - symptoms,
severity, growth stage, recent water conditions and an optional photo - and receives a
risk score, the exact indicators that contributed to it, the gaps in the evidence, and
conservative next steps.

> **Important:** this is preliminary, rule-based decision support. It does **not**
> diagnose pests, diseases or nutrient disorders, and it does **not** recommend
> pesticides, products or doses. Always confirm with a qualified local agriculture
> expert or extension officer. See [Responsible-use boundaries](#responsible-use-boundaries).

It runs in the browser and also packages as an installable **Windows desktop app**
(Electron, with its own local API and persistent storage on the PC) and an installable
**Android app** (Capacitor, connecting to a server on the local network or on Cloud Run).
Prebuilt installers, install scripts and checksums live in [`setup/`](setup/README.md).

---

## Contents

- [What it does](#what-it-does)
- [Responsible-use boundaries](#responsible-use-boundaries)
- [Architecture](#architecture)
- [Technology](#technology)
- [Repository layout](#repository-layout)
- [Quick start (no cloud account)](#quick-start-no-cloud-account)
- [Desktop app (Windows)](#desktop-app-windows)
- [Android app](#android-app)
- [Local-network server for phones](#local-network-server-for-phones)
- [Install package (setup/)](#install-package-setup)
- [Scripts](#scripts)
- [Configuration](#configuration)
- [Risk model](#risk-model)
- [Adding a crop strategy](#adding-a-crop-strategy)
- [Trend summaries](#trend-summaries)
- [Data storage](#data-storage)
- [API overview](#api-overview)
- [Security](#security)
- [Testing and quality checks](#testing-and-quality-checks)
- [Deploy to Cloud Run](#deploy-to-cloud-run)
- [Operations](#operations)
- [Known limitations and roadmap](#known-limitations-and-roadmap)

---

## What it does

- **Accounts** - register and sign in with email/password; sessions use short-lived JWTs.
- **Farms and crops** - create farms, add crops (tomato, rice, maize or a generic
  fallback), and keep planting details together.
- **Observations** - record symptoms with severity, growth stage, irrigation, rainfall,
  soil moisture, pest sightings, notes and an optional JPEG/PNG/WebP photo.
- **Explainable risk** - every observation is assessed by a crop-specific rule strategy.
  The result includes:
  - a 0-100 risk score and a level (`low`, `moderate`, `high`, `critical`);
  - the contributing indicators, each with its own point contribution and evidence;
  - plain-language guidance ordered by urgency;
  - explicit data gaps and a confidence label;
  - the rule-set id/version and the standard disclaimer.
- **History and trends** - crop pages show every observation, score history, symptom
  frequency and top recurring indicators. Trends compare the earlier and later parts of
  the history instead of relying on a single reading.
- **Dashboard** - farms, active crops, observations in the last seven days, crops needing
  attention, and the most recent observations.
- **Three data backends** - an in-memory store with demo data for zero-setup local work,
  a single-file JSON snapshot backend for the desktop app and LAN helper, and
  Firestore/Cloud Storage adapters for cloud deployment.
- **Installable apps** - a Windows desktop app with an embedded API and local data, and an
  Android app that connects to a LAN or Cloud Run server. Release files and install helpers
  are assembled in `setup/`.

The UI is a responsive "field notebook": warm paper tones, serif headings, large touch
targets, bottom navigation on small screens, and charts drawn with plain SVG (no chart
library).

---

## Responsible-use boundaries

These boundaries are part of the product, not fine print:

1. **Not a diagnosis.** Rules encode plausible associations between visible patterns and
   risk. They cannot distinguish pests, diseases, nutrient disorders, water stress or
   herbicide damage with confidence. The result is an early warning that says "look
   closer", not a label.
2. **No treatment prescriptions.** Guidance is deliberately conservative and never
   includes chemical product names, mixing instructions or doses. Critical results direct
   the user to a qualified expert instead.
3. **No image analysis.** Photos are stored as documentation for the farmer and their
   adviser. The model does not inspect pixels.
4. **A low score is not proof of health.** The UI says so explicitly when no rule matches.
   Symptoms not in the crop catalog are invisible to the model.
5. **Evidence gaps are shown.** Missing growth stage, irrigation, rainfall, soil moisture
   or comparison history lowers the confidence label and is listed on the result.
6. **Rule weights are heuristics, not validated probabilities.** The scores are ordinal
   warning levels. They have not been calibrated against field outcomes and must not be
   used for insurance, lending, regulatory or payment decisions.
7. **Human review is required for action.** The workflow encourages follow-up
   observations, photos and consultation. It does not replace an extension officer.
8. **Small rule catalog.** Only tomato, rice, maize and a generic fallback are covered in
   rule set `1.0.0`. Adding crops or changing weights requires agronomic review and new
   tests.

---

## Architecture

```
                         +--------------------------------------+
  Browser (React SPA) -> |  Express API + static client (Node)  |
  HTTPS, JSON, Bearer    |                                      |
                         |  Routes -> Zod validation            |
                         |         -> Services (ownership,       |
                         |            assessment, trends)        |
                         |         -> Risk engine (Strategy)     |
                         |         -> Repositories               |
                         |            memory | file | Firestore  |
                         |         -> ImageStore                 |
                         |            local disk | Cloud Storage |
                         +------------------+-------------------+
                                            |
                              +-------------+-------------+
                              |                           |
                       Cloud Firestore              Cloud Storage
                       (users, farms, crops,        (private bucket,
                        observations)                signed URLs)
```

In production the API also serves `client/dist`, so the browser, API and media URLs share
one origin. During development Vite runs on `:5173` and proxies `/api` and `/media` to the
API on `:8080`.

Packaging keeps the same code paths:

- The **Windows desktop app** embeds the Express server and the built SPA in Electron. It
  starts the API on `127.0.0.1` only, with `DATA_BACKEND=file` stored in `%APPDATA%` and
  images written to a local uploads folder.
- The **Android app** ships the built SPA inside a Capacitor WebView. It holds no farm data
  and sends every request to a server base URL entered in the app (LAN HTTP or HTTPS).
- `npm run serve:lan` runs the normal built server with the `file` backend on all
  interfaces so Android devices on the same Wi-Fi can connect without a cloud account.

### Layers

| Layer | Responsibility |
| --- | --- |
| `client/` | React pages, forms, charts and the API client. No business rules beyond presentation. |
| `shared/` | Domain types, request/response contracts, crop catalog (stages, symptoms, labels) and disclaimer. |
| `server/src/routes` | HTTP surface, authentication middleware, Zod request validation. |
| `server/src/services` | Ownership checks, observation creation, assessment orchestration, trends, dashboard, demo seed. |
| `server/src/risk` | Strategy registry, noisy-OR scoring engine, crop rule modules. |
| `server/src/repositories` | Repository interfaces plus `memory` and `firestore` adapters. |
| `server/src/storage` | `local` disk and GCS image stores behind one interface. |

The Strategy pattern is the extension point: each crop owns a `CropRiskStrategy` with its
own rule set. The engine, services, routes and client do not know which crop rules exist.

---

## Technology

| Area | Choice |
| --- | --- |
| Web client | React 18, TypeScript, Vite 7, React Router 7, hand-written CSS/SVG |
| API | Node.js, Express 4, TypeScript, Zod |
| Auth | `jose` HS256 JWTs, Node `scrypt` password hashing |
| Data | Cloud Firestore, JSON file snapshot, or in-memory repository |
| Images | Local disk (`/media`) or private Cloud Storage with V4 signed URLs |
| Desktop | Electron 45, electron-builder 26 (NSIS x64), esbuild-bundled main process |
| Android | Capacitor 9, `@capacitor/app`, Gradle/AGP 9.4, minSdk 26, target/compile SDK 37 |
| Tests | Vitest + Supertest |
| Packaging | npm workspaces, esbuild, NSIS installer, debug APK, single Docker image |
| Deployment | Cloud Build, Artifact Registry, Cloud Run |

Node.js **24+** is required (`engines`), matching the Docker base image
`node:24-bookworm-slim`. Building the Android app additionally needs JDK 21 and Android SDK
platform 37 with build-tools 37.0.0. The packaged Windows app needs none of these on the
user's PC because Electron bundles its own runtime.

---

## Repository layout

```
.
├── client/                  React SPA
│   ├── public/              favicon.svg, robots.txt
│   └── src/
│       ├── api/client.ts    typed fetch wrapper, token handling, media URLs
│       ├── auth/            auth context
│       ├── components/      layout, cards, charts, forms, UI primitives
│       ├── pages/           dashboard, farms, crops, observations, trends, about
│       └── styles.css       design system
├── server/                  Express API
│   ├── src/
│   │   ├── auth/            scrypt hashing, JWT issuing/verification
│   │   ├── middleware/      auth, validation, errors, rate limiting
│   │   ├── repositories/    interfaces, memory adapter, Firestore adapter
│   │   ├── risk/            engine, shared rules, per-crop strategies, tests
│   │   ├── routes/          auth, farms, crops, observations, uploads, dashboard, meta
│   │   ├── services/        business logic, trends, seed data
│   │   ├── storage/         image store adapters
│   │   ├── app.ts           middleware, static client, SPA fallback
│   │   └── index.ts         composition root
│   └── esbuild.config.mjs   production server bundle
├── shared/src/              domain.ts, api.ts, catalog.ts
├── desktop/                 Electron shell (main/preload, builder config)
│   ├── src/                 main.ts embeds the API; preload.ts exposes platform info
│   └── electron-builder.yml NSIS installer, icons, packaged files
├── android/                 Capacitor native Android project (generated + synced)
├── capacitor.config.ts      Capacitor app id, WebView, cleartext/LAN settings
├── scripts/                 build-android, assemble-setup, serve-lan, generate-assets
├── assets/                  Generated Capacitor icon/splash source PNGs
├── resources/               Source SVG artwork for icons and splash screens
├── setup/                   Install-ready Windows EXE, Android APK, checksums,
│                            install scripts (bat/ps1) and setup/README.md
├── Dockerfile               multi-stage image (client + API, Node 24)
├── cloudbuild.yaml          build, push, deploy to Cloud Run
├── firestore.rules          deny direct client access
├── firestore.indexes.json   composite indexes used by the adapters
├── firebase.json            rules/index deployment config
└── .env.example             configuration reference
```

---

## Quick start (no cloud account)

### 1. Install

Requires Node.js **24 or newer** (npm is bundled). For the Android build see the
prerequisites under [Android app](#android-app).

```bash
npm install
```

The default configuration needs no cloud services and no `.env` file. Copy the example
only if you want to change ports, demo credentials or backends:

```bash
cp .env.example .env
# Windows PowerShell: Copy-Item .env.example .env
```

### 2. Run both workspaces

```bash
npm run dev
```

- Web client: <http://localhost:5173>
- API: <http://localhost:8080/api/health>

Vite proxies `/api` and `/media` to the API, so the browser sees one origin.

### 3. Sign in with the demo account

```
Email:    demo@cropcare.local
Password: demo12345
```

The memory backend seeds two farms, three crops (tomato, rice, maize) and ten
observations with different risk levels on first start. All records are lost when the API
restarts; uploaded files remain under `.data/uploads` but become orphaned. Set
`SEED_DEMO=false` to start empty, or switch to Firestore for persistence.

### 4. Production-like local run

```bash
npm run build
npm start
# open http://localhost:8080
```

`npm run build` typechecks all workspaces, builds the client with Vite and bundles the
server with esbuild. `npm start` runs the bundle, which serves the SPA and API together.

### 5. Docker (optional)

```bash
docker build -t cropcare-insight .
docker run --rm -p 8080:8080 \
  -e JWT_SECRET="replace-with-at-least-32-characters" \
  cropcare-insight
```

The image defaults to the memory backend, so it is a demo container only. Add Firestore
and Cloud Storage environment variables for a persistent deployment.

---

## Desktop app (Windows)

The desktop app wraps the built React client and the Express API in an Electron shell.
Everything runs on the PC; the user needs no cloud project, no separate server and no
Node.js installation. The packaged app is a Windows 10/11 x64 installer (`NSIS`, assisted
wizard, per-user install without administrator rights, Start menu and Desktop shortcuts).

```bash
npm run desktop        # build client + Electron shell, then launch unpackaged
npm run build:desktop  # build the NSIS installer into desktop/release/
```

`build:desktop` runs the client build and `electron-builder --win nsis --x64` using
`desktop/electron-builder.yml`. Output:
`desktop/release/CropCare-Insight-Setup-0.1.0-x64.exe`. On a PC that has code-signing
certificates installed, set `CSC_IDENTITY_AUTO_DISCOVERY=false` to force an unsigned
local build. Unsigned installers trigger Windows SmartScreen ("More info" > "Run anyway").

Runtime behaviour:

- The embedded server binds to **`127.0.0.1` only** on an ephemeral port (fixed with
  `CROPCARE_DESKTOP_PORT`), so other devices on the LAN cannot reach the desktop app.
- `DATA_BACKEND=file`, local disk images, the packaged client from
  `resources/client`, and a persistent random `jwt-secret`. First run seeds the demo
  account unless `SEED_DEMO=false`.
- A single-instance lock focuses the existing window. Closing the window shuts down the
  embedded API gracefully.
- In-app navigation is restricted to the embedded server; external links open in the
  system browser; all device permission requests are denied (photos use the normal file
  picker). The application menu offers reload/fullscreen (plus DevTools when unpackaged).

Local data (kept outside the install folder, so upgrades and uninstalls preserve it):

| Path under `%APPDATA%\CropCare Insight\` | Contents |
| --- | --- |
| `data\cropcare-data.json` | Accounts, farms, crops, observations and assessments. |
| `uploads\` | Uploaded observation photos. |
| `jwt-secret` | Random key used to sign local sessions. |

The JSON snapshot is written atomically after every change (temp file + rename). If it is
ever unreadable, the app keeps it as `cropcare-data.json.corrupt-<timestamp>` and starts
with an empty dataset. There is no automatic backup: close the app and copy `data\` and
`uploads\` to back it up. The NSIS installer keeps app data on uninstall
(`deleteAppDataOnUninstall: false`); delete `%APPDATA%\CropCare Insight` to erase it.

Advanced overrides: `CROPCARE_DESKTOP_DATA_DIR` (portable/test data folder),
`CROPCARE_DESKTOP_PORT` (fixed loopback port) and `SEED_DEMO=false`.

---

## Android app

The Android app is a Capacitor shell around the same React client. It stores no farm data
on the device; it calls a CropCare API whose base URL is configured inside the app.

- **Support:** Android 8.0+ (API 26), compiled and targeted against API 37.
- **Server connection:** the first sign-in screen (and Create account) includes a **Server
  connection** card. Enter the API base URL, for example `http://192.168.1.20:8080` for a
  LAN server or `https://<service>-<hash>.<region>.run.app` for Cloud Run. The app calls
  `GET /api/health` and saves the address only when a CropCare server answers; sign-in
  buttons stay disabled until it does. Changing the address clears the old session.
- **LAN HTTP support:** the WebView origin is `https://localhost`. `capacitor.config.ts`
  enables `server.cleartext` and `android.allowMixedContent`; `cap sync` writes
  `android/app/src/main/res/xml/network_security_config.xml`
  (`cleartextTrafficPermitted="true"`) and the manifest references it plus
  `usesCleartextTraffic="true"`. This is required for plain-HTTP LAN servers; prefer
  HTTPS (Cloud Run) on untrusted networks.
- **Back button/gesture:** `client/src/components/NativeBackHandler.tsx` uses
  `@capacitor/app` to step back through the SPA and exit from top-level screens.
  `@capacitor/app` must stay in the **root** `package.json` (not only `client/`), because
  the Capacitor CLI registers native plugins from the root project's dependencies.
- **CORS:** the Android WebView sends `Origin: https://localhost`. The server's default
  CORS allow-list includes `https://localhost`, `http://localhost` and
  `capacitor://localhost`; keep them if you set `CORS_ORIGINS`.

Build:

```bash
npm run build:android   # -> setup/CropCare-Insight-0.1.0-android.apk
```

`scripts/build-android.mjs` builds the client, runs `cap sync android`, re-applies the
Android patches, runs Gradle `assembleDebug` and copies the APK into `setup/`.

Build prerequisites on Windows:

- JDK 21, found via `JAVA_HOME` or `%LOCALAPPDATA%\CropCareBuildTools\jdk21`.
- Android SDK with platform `android-37.0` and build-tools `37.0.0`, found via
  `ANDROID_HOME`, `ANDROID_SDK_ROOT` or `%LOCALAPPDATA%\Android\Sdk`.
- The Gradle 9.8.2 wrapper distribution. A cached zip at
  `%LOCALAPPDATA%\CropCareBuildTools\downloads\gradle-9.8.2-all.zip` is used when present;
  otherwise Gradle downloads it.
- On Windows the build runs in an ASCII temp folder under `%TEMP%\opencode\cropcare-android-build`
  because Gradle's wrapper cannot start from paths with non-ASCII characters. The script
  copies the `android/` project and only the Capacitor packages referenced by
  `capacitor.settings.gradle`, so Gradle never writes build output into the repository's
  `node_modules`. The temp folder is removed after a successful build and kept for
  inspection after a failure.

The APK produced is **debug-signed**. It can be sideloaded or installed over ADB (see
`setup/Install-Android.bat`), but it is not Play-Store-ready and debug signing is not proof
of origin. For distribution, configure your own release keystore in
`android/app/build.gradle` and build a signed release APK or AAB.

---

## Local-network server for phones

`npm run serve:lan` starts the built API and client on all interfaces so an Android phone
on the same Wi-Fi can use CropCare Insight without a cloud account:

```bash
npm run serve:lan
# Data file:  .data\lan\cropcare-data.json
# Phone URL:  http://<PC-LAN-IP>:8080
```

- Builds the server/client first if `server/dist` or `client/dist` is missing.
- Uses `DATA_BACKEND=file`, `HOST=''` (all interfaces), port `8080`
  (`CROPCARE_LAN_PORT` to change), local images and a generated `jwt-secret` kept between
  restarts under `.data/lan/`. Demo seeding follows `SEED_DEMO` (default `true`).
- Adds `http://localhost:<port>`, `http://127.0.0.1:<port>`, `https://localhost`,
  `http://localhost` and `capacitor://localhost` to CORS unless `CORS_ORIGINS` is set.
- On first start, allow Node.js through Windows Firewall for **Private** networks, or:

  ```powershell
  New-NetFirewallRule -DisplayName "CropCare LAN server (TCP 8080)" -Direction Inbound -Protocol TCP -LocalPort 8080 -Action Allow -Profile Private
  ```

- LAN mode is **plain HTTP** and has no transport encryption. Use it only on a trusted
  network with test/real accounts you control. Use Cloud Run (HTTPS) for anything else.
- The desktop app's embedded server is loopback-only and cannot be used as a phone server.

---

## Install package (setup/)

`setup/` is the ready-to-share install folder. Run `npm run build:setup` to build both
apps and refresh it (`build:desktop` -> `build:android` -> `setup:assemble`).
`npm run setup:assemble` on its own copies `desktop/release/CropCare-Insight-Setup-0.1.0-x64.exe`
into `setup/`, verifies the APK already there, and rewrites `setup/SHA256SUMS.txt`.

| File in `setup/` | Purpose |
| --- | --- |
| `CropCare-Insight-Setup-0.1.0-x64.exe` | Windows desktop installer (unsigned). |
| `CropCare-Insight-0.1.0-android.apk` | Android app (debug-signed). |
| `Install-Desktop.bat` / `.ps1` | Verifies the installer checksum, then launches the wizard (optional `-Silent`). |
| `Install-Android.bat` / `.ps1` | Verifies the APK checksum and installs via `adb` if a device is connected (optional `-Serial`); otherwise prints manual sideloading steps. |
| `SHA256SUMS.txt` | SHA-256 checksums for both binaries (`sha256sum -c` compatible). |
| `README.md` | End-user and maintainer guide: installation, SmartScreen/Play Protect warnings, first sign-in, server setup, firewall, checksums, rebuild steps and troubleshooting. |

The install scripts use `powershell.exe` and work without changing execution policy.
End-user steps and troubleshooting are covered in [`setup/README.md`](setup/README.md).

---

## Scripts

Run from the repository root:

| Script | What it does |
| --- | --- |
| `npm run dev` | Runs API (`tsx watch`) and client (Vite) together. |
| `npm run dev:server` | API only. |
| `npm run dev:client` | Client only. |
| `npm run build` | Builds client, then typechecks and bundles the server. |
| `npm start` | Starts the built API and serves `client/dist`. |
| `npm test` | Runs the server test suites (Vitest). |
| `npm run typecheck` | Typechecks shared, server, client and desktop workspaces. |
| `npm run desktop` | Builds client + Electron shell and runs the desktop app unpackaged. |
| `npm run build:desktop` | Builds the client and the Windows NSIS installer (`desktop/release/`). |
| `npm run android:sync` | Builds the client and runs `capacitor sync android`. |
| `npm run build:android` | Builds the client, syncs Android, runs Gradle and copies the debug APK to `setup/`. |
| `npm run setup:assemble` | Copies the desktop installer into `setup/`, verifies the APK and writes `setup/SHA256SUMS.txt`. |
| `npm run build:setup` | Runs `build:desktop`, `build:android` and `setup:assemble` in sequence. |
| `npm run serve:lan` | Runs the built server on all interfaces with the `file` backend for phones on the LAN. |
| `npm run assets:generate` | Regenerates desktop icons and Capacitor icon/splash source images from `resources/*.svg`. |

Workspace-specific commands are available with `npm run <script> -w @cropcare/<name>`
(`shared`, `server`, `client`, `desktop`).

---

## Configuration

The server loads `.env` from the current working directory and then the repository root.
Environment variables override `.env`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` enables production JWT requirements and proxy trust. |
| `PORT` | `8080` | API/static server port (`0` picks a free port; used by the desktop app). |
| `HOST` | unset (all interfaces) | Bind address. Leave unset for LAN/Cloud Run; the desktop app passes `127.0.0.1`. |
| `DATA_BACKEND` | `memory` | `memory`, `file` or `firestore`. |
| `STORAGE_BACKEND` | `local` | `local` or `gcs`. |
| `JWT_SECRET` | random in dev | HS256 signing secret. **Required in production, minimum 32 characters.** |
| `JWT_TTL_HOURS` | `12` | Session lifetime. |
| `CORS_ORIGINS` | `http://localhost:5173,https://localhost,http://localhost,capacitor://localhost` | Comma-separated browser origins; `*` allows all. Same-origin always works. Keep the Capacitor origins when overriding. |
| `LOCAL_DATA_FILE` | `.data/cropcare-data.json` | JSON snapshot for `DATA_BACKEND=file` (resolved from the working directory; desktop/LAN set their own). |
| `LOCAL_UPLOAD_DIR` | `.data/uploads` | Local image directory (resolved from the process working directory). |
| `MAX_UPLOAD_MB` | `5` | Maximum decoded image size; also sizes the JSON body limit. |
| `CLIENT_DIST` | `client/dist` | Built SPA directory; auto-detected. |
| `SEED_DEMO` | `true` | Seeds the demo account on memory and file backends. Ignored for Firestore. |
| `DEMO_EMAIL` | `demo@cropcare.local` | Demo account email. |
| `DEMO_PASSWORD` | `demo12345` | Demo account password. |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error`. Logs are one JSON object per line. |
| `GCP_PROJECT_ID` | - | Required for Firestore unless the emulator host is set. |
| `FIRESTORE_DATABASE_ID` | `(default)` | Optional named Firestore database. |
| `STORAGE_BUCKET` | - | Required when `STORAGE_BACKEND=gcs`. |
| `FIRESTORE_EMULATOR_HOST` | - | For example `127.0.0.1:8081`; skips production credentials. |

Desktop-only overrides (not `.env`): `CROPCARE_DESKTOP_PORT`,
`CROPCARE_DESKTOP_DATA_DIR`, `SEED_DEMO=false`. LAN helper override:
`CROPCARE_LAN_PORT` (and `CORS_ORIGINS`). See [`setup/README.md`](setup/README.md).

Client-side overrides (put them in `client/.env.local`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | same origin | Absolute API base, e.g. `https://api.example.com`. Leave empty when the API serves the client. |
| `API_PROXY_TARGET` | `http://localhost:8080` | Vite dev/preview proxy target (read by `vite.config.ts`). |

> **Production secret:** `NODE_ENV=production` refuses to start without a
> `JWT_SECRET` of at least 32 characters. Generate one with
> `openssl rand -base64 48` and store it in Secret Manager, not in the image.

---

## Risk model

### Evaluation pipeline

1. The observation service validates the crop, growth stage and symptom codes against the
   shared crop catalog, and rejects future timestamps.
2. It loads the five most recent prior observations for that crop (score, level, time) and
   calls the crop's strategy.
3. Each rule in the strategy runs `match(input)`. A match returns an evidence sentence and
   an optional severity. Rules may inspect symptoms, combinations, context or recent
   score history.
4. A matched rule gets a severity factor: `mild = 0.45`, `moderate = 0.75`,
   `severe = 1.0`. Context and trend rules have no severity, so their factor is `1.0`.
5. The rule's working probability is `p = min(0.95, weight x factor)`.
6. Matched rules are sorted strongest first and combined with a noisy-OR:

   ```
   score = 100 x (1 - product(1 - p_i))
   ```

7. Each indicator's contribution is its **marginal** increase in score in that order.
   Contributions are rounded, and any rounding drift is applied to the largest
   contribution, so **the displayed contributions always sum exactly to the score**.
8. The level is derived from the score:

   | Score | Level |
   | --- | --- |
   | `< 25` | Low |
   | `25-49` | Moderate |
   | `50-74` | High |
   | `>= 75` | Critical |

9. **Escalation:** if a rule is marked `escalate` and was recorded as `severe`, the
   level is raised to at least **high**, even when the numeric score is below 50. The
   summary explains that the escalation happened. The score itself is not changed.
10. Data gaps are collected (missing growth stage, irrigation, rainfall, soil moisture or
    prior history). Confidence is `good` with no gaps, `moderate` with 1-2 gaps and
    `limited` with 3 or more. A single-symptom moderate-or-higher result is capped at
    `moderate` confidence.
11. Guidance combines level-specific advice with advice from matched rules, removes exact
    duplicates, sorts by priority (`now`, `soon`, `monitor`, `consult`) and keeps at most
    seven items while preserving a consult item.

The assessment stores its `ruleSetId`, `ruleSetVersion` and `evaluatedAt`, and is treated
as an immutable snapshot. Changing a rule later affects new observations only.

### Worked example

A tomato observation with **brown leaf spots, severe**, adequate irrigation, no recent
rain, adequate soil moisture and no previous observation:

- Only `tomato_brown_leaf_spots` matches. Weight `0.42`, severity factor `1.0`, so
  `p = 0.42`.
- Score: `100 x (1 - (1 - 0.42)) = 42` -> **Moderate**.
- Indicator contribution: `42` points, with the evidence "Brown or dark leaf spots
  recorded as severe."
- Data gap: "No earlier observation is available for comparison." -> confidence
  **moderate**.
- Guidance includes inspecting leaf undersides today and recording a follow-up in 2-3
  days, plus the standard "consult an expert if it spreads" advice.

The same symptom with heavy rainfall also matches the wet-conditions combination rule, so
both the weight and the severity factor compound. This is why the observation form asks
for context: it changes both the score and the explanation.

### Why noisy-OR?

It combines independent warning signs without allowing them to exceed 100, and it keeps
each rule's marginal contribution explainable. A weighted average would hide the effect
of adding a second, independent signal; a plain sum could exceed 100 and make
contributions meaningless.

---

## Adding a crop strategy

The engine is generic. Adding a crop touches its catalog definition and one strategy
module; the routes, services, dashboard and client render whatever the catalog exposes.

1. **Add the crop type** in `shared/src/domain.ts` (`CROP_TYPES`).
2. **Describe the crop** in `shared/src/catalog.ts`: label, emoji, growth stages and the
   symptom catalog with stable codes, labels and descriptions.
3. **Write the strategy** at
   `server/src/risk/strategies/<crop>.ts`. Start from `createStrategy` and compose:

   ```ts
   export const cassavaStrategy: CropRiskStrategy = createStrategy({
     cropType: 'cassava',
     ruleSetId: 'cassava',
     ruleSetVersion: '1.0.0',
     rules: [...CASSAVA_RULES, ...contextRules(), ...trendRules()],
     levelGuidance: LEVEL_GUIDANCE,
     disclosure: BASE_DISCLOSURE,
   });
   ```

   A rule has a stable `id`, a user-facing `label`, a `kind`
   (`symptom` / `combination` / `context` / `trend`), a weight, a match function, an
   `explanation`, optional guidance, and optional `escalate`. Use the helpers in
   `server/src/risk/rules.ts` (`atLeast`, `anySymptom`, `describe`, `guidance`) so evidence
   reads consistently.
4. **Register it** in `server/src/risk/index.ts`. The `other` strategy is the required
   fallback, so a missing crop type never crashes the API.
5. **Update validation surfaces** if they enumerate types explicitly (for example the
   `z.enum([...])` in `server/src/schemas.ts`). Prefer the shared `CROP_TYPES` constant so
   this does not drift.
6. **Add tests** in `server/src/risk/engine.test.ts` (or a dedicated file): a low-risk
   baseline, a representative combination, severity sensitivity, escalation and the
   contribution-sum invariant. Bump `ruleSetVersion` whenever an existing rule's meaning,
   weight or threshold changes.

Design rules of thumb: keep weights below the hard cap, use `escalate` sparingly for
patterns that should never be presented as low risk, and never encode a treatment dose in
guidance.

---

## Trend summaries

Trends are computed on read from stored observations, not persisted separately.

- The latest **12 observations** are used, oldest to newest.
- With **fewer than four** points, the trend compares the first and last scores.
- With **four or more**, it averages the earlier half and the later half.
- `delta` is the rounded difference (later minus earlier). `+6` or more is `worsening`,
  `-6` or less is `improving`, otherwise `stable`. Fewer than two points is
  `insufficient_data`.
- The summary also includes average score, span in days, symptom frequency, the five most
  frequent indicators and a plain-language narrative.
- Observations store the assessment produced at creation time. Deleting an older
  observation does **not** rewrite later assessments, and a rule change does not re-score
  history. This preserves an audit trail but means trends can span rule-set versions; the
  version is stored on each assessment.

The same calculation powers the crop detail page, crop cards and dashboard.

---

## Data storage

### Memory backend (default)

- Data lives in process memory and disappears on restart.
- Demo data is seeded once per process when `SEED_DEMO=true`.
- Uploaded images are written under `.data/uploads` (configurable) and served from
  `/media`. The directory is git-ignored.
- Suitable for demos, local development and tests. **Never use it for production.**

### File backend (desktop + LAN helper)

Set `DATA_BACKEND=file` (optionally `LOCAL_DATA_FILE` and `LOCAL_UPLOAD_DIR`). The server
loads one JSON snapshot at startup, keeps it in memory and rewrites the snapshot atomically
after every mutation (temp file + rename, serialized writes). If the file is unreadable it is
moved aside as `<file>.corrupt-<timestamp>` and the server starts empty. Demo seeding works
like the memory backend.

This backend is used by the desktop app (`%APPDATA%\CropCare Insight\data\cropcare-data.json`)
and by `npm run serve:lan` (`.data\lan\cropcare-data.json`). It targets single-process use on
one computer; do not share the data file between processes or use it for multi-instance
hosting. Back it up by copying the data file (and uploads folder) while the process is
stopped.

### Firestore backend

Set:

```dotenv
DATA_BACKEND=firestore
GCP_PROJECT_ID=your-project
# FIRESTORE_DATABASE_ID=(default)   # optional named database
```

Collections: `users`, `farms`, `crops`, `observations`. Documents are mapped explicitly in
`server/src/repositories/firestore.ts`. Timestamps are stored as ISO-8601 strings, which
keeps ordering stable and the domain contracts simple.

Composite indexes required by the queries are in `firestore.indexes.json`:

| Collection | Fields |
| --- | --- |
| `farms` | `ownerId` ASC, `createdAt` DESC |
| `crops` | `ownerId` ASC, `createdAt` DESC |
| `crops` | `ownerId` ASC, `farmId` ASC, `createdAt` DESC |
| `observations` | `ownerId` ASC, `observedAt` DESC |
| `observations` | `ownerId` ASC, `cropId` ASC, `observedAt` DESC |
| `observations` | `ownerId` ASC, `farmId` ASC, `observedAt` DESC |

Deploy rules and indexes:

```bash
npx firebase-tools deploy --only firestore:rules,firestore:indexes --project <project-id>
```

The rules deny all direct client access because only the server's Admin SDK reads and
writes Firestore. Admin SDK credentials bypass rules, so do not expose them to a browser.

**Local emulator:** install Java 11+, run
`gcloud emulators firestore start --host-port=127.0.0.1:8081`, then set
`DATA_BACKEND=firestore`, `GCP_PROJECT_ID=demo-cropcare`,
`FIRESTORE_EMULATOR_HOST=127.0.0.1:8081` and optionally `STORAGE_BACKEND=local`. There is
no demo seed for Firestore; register an account through the UI.

### Image storage

| Backend | Behaviour |
| --- | --- |
| `local` | Validated image is written to `LOCAL_UPLOAD_DIR/<ownerId>/<uuid>.<ext>` and served from `/media`. Paths are unguessable but **not authenticated**; anyone with the URL can fetch the image. |
| `gcs` | Image is written to `crop-images/<ownerId>/<uuid>.<ext>` in a private bucket. Reads return a 1-hour V4 signed URL. |

Uploads are JSON data URLs (no multipart). The server checks the MIME type, decoded size
(default 5 MB) and magic bytes for JPEG, PNG and WebP. The client compresses selected
photos before upload to keep mobile requests small.

If V4 signing fails (for example the runtime service account lacks
`iam.serviceAccounts.signBlob`), the adapter falls back to a plain
`https://storage.googleapis.com/<bucket>/<path>` URL. That URL only works for public
objects, so fix the signing permission rather than making the bucket public.

---

## API overview

Base path: `/api`. Authenticated routes require
`Authorization: Bearer <token>`. JSON errors use:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": {} } }
```

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | No | Status, active backends and rule-set versions. |
| `POST` | `/auth/register` | No | Create an account; returns `{ token, user }`. Rate-limited. |
| `POST` | `/auth/login` | No | Sign in; returns `{ token, user }`. Rate-limited. |
| `GET` | `/auth/me` | Yes | Current public user. |
| `GET` | `/farms` | Yes | Farms with crop counts and latest observation time. |
| `POST` | `/farms` | Yes | Create a farm. |
| `GET` | `/farms/:farmId` | Yes | Farm plus crop summaries. |
| `PATCH` | `/farms/:farmId` | Yes | Update farm details. |
| `DELETE` | `/farms/:farmId` | Yes | Delete farm, its crops, observations and images. |
| `GET` | `/crops?farmId=` | Yes | Crop summaries, optionally filtered by farm. |
| `POST` | `/crops` | Yes | Create a crop. |
| `GET` | `/crops/:cropId` | Yes | Crop, farm, observations and full trend summary. |
| `PATCH` | `/crops/:cropId` | Yes | Update variety, planting date, area or status. |
| `DELETE` | `/crops/:cropId` | Yes | Delete crop, observations and images. |
| `GET` | `/observations?cropId=&limit=` | Yes | Observations, newest first (`limit` 1-100, default 50). |
| `POST` | `/observations` | Yes | Record an observation and compute its assessment. |
| `GET` | `/observations/:observationId` | Yes | One observation with resolved image URL. |
| `DELETE` | `/observations/:observationId` | Yes | Delete an observation and its image. |
| `POST` | `/uploads` | Yes | Upload a base64 image; returns `{ imagePath, url }`. Rate-limited. |
| `GET` | `/dashboard` | Yes | Dashboard stats, crops, priority crops, recent observations. |
| `GET` | `/meta/crops` | No | Crop catalog, stages, symptoms and role choices. |
| `GET` | `/meta/ruleset` | No | Rule-set ids/versions and rule counts per crop. |

### Example: create an observation

```bash
TOKEN="<token from /api/auth/login>"
CROP_ID="<crop id from /api/crops>"

curl -s http://localhost:8080/api/observations \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "cropId": "'"$CROP_ID"'",
    "observedAt": "2026-10-26T08:30:00.000Z",
    "growthStage": "fruiting",
    "symptoms": [{ "code": "brown_leaf_spots", "severity": "severe" }],
    "context": {
      "irrigation": "adequate",
      "rainfall": "none",
      "soilMoisture": "adequate",
      "pestSighted": false
    },
    "notes": "Spots on lower leaves only.",
    "imagePath": null
  }'
```

The response `{ "observation": { ... } }` includes `assessment.score`,
`assessment.level`, `assessment.indicators[]` (with `contribution`, `evidence` and
`explanation`), `assessment.guidance[]`, `assessment.dataGaps[]`,
`assessment.confidence`, and the rule-set id/version.

Observation creation validates that symptom codes belong to the crop catalog, the growth
stage is valid for that crop, and the timestamp is not in the future (5-minute tolerance).

---

## Security

Implemented:

- **Passwords:** `scrypt` with `N=16384, r=8, p=1`, a 16-byte random salt and a 64-byte
  key, stored as `scrypt$N$r$p$salt$hash`. Comparison is timing-safe. Unknown emails are
  checked against a dummy hash so login timing does not reveal account existence.
- **Sessions:** HS256 JWT with issuer, audience, subject, issued-at and expiry; the server
  verifies the user still exists on every request. Production requires a 32+ character
  secret.
- **Authorization:** every farm, crop and observation lookup checks `ownerId`. Image
  paths must be prefixed by the authenticated owner id before they can be attached.
- **Input validation:** Zod schemas use `.strict()` and enforce lengths, enums, UUIDs,
  area/date sanity and a maximum of ten unique symptoms per observation.
- **Uploads:** MIME allow-list, magic-byte check, decoded size limit and per-IP rate limit.
- **HTTP hardening:** Helmet with a production CSP, no `x-powered-by`, same-site
  resource policy, no-referrer policy, CORS allow-list, compression and JSON body limits.
- **Rate limits:** registration 10 per 15 minutes, login 20 per 15 minutes, uploads 40 per
  15 minutes per IP. In-memory and **per instance**; not a shared limiter.
- **Firestore rules:** deny all direct client reads/writes; the server is the only writer.
- **Secrets:** `JWT_SECRET` is read from the environment and mounted from Secret Manager
  in the Cloud Run deployment. The demo account is disabled in production by
  `SEED_DEMO=false`.
- **Logs:** structured JSON with request ids; tokens and passwords are not logged.
- **No CSRF surface for the API:** authentication uses a bearer header, not cookies.
- **Desktop hardening:** the embedded API listens only on `127.0.0.1`; Electron runs with
  `contextIsolation`, `sandbox`, `nodeIntegration: false` and no `webviewTag`, restricts
  navigation to the embedded origin, denies permission requests and opens external links in
  the system browser. A single-instance lock prevents competing local servers.
- **LAN helper scope:** `serve:lan` uses plain HTTP on all interfaces for a trusted local
  network only. The Android app permits cleartext/mixed content to reach such servers; use
  HTTPS (Cloud Run) elsewhere.
- **Release artifacts:** the Windows installer is unsigned and the Android APK is
  debug-signed. `setup/SHA256SUMS.txt` and the install scripts detect corrupted downloads,
  not a malicious publisher. Sign the installer with a code-signing certificate and the APK
  with a private release keystore before distributing beyond trusted testers.

Not implemented (important before a public launch):

- Email verification, password reset, refresh tokens, MFA or server-side session revocation.
  Logout clears the client token; the JWT remains valid until expiry (default 12 hours).
- The web client stores the JWT in `localStorage`. A successful XSS could read it. Prefer
  an httpOnly, `SameSite` cookie exchange with CSRF protection for a hardened deployment.
- Shared/distributed rate limiting, abuse detection and CAPTCHA.
- Audit logging, account deletion, data export, retention policies and consent capture.
- Secrets rotation automation and per-environment isolation.
- Content Security Policy is enabled only when the API serves the built client; in Vite
  development there is no CSP.

---

## Testing and quality checks

```bash
npm run typecheck   # shared + server + client + desktop
npm test            # 37 server tests
npm run build       # client typecheck/bundle + server typecheck/bundle
```

The suites cover:

- health, registration validation, bearer-token enforcement and the current-user endpoint;
- farm/crop/observation CRUD and ownership isolation between two accounts;
- observation validation, image upload (magic bytes, size) and image cleanup;
- assessment creation, indicator contribution sums, escalation and guidance;
- dashboard aggregates and trend direction/math (`trendService.test.ts`);
- risk-engine invariants (`engine.test.ts`), including low-risk and critical cases;
- file repository persistence, reload, atomic writes and corrupt-file recovery
  (`file.test.ts`).

Packaging checks (Windows): `setup/Install-Desktop.ps1 -Silent` verified the installer's
SHA-256 and installed the app; the installed build was then checked for embedded API health,
loopback-only binding (`127.0.0.1`, unreachable on LAN IPs), default data under
`%APPDATA%\CropCare Insight`, demo sign-in with the desktop footnote, and a newly created
farm persisting across a restart. Uninstall removed the install folder, shortcuts and
uninstall registry entry while keeping `%APPDATA%\CropCare Insight` as documented.
`Install-Android.ps1` and `Install-Android.bat` verified the APK checksum and, with no device
attached (including a cold adb daemon start), printed the manual install steps and exited 0.
The Android APK was built by `scripts/build-android.mjs` and verified from package metadata
(application id, version 0.1.0 / versionCode 1, minSdk 26, target/compile SDK 37,
cleartext/network-security config, embedded `capacitor.config.json` and the registered
`@capacitor/app` plugin/class), plus `apksigner verify` for its debug signature. No Android
device or emulator was available in this environment, so on-device install, network and
Back-button flows have not been exercised here. The Docker image was not built in the
packaging pass.

The Docker build runs the tests, so a failing suite blocks deployment. `npm audit
--omit=dev` reported zero known vulnerabilities at the time of writing. A manual browser
pass covered demo login, dashboard, crop detail, the explainability view, observation
creation, photo display and client-side navigation. A Lighthouse run on the observation
detail page measured Accessibility 0.95 and Best Practices 1.0. The flagged items were then
addressed: the muted and risk colour tokens were darkened to at least 4.5:1 against their
surfaces, guidance group labels changed from `h4` to `h3` to remove the heading-level skip,
and `client/public/robots.txt` was added. Re-run Lighthouse locally to confirm the result
with your browser version.

---

## Deploy to Cloud Run

The deployment uses one container that serves the SPA and API. Firestore and Cloud Storage
hold state. Cloud Build builds/pushes the image and deploys the service.

### Prerequisites

- A Google Cloud project with billing enabled.
- `gcloud` CLI authenticated (`gcloud auth login`) and a project selected.
- Docker is **not** required locally; Cloud Build builds the image.
- Choose a region for Cloud Run, Firestore and the bucket. Examples use `asia-south1`.

```bash
export PROJECT_ID="your-project-id"
export REGION="asia-south1"
export BUCKET="your-globally-unique-cropcare-bucket"
export SERVICE="cropcare-insight"
gcloud config set project "$PROJECT_ID"
```

### 1. Enable APIs

```bash
gcloud services enable \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com \
  firestore.googleapis.com \
  storage.googleapis.com \
  secretmanager.googleapis.com \
  iam.googleapis.com
```

### 2. Create Firestore and the image bucket

```bash
# Firestore location is permanent for the database.
gcloud firestore databases create \
  --location="$REGION" \
  --type=firestore-native

gcloud storage buckets create "gs://$BUCKET" \
  --location="$REGION" \
  --uniform-bucket-level-access \
  --public-access-prevention

gcloud artifacts repositories create cropcare \
  --location="$REGION" \
  --repository-format=docker
```

If the project already has a Firestore database or an Artifact Registry repository, skip
the corresponding command.

### 3. Create the runtime service account and permissions

```bash
export RUNTIME_SA="cropcare-run@$PROJECT_ID.iam.gserviceaccount.com"

gcloud iam service-accounts create cropcare-run \
  --display-name="CropCare Cloud Run runtime"

# Firestore reads/writes.
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:$RUNTIME_SA" \
  --role="roles/datastore.user"

# Image object create/read/delete in the bucket only.
gcloud storage buckets add-iam-policy-binding "gs://$BUCKET" \
  --member="serviceAccount:$RUNTIME_SA" \
  --role="roles/storage.objectAdmin"

# Required for V4 signed URL generation (signBlob) with the runtime identity.
gcloud iam service-accounts add-iam-policy-binding "$RUNTIME_SA" \
  --member="serviceAccount:$RUNTIME_SA" \
  --role="roles/iam.serviceAccountTokenCreator"
```

### 4. Create the JWT secret

```bash
openssl rand -base64 48 | tr -d '\n' \
  | gcloud secrets create cropcare-jwt-secret \
      --data-file=- \
      --replication-policy=automatic

gcloud secrets add-iam-policy-binding cropcare-jwt-secret \
  --member="serviceAccount:$RUNTIME_SA" \
  --role="roles/secretmanager.secretAccessor"
```

To rotate later, add a new version:
`gcloud secrets versions add cropcare-jwt-secret --data-file=-`. Existing sessions become
invalid because the signing key changes.

### 5. Let Cloud Build deploy

The default Cloud Build service account needs to push the image, deploy Cloud Run and act
as the runtime service account:

```bash
export PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
export BUILD_SA="$PROJECT_NUMBER@cloudbuild.gserviceaccount.com"

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:$BUILD_SA" \
  --role="roles/artifactregistry.writer"

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:$BUILD_SA" \
  --role="roles/run.admin"

gcloud iam service-accounts add-iam-policy-binding "$RUNTIME_SA" \
  --member="serviceAccount:$BUILD_SA" \
  --role="roles/iam.serviceAccountUser"
```

If your organization uses a custom Cloud Build service account, grant these roles to it
instead.

### 6. Deploy Firestore rules and indexes

```bash
npx firebase-tools deploy \
  --only firestore:rules,firestore:indexes \
  --project "$PROJECT_ID"
```

Firebase CLI must be authenticated for this project. You can also paste
`firestore.rules` into the Firebase console and create the indexes there. Index builds can
take several minutes.

### 7. Build and deploy

```bash
gcloud builds submit \
  --config cloudbuild.yaml \
  --substitutions=_BUCKET="$BUCKET",_REGION="$REGION",_SERVICE="$SERVICE" \
  --project "$PROJECT_ID"
```

The pipeline:

1. builds the Docker image (typecheck, client build, server bundle, tests);
2. pushes immutable `$BUILD_ID` and `latest` tags to
   `${REGION}-docker.pkg.dev/$PROJECT_ID/cropcare/cropcare-insight`;
3. deploys Cloud Run with `DATA_BACKEND=firestore`, `STORAGE_BACKEND=gcs`,
   `SEED_DEMO=false`, the bucket/project settings and `JWT_SECRET` from Secret Manager.

The runtime service account is hard-coded in `cloudbuild.yaml` as
`cropcare-run@$PROJECT_ID.iam.gserviceaccount.com`. Change it there if you use a different
name. Other defaults (`_REGION`, `_SERVICE`, `_REPO`, `_BUCKET`) are substitutions at the
top of the file.

### 8. Verify

```bash
export URL="$(gcloud run services describe "$SERVICE" \
  --region "$REGION" --format='value(status.url)')"
curl -s "$URL/api/health"
```

Expected shape:

```json
{
  "status": "ok",
  "dataBackend": "firestore",
  "storageBackend": "gcs",
  "riskEngineVersion": "tomato@1.0.0 | rice@1.0.0 | maize@1.0.0 | generic@1.0.0",
  "time": "..."
}
```

Open the service URL, register a new account (the demo seed is off in production) and
create a farm, crop and observation. Check that the image loads and that
`/api/meta/ruleset` reports the expected versions.

**Android against Cloud Run:** install the APK from `setup/` and enter the service URL in
the app's **Server connection** card. `cloudbuild.yaml` sets no `CORS_ORIGINS`, so the
server's default allow-list is active and includes the Capacitor origins
(`https://localhost`, `http://localhost`, `capacitor://localhost`). If you add
`CORS_ORIGINS` to the deployment, keep those three values in the list. No special config is
needed for `HOST`: an unset/empty host listens on all interfaces, as Cloud Run requires.

### Custom domain and access

The pipeline deploys with `--allow-unauthenticated` because the SPA is public. To keep the
service private, remove that flag, grant `roles/run.invoker` to the intended users, and put
an identity-aware proxy or load balancer in front. Map a custom domain with
`gcloud run domain-mappings create --service "$SERVICE" --domain <domain> --region "$REGION"`.

### Cost notes

- Cloud Run scales to zero (`--min-instances=0`), so idle cost is low but the first request
  after idle pays a cold start.
- Firestore and Cloud Storage bill per operation/storage; the composite indexes add
  storage.
- Image uploads are capped at 5 MB decoded; the JSON body limit is sized from
  `MAX_UPLOAD_MB` (about 7.5 MB with the default), and Cloud Run uses 512 MiB memory.
  Raise these deliberately if you enable larger photos.
- The in-memory backend is not a production mode: a restart loses data and every instance
  would have its own copy.

---

## Operations

- **Health:** `GET /api/health` reports the active backends and rule-set versions. The
  Docker image also has a `HEALTHCHECK`.
- **Logs:** JSON lines on stdout/stderr with `time`, `level`, `message`, `requestId`,
  method, path, status and duration. Cloud Run forwards them to Cloud Logging. Use
  `x-request-id` to correlate client reports.
- **Shutdown:** `SIGTERM` closes the HTTP server and exits within 10 seconds.
- **Backups:** enable Firestore backups/export and bucket retention or versioning for a
  real deployment. For desktop installs, back up `%APPDATA%\CropCare Insight` while the app
  is closed; for `serve:lan`, back up `.data\lan\` (data snapshot, uploads and `jwt-secret`).
  This MVP does not automate any of these backups.
- **Retention:** there is no automatic deletion of observations or images. Add a retention
  policy before collecting data from real users.
- **Monitoring:** add Cloud Monitoring alerts on 5xx rate, latency, instance count and
  Firestore errors. The app exposes no metrics endpoint; Cloud Run request logs are the
  starting point.
- **Index changes:** update `firestore.indexes.json` and deploy before rolling out code
  that needs a new composite index. Firestore returns a direct link to create missing
  indexes when a query fails.
- **Rule changes:** bump the strategy's `ruleSetVersion`, add tests and deploy. Historical
  assessments keep their original version.

---

## Known limitations and roadmap

Product and model:

- Rule weights and thresholds are expert heuristics, not a validated epidemiological
  model. Prospective field validation and calibration are the largest missing piece.
- No weather integration, satellite/NDVI input or image classification.
- Only tomato, rice, maize and a generic fallback; the symptom catalog is intentionally
  short. Crops and symptoms outside the catalog cannot be recorded.
- No local-language UI, voice input or SMS/USSD. The Windows desktop app works entirely
  offline, but the Android app needs a reachable server and has no offline data cache or
  PWA service worker.
- No yield, income or treatment-cost modelling, and no pesticide guidance by design.
- Roles (`farmer`, `student`, `field_user`) are descriptive only; there is no multi-user
  farm sharing or role-based access control.
- No agronomist review workflow or feedback loop from confirmed outcomes.

Engineering:

- No email verification, password reset, MFA, refresh tokens or account deletion.
- JWT in `localStorage`; no httpOnly cookie/CSRF design.
- In-memory rate limiting per instance; no shared store.
- Trend calculations are O(observations) in the service and capped at 12 points; there is
  no paginated observation history beyond the 100-item API limit.
- Deleting an older observation does not recompute later assessments, and trends can mix
  rule-set versions.
- Local `/media` images are unauthenticated (unguessable paths only).
- No automated CI workflow file (the Docker build and `cloudbuild.yaml` are the gates),
  no E2E test suite and no load testing.
- Release signing and updates are not configured: the Windows installer is unsigned, the
  Android APK is debug-signed, and there is no iOS target, Play Store/AAB listing, auto-update
  channel or live Android device/emulator test coverage.
- No data export, retention tooling, audit log or privacy consent flow.

A sensible next iteration: validate the rule set with extension officers, add local
language and offline support, move sessions to httpOnly cookies, add password reset and a
shared rate-limit store, and instrument follow-up outcomes so the rules can be evaluated
against real field results.

---

## License

No license has been declared for this MVP. Add one before distributing or deploying it
publicly.
