import { useState } from 'react';
import { Barbell } from '../components/Barbell';
import { NotificationBar } from '../components/NotificationBar';
import { SessionList } from '../components/SessionList';
import { WEEKDAYS, weekdayIndex } from '../lib/format';
import { go } from '../lib/router';
import { useStore } from '../lib/store';
import { progress, sessionSets, startWorkout } from '../lib/workout';

export function Today() {
  const { data, update, program, find } = useStore();
  const today = weekdayIndex(new Date());
  const [day, setDay] = useState(today);
  const session = program.sessions.find((s) => s.id === program.week[day]);
  const nextDay = [1, 2, 3, 4, 5, 6, 7].map((n) => (day + n) % 7).find((d) => program.week[d]);
  const nextSession = nextDay !== undefined ? program.sessions.find((s) => s.id === program.week[nextDay]) : undefined;
  const active = data.active ? progress(data.active) : null;

  const start = () => {
    if (!session) return;
    update((d) => ({ ...d, active: startWorkout(program, session, find), rest: null }));
    go('/tap');
  };

  return (
    <>
      <header className="page-head">
        <h1>{day === today ? 'Hôm nay' : WEEKDAYS[day]}: {session?.name ?? 'Ngày nghỉ'}</h1>
        <p>Giáo án <b>{program.name}</b> · <a href="#/giao-an">Đổi giáo án hoặc lịch tập</a></p>
      </header>

      <Barbell program={program} today={today} selected={day} onSelect={setDay} />

      {data.active && active && (
        <section className="resume" aria-label="Buổi tập đang dở">
          <div>
            <b>Đang tập dở: {data.active.title}</b>
            <span>Đã xong {active.done}/{active.total} set</span>
          </div>
          <a className="btn solid" href="#/tap">Tập tiếp</a>
        </section>
      )}

      {session ? (
        <section className={`session-hero ${session.kind}`}>
          <div className="session-hero-top">
            <div className="session-hero-meta">
              <span className={`session-badge ${session.kind}`}>
                {session.kind === 'upper' ? 'Thân trên' : 'Thân dưới'}
              </span>
              <h2>Buổi {session.name}</h2>
              <p>{session.items.length} bài · {sessionSets(session)} set · 1 RIR</p>
            </div>
            {!data.active && (
              <button type="button" className={`btn ${session.kind}`} onClick={start}>
                Bắt đầu buổi {session.name}
              </button>
            )}
          </div>
          <SessionList session={session} />
        </section>
      ) : (
        <section className="rest-day">
          <h2>Ngày nghỉ phục hồi</h2>
          <p>Cơ phục hồi và lớn lên vào lúc nghỉ. Hôm nay có thể cardio nhẹ hoặc tập bụng tại nhà.</p>
          {nextDay !== undefined && nextSession
            ? <button type="button" className="btn" onClick={() => setDay(nextDay)}>Xem buổi kế tiếp: {nextSession.name}, {WEEKDAYS[nextDay]}</button>
            : <a className="btn solid" href="#/giao-an">Xếp lịch tập trong tuần</a>}
        </section>
      )}

      <NotificationBar />
    </>
  );
}
