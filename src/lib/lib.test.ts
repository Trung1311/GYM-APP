import { describe, expect, test } from 'vitest';
import { EXERCISES } from '../data/exercises';
import { DEFAULT_PROGRAM, PROGRAMS } from '../data/programs';
import type { Workout } from '../types';
import { plain, toNumber, weekdayIndex } from './format';
import { emptyData, parseData } from './storage';
import { parseVideo } from './video';
import { finishWorkout, pastSets, sessionSets, shouldAddWeight, startWorkout, volume, weeklySets, withDays } from './workout';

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

test('mở web lần đầu dùng giáo án Ưu tiên thân trên, tập thứ 2, 4, 5 và Chủ nhật', () => {
  const { programId, days } = emptyData();
  const chosen = PROGRAMS.find((p) => p.id === programId)!;
  expect(chosen.id).toBe(DEFAULT_PROGRAM);
  expect(withDays(chosen, days).week).toEqual(['upper', null, 'lower-1', 'upper', null, null, 'lower-2']);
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
});
