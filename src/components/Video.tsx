import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { DRIVE_SHAPES, fullFrame, inlineFrame, inlineShape, type DriveShape } from '../lib/driveFrame';
import { parseVideo } from '../lib/video';
import type { Exercise } from '../types';

interface FrameProps {
  src: string;
  thumb: string;
  name: string;
  isDrive: boolean;
  full: boolean;
  onCloseFull: () => void;
}

function FramePlayer({ src, thumb, name, isDrive, full, onCloseFull }: FrameProps) {
  const box = useRef<HTMLDivElement>(null);
  const shapeRef = useRef<DriveShape | null>(null);
  const [loadedShape, setLoadedShape] = useState<DriveShape | 'other' | null>(null);
  const [ratio, setRatio] = useState<number>();
  const [frame, setFrame] = useState<{ shape: DriveShape; transform: string; rotate: boolean } | null>(null);
  const [boxHeight, setBoxHeight] = useState<number>();

  useLayoutEffect(() => {
    const el = box.current;
    if (!isDrive || !el) return;
    const measure = () => {
      if (!el.clientWidth) return;
      if (full) {
        shapeRef.current = null;
        const { shape, scale, rotate } = fullFrame(el.clientWidth, el.clientHeight, ratio);
        return setFrame({ shape, rotate, transform: `translate(-50%, -50%) rotate(${rotate ? 90 : 0}deg) scale(${scale})` });
      }
      const portrait = window.innerHeight > window.innerWidth;
      // Xoay máy thì vẫn giữ cỡ iframe cũ, vì đổi cỡ là phải tải lại video.
      const shape = shapeRef.current ??= inlineShape(el.clientWidth, portrait);
      const { scale, left, cropTop, boxHeight: shown } = inlineFrame(shape, el.clientWidth, portrait ? undefined : window.innerHeight - 128, ratio);
      setBoxHeight(shown);
      setFrame({ shape, rotate: false, transform: `translateX(${left}px) scale(${scale}) translateY(${-cropTop}px)` });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [isDrive, ratio, full]);

  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Chỉ thu nhỏ video, không đóng luôn hộp thoại bên dưới.
      e.preventDefault();
      onCloseFull();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [full, onCloseFull]);

  // Trình phát Drive chỉ đo khung một lần lúc tải, nên đổi cỡ thì gắn iframe mới (key theo cỡ).
  const shape = isDrive ? frame?.shape : 'other';
  const loaded = shape !== undefined && loadedShape === shape;
  const size: CSSProperties | undefined = frame ? { ...DRIVE_SHAPES[frame.shape], transform: frame.transform } : undefined;
  // Thẻ ngoài giữ chỗ khi phóng to cho trang khỏi nhảy.
  return (
    <div style={full ? { height: boxHeight } : undefined}>
      <div
        ref={box}
        className={`video${isDrive ? ' drive' : ''}${full ? ' full' : ''}${full && frame?.rotate ? ' turned' : ''}`}
        style={!full && boxHeight ? { height: boxHeight } : undefined}
      >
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
        {shape && (
          <iframe
            key={shape}
            src={src}
            title={`Video hướng dẫn ${name}`}
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
            className={loaded ? undefined : 'loading'}
            onLoad={() => setLoadedShape(shape)}
            style={size}
          />
        )}
        {full && (
          <button type="button" className="video-close" aria-label="Thu nhỏ video" autoFocus onClick={onCloseFull}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        )}
      </div>
    </div>
  );
}

export function VideoPlayer({ exercise }: { exercise: Exercise }) {
  const [full, setFull] = useState(false);
  const closeFull = useCallback(() => setFull(false), []);
  const video = parseVideo(exercise.videoUrl);
  if (!video) return <div className="video video-none"><p>Bài này chưa có video.</p></div>;
  const isDrive = video.kind === 'frame' && video.src.includes('drive.google.com');
  return (
    <figure className="video-box">
      {video.kind === 'frame'
        ? <FramePlayer src={video.src} thumb={video.thumb} name={exercise.name} isDrive={isDrive} full={full} onCloseFull={closeFull} />
        : <div className="video"><video src={video.src} controls playsInline preload="metadata" /></div>}
      <figcaption>
        {exercise.videoNote && <span>{exercise.videoNote} </span>}
        <div className="video-tools">
          {isDrive && (
            <button type="button" className="btn sm" onClick={() => setFull(true)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
              Phóng to
            </button>
          )}
          <a href={video.openUrl} target="_blank" rel="noreferrer">Không phát được? Mở tab mới</a>
        </div>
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
