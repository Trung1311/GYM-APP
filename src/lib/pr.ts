import type { SetLog, Workout } from '../types';
import { formatNumber, toNumber } from './format';

export type PrKind = 'weight' | '1rm' | 'reps';

export interface ExerciseBest {
  maxKg: number;
  maxKgReps: number;
  best1rm: number;
  best1rmKg: number;
  best1rmReps: number;
  maxReps: number;
  count: number;
}

export interface PrHit {
  kinds: PrKind[];
  label: string;
  detail: string;
}

/** Ước tính 1RM theo công thức Epley. */
export function e1rm(kg: number, reps: number): number {
  if (kg <= 0 || reps <= 0) return 0;
  if (reps === 1) return kg;
  return kg * (1 + reps / 30);
}

function setsFromWorkout(workout: Workout, exerciseId: string): SetLog[] {
  return workout.entries.flatMap((e) => [
    ...(e.exerciseId === exerciseId ? e.sets.filter((s) => s.done) : []),
    ...(e.superset?.exerciseId === exerciseId && e.superset.set.done ? [e.superset.set] : []),
  ]);
}

export function bestFromSets(sets: SetLog[]): ExerciseBest {
  const out: ExerciseBest = {
    maxKg: 0,
    maxKgReps: 0,
    best1rm: 0,
    best1rmKg: 0,
    best1rmReps: 0,
    maxReps: 0,
    count: 0,
  };
  for (const s of sets) {
    const reps = toNumber(s.reps) ?? 0;
    if (reps <= 0) continue;
    const kg = toNumber(s.kg) ?? 0;
    out.count += 1;
    if (reps > out.maxReps) out.maxReps = reps;
    if (kg > out.maxKg || (kg === out.maxKg && kg > 0 && reps > out.maxKgReps)) {
      out.maxKg = kg;
      out.maxKgReps = reps;
    }
    const score = e1rm(kg, reps);
    if (score > out.best1rm) {
      out.best1rm = score;
      out.best1rmKg = kg;
      out.best1rmReps = reps;
    }
  }
  return out;
}

export function exerciseBest(history: Workout[], exerciseId: string): ExerciseBest {
  return bestFromSets(history.flatMap((w) => setsFromWorkout(w, exerciseId)));
}

/**
 * Phát hiện kỷ lục cá nhân (PR) mới cho một set.
 * Chỉ tính PR khi đã có ít nhất 1 set của bài này trong nhật ký trước đó.
 */
export function detectPr(
  set: SetLog,
  history: Workout[],
  exerciseId: string,
  earlierCurrentSets: SetLog[] = [],
): PrHit | null {
  const kg = toNumber(set.kg) ?? 0;
  const reps = toNumber(set.reps) ?? 0;
  if (reps <= 0) return null;

  const histSets = history.flatMap((w) => setsFromWorkout(w, exerciseId));
  if (bestFromSets(histSets).count === 0) return null;

  const prior = bestFromSets([...histSets, ...earlierCurrentSets.filter((s) => s.done)]);
  if (kg > 0) {
    const isWeight = kg > prior.maxKg + 1e-6;
    const score = e1rm(kg, reps);
    const is1rm = score > prior.best1rm + 0.05;
    if (!isWeight && !is1rm) return null;
    if (isWeight && is1rm) {
      return {
        kinds: ['weight', '1rm'],
        label: 'PR mới (tạ & 1RM)',
        detail: `${formatNumber(kg)} kg × ${reps} (tạ cũ: ${formatNumber(prior.maxKg)} kg)`,
      };
    }
    if (isWeight) {
      return {
        kinds: ['weight'],
        label: 'PR mức tạ mới',
        detail: `${formatNumber(kg)} kg × ${reps} (cũ: ${formatNumber(prior.maxKg)} kg)`,
      };
    }
    return {
      kinds: ['1rm'],
      label: 'PR sức mạnh (1RM)',
      detail: `${formatNumber(kg)} kg × ${reps} · ước tính 1RM ${formatNumber(score)} kg (cũ: ${formatNumber(prior.best1rm)} kg)`,
    };
  }

  if (prior.maxKg === 0 && reps > prior.maxReps) {
    return {
      kinds: ['reps'],
      label: 'PR số reps mới',
      detail: `${reps} reps (cũ: ${prior.maxReps} reps)`,
    };
  }
  return null;
}

/** Bản đồ PR của từng set trong một buổi tập, so với các buổi trước đó. */
export function workoutPrMap(workout: Workout, priorHistory: Workout[]): Map<string, PrHit> {
  const result = new Map<string, PrHit>();
  const seen = new Map<string, SetLog[]>();

  for (const entry of workout.entries) {
    entry.sets.forEach((s, i) => {
      if (!s.done) return;
      const earlier = seen.get(entry.exerciseId) ?? [];
      const hit = detectPr(s, priorHistory, entry.exerciseId, earlier);
      if (hit) result.set(`${entry.key}:${i}`, hit);
      seen.set(entry.exerciseId, [...earlier, s]);
    });
    if (entry.superset?.set.done) {
      const id = entry.superset.exerciseId;
      const earlier = seen.get(id) ?? [];
      const hit = detectPr(entry.superset.set, priorHistory, id, earlier);
      if (hit) result.set(`${entry.key}:super`, hit);
      seen.set(id, [...earlier, entry.superset.set]);
    }
  }
  return result;
}
