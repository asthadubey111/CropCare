import { contextBridge } from 'electron';

// Minimal, read-only bridge so the web client can tell it is running inside
// the desktop shell and adapt copy/diagnostics. No Node APIs are exposed.
contextBridge.exposeInMainWorld(
  'cropcareDesktop',
  Object.freeze({
    isDesktop: true,
    platform: process.platform,
  }),
);
