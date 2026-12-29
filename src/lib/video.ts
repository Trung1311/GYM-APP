export type Video =
  | { kind: 'frame'; src: string; thumb: string; openUrl: string }
  | { kind: 'file'; src: string; thumb: null; openUrl: string };

/** Nhận link Google Drive, YouTube hoặc file video. Trả về null nếu không nhận ra. */
export function parseVideo(input: string): Video | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  const host = url.hostname.replace(/^www\.|^m\./, '');

  if (host === 'drive.google.com') {
    const id = url.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] ?? url.searchParams.get('id');
    if (!id || !/^[\w-]{10,}$/.test(id)) return null;
    return {
      kind: 'frame',
      src: `https://drive.google.com/file/d/${id}/preview`,
      thumb: `https://drive.google.com/thumbnail?id=${id}&sz=w640`,
      openUrl: `https://drive.google.com/file/d/${id}/view`,
    };
  }

  if (host === 'youtube.com' || host === 'youtu.be') {
    const id = host === 'youtu.be'
      ? url.pathname.slice(1)
      : url.searchParams.get('v') ?? url.pathname.match(/^\/(?:shorts|embed)\/([\w-]+)/)?.[1];
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    return {
      kind: 'frame',
      src: `https://www.youtube-nocookie.com/embed/${id}`,
      thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      openUrl: `https://www.youtube.com/watch?v=${id}`,
    };
  }

  if (/\.(mp4|webm|mov)$/i.test(url.pathname)) {
    return { kind: 'file', src: url.href, thumb: null, openUrl: url.href };
  }
  return null;
}
