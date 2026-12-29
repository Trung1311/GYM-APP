import { useState } from 'react';
import { parseVideo } from '../lib/video';
import type { Exercise } from '../types';

export function VideoPlayer({ exercise }: { exercise: Exercise }) {
  const video = parseVideo(exercise.videoUrl);
  if (!video) return <div className="video video-none"><p>Bài này chưa có video.</p></div>;
  const isDrive = video.kind === 'frame' && video.src.includes('drive.google.com');
  return (
    <figure className="video-box">
      <div className={`video${isDrive ? ' drive' : ''}`}>
        {video.kind === 'frame'
          ? (
            <iframe
              src={video.src}
              title={`Video hướng dẫn ${exercise.name}`}
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
            />
          )
          : <video src={video.src} controls playsInline preload="metadata" />}
      </div>
      <figcaption>
        {exercise.videoNote && <span>{exercise.videoNote} </span>}
        <a href={video.openUrl} target="_blank" rel="noreferrer">Không xem được? Mở video ở tab mới</a>
      </figcaption>
    </figure>
  );
}

export function Thumb({ exercise }: { exercise: Exercise }) {
  const [failed, setFailed] = useState(false);
  const thumb = parseVideo(exercise.videoUrl)?.thumb;
  return (
    <span className="thumb" aria-hidden="true">
      {thumb && !failed && (
        <img src={thumb} alt="" width={320} height={180} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      )}
      <svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" /></svg>
    </span>
  );
}
