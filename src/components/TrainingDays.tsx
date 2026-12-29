import { WEEKDAYS } from '../lib/format';
import { useStore } from '../lib/store';
import { swapUpperLower } from '../lib/workout';
import type { Program } from '../types';

/** Chọn từng buổi cụ thể (hoặc ngày nghỉ) cho mỗi thứ trong tuần. */
export function TrainingDays({ program: propProgram }: { program?: Program }) {
  const { data, update, program: activeProgram } = useStore();
  const target = propProgram ?? activeProgram;
  const hasCustom = target.id in data.schedules;

  const setDay = (day: number, sessionId: string | null) => {
    const next = target.week.map((cur, i) => (i === day ? sessionId : cur));
    update((d) => ({ ...d, schedules: { ...d.schedules, [target.id]: next } }));
  };

  const swap = () => {
    const next = swapUpperLower(target);
    update((d) => ({ ...d, schedules: { ...d.schedules, [target.id]: next } }));
  };

  const reset = () => {
    update((d) => {
      const { [target.id]: _, ...schedules } = d.schedules;
      return { ...d, schedules };
    });
  };

  const totalDays = target.week.filter((id) => id !== null).length;
  const upperCount = target.week.filter((id) => target.sessions.find((s) => s.id === id)?.kind === 'upper').length;
  const lowerCount = target.week.filter((id) => target.sessions.find((s) => s.id === id)?.kind === 'lower').length;

  return (
    <section className="training-days">
      <h2 id={`training-days-${target.id}`}>Lịch tập trong tuần</h2>
      <p className="muted">Giáo án {target.name} · chọn buổi cho từng ngày (ví dụ đặt Thứ 2 là Lower, Thứ 3 là Upper).</p>
      <ul className="schedule-grid" aria-labelledby={`training-days-${target.id}`}>
        {WEEKDAYS.map((name, day) => {
          const current = target.week[day] ?? null;
          return (
            <li key={name} className="schedule-row">
              <span className="schedule-day">{name}</span>
              <div className="chips" role="group" aria-label={name}>
                <button
                  type="button"
                  aria-pressed={current === null}
                  onClick={() => setDay(day, null)}
                >
                  Nghỉ
                </button>
                {target.sessions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={s.kind}
                    aria-pressed={current === s.id}
                    onClick={() => setDay(day, s.id)}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="schedule-actions">
        <p className="muted" role="status">
          {totalDays === 0
            ? 'Chưa có ngày tập nào trong tuần.'
            : `${totalDays} buổi/tuần (${upperCount} Upper, ${lowerCount} Lower)`}
        </p>
        <div className="actions">
          <button type="button" className="btn" disabled={totalDays === 0} onClick={swap}>
            Đảo Upper ↔ Lower
          </button>
          {hasCustom && (
            <button type="button" className="btn quiet" onClick={reset}>
              Khôi phục mặc định
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
