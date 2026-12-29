import { useEffect, useState } from 'react';
import { clock } from '../lib/format';
import { beep } from '../lib/sound';
import { useStore } from '../lib/store';

/** Đếm theo mốc giờ kết thúc nên khóa màn hình rồi mở lại vẫn đúng. */
export function RestTimer() {
  const { data, update } = useStore();
  const endsAt = data.rest?.endsAt;
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!endsAt) return;
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 250);
    const left = endsAt - Date.now();
    const ring = left > 0 ? setTimeout(beep, left) : undefined;
    return () => { clearInterval(tick); clearTimeout(ring); };
  }, [endsAt]);

  if (!data.rest || !data.active) return null;
  const left = Math.ceil((data.rest.endsAt - now) / 1000);
  const over = left <= 0;
  const stop = () => update((d) => ({ ...d, rest: null }));
  const more = () => update((d) => d.rest
    ? { ...d, rest: { endsAt: Math.max(d.rest.endsAt, Date.now()) + 30_000, total: d.rest.total + 30 } } : d);

  return (
    <div className={`rest${over ? ' over' : ''}`} role="region" aria-label="Đồng hồ nghỉ">
      <span className="rest-fill" style={{ transform: `scaleX(${over ? 1 : Math.min(1, left / data.rest.total)})` }} />
      <p><span>{over ? 'Hết giờ nghỉ' : 'Nghỉ'}</span> {!over && <b>{clock(left)}</b>}</p>
      <button type="button" onClick={more}>+30 giây</button>
      <button type="button" onClick={stop}>{over ? 'Tập tiếp' : 'Bỏ qua'}</button>
    </div>
  );
}
