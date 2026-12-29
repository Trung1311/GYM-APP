import type { Muscle } from '../types';

export const MUSCLES: { id: Muscle; label: string; area: 'upper' | 'lower' }[] = [
  { id: 'chest', label: 'Ngực', area: 'upper' },
  { id: 'back', label: 'Lưng', area: 'upper' },
  { id: 'shoulders', label: 'Vai', area: 'upper' },
  { id: 'biceps', label: 'Tay trước', area: 'upper' },
  { id: 'triceps', label: 'Tay sau', area: 'upper' },
  { id: 'forearms', label: 'Cẳng tay', area: 'upper' },
  { id: 'quads', label: 'Đùi trước', area: 'lower' },
  { id: 'hamstrings', label: 'Đùi sau', area: 'lower' },
  { id: 'glutes', label: 'Mông', area: 'lower' },
  { id: 'adductors', label: 'Đùi trong', area: 'lower' },
  { id: 'calves', label: 'Bắp chân', area: 'lower' },
];

export const muscleLabel = (id: Muscle) => MUSCLES.find((m) => m.id === id)?.label ?? id;
