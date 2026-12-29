import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { EXERCISES } from '../data/exercises';
import { PROGRAMS } from '../data/programs';
import type { AppData, Exercise, Program } from '../types';
import { load, save } from './storage';
import { applySchedule } from './workout';

interface Store {
  data: AppData;
  update: (change: (d: AppData) => AppData) => void;
  exercises: Exercise[];
  find: (id: string) => Exercise | undefined;
  programs: Program[];
  program: Program;
  saveFailed: boolean;
}

const Context = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, update] = useState<AppData>(load);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => setSaveFailed(!save(data)), [data]);

  // Mở hai tab cùng lúc: tab này lấy theo bản tab kia vừa lưu, không ghi đè nhau.
  useEffect(() => {
    const sync = (e: StorageEvent) => { if (e.key === 'gym-app') update(load()); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const exercises = useMemo(
    () => [...EXERCISES.map((e) => data.overrides[e.id] ?? e), ...data.custom],
    [data.overrides, data.custom],
  );
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const find = useCallback((id: string) => byId.get(id), [byId]);
  const programs = useMemo(
    () => PROGRAMS.map((p) => applySchedule(p, data.days, data.schedules)),
    [data.days, data.schedules],
  );
  const program = programs.find((p) => p.id === data.programId) ?? programs[0]!;

  return <Context value={{ data, update, exercises, find, programs, program, saveFailed }}>{children}</Context>;
}

export function useStore() {
  const store = useContext(Context);
  if (!store) throw new Error('useStore phải nằm trong StoreProvider');
  return store;
}
