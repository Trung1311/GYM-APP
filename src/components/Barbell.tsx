import { WEEKDAYS, WEEKDAYS_SHORT } from '../lib/format';
import type { Program } from '../types';

interface Props {
  program: Program;
  today?: number;
  selected?: number;
  onSelect?: (day: number) => void;
}

/** Tuần tập vẽ như thanh đòn thi đấu: ngày tập là bánh tạ đỏ/xanh, ngày nghỉ để trống. */
export function Barbell({ program, today, selected, onSelect }: Props) {
  return (
    <div className="barbell-stage">
      <ol className="barbell">
        {program.week.map((id, day) => {
          const session = program.sessions.find((s) => s.id === id);
          const body = (
            <>
              <span className={`plate ${session?.kind ?? 'none'}`}>
                {session ? session.name : <span className="rest-word">Nghỉ</span>}
              </span>
              <span className={`day${day === today ? ' today' : ''}`}>{WEEKDAYS_SHORT[day]}</span>
            </>
          );
          const label = `${WEEKDAYS[day]}${day === today ? ' (hôm nay)' : ''}: ${session?.name ?? 'Nghỉ'}`;
          return (
            <li key={day}>
              {onSelect
                ? <button type="button" aria-label={label} aria-pressed={day === selected} onClick={() => onSelect(day)}>{body}</button>
                : <div>{body}</div>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
