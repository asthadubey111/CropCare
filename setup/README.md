# CropCare Insight 0.1.0 - install package

This folder contains everything needed to install CropCare Insight on Windows and
Android, plus scripts that verify the files and start a server for phones on your
local network.

| File | What it is |
| --- | --- |
| `CropCare-Insight-Setup-0.1.0-x64.exe` | Windows 10/11 x64 installer (assisted wizard, per-user install). Includes the desktop app, the local API and the web client. |
| `CropCare-Insight-0.1.0-android.apk` | Android 8.0+ (API 26+) app. Connects to a CropCare server that you run on your network or on Cloud Run. |
| `Install-Desktop.bat` / `Install-Desktop.ps1` | Checks the installer's SHA-256 and launches it. |
| `Install-Android.bat` / `Install-Android.ps1` | Checks the APK's SHA-256 and installs it through `adb` when a phone is connected; otherwise prints manual install steps. |
| `SHA256SUMS.txt` | SHA-256 checksums of the two app files. |

> CropCare Insight is preliminary, rule-based decision support. It is **not** a
> pest, disease or nutrient diagnosis, does not recommend pesticides or doses, and
> does not replace a qualified agriculture expert. See the main `README.md` for
> the full responsible-use boundaries.

---

## 1. Install on Windows (desktop)

1. Double-click **`Install-Desktop.bat`**. (You can also run the `.exe` directly.
   The script only checks the file and starts the same installer.)
2. If Windows shows **"Windows protected your PC"** (SmartScreen), choose
   **More info > Run anyway**. The installer is **not code-signed**, so Windows
   cannot verify its publisher. Only run it if you received this folder from a
   source you trust and the checksum check above passed.
3. Follow the installer wizard. It installs for the current user (no
   administrator password needed), lets you change the install folder, and adds
   Start menu and Desktop shortcuts.
4. Start **CropCare Insight**. On first launch the app creates a local account,
   demo farm data and the persistent data file on this computer.

### What the desktop app needs

Nothing else. The Windows app contains its own API and web client and keeps all
data on this computer. It does not use a cloud account and does not need Node.js.
It binds only to `127.0.0.1` on a random local port, so other devices cannot use
the desktop app as a server.

### First sign-in

```
Email:    demo@cropcare.local
Password: demo12345
```

The demo account is created the first time the app starts. You can also create
your own account on the **Create account** screen. Demo data is local to this PC.
To start without the demo account, set `SEED_DEMO=false` before launching (advanced).

### Where your data lives

Everything is stored under your Windows profile, outside the install folder:

| Path | Contents |
| --- | --- |
| `%APPDATA%\CropCare Insight\data\cropcare-data.json` | Accounts, farms, crops, observations and assessments (JSON). |
| `%APPDATA%\CropCare Insight\uploads\` | Uploaded observation photos. |
| `%APPDATA%\CropCare Insight\jwt-secret` | Random key used to sign local sessions. |

Notes:

- The data file is written atomically after every change. If it is ever damaged
  (for example by a disk error), the app moves it aside as
  `cropcare-data.json.corrupt-<timestamp>` and starts with an empty dataset.
- There is **no automatic backup and no encryption beyond your Windows account**.
  To back up, close the app and copy the `data` and `uploads` folders. To reset
  the app completely, close it and delete `%APPDATA%\CropCare Insight`.
- Uninstalling **keeps** your data by default so a reinstall keeps your records.
  Delete `%APPDATA%\CropCare Insight` yourself if you want everything removed.
- Installing a newer version over an old one keeps your data.
- Advanced overrides: `CROPCARE_DESKTOP_PORT` (fixed local port) and
  `CROPCARE_DESKTOP_DATA_DIR` (use another data folder).

### Uninstall

Open **Settings > Apps > Installed apps** (or **Apps & features**), select
**CropCare Insight** and choose **Uninstall**. You can also run the uninstaller
from the CropCare Insight Start menu folder.

### Windows requirements and notes

- Windows 10 or Windows 11, x64.
- The installer is unsigned: SmartScreen may warn, and some managed PCs block
  unsigned installers. Sign the installer with a code-signing certificate for
  wider distribution.
- The app asks for no camera, microphone or location permissions. Photos are
  attached with the normal Windows file picker.

---

## 2. Install on Android

Requirements: Android 8.0 (API 26) or newer, and a reachable CropCare API server
(see [Connect the Android app to a server](#3-connect-the-android-app-to-a-server)).

### Option A - manual install (no computer tools)

1. Copy `CropCare-Insight-0.1.0-android.apk` to the phone (USB, Bluetooth,
   email, cloud drive - whatever you trust).
2. On the phone, open **Files > Downloads** and tap the APK.
3. If asked, allow **Install unknown apps** for Files, then tap **Install**.
4. Google Play Protect may warn that the app is from an unknown developer
   (it is not distributed through the Play Store). Tap **More details > Install
   anyway** only if you trust the source and the checksum matched.
5. Open **CropCare Insight**.

### Option B - install over USB with ADB

1. On the phone, enable **Developer options** and **USB debugging**.
2. Connect the phone by USB, unlock it and approve the **Allow USB debugging**
   prompt.
3. On the PC, double-click **`Install-Android.bat`** (or run
   `.\Install-Android.ps1`). It finds `adb` on `PATH`, in `%ANDROID_HOME%`,
   `%ANDROID_SDK_ROOT%` or `%LOCALAPPDATA%\Android\Sdk\platform-tools`, verifies
   the APK checksum, and runs `adb install -r`.
4. If more than one device is attached, pass the serial shown by `adb devices`:

   ```powershell
   .\Install-Android.ps1 -Serial R58M123ABC
   ```

If no device is connected, the script explains the manual steps above instead.

### Signing and updates

The APK in this folder is a **debug-signed** Android build. It installs by
sideloading, but:

- It is not ready for the Google Play Store or for wide public distribution.
- Android treats it as a debug build. Anyone with a debug-signed build from this
  project has the same signing key, so do not treat debug signing as proof of
  origin.
- Reinstalling an APK signed with the same debug key over an existing install
  keeps app settings (the server address and saved session).
- For a public release, create your own private release keystore, configure
  release signing in `android/app/build.gradle`, and build a release APK or AAB
  (`gradlew assembleRelease` or `bundleRelease`). Keep that keystore private and
  backed up: future updates must be signed with the same key.

### Uninstall

Long-press the **CropCare Insight** icon and choose **Uninstall** / **App info >
Uninstall**, or use **Settings > Apps**. Uninstalling removes the saved server
address and session from the phone. Farms, crops, observations and photos remain
on the server you used.

---

## 3. Connect the Android app to a server

The Android app has no built-in server. The first screen asks for the address of
a CropCare API. The same card appears on **Create account**. The app calls
`GET /api/health` on that address and saves it only if a CropCare server answers.
Changing the address signs you out of the old server.

You can type the address with or without a trailing slash. Do not add `/api` at
the end, and do not type a username or password into the address field.

### Option 1 - Cloud Run over the internet (HTTPS)

Deploy the API using the main `README.md` section **Deploy to Cloud Run**, then
enter the service URL in the app, for example:

```
https://cropcare-insight-xxxxxxxxxx-asia-south1.a.run.app
```

- The server's default CORS allow-list already includes the Android app origin
  (`https://localhost`), so you do not need to set `CORS_ORIGINS`.
