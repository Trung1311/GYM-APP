import { Barbell } from '../components/Barbell';
import { SessionList } from '../components/SessionList';
import { TrainingDays } from '../components/TrainingDays';
import { MUSCLES } from '../data/muscles';
import { PROGRAM_INFO } from '../data/programs';
import { useStore } from '../lib/store';
import { sessionSets, weeklySets } from '../lib/workout';
import type { Program } from '../types';
import { NotFound } from './NotFound';

function UseButton({ program }: { program: Program }) {
  const { data, update } = useStore();
  if (data.programId === program.id) return <span className="in-use">Đang dùng</span>;
  return (
    <button type="button" className="btn solid" onClick={() => update((d) => ({ ...d, programId: program.id }))}>
      Dùng giáo án này
    </button>
  );
}

export function Programs() {
  const { programs } = useStore();
  return (
    <>
      <header className="page-head">
        <h1>Giáo án Upper / Lower</h1>
        <p>Upper là buổi thân trên, Lower là buổi thân dưới. Mặc định 4 buổi/tuần, có thể tự xếp lại từng ngày.</p>
      </header>
      <TrainingDays />
      <ul className="programs">
        {programs.map((p) => (
          <li key={p.id}>
            <div className="section-head">
              <div><h2><a href={`#/giao-an/${p.id}`}>{p.name}</a></h2><p>{p.summary}</p></div>
              <UseButton program={p} />
            </div>
            <Barbell program={p} />
            <a href={`#/giao-an/${p.id}`}>Xem từng buổi của lịch {p.name}</a>
          </li>
        ))}
      </ul>
      <div className="two-col">
        <section>
          <h2>Trước khi tập</h2>
          <dl className="facts">
            <div><dt>Dành cho</dt><dd>{PROGRAM_INFO.audience}</dd></div>
            <div><dt>Thời lượng</dt><dd>{PROGRAM_INFO.duration}</dd></div>
            <div><dt>Thiết bị tối thiểu</dt><dd>{PROGRAM_INFO.equipment}</dd></div>
          </dl>
          <ul className="bullets">{PROGRAM_INFO.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </section>
        <section>
          <h2>Cách đọc giáo án</h2>
          <dl className="facts">
            <div><dt>2 × 6–10</dt><dd>Tập 2 set, mỗi set từ 6 đến 10 reps. Ví dụ đẩy 40 kg được 10 reps ở cả 2 set thì lần sau thử 42,5 kg.</dd></div>
            <div><dt>1 RIR</dt><dd>Reps in reserve, số reps còn dư. Ví dụ bạn đẩy được tối đa 9 reps thì dừng ở rep thứ 8. Mọi bài trong giáo án đều tập ở 1 RIR.</dd></div>
            <div><dt>Superset</dt><dd>Hai bài làm liền nhau, không nghỉ. Ví dụ vừa xong set cuối Wide grip row thì làm luôn 1 set Kelso shrug rồi mới nghỉ.</dd></div>
          </dl>
        </section>
      </div>
    </>
  );
}

export function ProgramDetail({ id }: { id: string }) {
  const { find, programs } = useStore();
  const program = programs.find((p) => p.id === id);
  if (!program) return <NotFound what="giáo án này" />;
  const sets = weeklySets(program, find);
  const max = Math.max(1, ...sets.values());
  return (
    <>
      <header className="page-head with-action">
        <div>
          <p className="crumb"><a href="#/giao-an">← Giáo án</a></p>
          <h1>{program.name}</h1>
          <p>{program.summary}</p>
        </div>
        <UseButton program={program} />
      </header>
      <Barbell program={program} />
      <TrainingDays program={program} />
      <section className="surface-card">
        <h2>Số set mỗi tuần theo phần cơ</h2>
        {sets.size === 0 ? (
          <p className="muted">Chưa có buổi nào được xếp trong tuần này.</p>
        ) : (
          <>
            <ul className="bars">
              {MUSCLES.filter((m) => sets.has(m.id)).map((m) => (
                <li key={m.id}>
                  <span>{m.label}</span>
                  <span className="track"><i className={m.area} style={{ width: `${(sets.get(m.id)! / max) * 100}%` }} /></span>
                  <b>{sets.get(m.id)}</b>
                </li>
              ))}
            </ul>
            <p className="muted">Mỗi bài tính cho một phần cơ chính.</p>
          </>
        )}
      </section>
      {program.sessions.map((s) => (
        <section key={s.id} className="surface-card">
          <div className="section-head"><h2 className={s.kind}>Buổi {s.name}</h2><p>{s.items.length} bài · {sessionSets(s)} set</p></div>
          <SessionList session={s} />
        </section>
      ))}
    </>
  );
}
