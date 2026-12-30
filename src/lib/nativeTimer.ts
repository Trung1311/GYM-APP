import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface NativeRestTimerPlugin {
  checkPermissions(): Promise<{ granted: boolean }>;
  requestPermissions(): Promise<{ granted: boolean }>;
  start(options: { endsAt: number; totalSeconds: number; label?: string }): Promise<{ started?: boolean } | void>;
  stop(): Promise<void>;
  addListener(eventName: 'skipRest', listenerFunc: () => void): Promise<PluginListenerHandle>;
}

export const NativeRestTimer = registerPlugin<NativeRestTimerPlugin>('RestTimer');

export const isNativeApp = (): boolean => Capacitor.isNativePlatform();
