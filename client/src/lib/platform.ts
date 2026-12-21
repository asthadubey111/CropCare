import { Capacitor } from '@capacitor/core';

export type AppPlatform = 'desktop' | 'android' | 'ios' | 'web';

interface DesktopBridge {
  isDesktop?: boolean;
  platform?: string;
}

declare global {
  interface Window {
    /** Injected by the Electron preload script. */
    cropcareDesktop?: DesktopBridge;
  }
}

/** Which shell is hosting the client bundle. */
export function getAppPlatform(): AppPlatform {
  if (typeof window === 'undefined') return 'web';
  if (window.cropcareDesktop?.isDesktop) return 'desktop';
  if (Capacitor.isNativePlatform()) {
    const native = Capacitor.getPlatform();
    if (native === 'android') return 'android';
    if (native === 'ios') return 'ios';
  }
  return 'web';
}

export function isDesktopApp(): boolean {
  return getAppPlatform() === 'desktop';
}

/** True for Capacitor native mobile shells (Android today, iOS-ready). */
export function isNativeMobileApp(): boolean {
  const platform = getAppPlatform();
  return platform === 'android' || platform === 'ios';
}

export function isAndroidApp(): boolean {
  return getAppPlatform() === 'android';
}

/** Footnote under the sign-in form, tailored to where the app is running. */
export function loginFootnote(): string {
  switch (getAppPlatform()) {
    case 'desktop':
      return 'Running on this computer. Your account, field records and photos are saved locally on this device.';
    case 'android':
    case 'ios':
      return 'Field records are saved on the CropCare server you connect to. The server address stays on this device.';
    default:
      return 'Demo data is stored in memory on the API. Restarting the server resets it.';
  }
}

export function registerFootnote(): string {
  const base =
    'By creating an account you agree that CropCare Insight is decision support, not professional agronomic advice.';
  switch (getAppPlatform()) {
    case 'desktop':
      return `${base} Your account and records stay on this computer.`;
    case 'android':
    case 'ios':
      return `${base} Your account is created on the server you connect to.`;
    default:
      return base;
  }
}
