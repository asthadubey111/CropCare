// Builds the Capacitor Android project into a debug APK and copies it to setup/.
//
// Windows notes:
// - Gradle's wrapper cannot launch from project paths containing non-ASCII
//   characters, so on Windows the Android project is copied to an ASCII temp
//   directory before Gradle runs. Only the Capacitor packages referenced by
//   `capacitor.settings.gradle` are copied next to it, so Gradle never writes
//   build output into the repository's node_modules.
// - JAVA_HOME and ANDROID_HOME are auto-detected from the standard locations
//   used by this project, or read from the environment.
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { cp, copyFile, mkdir, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';
const version = JSON.parse(readFileSync(path.join(rootDir, 'package.json'), 'utf8')).version;
const androidDir = path.join(rootDir, 'android');
const setupDir = path.join(rootDir, 'setup');
const outputApk = path.join(setupDir, `CropCare-Insight-${version}-android.apk`);
let activeTempRoot = null;

function fail(message) {
  if (activeTempRoot) {
    console.error(`[build-android] Temp build directory kept for inspection: ${activeTempRoot}`);
  }
  console.error(`\n[build-android] ${message}`);
  process.exit(1);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options });
  if (result.error) fail(`Could not run ${command}: ${result.error.message}`);
  if (result.status !== 0) fail(`${path.basename(command)} exited with code ${result.status ?? 'unknown'}.`);
}

