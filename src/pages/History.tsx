import { Fragment, useRef, useState } from 'react';
import { clock, formatDate, formatNumber } from '../lib/format';
import { isIosDevice } from '../lib/notify';
import { workoutPrMap, type PrHit } from '../lib/pr';
import { parseData } from '../lib/storage';
import { useStore } from '../lib/store';
import { progress, volume } from '../lib/workout';
import type { SetLog } from '../types';

const setText = (s: SetLog) => `${s.kg || 0}\u00a0kg\u00a0×\u00a0${s.reps}`;

function renderSetCell(s: SetLog, pr?: PrHit) {
  return (
    <>
      {setText(s)}
      {pr && <> <span className="tag pr" title={pr.detail}>PR</span></>}
      {(s.restOverSeconds ?? 0) > 0 && <span className="late-note"> (lố +{clock(s.restOverSeconds!)})</span>}
    </>
  );
}

function Backup() {
  const { data, update } = useStore();
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const download = async () => {
    const now = new Date();
    const name = `so-tap-gym-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}.json`;
    const backup = new File([JSON.stringify(data, null, 2)], name, { type: 'application/json' });
    // App trên màn hình chính iPhone tải file không ổn định, nên mở bảng Chia sẻ để chọn "Lưu vào Tệp".
    if (isIosDevice() && navigator.canShare?.({ files: [backup] })) {
      try {
        return await navigator.share({ files: [backup] });
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
      }
    }
    const url = URL.createObjectURL(backup);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    // Safari cần URL còn sống một lúc sau khi bấm.
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };
  const restore = async (f: File) => {
    const next = parseData(await f.text());
    if (!next) return setMessage({ ok: false, text: 'File này không phải bản sao lưu của Sổ tập gym, nên dữ liệu được giữ nguyên.' });
    if (!confirm(`Thay toàn bộ dữ liệu hiện tại bằng bản sao lưu có ${next.history.length} buổi tập?`)) return;
    update(() => next);
    setMessage({ ok: true, text: `Đã khôi phục ${next.history.length} buổi tập.` });
  };

  return (
    <section className="backup">
      <h2>Sao lưu</h2>
      <p>Dữ liệu nằm trên trình duyệt này. Xóa dữ liệu duyệt web hoặc đổi máy sẽ mất, nên thỉnh thoảng hãy tải một bản về.</p>
      <div className="form-actions">
        <button type="button" className="btn" onClick={() => void download()}>Tải bản sao lưu</button>
        <button type="button" className="btn quiet" onClick={() => file.current?.click()}>Khôi phục từ file</button>
        <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Chọn file sao lưu"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void restore(f); e.target.value = ''; }} />
      </div>
      {message && <p className={message.ok ? 'muted' : 'error'} role="status">{message.text}</p>}
    </section>
  );
}

export function History() {
  const { data, update } = useStore();
  const remove = (id: string, title: string) => {
    if (confirm(`Xóa buổi "${title}" khỏi nhật ký?`)) update((d) => ({ ...d, history: d.history.filter((w) => w.id !== id) }));
  };
  const totalSets = data.history.reduce((sum, w) => sum + progress(w).done, 0);
  const totalVolume = data.history.reduce((sum, w) => sum + volume(w), 0);

  return (
    <>
      <header className="page-head">
        <h1>Nhật ký</h1>
        {data.history.length > 0 && <p>Tổng hợp quá trình tập luyện và các kỷ lục PR.</p>}
      </header>
      {data.history.length > 0 && (
        <section className="stats-strip" aria-label="Thống kê tổng quan">
          <div className="stat-card"><span>Buổi đã tập</span><b>{data.history.length}</b></div>
          <div className="stat-card"><span>Tổng số set</span><b>{formatNumber(totalSets)}</b></div>
          <div className="stat-card"><span>Khối lượng (kg)</span><b>{formatNumber(totalVolume)}</b></div>
        </section>
      )}
      {data.history.length === 0 && (
        <div className="empty">
          <p>Chưa có buổi nào. Tập xong và bấm “Kết thúc và lưu” thì buổi đó sẽ hiện ở đây.</p>
          <a className="btn solid" href="#/">Xem buổi hôm nay</a>
        </div>
      )}
      <ul className="history">
        {data.history.map((w, idx) => {
          const prs = workoutPrMap(w, data.history.slice(idx + 1));
          return (
            <li key={w.id}>
              <details>
                <summary>
                  <span className={`dot ${w.kind}`} aria-hidden="true" />
                  <span>
                    <b>{w.title} {prs.size > 0 && <span className="tag pr">{prs.size} PR</span>}</b>
                    <span>{formatDate(w.startedAt)}</span>
                  </span>
                  <span className="sum">
                    {progress(w).done} set, {Math.max(1, Math.round((Date.parse(w.finishedAt ?? w.startedAt) - Date.parse(w.startedAt)) / 60000))} phút
                    <span>{formatNumber(volume(w))} kg tổng cộng</span>
                  </span>
                </summary>
                <table>
                  <tbody>
                    {w.entries.flatMap((e) => [
                      e.sets.length > 0 && (
                        <tr key={e.key}>
                          <th scope="row">{e.name}</th>
                          <td>
                            {e.sets.map((s, i) => (
                              <Fragment key={i}>
                                {i > 0 && ', '}
                                {renderSetCell(s, prs.get(`${e.key}:${i}`))}
                              </Fragment>
                            ))}
                          </td>
                        </tr>
                      ),
                      e.superset && (
                        <tr key={`${e.key}-s`}>
                          <th scope="row">{e.superset.name} (superset)</th>
                          <td>{renderSetCell(e.superset.set, prs.get(`${e.key}:super`))}</td>
                        </tr>
                      ),
                    ])}
                  </tbody>
                </table>
                <button type="button" className="btn quiet danger" onClick={() => remove(w.id, w.title)}>Xóa buổi này</button>
              </details>
            </li>
          );
        })}
      </ul>
      <Backup />
    </>
  );
}
