export interface DriveFrame {
  /** Kích thước thật của iframe trước khi thu nhỏ. */
  width: number;
  height: number;
  scale: number;
  /** Phần viền đen phía trên bị cắt bớt, tính theo kích thước trước khi thu nhỏ. */
  cropTop: number;
  /** Chiều cao khung nhìn thấy trên trang. */
  boxHeight: number;
}

/**
 * Trình phát của Google Drive có bố cục riêng cho màn hình cảm ứng: khung ngang thấp hơn 480px thì phủ tối video và
 * xếp nút thành cột, khung dọc hẹp hơn 480px thì nút chiếm 240px. Nhét vừa điện thoại thì cả hai đều vỡ.
 * Vì vậy luôn cho iframe lớn hơn hai ngưỡng đó để có bố cục một hàng nút, rồi thu nhỏ bằng CSS.
 *
 * @param boxWidth bề rộng chỗ đặt video
 * @param portrait màn hình đang dọc
 * @param ratio cao / rộng của video
 */
export function driveFrame(boxWidth: number, portrait: boolean, ratio = 9 / 16): DriveFrame {
  if (portrait && boxWidth < 560) {
    // Khung gần vuông: video ở trên, hàng nút nằm trong viền đen bên dưới nên không che động tác.
    const width = Math.max(482, boxWidth);
    const height = width + 2;
    const scale = boxWidth / width;
    const cropTop = Math.max(0, Math.floor((height - width * ratio) / 2));
    return { width, height, scale, cropTop, boxHeight: Math.round((height - cropTop) * scale) };
  }
  const width = Math.max(864, boxWidth);
  const height = (width * 9) / 16;
  const scale = boxWidth / width;
  return { width, height, scale, cropTop: 0, boxHeight: Math.round(height * scale) };
}