function normalizeAdaptiveIcon(file) {
  // @capacitor/assets wraps both layers in a 16.7% inset; our artwork already
  // leaves room for the launcher mask, so keep plain background/foreground.
  const fixed = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`;
  const fileExists = existsSync(file);
  if (!fileExists || readFileSync(file, 'utf8') !== fixed) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, fixed, 'utf8');
  }
}

/** Keep project patches applied after `cap sync` (idempotent). */
function patchAndroidProject() {
  const gradleFile = path.join(androidDir, 'app', 'build.gradle');
  if (!existsSync(gradleFile)) fail('android/app/build.gradle is missing.');
  let gradle = readFileSync(gradleFile, 'utf8');
  const currentVersion = /versionName\s+"([^"]*)"/.exec(gradle)?.[1];
  if (currentVersion !== version) {
    gradle = gradle.replace(/versionName\s+"[^"]*"/, `versionName "${version}"`);
    writeFileSync(gradleFile, gradle, 'utf8');
  }

  const iconDir = path.join(androidDir, 'app', 'src', 'main', 'res', 'mipmap-anydpi-v26');
  normalizeAdaptiveIcon(path.join(iconDir, 'ic_launcher.xml'));
  normalizeAdaptiveIcon(path.join(iconDir, 'ic_launcher_round.xml'));

  // Plain-HTTP LAN servers are configured inside the app; the manifest flag is
  // re-applied here in case the Capacitor template is regenerated.
  const manifestFile = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
  let manifest = readFileSync(manifestFile, 'utf8');
  if (!manifest.includes('android:usesCleartextTraffic="true"')) {
    manifest = manifest.replace('<application', '<application\n        android:usesCleartextTraffic="true"');
    writeFileSync(manifestFile, manifest, 'utf8');
  }
  const networkConfig = path.join(
    androidDir,
    'app',
    'src',
    'main',
    'res',
    'xml',
    'network_security_config.xml',
  );
  if (
    !existsSync(networkConfig) ||
    !readFileSync(networkConfig, 'utf8').includes('cleartextTrafficPermitted="true"')
  ) {
    fail(
      'Android network security config does not permit cleartext traffic. Check `server.cleartext` in capacitor.config.ts.',
    );
  }

  // `@capacitor/app` implements the Android hardware/gesture Back handler.
  // Capacitor only registers plugins listed in the root package.json, so the
  // dependency must stay there (not only in client/package.json).
  const pluginsFile = path.join(androidDir, 'app', 'src', 'main', 'assets', 'capacitor.plugins.json');
  const settingsFile = path.join(androidDir, 'capacitor.settings.gradle');
  const plugins = existsSync(pluginsFile) ? readFileSync(pluginsFile, 'utf8') : '';
  const settings = existsSync(settingsFile) ? readFileSync(settingsFile, 'utf8') : '';
  if (!plugins.includes('@capacitor/app') || !settings.includes("project(':capacitor-app')")) {
    fail(
      'The @capacitor/app plugin is not registered in the Android project. Keep "@capacitor/app" in the root package.json devDependencies, then run `npm install` and `cap sync android`.',
    );
  }
}

function findToolchain() {
  const localAppData = process.env.LOCALAPPDATA ?? path.join(os.homedir(), 'AppData', 'Local');
  const javaCandidates = [process.env.JAVA_HOME, path.join(localAppData, 'CropCareBuildTools', 'jdk21')].filter(
    Boolean,
  );
  const javaHome = javaCandidates.find((dir) =>
    existsSync(path.join(dir, 'bin', isWindows ? 'java.exe' : 'java')),
  );
  if (!javaHome) {
    fail('JDK 21 not found. Set JAVA_HOME or install Eclipse Temurin 21.');
  }

  const sdkCandidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    path.join(localAppData, 'Android', 'Sdk'),
  ].filter(Boolean);
  const androidHome = sdkCandidates.find((dir) => existsSync(path.join(dir, 'platforms')));
  if (!androidHome) {
    fail('Android SDK not found. Set ANDROID_HOME (compiling needs platform 37 and build-tools 37.0.0).');
  }
  return { javaHome, androidHome, localAppData };
}

function removeTempRoot(tempRoot) {
  const link = path.join(tempRoot, 'node_modules');
  try {
    if (lstatSync(link).isSymbolicLink()) unlinkSync(link);
  } catch {
    // No junction/symlink present (normal case).
  }
  rmSync(tempRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

/** Capacitor packages whose native projects `capacitor.settings.gradle` includes. */
function capacitorPackages(androidProjectDir) {
  const settings = readFileSync(path.join(androidProjectDir, 'capacitor.settings.gradle'), 'utf8');
  const packages = new Set();
  for (const match of settings.matchAll(/\.\.\/node_modules\/((?:@[^/'"]+\/)?[^/'"]+)/g)) {
    packages.add(match[1]);
  }
  if (packages.size === 0) packages.add('@capacitor/android');
  return [...packages];
}

async function prepareTempProject({ localAppData }) {
  const tempBase = /[^\x00-\x7F]/.test(os.tmpdir())
    ? path.join(process.env.SystemDrive ?? 'C:', 'cropcare-android-build-temp')
    : path.join(os.tmpdir(), 'opencode');
  const tempRoot = path.join(tempBase, 'cropcare-android-build');
  activeTempRoot = tempRoot;
  removeTempRoot(tempRoot);
  await mkdir(tempRoot, { recursive: true });
  const projectDir = path.join(tempRoot, 'android');

  await cp(androidDir, projectDir, {
    recursive: true,
    filter: (source) => {
      const relative = path.relative(androidDir, source);
      if (!relative) return true;
      const parts = relative.split(path.sep);
      if (parts.some((part) => part === 'build' || part === '.gradle' || part === '.idea')) return false;
      if (parts[parts.length - 1] === 'local.properties') return false;
      return true;
    },
  });

  // Copy only the Capacitor packages the native projects need. This keeps
  // Gradle build output out of the repository's node_modules (which also
  // lives in OneDrive here, where file locks can break Gradle cleanups).
  const packages = capacitorPackages(projectDir);
  for (const name of packages) {
    const segments = name.split('/');
    const source = path.join(rootDir, 'node_modules', ...segments);
    const target = path.join(tempRoot, 'node_modules', ...segments);
    if (!existsSync(source)) {
      fail(`Capacitor package ${name} is not installed. Run "npm install" and try again.`);
    }
    await cp(source, target, {
      recursive: true,
      filter: (src) => {
        const relative = path.relative(source, src);
        if (!relative) return true;
        return !relative.split(path.sep).some((part) => part === 'build' || part === '.gradle');
      },
    });
  }
  console.log(`[build-android] Copied Capacitor packages to temp project: ${packages.join(', ')}`);

  const propsFile = path.join(projectDir, 'gradle', 'wrapper', 'gradle-wrapper.properties');
  let props = readFileSync(propsFile, 'utf8');
  const distributionLine = /distributionUrl=(.+)/.exec(props);
  let localZipName = '';
  if (distributionLine) {
    try {
      const url = new URL(distributionLine[1].trim().replace(/\\:/g, ':'));
      localZipName = path.basename(url.pathname);
    } catch {
      localZipName = '';
    }
  }
  const cachedZip = path.join(localAppData, 'CropCareBuildTools', 'downloads', localZipName);
  if (localZipName && existsSync(cachedZip)) {
    props = props.replace(/distributionUrl=.*/, `distributionUrl=${pathToFileURL(cachedZip).href}`);
    console.log(`[build-android] Using cached Gradle distribution: ${cachedZip}`);
  } else {
    props = props
      .replace(/networkTimeout=\d+/, 'networkTimeout=120000')
      .replace(/retries=\d+/, 'retries=3');
  }
  writeFileSync(propsFile, props, 'utf8');
  return { tempRoot, projectDir };
}

const { javaHome, androidHome, localAppData } = findToolchain();

console.log('[build-android] 1/4 Building the web client');
const npmCli =
  [
    process.env.npm_execpath,
    path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js'),
  ].find((candidate) => candidate && existsSync(candidate)) ?? null;
if (npmCli) {
  run(process.execPath, [npmCli, 'run', 'build', '-w', '@cropcare/client'], { cwd: rootDir });
} else {
  run(isWindows ? 'npm.cmd' : 'npm', ['run', 'build', '-w', '@cropcare/client'], {
    cwd: rootDir,
    shell: isWindows,
  });
}

console.log('[build-android] 2/4 Syncing Capacitor Android project');
const capBin = path.join(rootDir, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor');
run(process.execPath, [capBin, 'sync', 'android'], { cwd: rootDir });
patchAndroidProject();

let tempRoot = null;
let projectDir = androidDir;
if (isWindows) {
  ({ tempRoot, projectDir } = await prepareTempProject({ localAppData }));
}

const gradleEnv = {
  ...process.env,
  JAVA_HOME: javaHome,
  ANDROID_HOME: androidHome,
  ANDROID_SDK_ROOT: androidHome,
  PATH: [path.join(javaHome, 'bin'), path.join(androidHome, 'platform-tools'), process.env.PATH ?? ''].join(
    path.delimiter,
  ),
  JAVA_TOOL_OPTIONS: `${process.env.JAVA_TOOL_OPTIONS ?? ''} -Djava.net.preferIPv4Stack=true`.trim(),
};

console.log('[build-android] 3/4 Running Gradle assembleDebug (first run can take several minutes)');
run(
  path.join(javaHome, 'bin', isWindows ? 'java.exe' : 'java'),
  [
    '-Djava.net.preferIPv4Stack=true',
    '-classpath',
    path.join(projectDir, 'gradle', 'wrapper', 'gradle-wrapper.jar'),
    'org.gradle.wrapper.GradleWrapperMain',
    '--no-daemon',
    'assembleDebug',
  ],
  { cwd: projectDir, env: gradleEnv },
);

const builtApk = path.join(projectDir, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
if (!existsSync(builtApk)) fail('Gradle finished without producing app-debug.apk.');

console.log('[build-android] 4/4 Copying APK into setup/');
await mkdir(setupDir, { recursive: true });
await copyFile(builtApk, outputApk);
const size = (await stat(outputApk)).size;
if (tempRoot) removeTempRoot(tempRoot);
activeTempRoot = null;

console.log(
  `[build-android] Done: ${path.relative(rootDir, outputApk)} (${(size / (1024 * 1024)).toFixed(2)} MB)`,
);
