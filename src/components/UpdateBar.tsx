import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { findNewVersion, firstTry } from '../lib/update';

const CHECK_EVERY_MS = 60_000;

/** Đang xem video, gõ dở hay điền biểu mẫu thì không tự tải lại trang. */
const isBusy = () => Boolean(document.querySelector('dialog[open], .video.full, form'))
  || Boolean(document.activeElement?.matches('input, textarea, select'));

/**
 * iPhone giữ app trên màn hình chính trong bộ nhớ, mở lại vẫn là trang cũ. Vì vậy mỗi lần quay lại app thì hỏi web có
 * bản mới không: đang rảnh thì tự tải lại, đang tập hoặc đang dở việc thì hiện nút để người dùng tự bấm.
 */
export function UpdateBar() {
  const { data } = useStore();
  const [available, setAvailable] = useState(false);
  const training = useRef(false);
  training.current = Boolean(data.active);

  useEffect(() => {
    let last = 0;
    let stopped = false;
    const check = async () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < CHECK_EVERY_MS) return;
      last = Date.now();
      const version = await findNewVersion();
      if (stopped || !version) return;
      if (!training.current && !isBusy() && firstTry(version)) window.location.reload();
      else setAvailable(true);
    };
    const onVisible = () => void check();
    void check();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onVisible);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onVisible);
    };
  }, []);

  if (!available) return null;
  return (
    <div className="notify-bar" role="status">
      <span>Đã có bản mới. Dữ liệu tập của bạn vẫn được giữ.</span>
      <button type="button" className="btn" onClick={() => window.location.reload()}>Cập nhật</button>
    </div>
  );
}
