import { describe, expect, test } from 'vitest';
import { EXERCISES } from '../data/exercises';
import { DEFAULT_PROGRAM, PROGRAMS } from '../data/programs';
import type { Workout } from '../types';
import { DRIVE_SHAPES, fullFrame, inlineFrame, inlineShape } from './driveFrame';
import { formatClockTime, plain, toNumber, weekdayIndex } from './format';
import { detectPr, e1rm, exerciseBest, workoutPrMap } from './pr';
import { emptyData, parseData } from './storage';
import { entryFile } from './update';
import { parseVideo } from './video';
import { applySchedule, finishWorkout, pastSets, sessionSets, shouldAddWeight, startWorkout, swapUpperLower, volume, weeklySets, withDays } from './workout';

const find = (id: string) => EXERCISES.find((e) => e.id === id);
const program = PROGRAMS[0]!;
const upper = program.sessions[0]!;

describe('dữ liệu có sẵn', () => {
  test('mã bài không trùng và bài nào cũng có video mở được', () => {
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
    for (const e of EXERCISES) expect(parseVideo(e.videoUrl), e.id).not.toBeNull();
    expect(new Set(EXERCISES.map((e) => e.videoUrl)).size).toBe(26);
  });
  test('giáo án chỉ dùng bài có trong thư viện, và bài nào cũng được dùng', () => {
    const used = PROGRAMS.flatMap((p) => p.sessions.flatMap((s) => s.items.flatMap((i) => [...i.options, i.superset ?? []].flat())));
    for (const id of used) expect(find(id), id).toBeDefined();
    expect(new Set(used).size).toBe(EXERCISES.length);
  });
  test('mỗi lịch có 7 ngày, 4 buổi, và buổi nào cũng tồn tại', () => {
    for (const p of PROGRAMS) {
      expect(p.week).toHaveLength(7);
      const days = p.week.filter((d) => d !== null);
      expect(days).toHaveLength(4);
      for (const d of days) expect(p.sessions.some((s) => s.id === d)).toBe(true);
    }
  });
});

describe('parseVideo', () => {
  test('đọc được các kiểu link Drive', () => {
    const id = '1miy_PpR_6uCvLKEY0sXkN2r_7qCe8R9Y';
    for (const url of [`https://drive.google.com/file/d/${id}/view?usp=sharing`, `https://drive.google.com/open?id=${id}`]) {
      expect(parseVideo(url)?.src).toBe(`https://drive.google.com/file/d/${id}/preview`);
    }
  });
  test('đọc được link YouTube và file mp4', () => {
    for (const url of ['https://youtu.be/abcdefghijk?t=3', 'https://www.youtube.com/watch?v=abcdefghijk', 'https://youtube.com/shorts/abcdefghijk']) {
      expect(parseVideo(url)?.src).toBe('https://www.youtube-nocookie.com/embed/abcdefghijk');
    }
    expect(parseVideo('https://example.com/a.mp4')?.kind).toBe('file');
  });
  test('từ chối link lạ', () => {
    for (const url of ['', 'abc', 'javascript:alert(1)', 'http://drive.google.com/file/d/1miy_PpR_6uCvLKEY/view', 'https://drive.google.com/drive/folders/x', 'https://example.com/']) {
      expect(parseVideo(url), url).toBeNull();
    }
  });
});

