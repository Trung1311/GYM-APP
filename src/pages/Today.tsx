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
        <h1>{day === today ? 'Hôm nay' : WEEKDAYS[day]}: {session?.name ?? 'nghỉ'}</h1>
        <p>Giáo án {program.name}. <a href="#/giao-an">Đổi giáo án hoặc lịch tập</a></p>
      </header>
      <NotificationBar />
      <Barbell program={program} today={today} selected={day} onSelect={setDay} />

      {data.active && active && (
        <section className="resume">
          <p><b>Đang tập dở: {data.active.title}</b> {active.done}/{active.total} set</p>
          <a className="btn solid" href="#/tap">Tập tiếp</a>
        </section>
      )}

      {session ? (
        <section>
          <div className="section-head">
            <h2>{session.items.length} bài, {sessionSets(session)} set</h2>
            {!data.active && <button type="button" className={`btn ${session.kind}`} onClick={start}>Bắt đầu buổi {session.name}</button>}
          </div>
          <SessionList session={session} />
        </section>
      ) : (
        <section className="rest-day">
          <h2>Ngày nghỉ</h2>
          <p>Cơ phục hồi và lớn lên vào lúc nghỉ. Hôm nay có thể cardio nhẹ hoặc tập bụng ở nhà.</p>
          {nextDay !== undefined && nextSession
            ? <button type="button" className="btn" onClick={() => setDay(nextDay)}>Xem buổi kế tiếp: {nextSession.name}, {WEEKDAYS[nextDay]}</button>
            : <a className="btn" href="#/giao-an">Xếp lịch tập trong tuần</a>}
        </section>
      )}
    </>
  );
}
