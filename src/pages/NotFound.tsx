export function NotFound({ what = 'trang này' }: { what?: string }) {
  return (
    <div className="empty">
      <h1>Không tìm thấy {what}</h1>
      <p>Có thể nó đã bị xóa hoặc link bị sai.</p>
      <a className="btn" href="#/">Về trang Hôm nay</a>
    </div>
  );
}
