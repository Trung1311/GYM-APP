import { useState } from 'react';
import { WEEKDAYS } from '../lib/format';
import { useStore } from '../lib/store';

/** Chọn các thứ tập trong tuần. Chỉ lưu khi đã chọn đủ số buổi của lịch. */
export function TrainingDays() {
  const { data, update } = useStore();
  const [draft, setDraft] = useState<number[] | null>(null);
  const days = draft ?? data.days;
  const missing = data.days.length - days.length;

  const toggle = (day: number) => {
    const next = days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b);
    if (next.length < data.days.length) return setDraft(next);
    setDraft(null);
    update((d) => ({ ...d, days: next }));
  };

  return (
    <section className="training-days">
      <h2 id="training-days">Ngày tập của bạn</h2>
      <div className="chips" role="group" aria-labelledby="training-days">
        {WEEKDAYS.map((name, day) => (
          <button key={name} type="button" aria-pressed={days.includes(day)} disabled={missing === 0 && !days.includes(day)} onClick={() => toggle(day)}>
            {name}
          </button>
        ))}
      </div>
      <p className="muted" role="status">
        {missing > 0 ? `Chọn thêm ${missing} ngày nữa để lưu.` : 'Muốn đổi thì bấm bỏ một ngày, rồi chọn ngày khác.'}
      </p>
    </section>
  );
}
