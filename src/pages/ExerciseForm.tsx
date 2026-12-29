import { useState, type FormEvent } from 'react';
import { VideoPlayer } from '../components/Video';
import { MUSCLES } from '../data/muscles';
import { go } from '../lib/router';
import { useStore } from '../lib/store';
import { parseVideo } from '../lib/video';
import type { Exercise } from '../types';
import { NotFound } from './NotFound';

const blank = (): Exercise => ({
  id: `rieng-${Date.now().toString(36)}`, name: '', nameVi: '', muscle: 'chest', equipment: '', videoUrl: '', cues: [],
});

export function ExerciseForm({ id }: { id?: string }) {
  const { update, find } = useStore();
  const [draft, setDraft] = useState<Exercise | undefined>(() => (id ? find(id) : blank()));
  const [error, setError] = useState<{ field: 'name' | 'video'; text: string } | null>(null);
  if (!draft) return <NotFound what="bài tập này" />;

  const set = (change: Partial<Exercise>) => setDraft({ ...draft, ...change });
  const setCue = (i: number, change: Partial<Exercise['cues'][number]>) =>
    set({ cues: draft.cues.map((c, n) => (n === i ? { ...c, ...change } : c)) });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) {
      setError({ field: 'name', text: 'Hãy nhập tên bài tập.' });
      document.getElementById('name')?.focus();
      return;
    }
    if (draft.videoUrl.trim() && !parseVideo(draft.videoUrl)) {
      setError({ field: 'video', text: 'Link này không dùng được. Hãy dán link chia sẻ Google Drive, YouTube hoặc link file .mp4 bắt đầu bằng https://.' });
      document.getElementById('video')?.focus();
      return;
    }
    const saved: Exercise = {
      ...draft,
      name: draft.name.trim(),
      nameVi: draft.nameVi.trim(),
      videoUrl: draft.videoUrl.trim(),
      cues: draft.cues.map((c) => ({ title: c.title.trim(), detail: c.detail?.trim() || undefined })).filter((c) => c.title),
    };
    // Đổi sang video khác thì lời chú về video cũ không còn đúng.
    if (saved.videoUrl !== find(saved.id)?.videoUrl) delete saved.videoNote;
    update((d) => {
      if (id && !d.custom.some((x) => x.id === id)) return { ...d, overrides: { ...d.overrides, [id]: saved } };
      return { ...d, custom: [...d.custom.filter((x) => x.id !== saved.id), saved] };
    });
    go(`/bai-tap/${saved.id}`);
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <header className="page-head"><h1>{id ? `Sửa ${find(id)?.name}` : 'Thêm bài tập'}</h1></header>
      <div className="field">
        <label htmlFor="name">Tên bài</label>
        <input id="name" name="name" autoComplete="off" value={draft.name} aria-invalid={error?.field === 'name'} aria-describedby="name-error" onChange={(e) => { set({ name: e.target.value }); setError(null); }} />
        {error?.field === 'name' && <p id="name-error" className="error" role="alert">{error.text}</p>}
      </div>
      <div className="field">
        <label htmlFor="name-vi">Tên tiếng Việt</label>
        <input id="name-vi" name="name-vi" autoComplete="off" value={draft.nameVi} onChange={(e) => set({ nameVi: e.target.value })} />
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="muscle">Phần cơ</label>
          <select id="muscle" value={draft.muscle} onChange={(e) => set({ muscle: e.target.value as Exercise['muscle'], target: undefined })}>
            {MUSCLES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="equipment">Dụng cụ</label>
          <input id="equipment" name="equipment" autoComplete="off" value={draft.equipment} onChange={(e) => set({ equipment: e.target.value })} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="video">Link video</label>
        <input id="video" name="video" type="url" inputMode="url" autoComplete="off" spellCheck={false} placeholder="https://drive.google.com/file/d/…" value={draft.videoUrl} aria-invalid={error?.field === 'video'} aria-describedby="video-help" onChange={(e) => { set({ videoUrl: e.target.value }); setError(null); }} />
        {error?.field === 'video'
          ? <p id="video-help" className="error" role="alert">{error.text}</p>
          : <p id="video-help" className="muted">Google Drive, YouTube hoặc file .mp4. Video Drive cần bật “Bất kỳ ai có đường liên kết”.</p>}
      </div>
      {parseVideo(draft.videoUrl) && <VideoPlayer key={draft.videoUrl} exercise={{ ...draft, videoNote: undefined }} />}
      <fieldset>
        <legend>Các bước thực hiện</legend>
        {draft.cues.map((c, i) => (
          <div className="cue-edit" key={i}>
            <span aria-hidden="true">{i + 1}</span>
            <div>
              <input aria-label={`Bước ${i + 1}`} placeholder="Việc cần làm" value={c.title} onChange={(e) => setCue(i, { title: e.target.value })} />
              <input aria-label={`Chi tiết bước ${i + 1}`} placeholder="Chi tiết (không bắt buộc)" value={c.detail ?? ''} onChange={(e) => setCue(i, { detail: e.target.value })} />
            </div>
            <button type="button" className="btn quiet" aria-label={`Xóa bước ${i + 1}`} onClick={() => set({ cues: draft.cues.filter((_, n) => n !== i) })}>Xóa</button>
          </div>
        ))}
        <button type="button" className="btn" onClick={() => set({ cues: [...draft.cues, { title: '' }] })}>Thêm bước</button>
      </fieldset>
      <div className="form-actions">
        <button type="submit" className="btn solid">Lưu bài tập</button>
        <a className="btn quiet" href={id ? `#/bai-tap/${id}` : '#/bai-tap'}>Hủy</a>
      </div>
    </form>
  );
}
