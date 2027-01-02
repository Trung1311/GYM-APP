import { clock, formatClockTime } from './format';
import { isNativeApp, NativeRestTimer } from './nativeTimer';

export type NotificationState = 'unsupported' | 'ios-needs-pwa' | 'default' | 'granted' | 'denied';

export interface SystemNotifyOptions {
  tag?: string;
  silent?: boolean;
  renotify?: boolean;
  requireInteraction?: boolean;
}

const fallbackNotifications = new Map<string, Notification>();
let countdownInFlight = false;

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: standalone)').matches
    || (navigator as { standalone?: boolean }).standalone === true;
}

export function getNotificationState(): NotificationState {
  if (typeof window === 'undefined') return 'unsupported';
  if (isNativeApp()) return 'default';
  const iosNeedsPwa = isIosDevice() && !isStandalone();
  if (!('Notification' in window)) return iosNeedsPwa ? 'ios-needs-pwa' : 'unsupported';
  if (iosNeedsPwa) return 'ios-needs-pwa';
  return Notification.permission;
}

export async function checkNativeNotificationState(): Promise<NotificationState> {
  if (!isNativeApp()) return getNotificationState();
  try {
    const res = await NativeRestTimer.checkPermissions();
    return res.granted ? 'granted' : 'default';
  } catch {
    return 'default';
  }
}

export function registerServiceWorker(): void {
  if (isNativeApp()) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => {
      // Không đăng ký được SW (ví dụ http:// không phải localhost) thì vẫn dùng app bình thường.
    });
  });
}

export async function requestNotificationPermission(): Promise<NotificationState> {
  if (isNativeApp()) {
    try {
      const res = await NativeRestTimer.requestPermissions();
      return res.granted ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  if (typeof window === 'undefined' || !('Notification' in window)) return getNotificationState();
  try {
    await Notification.requestPermission();
  } catch {
    // Bỏ qua lỗi từ trình duyệt.
  }
  return getNotificationState();
}

export async function sendSystemNotification(
  title: string,
  body: string,
  tagOrOptions: string | SystemNotifyOptions = 'gym-app',
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
    return false;
  }
  const opts: SystemNotifyOptions = typeof tagOrOptions === 'string'
    ? { tag: tagOrOptions }
    : tagOrOptions;
  const tag = opts.tag ?? 'gym-app';
  const silent = opts.silent ?? false;

  const options: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
    body,
    icon: './icon-192.png',
    badge: './icon-192.png',
    tag,
    silent,
    renotify: silent ? false : (opts.renotify ?? true),
    requireInteraction: opts.requireInteraction ?? false,
  };
  if (!silent) {
    options.vibrate = [300, 120, 300, 120, 400];
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await Promise.race<ServiceWorkerRegistration | undefined>([
        // `ready` chờ service worker chạy xong; lần mở đầu trên iPhone gọi sớm hơn sẽ bị lỗi và mất thông báo.
        navigator.serviceWorker.ready,
        new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 1500)),
      ]);
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    }
    fallbackNotifications.get(tag)?.close();
    const n = new Notification(title, {
      body,
      icon: './icon-192.png',
      tag,
      silent,
    });
    fallbackNotifications.set(tag, n);
    return true;
  } catch {
    return false;
  }
}

export async function updateRestCountdownNotification(params: {
  leftSeconds: number;
  totalSeconds: number;
  endsAt: number;
  label?: string;
}): Promise<boolean> {
  if (countdownInFlight || getNotificationState() !== 'granted') return false;
  countdownInFlight = true;
  try {
    const endText = formatClockTime(params.endsAt);
    const suffix = params.label ? ` · ${params.label}` : '';
    if (isIosDevice()) {
      return await sendSystemNotification(
        `Đang nghỉ ${clock(params.totalSeconds)}${suffix}`,
        `Xong lúc ${endText} — hết giờ sẽ báo chuông`,
        { tag: 'gym-rest-timer', silent: true, renotify: false },
      );
    }
    return await sendSystemNotification(
      `⏱ Nghỉ còn ${clock(params.leftSeconds)}${suffix}`,
      `Mục tiêu ${clock(params.totalSeconds)} · xong lúc ${endText}`,
      { tag: 'gym-rest-timer', silent: true, renotify: false },
    );
  } finally {
    countdownInFlight = false;
  }
}

export async function clearRestNotifications(tags: string[] = ['gym-rest-timer', 'gym-rest-done']): Promise<void> {
  for (const tag of tags) {
    fallbackNotifications.get(tag)?.close();
    fallbackNotifications.delete(tag);
  }
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const reg = await Promise.race<ServiceWorkerRegistration | undefined>([
      navigator.serviceWorker.getRegistration(),
      new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 1000)),
    ]);
    if (!reg || typeof reg.getNotifications !== 'function') return;
    const list = await reg.getNotifications();
    for (const n of list) {
      if (tags.includes(n.tag)) n.close();
    }
  } catch {
    // Bỏ qua lỗi khi đóng thông báo cũ.
  }
}

export async function acquireScreenWakeLock(): Promise<(() => void) | null> {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return null;
  try {
    const sentinel = await navigator.wakeLock.request('screen');
    return () => {
      void sentinel.release().catch(() => {});
    };
  } catch {
    return null;
  }
}
