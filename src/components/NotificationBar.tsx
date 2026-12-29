import { useEffect, useRef, useState } from 'react';
import { isNativeApp, NativeRestTimer } from '../lib/nativeTimer';
import {
  checkNativeNotificationState,
  clearRestNotifications,
  getNotificationState,
  isIosDevice,
  requestNotificationPermission,
  sendSystemNotification,
  updateRestCountdownNotification,
  type NotificationState,
} from '../lib/notify';
import { alarmRing, unlockSound } from '../lib/sound';
import { useToast } from './Toast';

const RELEASE_URL = 'https://github.com/Trung1311/GYM-APP/releases/tag/mobile-latest';

export function NotificationBar({ compactWhenGranted = true }: { compactWhenGranted?: boolean }) {
  const native = isNativeApp();
  const [state, setState] = useState<NotificationState>(getNotificationState);
  const [testingLeft, setTestingLeft] = useState<number | null>(null);
  const testTimerRef = useRef<number | null>(null);
  const { notify } = useToast();

  useEffect(() => {
    if (!native) return;
    let active = true;
    void checkNativeNotificationState().then((next) => {
      if (active) setState(next);
    });
    return () => { active = false; };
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
          : 'Khi nghỉ sẽ hiện 1 thông báo đếm ngược, hết giờ sẽ rung chuông.',
      });
    }
  };

  const testNative = () => {
    if (testingLeft !== null) return;
    const totalSeconds = 10;
    const endsAt = Date.now() + totalSeconds * 1000;
    setTestingLeft(totalSeconds);
    void NativeRestTimer.start({ endsAt, totalSeconds, label: 'Thử màn hình khóa' }).catch(() => {});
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
        return;
      }
      setTestingLeft(Math.max(1, Math.ceil(diffMs / 1000)));
    }, 250);
  };

  const testWeb = () => {
    if (testingLeft !== null) return;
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

  const appLink = !native ? (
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
  if (state === 'granted') {
    return (
      <div className={`notify-bar${compactWhenGranted ? ' compact' : ''}`}>
        <span className="notify-status">
          <span className="status-dot" aria-hidden="true" />
          {native
            ? 'Đồng hồ màn hình khóa đang bật'
            : 'Đã bật thông báo đếm ngược'}
        </span>
        <div className="actions">
          <button type="button" className="btn quiet sm" disabled={testingLeft !== null} onClick={native ? testNative : testWeb}>
            {native
              ? (testingLeft !== null ? `Khóa máy xem thử ${testingLeft}s…` : 'Thử khóa máy 10s')
              : (testingLeft !== null ? `Đang đếm ngược ${testingLeft}s…` : 'Thử đếm ngược 5s')}
          </button>
          {appLink}
        </div>
      </div>
    );
  }
  if (state === 'denied') {
    return (
      <div className="notify-bar">
        <span>Thông báo đang bị chặn — hãy bật lại trong cài đặt trình duyệt hoặc điện thoại.</span>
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