describe('khung trình phát Google Drive', () => {
  test('không cỡ nào rơi vào bố cục cảm ứng bị vỡ', () => {
    for (const { width, height } of Object.values(DRIVE_SHAPES)) {
      expect(height >= width ? width : height).toBeGreaterThan(480);
    }
  });
  test('iPhone dọc: cắt viền đen trên, giữ nguyên video và chỗ cho hàng nút', () => {
    expect(inlineShape(383, true)).toBe('square');
    const f = inlineFrame('square', 383);
    expect(f.boxHeight).toBeLessThan(310);
    expect(f.left).toBeCloseTo(0);
    expect(f.cropTop).toBeLessThanOrEqual((484 - (482 * 9) / 16) / 2);
    expect(inlineFrame('square', 383, Infinity, 16 / 9).cropTop).toBe(0);
  });
  test('xoay ngang mà không tải lại: khung cũ vẫn vừa màn hình và nằm giữa', () => {
    const f = inlineFrame('square', 471, 265);
    expect(f.boxHeight).toBeLessThanOrEqual(265);
    expect(f.left * 2 + 482 * f.scale).toBeCloseTo(471);
  });
  test('phóng to: vừa màn hình và đúng chiều', () => {
    for (const [w, h] of [[393, 793], [393, 660], [375, 560], [852, 393], [820, 1180], [1280, 800]] as const) {
      for (const ratio of [9 / 16, 3 / 4, 1, 16 / 9]) {
        const f = fullFrame(w, h, ratio);
        const { width, height } = DRIVE_SHAPES[f.shape];
        const [shownW, shownH] = f.rotate ? [height * f.scale, width * f.scale] : [width * f.scale, height * f.scale];
        expect(shownW, `${w}x${h} ${ratio}`).toBeLessThanOrEqual(w + 0.01);
        expect(shownH, `${w}x${h} ${ratio}`).toBeLessThanOrEqual(h + 0.01);
      }
    }
    expect(fullFrame(393, 793).rotate).toBe(true);
    expect(fullFrame(852, 393).rotate).toBe(false);
    expect(fullFrame(393, 793, 16 / 9)).toMatchObject({ rotate: false, shape: 'tall' });
  });
});

describe('bản mới', () => {
  test('đọc được tên bản từ trang đã build, bỏ qua trang lạ', () => {
    expect(entryFile('<script type="module" crossorigin src="./assets/index-CyBp_O-p.js"></script>')).toBe('index-CyBp_O-p.js');
    expect(entryFile('<script type="module" src="/src/main.tsx"></script>')).toBeNull();
  });
});

describe('buổi tập', () => {
  const start = () => startWorkout(program, upper, find, new Date('2026-12-28T10:00:00Z'));
  const withSets = (w: Workout, reps: string) => {
    w.entries[2]!.sets = w.entries[2]!.sets.map(() => ({ kg: '22,5', reps, done: true }));
    return w;
  };
  test('tạo đủ bài, đủ set theo giáo án', () => {
    const w = start();
    expect(w.entries).toHaveLength(15);
    expect(w.entries.reduce((n, e) => n + e.sets.length + (e.superset ? 1 : 0), 0)).toBe(sessionSets(upper));
  });
  test('kết thúc chỉ giữ set đã xong', () => {
    expect(finishWorkout(start())).toBeNull();
    const done = finishWorkout(withSets(start(), '8'))!;
    expect(done.entries.map((e) => e.exerciseId)).toEqual(['shoulder-press']);
    expect(volume(done)).toBe(360);
  });
  test('tìm lại lần tập trước, kể cả khi bài đó là superset', () => {
    const w = withSets(start(), '10');
    w.entries[8]!.superset!.set = { kg: '30', reps: '9', done: true };
    const history = [finishWorkout(w)!];
    expect(pastSets(history, 'shoulder-press')[0]!.sets).toHaveLength(2);
    expect(pastSets(history, 'kelso-shrug')[0]!.sets[0]!.reps).toBe('9');
    expect(pastSets(history, 'rdl')).toEqual([]);
  });
  test('nhắc tăng tạ khi mọi set đều đủ reps cao nhất', () => {
    const past = (reps: string) => pastSets([finishWorkout(withSets(start(), reps))!], 'shoulder-press')[0];
    expect(shouldAddWeight(past('10'), '6–10')).toBe(true);
    expect(shouldAddWeight(past('9'), '6–10')).toBe(false);
    expect(shouldAddWeight(undefined, '6–10')).toBe(false);
  });
  test('đếm set mỗi tuần theo phần cơ', () => {
    // Hai buổi Upper: mỗi buổi 5 set ngực (4 bài đẩy và ép, 1 bài pullover).
    expect(weeklySets(program, find).get('chest')).toBe(10);
    expect(weeklySets(program, find).get('quads')).toBe(8);
  });
});

test('mở web lần đầu dùng giáo án Ưu tiên thân trên, tập thứ 2, 4, 5, 7', () => {
  const { programId, days } = emptyData();
  const chosen = PROGRAMS.find((p) => p.id === programId)!;
  expect(chosen.id).toBe(DEFAULT_PROGRAM);
  expect(withDays(chosen, days).week).toEqual(['upper', null, 'lower-1', 'upper', null, 'lower-2', null]);
});

