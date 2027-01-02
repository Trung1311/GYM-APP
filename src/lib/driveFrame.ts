/**
 * Trình phát của Google Drive có bố cục riêng cho màn hình cảm ứng: khung ngang thấp hơn 480px thì phủ tối video và
 * xếp nút thành cột, khung dọc hẹp hơn 480px thì nút chiếm 240px. Nhét vừa điện thoại thì cả hai đều vỡ.
 * Nó cũng chỉ đo khung một lần lúc tải. Vì vậy iframe luôn có một trong ba cỡ cố định dưới đây, đều vượt hai ngưỡng
 * trên để có bố cục một hàng nút, còn vừa màn hình là nhờ thu phóng bằng CSS.
 */
export const DRIVE_SHAPES = {
  /** Điện thoại cầm dọc: video ở giữa, hàng nút nằm trong viền đen bên dưới nên không che động tác. */
  square: { width: 482, height: 484 },
  wide: { width: 864, height: 486 },
  tall: { width: 486, height: 864 },
} as const;

export type DriveShape = keyof typeof DRIVE_SHAPES;

export const inlineShape = (boxWidth: number, portrait: boolean): DriveShape => (portrait && boxWidth < 560 ? 'square' : 'wide');

export interface InlineFrame {
  scale: number;
  /** Khoảng trống bên trái để khung nằm giữa. */
  left: number;
  /** Viền đen phía trên bị cắt bớt, tính trước khi thu phóng. */
  cropTop: number;
  boxHeight: number;
}

/** @param ratio cao / rộng của video */
export function inlineFrame(shape: DriveShape, boxWidth: number, maxHeight = Infinity, ratio = 9 / 16): InlineFrame {
  const { width, height } = DRIVE_SHAPES[shape];
  const cropTop = shape === 'square' ? Math.max(0, Math.floor((height - width * ratio) / 2)) : 0;
  const shown = height - cropTop;
  const scale = Math.min(boxWidth / width, maxHeight / shown);
  return { scale, left: (boxWidth - width * scale) / 2, cropTop, boxHeight: Math.round(shown * scale) };
}

export interface FullFrame {
  shape: DriveShape;
  scale: number;
  /** Xoay 90° để video ngang lấp đầy màn hình đang cầm dọc, kể cả khi máy khóa xoay. */
  rotate: boolean;
}

/** Khung phóng to phủ màn hình. iPhone không cho trang web tự bật toàn màn hình nên app tự phóng khung. */
export function fullFrame(screenWidth: number, screenHeight: number, ratio = 9 / 16): FullFrame {
  const shape = ratio > 1 ? 'tall' : 'wide';
  const { width, height } = DRIVE_SHAPES[shape];
  const rotate = screenHeight > screenWidth !== height > width;
  const [maxWidth, maxHeight] = rotate ? [screenHeight, screenWidth] : [screenWidth, screenHeight];
  return { shape, rotate, scale: Math.min(maxWidth / width, maxHeight / height) };
}
