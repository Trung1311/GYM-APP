import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { muscleLabel } from '../data/muscles';
import { clock } from '../lib/format';
import { useStore } from '../lib/store';
import type { Exercise } from '../types';
import { VideoPlayer } from './Video';

export function Cues({ exercise }: { exercise: Exercise }) {
  if (!exercise.cues.length) return <p className="muted">Các bước kỹ thuật hiện trong video. Bạn có thể bấm Sửa bài để ghi lại ở đây.</p>;
  return (
    <ol className="cues">
      {exercise.cues.map((c, i) => (
        <li key={i}><strong>{c.title}</strong>{c.detail && <span>{c.detail}</span>}</li>
      ))}
    </ol>
  );
}

const OpenGuide = createContext<(id: string) => void>(() => {});
export const useGuide = () => useContext(OpenGuide);

/** Hộp video che mất đồng hồ nghỉ, nên hiện lại thời gian ngay trong hộp. */
function GuideRest() {
  const { data } = useStore();
  const endsAt = data.active ? data.rest?.endsAt : undefined;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!endsAt) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [endsAt]);
  if (!endsAt) return null;
  const left = Math.ceil((endsAt - now) / 1000);
  return (
    <p className={`guide-rest${left > 0 ? '' : ' over'}`}>
      {left > 0 ? <>Nghỉ còn <b>{clock(left)}</b></> : <>Hết giờ nghỉ <b>+{clock(Math.floor((now - endsAt) / 1000))}</b></>}
    </p>
  );
}

/** Xem nhanh video ngay tại chỗ, để không mất vị trí đang tập. */
export function GuideProvider({ children }: { children: ReactNode }) {
  const { find, data } = useStore();
  const [id, setId] = useState<string | null>(null);
  const [readyId, setReadyId] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const exercise = id ? find(id) : undefined;

  useEffect(() => {
    if (!exercise) {
      setReadyId(null);
      return;
    }
    if (!dialog.current?.open) dialog.current?.showModal();
    // Chờ hộp thoại mở xong và ổn định bố cục 1 frame rồi mới gắn iframe để Drive đo đúng tỉ lệ.
    const frame = requestAnimationFrame(() => setReadyId(exercise.id));
    return () => cancelAnimationFrame(frame);
  }, [exercise]);

  const close = () => dialog.current?.close();
  return (
    <OpenGuide.Provider value={setId}>
      {children}
      <dialog
        ref={dialog} className="guide" aria-labelledby="guide-title"
        onClose={() => { setId(null); setReadyId(null); }}
        onClick={(e) => { if (e.target === dialog.current) close(); }}
      >
        {exercise && (
          <div className="guide-body">
            <header>
              <div>
                <h2 id="guide-title">{exercise.name}</h2>
                <p>{exercise.nameVi} · {exercise.target ?? muscleLabel(exercise.muscle)}</p>
              </div>
              <button type="button" className="btn quiet" onClick={close}>Đóng</button>
            </header>
            <GuideRest />
            {readyId === exercise.id
              ? <VideoPlayer key={exercise.id} exercise={exercise} />
              : <div className="video" aria-hidden="true" />}
            <Cues exercise={exercise} />
            {data.notes[exercise.id] && <p className="note-view">Ghi chú của bạn: {data.notes[exercise.id]}</p>}
            <a className="btn" href={`#/bai-tap/${exercise.id}`} onClick={close}>Xem trang bài tập</a>
          </div>
        )}
      </dialog>
    </OpenGuide.Provider>
  );
}
