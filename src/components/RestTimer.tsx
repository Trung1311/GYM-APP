import { useEffect, useRef, useState } from 'react';
import { clock } from '../lib/format';
import { isNativeApp, NativeRestTimer } from '../lib/nativeTimer';
import {
  acquireScreenWakeLock,
  clearRestNotifications,
  isIosDevice,
  sendSystemNotification,
  updateRestCountdownNotification,
} from '../lib/notify';
import { alarmRing, keepSoundReady } from '../lib/sound';
import { useStore } from '../lib/store';
import { useToast } from './Toast';

const DEFAULT_TITLE = 'Sổ tập gym';
/** Trễ hơn mức này mà app đang mở nghĩa là vừa quay lại app, không phải đúng lúc hết giờ. */
const RETURNED_LATE_MS = 3000;

/** Đếm theo mốc giờ kết thúc nên khóa màn hình rồi mở lại vẫn đúng, và tiếp tục đếm lố giờ. */
export function RestTimer() {
  const { data, update } = useStore();
  const { notify } = useToast();
  const hasRest = Boolean(data.rest && data.active);
  const endsAt = data.active ? data.rest?.endsAt : undefined;
  const total = data.rest?.total ?? 0;
  const label = data.rest?.label;
  const [now, setNow] = useState(Date.now);
  const notifiedEndsAtRef = useRef<number | null>(null);
  const lastCountdownSecRef = useRef<number | null>(null);
  const iosSentEndsAtRef = useRef<number | null>(null);
  const hadRestRef = useRef(false);
  const nativeHandledRef = useRef(false);

  // Khi người dùng bấm "Bỏ qua" ngay trên thông báo màn hình khóa Android.
  useEffect(() => {
    if (!isNativeApp()) return;
    let active = true;
    let remove: (() => void) | undefined;
    void NativeRestTimer.addListener('skipRest', () => {
      update((d) => ({ ...d, rest: null }));
    }).then((handle) => {
      if (active) remove = () => { void handle.remove(); };
      else void handle.remove();
    }).catch(() => {});
    return () => {
      active = false;
      remove?.();
    };
  }, [update]);

  useEffect(() => {
    const native = isNativeApp();
    if (!endsAt) {
      notifiedEndsAtRef.current = null;
      lastCountdownSecRef.current = null;
      iosSentEndsAtRef.current = null;
      if (hadRestRef.current) {
        hadRestRef.current = false;
        if (native) void NativeRestTimer.stop().catch(() => {});
        else void clearRestNotifications();
      }
      document.title = DEFAULT_TITLE;
      return;
    }

    hadRestRef.current = true;
    lastCountdownSecRef.current = null;
    const current = Date.now();
    setNow(current);
    // Nếu mở lại app khi đồng hồ đã hết từ trước thì không bắn lại thông báo cũ.
    if (endsAt <= current) {
      notifiedEndsAtRef.current = endsAt;
      if (!native) void clearRestNotifications(['gym-rest-timer']);
    } else if (native) {
      nativeHandledRef.current = false;
      void NativeRestTimer.start({ endsAt, totalSeconds: total, label })
        .then((res) => {
          nativeHandledRef.current = res?.started !== false;
        })
        .catch(() => {
          nativeHandledRef.current = false;
        });
    }

    const syncCountdown = (ts: number) => {
      if (native || ts >= endsAt) return;
      const secLeft = Math.max(1, Math.ceil((endsAt - ts) / 1000));
      if (isIosDevice()) {
        if (iosSentEndsAtRef.current === endsAt) return;
        iosSentEndsAtRef.current = endsAt;
        void updateRestCountdownNotification({ leftSeconds: secLeft, totalSeconds: total, endsAt, label });
      } else {
        if (lastCountdownSecRef.current === secLeft) return;
        lastCountdownSecRef.current = secLeft;
        void updateRestCountdownNotification({ leftSeconds: secLeft, totalSeconds: total, endsAt, label });
      }
    };

    const triggerDone = () => {
      if (notifiedEndsAtRef.current === endsAt) return;
      notifiedEndsAtRef.current = endsAt;
      const lateMs = Date.now() - endsAt;
      if (!native && lateMs > RETURNED_LATE_MS && document.visibilityState === 'visible') {
        void clearRestNotifications(['gym-rest-timer']);
        notify({
          kind: 'rest',
          title: `Đã hết giờ nghỉ ${clock(Math.floor(lateMs / 1000))} trước`,
          detail: label ? `Vào set tiếp theo · ${label}` : 'Bắt đầu set tiếp theo.',
        });
        return;
      }
      if (!native) {
        void clearRestNotifications(['gym-rest-timer']);
        alarmRing();
        const body = label ? `Vào set tiếp theo · ${label}` : 'Vào set tiếp theo nào!';
        void sendSystemNotification('🔔 Hết giờ nghỉ!', body, {
          tag: 'gym-rest-done',
          silent: false,
          renotify: true,
          requireInteraction: true,
        });
      } else if (!nativeHandledRef.current) {
        alarmRing();
      }
      notify({
        kind: 'rest',
        title: 'Hết giờ nghỉ!',
        detail: label ? `Vào set tiếp theo · ${label}` : 'Bắt đầu set tiếp theo.',
      });
    };

    const check = () => {
      const ts = Date.now();
      setNow(ts);
      if (ts >= endsAt) triggerDone();
      else syncCountdown(ts);
    };

    syncCountdown(current);
    const tick = setInterval(check, 250);
    const leftMs = endsAt - current;
    const ring = leftMs > 0 ? setTimeout(triggerDone, leftMs) : undefined;
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(tick);
      if (ring !== undefined) clearTimeout(ring);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [endsAt, total, label, notify]);

  useEffect(() => (hasRest ? keepSoundReady() : undefined), [hasRest]);

  // Giữ sáng màn hình trong lúc đang nghỉ (khi trình duyệt hỗ trợ).
  useEffect(() => {
    if (!hasRest) return;
    let active = true;
    let release: (() => void) | null = null;

    const lock = async () => {
      release?.();
      release = null;
      const fn = await acquireScreenWakeLock();
      if (!active) fn?.();
      else release = fn;
    };

    void lock();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void lock();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisible);
      release?.();
    };
  }, [hasRest]);

  // Cập nhật tiêu đề tab để dễ liếc đồng hồ trên màn hình máy tính / đa nhiệm.
  useEffect(() => {
    if (!hasRest || !endsAt) {
      document.title = DEFAULT_TITLE;
      return;
    }
    const diffMs = endsAt - now;
    if (diffMs > 0) {
      document.title = `⏱ ${clock(Math.ceil(diffMs / 1000))} · Nghỉ — ${DEFAULT_TITLE}`;
    } else {
      const overtime = Math.floor(-diffMs / 1000);
      document.title = overtime > 0
        ? `⚠ Lố +${clock(overtime)} — ${DEFAULT_TITLE}`
        : `🔔 Hết giờ nghỉ! — ${DEFAULT_TITLE}`;
    }
    return () => {
      document.title = DEFAULT_TITLE;
    };
  }, [hasRest, endsAt, now]);

  if (!data.rest || !data.active) return null;
  const diffMs = data.rest.endsAt - now;
  const over = diffMs <= 0;
  const left = Math.ceil(diffMs / 1000);
  const overtime = Math.floor(-diffMs / 1000);
  const late = over && overtime > 0;
  const stop = () => update((d) => ({ ...d, rest: null }));
  const more = () => update((d) => d.rest
    ? { ...d, rest: { ...d.rest, endsAt: Math.max(d.rest.endsAt, Date.now()) + 30_000, total: d.rest.total + 30 } } : d);

  const statusText = data.rest.label
    ? (over
      ? (late ? `Nghỉ quá giờ · ${data.rest.label}` : `Hết giờ · ${data.rest.label}`)
      : `Đang nghỉ · ${data.rest.label}`)
    : (over
      ? (late ? 'Nghỉ quá giờ' : 'Hết giờ nghỉ')
      : 'Đang nghỉ giữa hiệp');

  return (
    <div className={`rest${over ? ' over' : ''}${late ? ' late' : ''}`} role="region" aria-label="Đồng hồ nghỉ">
      <span className="rest-fill" style={{ transform: `scaleX(${over ? 1 : Math.min(1, left / data.rest.total)})` }} />
      <div className="rest-info">
        <small>{statusText}</small>
        <b>{!over ? clock(left) : late ? `+${clock(overtime)}` : '0:00'}</b>
      </div>
      <button type="button" onClick={more}>+30s</button>
      <button type="button" className="rest-primary" onClick={stop}>{over ? 'Tập tiếp' : 'Bỏ qua'}</button>
    </div>
  );
}
