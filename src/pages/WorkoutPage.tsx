import { useEffect, useState } from 'react';
import { useGuide } from '../components/Guide';
import { Thumb } from '../components/Video';
import { MUSCLES } from '../data/muscles';
import { clock, restLabel, toNumber } from '../lib/format';
import { go } from '../lib/router';
import { unlockSound } from '../lib/sound';
import { useStore } from '../lib/store';
import { entryFromItem, finishWorkout, pastSets, progress, shouldAddWeight } from '../lib/workout';
import type { SetLog, Workout, WorkoutEntry } from '../types';

interface RowProps {
  label: string;
  set: SetLog;
  hint?: SetLog;
  name: string;
  onChange: (set: SetLog) => void;
}

function SetRow({ label, set, hint, name, onChange }: RowProps) {
  const [error, setError] = useState('');
  const toggle = () => {
    if (set.done) return onChange({ ...set, done: false });
    // Để trống thì lấy theo lần trước.
    const kg = set.kg.trim() || hint?.kg || '0';
    const reps = set.reps.trim() || hint?.reps || '';
    const r = toNumber(reps);
    if (toNumber(kg) === null) return setError('Mức tạ phải là số, ví dụ 22,5.');
    if (r === null || r <= 0 || !Number.isInteger(r)) return setError('Nhập số reps đã tập.');
    setError('');
    onChange({ kg, reps, done: true });
  };
  return (
    <div className={`set${set.done ? ' done' : ''}`}>
      <span className="set-label">{label}</span>
      <label>
        <input inputMode="decimal" aria-label={`${name}, ${label}, số kg`} placeholder={hint?.kg ?? ''} value={set.kg} disabled={set.done} onChange={(e) => onChange({ ...set, kg: e.target.value })} />
        <span>kg</span>
      </label>
      <label>
        <input inputMode="numeric" aria-label={`${name}, ${label}, số reps`} placeholder={hint?.reps ?? ''} value={set.reps} disabled={set.done} onChange={(e) => onChange({ ...set, reps: e.target.value })} />
        <span>reps</span>
      </label>
      <button type="button" className="check" aria-pressed={set.done} aria-label={`${name}, ${label}: ${set.done ? 'bỏ đánh dấu' : 'xong'}`} onClick={toggle}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

function EntryCard({ entry }: { entry: WorkoutEntry }) {
  const { data, update, find } = useStore();
  const openGuide = useGuide();
  const exercise = find(entry.exerciseId);
  const last = pastSets(data.history, entry.exerciseId)[0];
  const lastSuper = entry.superset ? pastSets(data.history, entry.superset.exerciseId)[0] : undefined;
  const started = entry.sets.some((s) => s.done);
  const complete = entry.sets.every((s) => s.done) && (entry.superset?.set.done ?? true);

  const change = (next: WorkoutEntry, rest?: number | null) => update((d) => d.active ? {
    ...d,
    active: { ...d.active, entries: d.active.entries.map((e) => (e.key === entry.key ? next : e)) },
    rest: rest === undefined ? d.rest : rest === null ? null : { endsAt: Date.now() + rest * 1000, total: rest },
  } : d);

  const changeSet = (i: number, set: SetLog) => {
    const next = { ...entry, sets: entry.sets.map((s, n) => (n === i ? set : s)) };
    if (!set.done || entry.sets[i]!.done) return change(next);
    unlockSound();
    // Set cuối có superset thì làm tiếp ngay, chưa nghỉ.
    const goesOn = entry.superset && !entry.superset.set.done && next.sets.every((s) => s.done);
    change(next, goesOn ? null : entry.restSeconds);
  };
  const changeSuper = (set: SetLog) => {
    if (set.done) unlockSound();
    change({ ...entry, superset: { ...entry.superset!, set } }, set.done && !entry.superset!.set.done ? entry.restSeconds : undefined);
  };
  const removeSet = () => change({ ...entry, sets: entry.sets.slice(0, -1) });
  const lastSet = entry.sets.at(-1);

  return (
    <li className={`entry${complete ? ' complete' : ''}`}>
      <div className="entry-head">
        {exercise && (
          <button type="button" className="thumb-btn" aria-label={`Xem video ${entry.name}`} onClick={() => openGuide(exercise.id)}>
            <Thumb key={exercise.videoUrl} exercise={exercise} />
          </button>
        )}
        <div>
          <h2>{entry.name}</h2>
          <p>{entry.reps} reps, nghỉ {restLabel([entry.restSeconds, entry.restSeconds])}</p>
        </div>
      </div>
      {entry.options.length > 1 && !started && (
        <div className="chips" role="group" aria-label="Chọn một bài">
          {entry.options.map((id) => (
            <button key={id} type="button" aria-pressed={id === entry.exerciseId} onClick={() => change({ ...entry, exerciseId: id, name: find(id)?.name ?? id })}>
              {find(id)?.name ?? id}
            </button>
          ))}
        </div>
      )}
      {last && (
        <p className="last">
          Lần trước: {last.sets.map((s) => `${s.kg || 0} kg × ${s.reps}`).join(', ')}.
          {shouldAddWeight(last, entry.reps) && <b> Đã đủ reps, thử tăng tạ.</b>}
        </p>
      )}
      {entry.sets.map((s, i) => (
        <SetRow key={i} label={`Set ${i + 1}`} name={entry.name} set={s} hint={last?.sets[i] ?? last?.sets.at(-1)} onChange={(set) => changeSet(i, set)} />
      ))}
      {entry.superset && (
        <div className="super-block">
          <p>Làm ngay sau set cuối: <button type="button" className="link" onClick={() => openGuide(entry.superset!.exerciseId)}>{entry.superset.name}</button></p>
          <SetRow label="Superset" name={entry.superset.name} set={entry.superset.set} hint={lastSuper?.sets.at(-1)} onChange={changeSuper} />
        </div>
      )}
      <div className="entry-tools">
        <button type="button" className="btn quiet" onClick={() => change({ ...entry, sets: [...entry.sets, { kg: '', reps: '', done: false }] })}>Thêm set</button>
        {entry.sets.length > 1 && lastSet && !lastSet.done && <button type="button" className="btn quiet" onClick={removeSet}>Bớt set</button>}
      </div>
    </li>
  );
}

function AddExercise() {
  const { exercises, find, update } = useStore();
  const [id, setId] = useState('');
  const add = () => {
    if (!id) return;
    const entry = entryFromItem({ options: [id], sets: 2, reps: '6–10', rest: [180, 240], rir: 1 }, find);
    update((d) => d.active ? { ...d, active: { ...d.active, entries: [...d.active.entries, entry] } } : d);
    setId('');
  };
  return (
    <div className="add-exercise">
      <label htmlFor="add-exercise">Thêm bài khác vào buổi này</label>
      <div>
        <select id="add-exercise" value={id} onChange={(e) => setId(e.target.value)}>
          <option value="">Chọn bài</option>
          {MUSCLES.map((m) => {
            const items = exercises.filter((e) => e.muscle === m.id);
            return items.length > 0 && (
              <optgroup key={m.id} label={m.label}>{items.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</optgroup>
            );
          })}
        </select>
        <button type="button" className="btn" disabled={!id} onClick={add}>Thêm</button>
      </div>
    </div>
  );
}

function Elapsed({ workout }: { workout: Workout }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <>{clock((now - Date.parse(workout.startedAt)) / 1000)}</>;
}

export function WorkoutPage() {
  const { data, update } = useStore();
  const workout = data.active;
  if (!workout) {
    return (
      <div className="empty">
        <h1>Chưa bắt đầu buổi nào</h1>
        <p>Chọn buổi tập ở trang Hôm nay rồi bấm bắt đầu.</p>
        <a className="btn solid" href="#/">Về trang Hôm nay</a>
      </div>
    );
  }
  const { done, total } = progress(workout);

  const finish = () => {
    if (done < total && !confirm(`Còn ${total - done} set chưa tập. Kết thúc và lưu ${done} set đã xong?`)) return;
    const finished = finishWorkout(workout);
    if (!finished) return;
    update((d) => ({ ...d, active: null, rest: null, history: [finished, ...d.history] }));
    go('/nhat-ky');
  };
  const discard = () => {
    if (!confirm(done ? `Hủy buổi này và xóa ${done} set đã ghi?` : 'Hủy buổi tập này?')) return;
    update((d) => ({ ...d, active: null, rest: null }));
    go('/');
  };

  return (
    <>
      <header className="page-head">
        <h1>{workout.title}</h1>
        <p>Đã tập <Elapsed workout={workout} />, xong {done}/{total} set</p>
        <div className="track" role="progressbar" aria-label="Tiến độ buổi tập" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <i className={workout.kind} style={{ width: `${(done / total) * 100}%` }} />
        </div>
      </header>
      <ol className="entries">{workout.entries.map((e) => <EntryCard key={e.key} entry={e} />)}</ol>
      <AddExercise />
      <div className="form-actions">
        <button type="button" className={`btn ${workout.kind}`} disabled={done === 0} onClick={finish}>Kết thúc và lưu</button>
        <button type="button" className="btn quiet danger" onClick={discard}>Hủy buổi tập</button>
      </div>
      <p className="muted">Dừng tập ngay nếu đau ngực, khó thở, chóng mặt hoặc đau nhói.</p>
    </>
  );
}
