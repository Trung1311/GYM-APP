import { Cues } from '../components/Guide';
import { VideoPlayer } from '../components/Video';
import { muscleLabel } from '../data/muscles';
import { PROGRAMS } from '../data/programs';
import { formatDate, formatNumber } from '../lib/format';
import { exerciseBest } from '../lib/pr';
import { go } from '../lib/router';
import { useStore } from '../lib/store';
import { pastSets } from '../lib/workout';
import { NotFound } from './NotFound';

export function ExerciseDetail({ id }: { id: string }) {
  const { data, update, find } = useStore();
  const exercise = find(id);
  if (!exercise) return <NotFound what="bài tập này" />;

  const isCustom = data.custom.some((e) => e.id === id);
  const usedIn = PROGRAMS.flatMap((p) => p.sessions
    .filter((s) => s.items.some((i) => i.options.includes(id) || i.superset === id))
    .map((s) => ({ program: p, session: s })));
  const past = pastSets(data.history, id).slice(0, 5);
  const best = exerciseBest(data.history, id);

  const remove = () => {
    if (!confirm(`Xóa bài "${exercise.name}"? Nhật ký đã tập vẫn được giữ.`)) return;
    update((d) => ({ ...d, custom: d.custom.filter((e) => e.id !== id) }));
    go('/bai-tap');
  };
  const restore = () => {
    if (!confirm('Bỏ các chỉnh sửa và quay về bản gốc trong tài liệu?')) return;
    update((d) => {
      const { [id]: _, ...overrides } = d.overrides;
      return { ...d, overrides };
    });
  };

  return (
    <article className="detail">
      <header className="page-head with-action">
        <div>
          <p className="crumb"><a href="#/bai-tap">← Bài tập</a></p>
          <h1>{exercise.name}</h1>
          <p>{exercise.nameVi}</p>
        </div>
        <div className="actions">
          {data.overrides[id] && <button type="button" className="btn quiet" onClick={restore}>Khôi phục bản gốc</button>}
          {isCustom && <button type="button" className="btn quiet danger" onClick={remove}>Xóa</button>}
          <a className="btn" href={`#/bai-tap/${id}/sua`}>Sửa bài</a>
        </div>
      </header>

      <div className="detail-main">
        <VideoPlayer exercise={exercise} />
        <section className="surface-card"><h2>Các bước thực hiện</h2><Cues exercise={exercise} /></section>
      </div>

      <div className="detail-side">
        <section className="surface-card">
          <dl className="facts">
            <div><dt>Phần cơ</dt><dd>{exercise.target ?? muscleLabel(exercise.muscle)}</dd></div>
            <div><dt>Dụng cụ</dt><dd>{exercise.equipment || 'Chưa ghi'}</dd></div>
            {exercise.nameWhy && <div><dt>Vì sao gọi như vậy</dt><dd>{exercise.nameWhy}</dd></div>}
          </dl>
        </section>
        {best.count > 0 && (
          <section className="pr-box">
            <h2>Kỷ lục cá nhân (PR)</h2>
            <dl className="facts">
              {best.maxKg > 0 ? (
                <>
                  <div><dt>Tạ nặng nhất</dt><dd><b>{formatNumber(best.maxKg)} kg × {best.maxKgReps}</b></dd></div>
                  <div><dt>Ước tính 1RM</dt><dd><b>{formatNumber(best.best1rm)} kg</b> ({formatNumber(best.best1rmKg)} kg × {best.best1rmReps})</dd></div>
                </>
              ) : (
                <div><dt>Nhiều reps nhất</dt><dd><b>{best.maxReps} reps</b></dd></div>
              )}
            </dl>
          </section>
        )}
        <section className="surface-card">
          <h2><label htmlFor="note">Ghi chú của bạn</label></h2>
          <textarea
            id="note" name="note" autoComplete="off" rows={3} placeholder="Ví dụ: ghế nấc 4, tay cầm số 2…" value={data.notes[id] ?? ''}
            onChange={(e) => update((d) => ({ ...d, notes: { ...d.notes, [id]: e.target.value } }))}
          />
        </section>
        {past.length > 0 && (
          <section className="surface-card">
            <h2>Đã tập gần đây</h2>
            <ul className="past">
              {past.map((p) => (
                <li key={p.date}><span>{formatDate(p.date)}</span><b>{p.sets.map((s) => `${s.kg || 0} kg × ${s.reps}`).join(', ')}</b></li>
              ))}
            </ul>
          </section>
        )}
        {usedIn.length > 0 && (
          <section className="surface-card">
            <h2>Có trong giáo án</h2>
            <ul className="used">
              {usedIn.map(({ program, session }) => (
                <li key={program.id + session.id}><a href={`#/giao-an/${program.id}`}>{program.name}, buổi {session.name}</a></li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}