- If you do set `CORS_ORIGINS` on Cloud Run, keep `https://localhost`,
  `http://localhost` and `capacitor://localhost` in the list.
- Production deployments have `SEED_DEMO=false`; register a new account in the
  app after connecting.
- This works anywhere the phone has internet. Use a real account password:
  accounts live in Firestore and photos in Cloud Storage.

### Option 2 - a computer on the same Wi-Fi (LAN, no cloud)

Use the repository on a Windows PC that has Node.js 24+:

```powershell
npm install
npm run serve:lan
```

The helper builds the server/client if needed and starts a persistent CropCare
server on port 8080 using the file backend. It prints something like:

```
CropCare Insight - server for this computer and your phone
-----------------------------------------------------------
This computer:  http://localhost:8080
Phone address:  http://192.168.1.20:8080    <-- enter this in the Android app

Data file:      .data\lan\cropcare-data.json
Demo login:     demo@cropcare.local / demo12345
```

Enter the **Phone address** in the Android app and tap **Connect**.

Checklist if the phone cannot connect:

- Phone and PC are on the same Wi-Fi/Ethernet network (not guest Wi-Fi or a
  mobile hotspot that isolates clients).
- Keep the `serve:lan` window open while using the app.
- Allow Node.js through **Windows Defender Firewall** for **Private** networks
  when prompted. If you missed the prompt, run this once in an administrator
  PowerShell:

  ```powershell
  New-NetFirewallRule -DisplayName "CropCare LAN server (TCP 8080)" -Direction Inbound -Protocol TCP -LocalPort 8080 -Action Allow -Profile Private
  ```

- Test from the phone's browser first: open `http://<PC-IP>:8080/api/health`.
  You should see JSON containing `"status":"ok"`, `"dataBackend":"file"`.
- Use the PC's Wi-Fi/Ethernet IPv4 address (from `ipconfig`), not `localhost`.
  On the phone, `localhost` means the phone itself.

Server data for `serve:lan` is saved on the PC:

