import type { Program, ProgramItem } from '../types';

// Nguồn: "Upper Lower.pdf". Trong tài liệu chỉ có hai kiểu set:
// bài nặng 6–10 reps nghỉ 3–4 phút, bài nhẹ 6–12 reps nghỉ 2 phút, tất cả 1 RIR.
const heavy = (sets: number, options: string[], superset?: string): ProgramItem =>
  ({ options, sets, reps: '6–10', rest: [180, 240], rir: 1, superset });
const light = (sets: number, options: string[], superset?: string): ProgramItem =>
  ({ options, sets, reps: '6–12', rest: [120, 120], rir: 1, superset });

const LEG_PRESS = ['leg-press', 'smith-squat'];
const HINGE = ['rdl', 'sldl', 'hip-extension-45'];

const upperFull: ProgramItem[] = [
  heavy(1, ['wide-grip-flat-press']),
  heavy(1, ['close-grip-flat-press']),
  heavy(2, ['shoulder-press']),
  heavy(1, ['pec-deck']),
  heavy(1, ['incline-press']),
  heavy(1, ['dumbbell-pullover']),
  heavy(2, ['wide-grip-pulldown', 'pull-up']),
  heavy(2, ['close-grip-pulldown', 'iliac-pulldown', 'chin-up']),
  heavy(2, ['wide-grip-row'], 'kelso-shrug'),
  light(2, ['incline-supinated-curl']),
  light(1, ['hammer-preacher-curl']),
  light(1, ['pronated-curl']),
  light(1, ['straight-bar-pushdown']),
  light(1, ['overhead-extension']),
  light(1, ['straight-bar-pushdown'], 'overhead-extension'),
];

/** Giáo án dùng khi mở web lần đầu. */
export const DEFAULT_PROGRAM = 'uu-tien-than-tren';

/** Thứ 2, thứ 4, thứ 5, Chủ nhật. Đổi được trong web, ở trang Giáo án. */
export const DEFAULT_DAYS = [0, 2, 3, 6];

// `week` là lịch gốc trong tài liệu. Web xếp lại các buổi vào ngày tập đã chọn, giữ nguyên thứ tự buổi.
export const PROGRAMS: Program[] = [
  {
    id: 'dong-deu',
    name: 'Đồng đều',
    summary: 'Thân trên và thân dưới được chia đều, mỗi buổi lặp lại hai lần một tuần.',
    week: ['upper', 'lower', null, null, 'upper', 'lower', null],
    sessions: [
      { id: 'upper', name: 'Upper', kind: 'upper', items: upperFull },
      {
        id: 'lower', name: 'Lower', kind: 'lower', items: [
          light(2, ['hip-cable-lateral-raise']),
          heavy(2, ['straight-leg-calf-raise']),
          heavy(1, ['hip-adduction']),
          heavy(1, ['hip-abduction']),
          heavy(2, ['leg-extension']),
          heavy(2, ['leg-curl']),
          heavy(2, LEG_PRESS),
          heavy(2, HINGE),
        ],
      },
    ],
  },
  {
    id: 'uu-tien-than-tren',
    name: 'Ưu tiên thân trên',
    summary: 'Buổi Lower 2 có thêm ngực, vai, lưng và tay để thân trên được tập nhiều hơn.',
    week: ['upper', 'lower-1', null, 'upper', null, 'lower-2', null],
    sessions: [
      { id: 'upper', name: 'Upper', kind: 'upper', items: upperFull },
      {
        id: 'lower-1', name: 'Lower 1', kind: 'lower', items: [
          light(2, ['hip-cable-lateral-raise']),
          heavy(2, ['straight-leg-calf-raise']),
          heavy(2, ['leg-extension']),
          heavy(2, ['leg-curl']),
          heavy(2, LEG_PRESS),
          heavy(2, HINGE),
        ],
      },
      {
        id: 'lower-2', name: 'Lower 2', kind: 'lower', items: [
          light(2, ['hip-cable-lateral-raise']),
          heavy(1, ['wide-grip-flat-press']),
          heavy(1, ['shoulder-press']),
          heavy(1, ['kelso-shrug']),
          heavy(1, ['close-grip-row']),
          light(1, ['incline-supinated-curl'], 'pronated-curl'),
          light(1, ['straight-bar-pushdown'], 'overhead-extension'),
          heavy(2, ['straight-leg-calf-raise']),
          heavy(2, ['leg-extension']),
          heavy(2, ['leg-curl']),
          heavy(1, LEG_PRESS),
          heavy(1, HINGE),
        ],
      },
    ],
  },
  {
    id: 'uu-tien-than-duoi',
    name: 'Ưu tiên thân dưới',
    summary: 'Buổi Upper gọn lại, có thêm hông và đùi. Buổi Lower có hip thrust.',
    week: ['upper-1', 'lower', null, 'upper-2', null, 'lower', null],
    sessions: [
      {
        id: 'upper-1', name: 'Upper 1', kind: 'upper', items: [
          heavy(2, ['wide-grip-flat-press']),
          heavy(2, ['shoulder-press']),
          heavy(2, ['close-grip-pulldown', 'chin-up']),
          heavy(2, ['wide-grip-row'], 'kelso-shrug'),
          light(2, ['incline-supinated-curl']),
          light(1, ['pronated-curl']),
          light(1, ['straight-bar-pushdown']),
          light(1, ['overhead-extension']),
          light(2, ['hip-cable-lateral-raise']),
          heavy(2, ['straight-leg-calf-raise']),
        ],
      },
      {
        id: 'upper-2', name: 'Upper 2', kind: 'upper', items: [
          heavy(2, ['wide-grip-flat-press']),
          heavy(2, ['shoulder-press']),
          heavy(2, ['close-grip-pulldown', 'chin-up']),
          heavy(2, ['wide-grip-row'], 'kelso-shrug'),
          heavy(1, ['hip-adduction']),
          heavy(1, ['hip-abduction']),
          heavy(1, ['leg-extension']),
          heavy(1, ['leg-curl']),
          light(1, ['incline-supinated-curl']),
          light(1, ['pronated-curl']),
          light(1, ['straight-bar-pushdown']),
          light(1, ['overhead-extension']),
          light(2, ['hip-cable-lateral-raise']),
          heavy(2, ['straight-leg-calf-raise']),
        ],
      },
      {
        id: 'lower', name: 'Lower', kind: 'lower', items: [
          heavy(1, ['hip-thrust']),
          heavy(2, ['hip-adduction']),
          heavy(2, ['hip-abduction']),
          heavy(2, ['leg-extension']),
          heavy(2, ['leg-curl']),
          heavy(2, LEG_PRESS),
          heavy(2, HINGE),
        ],
      },
    ],
  },
];

export const PROGRAM_INFO = {
  audience: 'Đã tập từ 6 tháng trở lên',
  duration: '1–2 tiếng mỗi buổi, trung bình khoảng 1 tiếng 30 phút nếu tập hết',
  equipment: 'Máy Smith, tạ đòn, tạ đơn, xà đơn/kép, máy kéo lat pulldown, máy kéo row ngang, dàn cáp, straps',
  notes: [
    'Có thể thêm bớt volume tùy thời gian tập và khả năng tăng tiến, phục hồi.',
    'Không nên tự đổi sang bài khác ngoài giáo án.',
    'Lịch Lower có thể đuối sức bền ở cuối buổi. Cân nhắc tập thêm HIIT cardio cuối buổi và cardio nhẹ vào ngày nghỉ.',
    'Có thể tập abs crunches ở nhà mỗi ngày cho cơ bụng, hoặc vào bất cứ buổi nào rảnh.',
  ],
};
