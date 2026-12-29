import { useState } from 'react';
import { Thumb } from '../components/Video';
import { MUSCLES, muscleLabel } from '../data/muscles';
import { plain } from '../lib/format';
import { useStore } from '../lib/store';
import type { Muscle } from '../types';

export function Library() {
  const { exercises } = useStore();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | 'all'>('all');

  const words = plain(query).split(/\s+/).filter(Boolean);
  const matched = exercises.filter((e) => {
    const text = plain([e.name, e.nameVi, e.equipment, e.target ?? '', muscleLabel(e.muscle)].join(' '));
    return words.every((w) => text.includes(w));
  });
  const groups = MUSCLES
    .map((m) => ({ ...m, items: matched.filter((e) => e.muscle === m.id) }))
    .filter((g) => g.items.length > 0 && (muscle === 'all' || g.id === muscle));

  return (
    <>
      <header className="page-head with-action">
        <div><h1>Bài tập</h1><p>{exercises.length} bài · xếp theo phần cơ</p></div>
        <a className="btn solid" href="#/bai-tap/moi">Thêm bài</a>
      </header>
      <div className="filters">
        <div className="search-wrap">
          <label className="sr-only" htmlFor="search">Tìm bài tập</label>
          <input
            id="search"
            name="search"
            type="search"
            autoComplete="off"
            placeholder="Tìm theo tên, phần cơ, dụng cụ…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button type="button" className="search-clear" aria-label="Xóa từ khóa" onClick={() => setQuery('')}>
              ×
            </button>
          )}
        </div>
        <div className="chips" role="group" aria-label="Lọc theo phần cơ">
          <button type="button" aria-pressed={muscle === 'all'} onClick={() => setMuscle('all')}>Tất cả</button>
          {MUSCLES.filter((m) => exercises.some((e) => e.muscle === m.id)).map((m) => (
            <button key={m.id} type="button" aria-pressed={muscle === m.id} onClick={() => setMuscle(m.id)}>{m.label}</button>
          ))}
        </div>
      </div>
      {groups.length === 0 && (
        <div className="empty">
          <p>Không có bài nào khớp{query && <> với “{query}”</>}.</p>
          <button type="button" className="btn" onClick={() => { setQuery(''); setMuscle('all'); }}>Bỏ bộ lọc</button>
        </div>
      )}
      {groups.map((g) => (
        <section key={g.id} className="group">
          <h2 className={g.area}>{g.label} <span>{g.items.length}</span></h2>
          <ul className="cards">
            {g.items.map((e) => (
              <li key={e.id}>
                <a href={`#/bai-tap/${e.id}`}>
                  <Thumb key={e.videoUrl} exercise={e} />
                  <b>{e.name}</b>
                  <span>{e.nameVi}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