describe('ngày tập', () => {
  test('xếp các buổi theo thứ tự vào ngày đã chọn, lịch nào cũng đủ buổi', () => {
    expect(withDays(program, [0, 2, 3, 6]).week).toEqual(['upper', null, 'lower', 'upper', null, null, 'lower']);
    for (const p of PROGRAMS) {
      const kept = withDays(p, [1, 3, 4, 5]).week;
      expect(kept.map((s) => s !== null)).toEqual([false, true, false, true, true, true, false]);
      expect(kept.filter(Boolean)).toEqual(p.week.filter(Boolean));
      expect(weeklySets(withDays(p, [1, 3, 4, 5]), find)).toEqual(weeklySets(p, find));
    }
  });
  test('dữ liệu cũ chưa có ngày tập, hoặc ngày tập sai, thì dùng ngày mặc định', () => {
    const { days, ...old } = { ...emptyData(), notes: { rdl: 'giữ lại' } };
    expect(parseData(JSON.stringify(old))).toEqual({ ...old, days });
    for (const bad of [[0, 1, 2], [0, 0, 1, 2], [3, 2, 1, 0], [0, 1, 2, 7], [0, 1, 2, 2.5], 'x']) {
      expect(parseData(JSON.stringify({ ...old, days: bad }))?.days).toEqual(days);
    }
    expect(parseData(JSON.stringify({ ...old, days: [1, 3, 4, 5] }))?.days).toEqual([1, 3, 4, 5]);
  });
});

describe('sao lưu', () => {
  test('ghi ra rồi đọc lại vẫn y nguyên', () => {
    const data = { ...emptyData(), notes: { rdl: 'ghế 4' }, active: startWorkout(program, upper, find) };
    expect(parseData(JSON.stringify(data))).toEqual(data);
  });
  test('từ chối file hỏng', () => {
    for (const bad of ['', '[]', '{}', '{"version":1}', JSON.stringify({ ...emptyData(), history: [{ id: 'x' }] }), JSON.stringify({ ...emptyData(), custom: [{ id: 'x' }] })]) {
      expect(parseData(bad), bad).toBeNull();
    }
  });
});

test('đọc số, bỏ dấu, thứ trong tuần', () => {
  expect(toNumber('22,5')).toBe(22.5);
  expect(toNumber('-1')).toBeNull();
  expect(toNumber('abc')).toBeNull();
  expect(plain('Đùi Trước')).toBe('dui truoc');
  expect(weekdayIndex(new Date(2026, 11, 28))).toBe(0);
  expect(weekdayIndex(new Date(2027, 0, 3))).toBe(6);
  expect(formatClockTime(new Date(2026, 11, 29, 8, 5, 9).getTime())).toBe('08:05:09');
});

describe('phát hiện PR', () => {
  const makeWorkout = (id: string, sets: { kg: string; reps: string }[], superSet?: { kg: string; reps: string }): Workout => {
    const w = startWorkout(program, upper, find, new Date('2026-12-28T10:00:00Z'));
    w.id = id;
    w.entries[2]!.sets = sets.map((s) => ({ ...s, done: true }));
    if (superSet) w.entries[8]!.superset!.set = { ...superSet, done: true };
    return finishWorkout(w)!;
  };

  test('không báo PR khi chưa có lịch sử bài đó', () => {
    expect(detectPr({ kg: '50', reps: '10', done: true }, [], 'shoulder-press')).toBeNull();
  });

  test('phát hiện PR mức tạ, PR 1RM và PR bodyweight reps', () => {
    const hist = [makeWorkout('h1', [{ kg: '20', reps: '8' }])];
    expect(e1rm(20, 8)).toBeCloseTo(20 * (1 + 8 / 30), 4);
    expect(detectPr({ kg: '20', reps: '8', done: true }, hist, 'shoulder-press')).toBeNull();
    expect(detectPr({ kg: '22,5', reps: '8', done: true }, hist, 'shoulder-press')?.kinds).toEqual(['weight', '1rm']);
    expect(detectPr({ kg: '22,5', reps: '3', done: true }, hist, 'shoulder-press')?.kinds).toEqual(['weight']);
    expect(detectPr({ kg: '20', reps: '10', done: true }, hist, 'shoulder-press')?.kinds).toEqual(['1rm']);

    const bwHist = [makeWorkout('bw1', [{ kg: '0', reps: '8' }])];
    expect(detectPr({ kg: '0', reps: '8', done: true }, bwHist, 'shoulder-press')).toBeNull();
    expect(detectPr({ kg: '0', reps: '10', done: true }, bwHist, 'shoulder-press')?.kinds).toEqual(['reps']);
  });

  test('xét tuần tự các set trong cùng buổi và hỗ trợ superset', () => {
    const hist = [makeWorkout('h1', [{ kg: '20', reps: '8' }], { kg: '30', reps: '8' })];
    const current = makeWorkout(
      'c1',
      [{ kg: '22,5', reps: '8' }, { kg: '22,5', reps: '8' }, { kg: '25', reps: '8' }],
      { kg: '32,5', reps: '8' },
    );
    const map = workoutPrMap(current, hist);
    const mainKey = current.entries[0]!.key;
    const superKey = current.entries[1]!.key;
    expect(map.has(`${mainKey}:0`)).toBe(true);
    expect(map.has(`${mainKey}:1`)).toBe(false);
    expect(map.has(`${mainKey}:2`)).toBe(true);
    expect(map.has(`${superKey}:super`)).toBe(true);

    const best = exerciseBest([current, ...hist], 'shoulder-press');
    expect(best.maxKg).toBe(25);
    expect(best.maxKgReps).toBe(8);
  });
});

