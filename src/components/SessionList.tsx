import { Fragment } from 'react';
import { restLabel } from '../lib/format';
import { useStore } from '../lib/store';
import type { Session } from '../types';
import { useGuide } from './Guide';
import { Thumb } from './Video';

export function SessionList({ session }: { session: Session }) {
  const { find } = useStore();
  const openGuide = useGuide();
  return (
    <ol className="session">
      {session.items.map((item, i) => {
        const first = find(item.options[0]!);
        const superset = item.superset ? find(item.superset) : undefined;
        return (
          <li key={i}>
            {first && (
              <button type="button" className="thumb-btn" aria-label={`Xem video ${first.name}`} onClick={() => openGuide(first.id)}>
                <Thumb key={first.videoUrl} exercise={first} />
              </button>
            )}
            <div className="session-name">
              <p>
                {item.options.map((id, n) => (
                  <Fragment key={id}>
                    {n > 0 && <span className="or"> hoặc </span>}
                    <button type="button" className="link" onClick={() => openGuide(id)}>{find(id)?.name ?? id}</button>
                  </Fragment>
                ))}
              </p>
              {superset && (
                <p className="superset">
                  Set cuối làm tiếp ngay 1 set <button type="button" className="link" onClick={() => openGuide(superset.id)}>{superset.name}</button>
                </p>
              )}
            </div>
            <p className="dose"><b>{item.sets} × {item.reps}</b><span>nghỉ {restLabel(item.rest)}</span></p>
          </li>
        );
      })}
    </ol>
  );
}
