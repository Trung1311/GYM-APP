import { useEffect, useMemo, useState } from 'react';
import { useGuide } from '../components/Guide';
import { NotificationBar } from '../components/NotificationBar';
import { useToast } from '../components/Toast';
import { Thumb } from '../components/Video';
import { MUSCLES } from '../data/muscles';
import { clock, formatNumber, restLabel, toNumber } from '../lib/format';
import { detectPr, exerciseBest, workoutPrMap, type PrHit } from '../lib/pr';
import { go } from '../lib/router';
import { prChime, unlockSound, warnBeep } from '../lib/sound';
import { useStore } from '../lib/store';
import { entryFromItem, finishWorkout, pastSets, progress, shouldAddWeight } from '../lib/workout';
import type { SetLog, Workout, WorkoutEntry } from '../types';

interface RowProps {
  label: string;
  set: SetLog;
  hint?: SetLog;
  name: string;
  fieldPrefix: string;
  pr?: PrHit;
  onChange: (set: SetLog) => void;
}

function SetRow({ label, set, hint, name, fieldPrefix, pr, onChange }: RowProps) {
  const [error, setError] = useState('');
  const toggle = () => {
    if (set.done) {
      const { restOverSeconds: _, ...rest } = set;
      return onChange({ ...rest, done: false });
    }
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
        <input
          name={`${fieldPrefix}-kg`}
          inputMode="decimal"
          autoComplete="off"
          aria-label={`${name}, ${label}, số kg`}
          placeholder={hint?.kg ?? '0'}
          value={set.kg}
          disabled={set.done}
          onChange={(e) => onChange({ ...set, kg: e.target.value })}
        />
        <span>kg</span>
      </label>
      <label>
        <input
          name={`${fieldPrefix}-reps`}
          inputMode="numeric"
          autoComplete="off"
          aria-label={`${name}, ${label}, số reps`}
          placeholder={hint?.reps ?? '…'}
          value={set.reps}
          disabled={set.done}
          onChange={(e) => onChange({ ...set, reps: e.target.value })}
        />
        <span>reps</span>
      </label>
      <button type="button" className="check" aria-pressed={set.done} aria-label={`${name}, ${label}: ${set.done ? 'bỏ đánh dấu' : 'xong'}`} onClick={toggle}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </button>
      {set.done && (pr || (set.restOverSeconds ?? 0) > 0) && (
        <div className="set-tags">
          {pr && <span className="tag pr" title={pr.detail}>PR · {pr.label}</span>}
          {(set.restOverSeconds ?? 0) > 0 && <span className="tag warn">Lố +{clock(set.restOverSeconds!)}</span>}
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

function earlierSetsForExercise(workout: Workout, exerciseId: string, stopAt: { entryKey: string; index: number | 'super' }): SetLog[] {
  const out: SetLog[] = [];
  for (const e of workout.entries) {
    for (let i = 0; i < e.sets.length; i += 1) {
      if (e.key === stopAt.entryKey && stopAt.index === i) return out;
      if (e.exerciseId === exerciseId && e.sets[i]!.done) out.push(e.sets[i]!);
    }
    if (e.superset) {
      if (e.key === stopAt.entryKey && stopAt.index === 'super') return out;
      if (e.superset.exerciseId === exerciseId && e.superset.set.done) out.push(e.superset.set);
    }
  }
  return out;
}

function EntryCard({ entry, index, workout, prMap }: { entry: WorkoutEntry; index: number; workout: Workout; prMap: Map<string, PrHit> }) {
  const { data, update, find } = useStore();
  const { notify } = useToast();
  const openGuide = useGuide();
  const exercise = find(entry.exerciseId);
  const last = pastSets(data.history, entry.exerciseId)[0];
  const best = exerciseBest(data.history, entry.exerciseId);
  const lastSuper = entry.superset ? pastSets(data.history, entry.superset.exerciseId)[0] : undefined;
  const started = entry.sets.some((s) => s.done);
  const complete = entry.sets.every((s) => s.done) && (entry.superset?.set.done ?? true);

  const change = (next: WorkoutEntry, rest?: number | null) => update((d) => d.active ? {
    ...d,
    active: { ...d.active, entries: d.active.entries.map((e) => (e.key === entry.key ? next : e)) },
    rest: rest === undefined
      ? d.rest
      : rest === null
        ? null
        : { endsAt: Date.now() + rest * 1000, total: rest, label: next.name },
  } : d);

  const handleCompleteSet = (
    targetExerciseId: string,
    targetName: string,
    set: SetLog,
    stopAt: { entryKey: string; index: number | 'super' },
  ): SetLog => {
    unlockSound();
    const now = Date.now();
    const late = data.rest && now > data.rest.endsAt
      ? Math.floor((now - data.rest.endsAt) / 1000)
      : 0;
    const restTotal = data.rest?.total ?? 0;
    const savedSet: SetLog = late >= 1 ? { ...set, restOverSeconds: late } : set;

    if (late >= 1) {
      notify({
        kind: 'warn',
        title: 'Tập muộn giờ nghỉ',
        detail: `Nghỉ lố +${clock(late)} (mục tiêu ${clock(restTotal)}, thực tế ${clock(restTotal + late)})`,
      });
    }

    const earlier = earlierSetsForExercise(workout, targetExerciseId, stopAt);
    const prHit = detectPr(savedSet, data.history, targetExerciseId, earlier);
    if (prHit) {
      prChime();
      notify({
        kind: 'pr',
        title: `PR mới · ${targetName}`,
        detail: `${prHit.label}: ${prHit.detail}`,
      });
    } else if (late >= 1) {
      warnBeep();
    }
    return savedSet;
  };

  const changeSet = (i: number, set: SetLog) => {
    if (!set.done || entry.sets[i]!.done) {
      const next = { ...entry, sets: entry.sets.map((s, n) => (n === i ? set : s)) };
      return change(next);
    }
    const savedSet = handleCompleteSet(entry.exerciseId, entry.name, set, { entryKey: entry.key, index: i });
    const next = { ...entry, sets: entry.sets.map((s, n) => (n === i ? savedSet : s)) };
    // Set cuối có superset thì làm tiếp ngay, chưa nghỉ.
    const goesOn = entry.superset && !entry.superset.set.done && next.sets.every((s) => s.done);
    change(next, goesOn ? null : entry.restSeconds);
  };

  const changeSuper = (set: SetLog) => {
    if (!entry.superset) return;
    if (!set.done || entry.superset.set.done) {
      return change({ ...entry, superset: { ...entry.superset, set } });
    }
    const savedSet = handleCompleteSet(entry.superset.exerciseId, entry.superset.name, set, { entryKey: entry.key, index: 'super' });
    change({ ...entry, superset: { ...entry.superset, set: savedSet } }, entry.restSeconds);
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
          <p>{entry.reps} reps · nghỉ {restLabel([entry.restSeconds, entry.restSeconds])}</p>
        </div>
        <span className={`entry-badge${complete ? ' done' : ''}`}>
          {complete ? 'Xong' : String(index).padStart(2, '0')}
        </span>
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

      {(last || best.count > 0) && (
        <div className="entry-meta">
          {last && (
            <p>
              Lần trước: <b>{last.sets.map((s) => `${s.kg || 0}×${s.reps}`).join(', ')}</b>
              {shouldAddWeight(last, entry.reps) && <span className="up-tip"> · ↑ Đủ reps, thử tăng tạ</span>}
            </p>
          )}
          {best.count > 0 && (
            <p>
              Kỷ lục (PR): <b>{best.maxKg > 0 ? `${formatNumber(best.maxKg)} kg × ${best.maxKgReps}` : `${best.maxReps} reps`}</b>
              {best.best1rm > 0 && <> · 1RM ~{formatNumber(best.best1rm)} kg</>}
            </p>
          )}
        </div>
      )}

      <div className="set-head" aria-hidden="true">
        <span>Set</span>
        <span>Mức tạ</span>
        <span>Số reps</span>
        <span>Xong</span>
      </div>

      {entry.sets.map((s, i) => (
        <SetRow
          key={i}
          label={`#${i + 1}`}
          fieldPrefix={`${entry.key}-${i}`}
          name={entry.name}
          set={s}
          hint={last?.sets[i] ?? last?.sets.at(-1)}
          pr={prMap.get(`${entry.key}:${i}`)}
          onChange={(set) => changeSet(i, set)}
        />
      ))}

      {entry.superset && (
        <div className="super-block">
          <p>Superset ngay sau set cuối: <button type="button" className="link" onClick={() => openGuide(entry.superset!.exerciseId)}>{entry.superset.name}</button></p>
          <SetRow
            label="Super"
            fieldPrefix={`${entry.key}-super`}
            name={entry.superset.name}
            set={entry.superset.set}
            hint={lastSuper?.sets.at(-1)}
            pr={prMap.get(`${entry.key}:super`)}
            onChange={changeSuper}
          />
        </div>
      )}

      <div className="entry-tools">
        <button type="button" className="btn quiet sm" onClick={() => change({ ...entry, sets: [...entry.sets, { kg: '', reps: '', done: false }] })}>+ Thêm set</button>
        {entry.sets.length > 1 && lastSet && !lastSet.done && (
          <button type="button" className="btn quiet sm" onClick={removeSet}>Bớt set</button>
        )}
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
        <select id="add-exercise" name="add-exercise" value={id} onChange={(e) => setId(e.target.value)}>
          <option value="">Chọn bài…</option>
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
  return <b>{clock((now - Date.parse(workout.startedAt)) / 1000)}</b>;
}

export function WorkoutPage() {
  const { data, update } = useStore();
  const { notify } = useToast();
  const workout = data.active;
  const prMap = useMemo(
    () => (workout ? workoutPrMap(workout, data.history) : new Map<string, PrHit>()),
    [workout, data.history],
  );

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
    const prCount = workoutPrMap(finished, data.history).size;
    update((d) => ({ ...d, active: null, rest: null, history: [finished, ...d.history] }));
    go('/nhat-ky');
    if (prCount > 0) {
      notify({ kind: 'pr', title: 'Hoàn thành buổi tập!', detail: `Bạn đã lập ${prCount} kỷ lục PR mới!` });
    }
  };
  const discard = () => {
    if (!confirm(done ? `Hủy buổi này và xóa ${done} set đã ghi?` : 'Hủy buổi tập này?')) return;
    update((d) => ({ ...d, active: null, rest: null }));
    go('/');
  };

  return (
    <>
      <header className="workout-hud">
        <div className="workout-hud-top">
          <div>
            <h1>{workout.title}</h1>
            <div className="workout-hud-stats">
              <span>Thời gian <Elapsed workout={workout} /></span>
              <span>Tiến độ <b>{done}/{total} set</b></span>
              {prMap.size > 0 && <span className="tag pr">{prMap.size} PR</span>}
            </div>
          </div>
          <button type="button" className={`btn sm ${workout.kind}`} disabled={done === 0} onClick={finish}>
            Lưu buổi
          </button>
        </div>
        <div className="track" role="progressbar" aria-label="Tiến độ buổi tập" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <i className={workout.kind} style={{ width: `${(done / total) * 100}%` }} />
        </div>
      </header>
      <NotificationBar />
      <ol className="entries">
        {workout.entries.map((e, idx) => <EntryCard key={e.key} entry={e} index={idx + 1} workout={workout} prMap={prMap} />)}
      </ol>
      <AddExercise />
      <div className="form-actions">
        <button type="button" className={`btn ${workout.kind}`} disabled={done === 0} onClick={finish}>Kết thúc và lưu</button>
        <button type="button" className="btn quiet danger" onClick={discard}>Hủy buổi tập</button>
      </div>
      <p className="muted">Dừng tập ngay nếu đau ngực, khó thở, chóng mặt hoặc đau nhói.</p>
    </>
  );
}