describe('lịch tùy chỉnh từng ngày và lưu trữ mới', () => {
  test('applySchedule ưu tiên lịch riêng của giáo án nếu hợp lệ', () => {
    const p = PROGRAMS[1]!; // uu-tien-than-tren: upper, lower-1, lower-2
    const customWeek: (string | null)[] = ['lower-1', 'upper', null, 'lower-2', null, 'upper', null];
    expect(applySchedule(p, [0, 2, 3, 5], { [p.id]: customWeek }).week).toEqual(customWeek);
    expect(applySchedule(p, [0, 2, 3, 5], { [p.id]: ['bad-id', null, null, null, null, null, null] }).week)
      .toEqual(withDays(p, [0, 2, 3, 5]).week);
  });

  test('swapUpperLower đảo chỗ Upper và Lower trên cả 3 giáo án', () => {
    for (const p of PROGRAMS) {
      const swapped = swapUpperLower(p);
      expect(swapped).toHaveLength(7);
      for (let i = 0; i < 7; i += 1) {
        const origKind = p.sessions.find((s) => s.id === p.week[i])?.kind ?? null;
        const swapKind = p.sessions.find((s) => s.id === swapped[i])?.kind ?? null;
        if (origKind === null) expect(swapKind).toBeNull();
        else if (origKind === 'upper') expect(swapKind).toBe('lower');
        else expect(swapKind).toBe('upper');
      }
    }
    const uuTien = PROGRAMS[1]!;
    expect(swapUpperLower(uuTien)[0]).toBe('lower-1');
    expect(swapUpperLower(uuTien)[1]).toBe('upper');
  });

  test('parseData giữ schedules hợp lệ, bỏ bản hỏng, và giữ restOverSeconds / rest.label', () => {
    const base = emptyData();
    const { schedules: _, ...old } = base;
    expect(parseData(JSON.stringify(old))?.schedules).toEqual({});

    const active = startWorkout(program, upper, find);
    active.entries[0]!.sets[0] = { kg: '40', reps: '8', done: true, restOverSeconds: 42 };
    const withNew = {
      ...base,
      schedules: {
        'uu-tien-than-tren': ['lower-1', 'upper', null, 'lower-2', null, 'upper', null],
        'khong-ton-tai': ['upper', null, null, null, null, null, null],
        'dong-deu': ['sai-buoi', null, null, null, null, null, null],
      },
      active,
      rest: { endsAt: 123456, total: 180, label: 'Shoulder press' },
    };
    const parsed = parseData(JSON.stringify(withNew))!;
    expect(parsed.schedules).toEqual({
      'uu-tien-than-tren': ['lower-1', 'upper', null, 'lower-2', null, 'upper', null],
    });
    expect(parsed.active?.entries[0]?.sets[0]?.restOverSeconds).toBe(42);
    expect(parsed.rest).toEqual({ endsAt: 123456, total: 180, label: 'Shoulder press' });
  });
});
