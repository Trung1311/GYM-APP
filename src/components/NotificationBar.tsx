import { useEffect, useRef, useState } from 'react';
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
import { useToast } from './Toast';

export function NotificationBar() {
  const [state, setState] = useState<NotificationState>(getNotificationState);
  const [testingLeft, setTestingLeft] = useState<number | null>(null);
  const testTimerRef = useRef<number | null>(null);
  const { notify } = useToast();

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
        detail: 'Khi nghỉ sẽ hiện 1 thông báo đếm ngược, hết giờ sẽ rung chuông.',
      });
    }
  };

  const test = () => {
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

  if (state === 'default') {
    return (
      <div className="notify-bar">
        <span>Thông báo đếm ngược &amp; hết giờ chưa bật</span>
        <button type="button" className="btn" onClick={() => void enable()}>Bật thông báo</button>
      </div>
    );
  }
  if (state === 'granted') {
    return (
      <div className="notify-bar">
        <span>Đã bật thông báo (1 thẻ đếm ngược + chuông hết giờ)</span>
        <button type="button" className="btn quiet" disabled={testingLeft !== null} onClick={test}>
          {testingLeft !== null ? `Đang đếm ngược ${testingLeft}s...` : 'Thử đếm ngược 5s'}
        </button>
      </div>
    );
  }
  if (state === 'denied') {
    return (
      <div className="notify-bar">
        <span>Thông báo đang bị chặn — hãy bật lại trong cài đặt trình duyệt hoặc điện thoại.</span>
      </div>
    );
  }
  if (state === 'ios-needs-pwa') {
    return (
      <div className="notify-bar">
        <span>Trên iPhone: bấm Chia sẻ → Thêm vào MH chính, rồi mở app từ màn hình chính để bật thông báo.</span>
      </div>
    );
  }
  return (
    <div className="notify-bar">
      <span>Trình duyệt không hỗ trợ thông báo hệ thống (vẫn có chuông &amp; thông báo trên màn hình).</span>
    </div>
  );
}
