import type { Exercise, Program, ProgramItem, Session, SetLog, Workout, WorkoutEntry, Muscle } from '../types';
import { toNumber } from './format';

type Lookup = (id: string) => Exercise | undefined;

const emptySet = (): SetLog => ({ kg: '', reps: '', done: false });
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function entryFromItem(item: ProgramItem, find: Lookup, chosen = item.options[0]!): WorkoutEntry {
  return {
    key: newId(),
    exerciseId: chosen,
    name: find(chosen)?.name ?? chosen,
    options: item.options,
    reps: item.reps,
    restSeconds: item.rest[0],
    sets: Array.from({ length: item.sets }, emptySet),
    superset: item.superset
      ? { exerciseId: item.superset, name: find(item.superset)?.name ?? item.superset, set: emptySet() }
      : null,
  };
}

export function startWorkout(program: Program, session: Session, find: Lookup, now = new Date()): Workout {
  return {
    id: newId(),
    title: `${session.name} · ${program.name}`,
    kind: session.kind,
    startedAt: now.toISOString(),
    finishedAt: null,
    entries: session.items.map((item) => entryFromItem(item, find)),
  };
}

const allSets = (e: WorkoutEntry) => (e.superset ? [...e.sets, e.superset.set] : e.sets);

export function progress(workout: Workout) {
  const sets = workout.entries.flatMap(allSets);
  return { done: sets.filter((s) => s.done).length, total: sets.length };
}

/** Tổng khối lượng: kg × reps của mọi set đã xong. */
export function volume(workout: Workout) {
  return workout.entries.flatMap(allSets).filter((s) => s.done)
    .reduce((sum, s) => sum + (toNumber(s.kg) ?? 0) * (toNumber(s.reps) ?? 0), 0);
}

/** Chỉ giữ lại set đã tập. Trả về null nếu chưa tập set nào. */
export function finishWorkout(workout: Workout, now = new Date()): Workout | null {
  const entries = workout.entries
    .map((e) => ({
      ...e,
      sets: e.sets.filter((s) => s.done),
      superset: e.superset?.set.done ? e.superset : null,
    }))
    .filter((e) => e.sets.length > 0 || e.superset);
  return entries.length ? { ...workout, entries, finishedAt: now.toISOString() } : null;
}

export interface PastSets {
  date: string;
  sets: SetLog[];
}

/** Các lần đã tập một bài, mới nhất trước. `history` đã xếp mới nhất trước. */
export function pastSets(history: Workout[], exerciseId: string): PastSets[] {
  return history.flatMap((w) => {
    const sets = w.entries.flatMap((e) => [
      ...(e.exerciseId === exerciseId ? e.sets : []),
      ...(e.superset?.exerciseId === exerciseId ? [e.superset.set] : []),
    ]);
    return sets.length ? [{ date: w.startedAt, sets }] : [];
  });
}

/** Đủ số reps cao nhất ở mọi set thì lần sau nên tăng tạ. */
export function shouldAddWeight(last: PastSets | undefined, reps: string) {
  const top = Number(reps.split('–').at(-1));
  return !!last && Number.isFinite(top) && last.sets.every((s) => (toNumber(s.reps) ?? 0) >= top);
}

/** Xếp các buổi của lịch vào những ngày tập đã chọn, giữ nguyên thứ tự buổi. */
export function withDays(program: Program, days: number[]): Program {
  const order = program.week.filter((id) => id !== null);
  return { ...program, week: program.week.map((_, day) => order[days.indexOf(day)] ?? null) };
}

/** Áp dụng lịch tùy chỉnh của riêng giáo án nếu hợp lệ, nếu không thì dùng `days`. */
export function applySchedule(
  program: Program,
  days: number[],
  schedules?: Record<string, (string | null)[]>,
): Program {
  const custom = schedules?.[program.id];
  if (
    custom
    && custom.length === 7
    && custom.every((id) => id === null || program.sessions.some((s) => s.id === id))
  ) {
    return { ...program, week: custom };
  }
  return withDays(program, days);
}

/** Đảo chỗ các buổi Upper và Lower trong tuần hiện tại, giữ nguyên ngày nghỉ. */
export function swapUpperLower(program: Program): (string | null)[] {
  const kindOf = (id: string | null) =>
    id === null ? null : program.sessions.find((s) => s.id === id)?.kind ?? null;
  const currentUpper = program.week.filter((id): id is string => kindOf(id) === 'upper');
  const currentLower = program.week.filter((id): id is string => kindOf(id) === 'lower');
  const upperIds = currentUpper.length > 0
    ? currentUpper
    : program.sessions.filter((s) => s.kind === 'upper').map((s) => s.id);
  const lowerIds = currentLower.length > 0
    ? currentLower
    : program.sessions.filter((s) => s.kind === 'lower').map((s) => s.id);
  let u = 0;
  let l = 0;
  return program.week.map((id) => {
    const kind = kindOf(id);
    if (kind === 'upper' && lowerIds.length > 0) return lowerIds[l++ % lowerIds.length]!;
    if (kind === 'lower' && upperIds.length > 0) return upperIds[u++ % upperIds.length]!;
    return id;
  });
}

/** Số set mỗi tuần cho từng nhóm cơ. Superset tính là một set. */
export function weeklySets(program: Program, find: Lookup): Map<Muscle, number> {
  const out = new Map<Muscle, number>();
  const add = (id: string, n: number) => {
    const muscle = find(id)?.muscle;
    if (muscle) out.set(muscle, (out.get(muscle) ?? 0) + n);
  };
  for (const sessionId of program.week) {
    for (const item of program.sessions.find((s) => s.id === sessionId)?.items ?? []) {
      add(item.options[0]!, item.sets);
      if (item.superset) add(item.superset, 1);
    }
  }
  return out;
}

export const sessionSets = (s: Session) =>
  s.items.reduce((n, i) => n + i.sets + (i.superset ? 1 : 0), 0);
