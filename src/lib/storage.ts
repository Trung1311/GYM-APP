import { MUSCLES } from '../data/muscles';
import { DEFAULT_DAYS, DEFAULT_PROGRAM, PROGRAMS } from '../data/programs';
import type { AppData, Exercise, Rest, SetLog, Workout } from '../types';

const KEY = 'gym-app';

export const emptyData = (): AppData => ({
  version: 1,
  programId: DEFAULT_PROGRAM,
  days: DEFAULT_DAYS,
  schedules: {},
  custom: [],
  overrides: {},
  notes: {},
  active: null,
  rest: null,
  history: [],
});

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';

const isExercise = (v: unknown): v is Exercise =>
  isObject(v) && [v.id, v.name, v.nameVi, v.equipment, v.videoUrl].every(isString)
  && MUSCLES.some((m) => m.id === v.muscle)
  && Array.isArray(v.cues) && v.cues.every((c) => isObject(c) && isString(c.title));

const isSet = (v: unknown): v is SetLog =>
  isObject(v) && isString(v.kg) && isString(v.reps) && typeof v.done === 'boolean'
  && (v.restOverSeconds === undefined || (typeof v.restOverSeconds === 'number' && Number.isFinite(v.restOverSeconds) && v.restOverSeconds >= 0));

const isWorkout = (v: unknown): v is Workout =>
  isObject(v) && isString(v.id) && isString(v.title) && (v.kind === 'upper' || v.kind === 'lower')
  && isString(v.startedAt) && !Number.isNaN(Date.parse(v.startedAt))
  && (v.finishedAt === null || (isString(v.finishedAt) && !Number.isNaN(Date.parse(v.finishedAt))))
  && Array.isArray(v.entries) && v.entries.every((e) =>
    isObject(e) && [e.key, e.exerciseId, e.name, e.reps].every(isString) && typeof e.restSeconds === 'number'
    && Array.isArray(e.options) && e.options.every(isString)
    && Array.isArray(e.sets) && e.sets.every(isSet)
    && (e.superset === null || (isObject(e.superset) && isString(e.superset.exerciseId) && isString(e.superset.name) && isSet(e.superset.set))));

const isDays = (v: unknown): v is number[] =>
  Array.isArray(v) && v.length === DEFAULT_DAYS.length
  && v.every((d, i) => Number.isInteger(d) && d >= 0 && d <= 6 && (i === 0 || d > v[i - 1]));

function parseSchedules(v: unknown): Record<string, (string | null)[]> {
  if (!isObject(v)) return {};
  const out: Record<string, (string | null)[]> = {};
  for (const [programId, week] of Object.entries(v)) {
    const program = PROGRAMS.find((p) => p.id === programId);
    if (!program || !Array.isArray(week) || week.length !== 7) continue;
    const valid = week.every((el) => el === null || (isString(el) && program.sessions.some((s) => s.id === el)));
    if (valid) out[programId] = week as (string | null)[];
  }
  return out;
}

/** Kiểm tra dữ liệu đọc từ file hoặc trình duyệt. Trả về null nếu không đúng định dạng. */
export function parseData(json: string): AppData | null {
  let v: unknown;
  try {
    v = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isObject(v) || v.version !== 1) return null;
  if (!Array.isArray(v.custom) || !v.custom.every(isExercise)) return null;
  if (!isObject(v.overrides) || !Object.values(v.overrides).every(isExercise)) return null;
  if (!isObject(v.notes) || !Object.values(v.notes).every(isString)) return null;
  if (!Array.isArray(v.history) || !v.history.every(isWorkout)) return null;
  if (v.active !== null && !isWorkout(v.active)) return null;
  let rest: Rest | null = null;
  if (isObject(v.rest) && typeof v.rest.endsAt === 'number' && typeof v.rest.total === 'number') {
    rest = { endsAt: v.rest.endsAt, total: v.rest.total };
    if (isString(v.rest.label)) rest.label = v.rest.label;
  }
  return {
    version: 1,
    programId: PROGRAMS.some((p) => p.id === v.programId) ? (v.programId as string) : DEFAULT_PROGRAM,
    days: isDays(v.days) ? v.days : DEFAULT_DAYS,
    schedules: parseSchedules(v.schedules),
    custom: v.custom, overrides: v.overrides as AppData['overrides'], notes: v.notes as AppData['notes'],
    active: v.active, rest, history: v.history,
  };
}

export function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyData();
    const data = parseData(raw);
    if (data) return data;
    // Không đọc được thì cất bản cũ sang chỗ khác thay vì ghi đè mất.
    localStorage.setItem(`${KEY}-hong-${Date.now()}`, raw);
  } catch {
    // Trình duyệt chặn lưu trữ: vẫn chạy, chỉ là không nhớ được.
  }
  return emptyData();
}

/** Trả về false nếu trình duyệt không cho lưu. */
export function save(data: AppData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
