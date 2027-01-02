import { useLayoutEffect, useRef, useState } from 'react';
import { driveFrame, type DriveFrame } from '../lib/driveFrame';
import { parseVideo } from '../lib/video';
import type { Exercise } from '../types';

function FramePlayer({ src, thumb, name }: { src: string; thumb: string; name: string }) {
  const isDrive = src.includes('drive.google.com');
  const box = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [ratio, setRatio] = useState<number>();
  const [frame, setFrame] = useState<DriveFrame | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!isDrive || !el) return;
    const measure = () => {
      if (el.clientWidth) setFrame(driveFrame(el.clientWidth, window.innerHeight > window.innerWidth, ratio));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [isDrive, ratio]);

  return (
    <div ref={box} className={`video${isDrive ? ' drive' : ''}`} style={frame ? { height: frame.boxHeight } : undefined}>
      {!loaded && (
        <div className="video-loading" role="status">
          <img
            src={thumb}
            alt=""
            referrerPolicy="no-referrer"
            onLoad={(e) => { if (e.currentTarget.naturalWidth) setRatio(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth); }}
            onError={(e) => { e.currentTarget.hidden = true; }}
          />
          <span>Đang tải video…</span>
        </div>
      )}
      {(!isDrive || frame) && (
        <iframe
          src={src}
          title={`Video hướng dẫn ${name}`}
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
          allowFullScreen
          className={loaded ? undefined : 'loading'}
          onLoad={() => setLoaded(true)}
          style={frame ? {
            width: frame.width,
            height: frame.height,
            transform: `scale(${frame.scale}) translateY(${-frame.cropTop}px)`,
          } : undefined}
        />
      )}
    </div>
  );
}

export function VideoPlayer({ exercise }: { exercise: Exercise }) {
  const video = parseVideo(exercise.videoUrl);
  if (!video) return <div className="video video-none"><p>Bài này chưa có video.</p></div>;
  return (
    <figure className="video-box">
      {video.kind === 'frame'
        ? <FramePlayer src={video.src} thumb={video.thumb} name={exercise.name} />
        : <div className="video"><video src={video.src} controls playsInline preload="metadata" /></div>}
      <figcaption>
        {exercise.videoNote && <span>{exercise.videoNote} </span>}
        <a href={video.openUrl} target="_blank" rel="noreferrer">Xem lớn hoặc không phát được? Mở tab mới</a>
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
