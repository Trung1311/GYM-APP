export type Muscle =
  | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'forearms'
  | 'quads' | 'hamstrings' | 'glutes' | 'adductors' | 'calves';

export interface Cue {
  title: string;
  detail?: string;
}

export interface Exercise {
  id: string;
  name: string;
  nameVi: string;
  muscle: Muscle;
  /** Phần cơ cụ thể, ví dụ "Vai giữa". */
  target?: string;
  equipment: string;
  /** Link Google Drive, YouTube hoặc file mp4. */
  videoUrl: string;
  /** Có khi video không quay đúng biến thể này mà dùng chung với bài khác. */
  videoNote?: string;
  cues: Cue[];
  /** Vì sao tên tiếng Anh được dịch như vậy. */
  nameWhy?: string;
}

export interface ProgramItem {
  /** Nhiều hơn một bài nghĩa là chọn một trong số đó. */
  options: string[];
  sets: number;
  reps: string;
  /** Giây, [ít nhất, nhiều nhất]. */
  rest: [number, number];
  rir: number;
  /** Làm ngay sau set cuối, không nghỉ. */
  superset?: string;
}

export type SessionKind = 'upper' | 'lower';

export interface Session {
  id: string;
  name: string;
  kind: SessionKind;
  items: ProgramItem[];
}

export interface Program {
  id: string;
  name: string;
  summary: string;
  /** Bảy ngày, bắt đầu từ Thứ 2. null là ngày nghỉ. */
  week: (string | null)[];
  sessions: Session[];
}

export interface SetLog {
  kg: string;
  reps: string;
  done: boolean;
  /** Số giây nghỉ lố so với thời gian nghỉ mục tiêu khi đánh dấu xong set này. */
  restOverSeconds?: number;
}

export interface WorkoutEntry {
  key: string;
  exerciseId: string;
  /** Tên lúc tập, để nhật ký vẫn đọc được khi bài đã bị xóa. */
  name: string;
  options: string[];
  reps: string;
  restSeconds: number;
  sets: SetLog[];
  superset: { exerciseId: string; name: string; set: SetLog } | null;
}

export interface Workout {
  id: string;
  title: string;
  kind: SessionKind;
  startedAt: string;
  finishedAt: string | null;
  entries: WorkoutEntry[];
}

export interface Rest {
  endsAt: number;
  total: number;
  /** Tên bài đang nghỉ để hiện trong thông báo hết giờ. */
  label?: string;
}

export interface AppData {
  version: 1;
  programId: string;
  /** Các thứ tập trong tuần, 0 là Thứ 2, xếp tăng dần. */
  days: number[];
  /** Lịch tập tùy chỉnh theo từng giáo án (7 ngày từ Thứ 2, null là ngày nghỉ). */
  schedules: Record<string, (string | null)[]>;
  /** Bài tự thêm. */
  custom: Exercise[];
  /** Bản đã sửa của các bài có sẵn. */
  overrides: Record<string, Exercise>;
  notes: Record<string, string>;
  active: Workout | null;
  rest: Rest | null;
  history: Workout[];
}
