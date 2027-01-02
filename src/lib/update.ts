import { isNativeApp } from './nativeTimer';

/** Tên file js chính, đổi mỗi khi web có bản mới. */
export const entryFile = (html: string): string | null => html.match(/assets\/(index-[\w-]+\.js)/)?.[1] ?? null;

/** Trả về tên bản mới nếu web đã có bản khác với bản đang chạy. */
export async function findNewVersion(): Promise<string | null> {
  if (isNativeApp()) return null;
  const running = entryFile(document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src ?? '');
  if (!running) return null;
  try {
    const response = await fetch('./', { cache: 'no-store' });
    const latest = response.ok ? entryFile(await response.text()) : null;
    return latest && latest !== running ? latest : null;
  } catch {
    return null;
  }
}

const TRIED = 'gym-app-ban-moi';

/** Mỗi bản chỉ tự tải lại một lần, để không lặp mãi khi máy chủ còn trả xen kẽ bản cũ. */
export function firstTry(version: string): boolean {
  try {
    if (sessionStorage.getItem(TRIED) === version) return false;
    sessionStorage.setItem(TRIED, version);
    return true;
  } catch {
    return false;
  }
}
