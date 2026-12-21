import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'local.cropcare.insight',
  appName: 'CropCare Insight',
  webDir: 'client/dist',
  server: {
    // Origin used by the Android WebView: https://localhost. It is included in
    // the API's default CORS allowlist.
    androidScheme: 'https',
    // Users may point the app at an API on their local network over plain HTTP
    // (for example http://192.168.1.20:8080). The CLI adds a network security
    // config that permits cleartext traffic for that case.
    cleartext: true,
  },
  android: {
    backgroundColor: '#f3f0e6',
    // Required for the https://localhost WebView to call an http:// LAN server.
    allowMixedContent: true,
  },
};

export default config;