| Path | Contents |
| --- | --- |
| `.data\lan\cropcare-data.json` | Accounts, farms, crops, observations and assessments. |
| `.data\lan\uploads\` | Uploaded photos. |
| `.data\lan\jwt-secret` | Random session-signing key kept between restarts. |

Options: `CROPCARE_LAN_PORT=8090` changes the port; `SEED_DEMO=false` starts
without the demo account (it is still `demo@cropcare.local` / `demo12345` by
default on a fresh data file).

Security note: LAN mode is plain HTTP on your local network. Anyone on the same
trusted network who knows an account password can sign in, and HTTP traffic is
not encrypted. Use it on a network you trust; use Cloud Run (HTTPS) otherwise.
This server is intended for one PC on a trusted LAN, not as a hardened public
internet server. The Windows desktop app itself always binds to `127.0.0.1`, so
its built-in server cannot be used by the phone.

### Using the Android app

- After **Connect**, sign in with an account on that server or create one.
- The app remembers the server address on the device. If it is unreachable next
  time, the card re-opens so you can edit it; tap **Change** to switch servers.
- The Android **Back** button/gesture steps back through app pages and exits
  from the Dashboard, Sign in and Create account screens.
- The app permits plain HTTP connections only because a LAN server uses HTTP.
  Prefer HTTPS (Cloud Run) on networks you do not control. Android's network
  security config allows cleartext traffic for this purpose.

### Troubleshooting

| Message / symptom | What to check |
| --- | --- |
| "Could not reach that server..." | Server is running; phone and PC on the same network; PC firewall allows the port; address uses the right IP and port. Open `http://<PC-IP>:8080/api/health` in the phone browser. |
| "That server replied with status 404" or "did not reply like a CropCare Insight server" | The address is not a CropCare API. Use the base URL only, for example `http://192.168.1.20:8080` (no `/api`). |
| Connected, but Sign in fails with a network error | The server may be blocking the app origin. Keep `https://localhost` in `CORS_ORIGINS` (default includes it). |
| "Connect to your CropCare server first" | Tap **Connect** and wait for the health check before signing in. |
| Android blocks the APK | Allow "Install unknown apps" for the file manager; for Play Protect choose More details > Install anyway. |
| `adb` shows `unauthorized` | Unlock the phone and accept the USB debugging prompt, then run the script again. |
| Phone shows a different farm list | You are connected to a different server address. Tap **Change** on the sign-in card. |

---

## 4. Verify file checksums

Both install scripts verify checksums automatically when `SHA256SUMS.txt` is in
the same folder. To check by hand:

```powershell
# PowerShell (from this setup folder)
Get-FileHash .\CropCare-Insight-Setup-0.1.0-x64.exe -Algorithm SHA256
Get-FileHash .\CropCare-Insight-0.1.0-android.apk -Algorithm SHA256
Get-Content .\SHA256SUMS.txt
```

```bash
# Git Bash / WSL (from this setup folder)
sha256sum -c SHA256SUMS.txt
```

If a checksum does not match, do not install the file; download/copy it again.

---

## 5. Rebuild these installers from source

From the repository root (see the main `README.md` for the full project setup):

| Command | Result |
| --- | --- |
| `npm install` | Installs workspace and packaging tools (Node.js 24+). |
| `npm run build:desktop` | Builds the client, bundles the desktop shell and creates `desktop\release\CropCare-Insight-Setup-0.1.0-x64.exe` with electron-builder (NSIS, x64). |
| `npm run build:android` | Builds the client, runs `cap sync android`, applies the Android patches, runs Gradle `assembleDebug`, and copies the APK to `setup\CropCare-Insight-0.1.0-android.apk`. |
| `npm run setup:assemble` | Copies the Windows installer into `setup\` and rewrites `setup\SHA256SUMS.txt`. |
| `npm run build:setup` | Runs the three steps above in order. |
| `npm run serve:lan` | Starts the LAN server described in section 3. |
| `npm run assets:generate` | Regenerates desktop icons and Capacitor icon/splash source images from `resources\*.svg`. |

Build prerequisites for `build:android` on Windows:

- JDK 21 (set `JAVA_HOME` or have it at `%LOCALAPPDATA%\CropCareBuildTools\jdk21`).
- Android SDK with platform 37 and build-tools 37.0.0 (set `ANDROID_HOME` or use
  `%LOCALAPPDATA%\Android\Sdk`), plus platform-tools for USB installs.
- Gradle is downloaded by the project wrapper. If a Gradle distribution zip is
  already cached in `%LOCALAPPDATA%\CropCareBuildTools\downloads`, the script
  uses it.
- If the repository path contains non-ASCII characters (like this workspace),
  Gradle's wrapper cannot start from it. The script therefore copies `android\`
  to an ASCII temp folder together with only the Capacitor packages referenced
  by `capacitor.settings.gradle` (`@capacitor/android`, `@capacitor/app`), builds
  there, and removes the temp folder afterwards. Gradle never writes build output
  into the repository's `node_modules`.
- `@capacitor/app` must be listed in the root `package.json` (as well as in
  `client\package.json`) because Capacitor registers native plugins from the root
  project's dependencies. `build:android` checks that the plugin was registered
  by `cap sync` and stops with an explanation if it is missing.
- After regenerating Android icons with `@capacitor/assets`, the adaptive icon
  XMLs can come back wrapped in a 16.7% inset. `build:android` rewrites
  `mipmap-anydpi-v26\ic_launcher*.xml` to plain background/foreground layers and
  re-applies `usesCleartextTraffic="true"` before building.

The desktop installer is unsigned unless you configure code signing
(`CSC_LINK` / `CSC_KEY_PASSWORD` for electron-builder). The Android APK built by
`build:android` is debug-signed, as described above.
