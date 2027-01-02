import { useEffect, useRef, useState } from 'react';
import { isNativeApp, NativeRestTimer } from '../lib/nativeTimer';
import {
  clearRestNotifications,
  getNotificationState,
  isIosDevice,
  requestNotificationPermission,
  sendSystemNotification,
  updateRestCountdownNotification,
  type NotificationState,
} from '../lib/notify';
import { alarmRing, unlockSound } from '../lib/sound';
import { useStore } from '../lib/store';
import { useToast } from './Toast';

const RELEASE_URL = 'https://github.com/Trung1311/GYM-APP/releases/tag/mobile-latest';

export function NotificationBar({ compactWhenGranted = true }: { compactWhenGranted?: boolean }) {
  const native = isNativeApp();
  const iosWeb = !native && isIosDevice();
  const { data } = useStore();
  const [state, setState] = useState<NotificationState>(getNotificationState);
  const [batteryUnrestricted, setBatteryUnrestricted] = useState(true);
  const [testingLeft, setTestingLeft] = useState<number | null>(null);
  const [, setRefreshTick] = useState(0);
  const testTimerRef = useRef<number | null>(null);
  const latestRestRef = useRef(data.active ? data.rest : null);
  const { notify } = useToast();

  latestRestRef.current = data.active ? data.rest : null;
  const activeRest = data.active && data.rest && data.rest.endsAt > Date.now() ? data.rest : null;

  useEffect(() => {
    if (!activeRest) return;
    const delay = Math.max(0, activeRest.endsAt - Date.now()) + 50;
    const id = window.setTimeout(() => setRefreshTick((t) => t + 1), delay);
    return () => window.clearTimeout(id);
  }, [activeRest?.endsAt]);

  useEffect(() => {
    if (activeRest && testingLeft !== null) {
      if (testTimerRef.current !== null) {
        window.clearInterval(testTimerRef.current);
        testTimerRef.current = null;
      }
      setTestingLeft(null);
    }
  }, [activeRest, testingLeft]);

  useEffect(() => {
    if (!native) return;
    let active = true;
    const syncNativeStatus = () => {
      void NativeRestTimer.checkPermissions()
        .then((res) => {
          if (!active) return;
          setState(res.granted ? 'granted' : 'default');
          if (typeof res.batteryUnrestricted === 'boolean') {
            setBatteryUnrestricted(res.batteryUnrestricted);
          }
        })
        .catch(() => {
          if (active) setState('default');
        });
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') syncNativeStatus();
    };
    syncNativeStatus();
    window.addEventListener('focus', syncNativeStatus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      window.removeEventListener('focus', syncNativeStatus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [native]);

  useEffect(() => {
    return () => {
      if (testTimerRef.current !== null) {
        window.clearInterval(testTimerRef.current);
        testTimerRef.current = null;
      }
    };
  }, []);

  const enable = async () => {
    unlockSound();
    const next = await requestNotificationPermission();
    setState(next);
    if (next === 'granted') {
      notify({
        kind: 'info',
        title: 'Đã bật thông báo',
        detail: native
          ? 'Khi nghỉ sẽ hiện đồng hồ đếm từng giây ngay trên màn hình khóa.'
          : iosWeb
            ? 'Để màn hình sáng khi nghỉ để nghe chuông hết giờ.'
            : 'Khi nghỉ sẽ hiện 1 thông báo đếm ngược, hết giờ sẽ rung chuông.',
      });
    }
  };

  const resyncActiveRest = () => {
    const rest = latestRestRef.current;
    if (!rest || rest.endsAt <= Date.now()) return;
    if (native) {
      void NativeRestTimer.start({
        endsAt: rest.endsAt,
        totalSeconds: rest.total,
        label: rest.label,
      })
        .then((res) => {
          if (res?.started === false) {
            notify({
              kind: 'warn',
              title: 'Thông báo hệ thống đang tắt',
              detail: 'Hãy bật quyền thông báo cho Sổ tập gym trong Cài đặt điện thoại.',
            });
            return;
          }
          notify({
            kind: 'info',
            title: 'Đã đồng bộ lại đồng hồ',
            detail: 'Kéo thanh thông báo xuống để xem đếm ngược & chuông hết giờ.',
          });
        })
        .catch(() => {
          notify({
            kind: 'warn',
            title: 'Không đồng bộ được thông báo',
            detail: 'Vẫn sẽ báo chuông trong app khi hết giờ nghỉ.',
          });
        });
      return;
    }
    const secLeft = Math.max(1, Math.ceil((rest.endsAt - Date.now()) / 1000));
    void updateRestCountdownNotification({
      leftSeconds: secLeft,
      totalSeconds: rest.total,
      endsAt: rest.endsAt,
      label: rest.label,
    }).then(() => {
      notify({
        kind: 'info',
        title: 'Đã đồng bộ lại thông báo',
        detail: 'Kéo thanh thông báo xuống để xem thời gian nghỉ còn lại.',
      });
    });
  };

  const testNative = () => {
    if (testingLeft !== null) return;
    const currentRest = latestRestRef.current;
    if (currentRest && currentRest.endsAt > Date.now()) {
      resyncActiveRest();
      return;
    }
    const totalSeconds = 10;
    const endsAt = Date.now() + totalSeconds * 1000;
    setTestingLeft(totalSeconds);
    void NativeRestTimer.start({ endsAt, totalSeconds, label: 'Thử màn hình khóa' })
      .then((res) => {
        if (res?.started === false) {
          if (testTimerRef.current !== null) {
            window.clearInterval(testTimerRef.current);
            testTimerRef.current = null;
          }
          setTestingLeft(null);
          notify({
            kind: 'warn',
            title: 'Thông báo hệ thống đang tắt',
            detail: 'Hãy bật quyền thông báo cho Sổ tập gym trong Cài đặt điện thoại.',
          });
        }
      })
      .catch(() => {
        if (testTimerRef.current !== null) {
          window.clearInterval(testTimerRef.current);
          testTimerRef.current = null;
        }
        setTestingLeft(null);
        const restNow = latestRestRef.current;
        if (restNow && restNow.endsAt > Date.now()) {
          void NativeRestTimer.start({ endsAt: restNow.endsAt, totalSeconds: restNow.total, label: restNow.label }).catch(() => {});
        }
        notify({
          kind: 'warn',
          title: 'Không bật được thử đồng hồ khóa máy',
          detail: 'Hãy kiểm tra quyền thông báo trong Cài đặt ứng dụng.',
        });
      });
    notify({
      kind: 'info',
      title: 'Đang thử đồng hồ khóa máy 10 giây',
      detail: 'Hãy khóa màn hình ngay để xem đếm từng giây và nghe chuông khi về 0:00.',
    });
    testTimerRef.current = window.setInterval(() => {
      const diffMs = endsAt - Date.now();
      if (diffMs <= 0) {
        if (testTimerRef.current !== null) {
          window.clearInterval(testTimerRef.current);
          testTimerRef.current = null;
        }
        setTestingLeft(null);
        const restNow = latestRestRef.current;
        if (restNow && restNow.endsAt > Date.now()) {
          void NativeRestTimer.start({ endsAt: restNow.endsAt, totalSeconds: restNow.total, label: restNow.label }).catch(() => {});
        }
        return;
      }
      setTestingLeft(Math.max(1, Math.ceil(diffMs / 1000)));
    }, 250);
  };

  const testWeb = () => {
    if (testingLeft !== null) return;
    const currentRest = latestRestRef.current;
    if (currentRest && currentRest.endsAt > Date.now()) {
      resyncActiveRest();
      return;
    }
    unlockSound();
    const totalSeconds = 5;
    const endsAt = Date.now() + totalSeconds * 1000;
    setTestingLeft(totalSeconds);
    notify({
      kind: 'info',
      title: 'Đã bật thử đếm ngược 5 giây',
      detail: 'Bạn có thể kéo thanh thông báo xuống xem.',
    });

    void updateRestCountdownNotification({
      leftSeconds: totalSeconds,
      totalSeconds,
      endsAt,
      label: 'Thử nghiệm',
    });

    let lastSec = totalSeconds;
    testTimerRef.current = window.setInterval(() => {
      const diffMs = endsAt - Date.now();
      if (diffMs <= 0) {
        if (testTimerRef.current !== null) {
          window.clearInterval(testTimerRef.current);
          testTimerRef.current = null;
        }
        setTestingLeft(null);
        void clearRestNotifications(['gym-rest-timer']);
        alarmRing();
        void sendSystemNotification(
          '🔔 Hết giờ nghỉ! (Thử nghiệm)',
          'Hết giờ nghỉ sẽ hiện thông báo và đổ chuông như thế này!',
          { tag: 'gym-rest-done', silent: false, renotify: true, requireInteraction: true },
        );
        notify({
          kind: 'rest',
          title: 'Hết giờ nghỉ! (Thử nghiệm)',
          detail: 'Đã đổ chuông và gửi thông báo kết thúc.',
        });
        return;
      }
      const secLeft = Math.max(1, Math.ceil(diffMs / 1000));
      if (secLeft !== lastSec) {
        lastSec = secLeft;
        setTestingLeft(secLeft);
        if (!isIosDevice()) {
          void updateRestCountdownNotification({
            leftSeconds: secLeft,
            totalSeconds,
            endsAt,
            label: 'Thử nghiệm',
          });
        }
      }
    }, 250);
  };

  // File cài cho iPhone phải cài qua máy tính nên không đưa link này lên iPhone.
  const appLink = !native && !iosWeb ? (
    <a className="btn quiet" href={RELEASE_URL} target="_blank" rel="noreferrer">
      Tải App Native (đếm từng giây khi khóa máy)
    </a>
  ) : null;

  if (state === 'default') {
    return (
      <div className="notify-bar">
        <span>{native ? 'Chưa bật quyền thông báo màn hình khóa' : 'Thông báo đếm ngược & hết giờ chưa bật'}</span>
        <div className="actions">
          <button type="button" className="btn" onClick={() => void enable()}>Bật thông báo</button>
          {appLink}
        </div>
      </div>
    );
  }
  const requestBackgroundRun = () => {
    void NativeRestTimer.requestBatteryExemption()
      .then((res) => {
        setBatteryUnrestricted(res.batteryUnrestricted);
      })
      .catch(() => {
        notify({
          kind: 'warn',
          title: 'Không mở được cài đặt pin',
          detail: 'Hãy mở Cài đặt → Ứng dụng → Sổ tập gym → Pin → Không hạn chế.',
        });
      });
  };

  if (state === 'granted') {
    const needsBattery = native && !batteryUnrestricted;
    return (
      <div className={`notify-bar${compactWhenGranted && !needsBattery ? ' compact' : ''}`}>
        <span className="notify-status">
          <span className="status-dot" aria-hidden="true" style={needsBattery ? { background: 'var(--amber, #d97706)' } : undefined} />
          {needsBattery
            ? 'Tiết kiệm pin có thể chặn chuông khi khóa máy'
            : native
              ? (activeRest ? 'Đồng hồ màn hình khóa đang đếm' : 'Đồng hồ màn hình khóa đang bật')
              : iosWeb
                ? 'Để màn hình sáng khi nghỉ: khóa máy thì iPhone có thể không đổ chuông'
                : (activeRest ? 'Đang đếm ngược trên thông báo' : 'Đã bật thông báo đếm ngược')}
        </span>
        <div className="actions">
          {needsBattery && (
            <button type="button" className="btn sm" onClick={requestBackgroundRun}>
              Cho phép chạy nền
            </button>
          )}
          {activeRest ? (
            <button type="button" className="btn quiet sm" onClick={resyncActiveRest}>
              Đồng bộ lại
            </button>
          ) : (
            <button type="button" className="btn quiet sm" disabled={testingLeft !== null} onClick={native ? testNative : testWeb}>
              {native
                ? (testingLeft !== null ? `Khóa máy xem thử ${testingLeft}s…` : 'Thử khóa máy 10s')
                : (testingLeft !== null ? `Đang đếm ngược ${testingLeft}s…` : 'Thử đếm ngược 5s')}
            </button>
          )}
          {appLink}
        </div>
      </div>
    );
  }
  if (state === 'denied') {
    return (
      <div className="notify-bar">
        <span>
          {iosWeb
            ? 'Thông báo đang bị chặn — mở Cài đặt → Thông báo → Sổ tập gym rồi bật lại.'
            : 'Thông báo đang bị chặn — hãy bật lại trong cài đặt trình duyệt hoặc điện thoại.'}
        </span>
        {appLink}
      </div>
    );
  }
  if (state === 'ios-needs-pwa') {
    return (
      <div className="notify-bar">
        <span>Trên iPhone: bấm Chia sẻ → Thêm vào MH chính, rồi mở app từ màn hình chính để bật thông báo.</span>
        {appLink}
      </div>
    );
  }
  return (
    <div className="notify-bar">
      <span>Trình duyệt không hỗ trợ thông báo hệ thống (vẫn có chuông &amp; thông báo trên màn hình).</span>
      {appLink}
    </div>
  );
}
