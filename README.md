# Sổ tập gym

Web quản lý bài tập có video hướng dẫn, giáo án Upper / Lower và nhật ký tập.

## Chạy trên máy

Cần Node.js 22 trở lên.

```bash
npm install
npm run dev
```

Mở địa chỉ hiện ra, thường là `http://localhost:5173`.

| Lệnh | Việc |
| --- | --- |
| `npm test` | Chạy test |
| `npm run build` | Kiểm tra kiểu và tạo bản chạy thật trong `dist/` |

`dist/` là web tĩnh, đưa lên Vercel, Render, Netlify hay GitHub Pages đều được, không cần server hay database.

## Có gì

- **Hôm nay**: buổi tập theo thứ trong tuần, bấm để bắt đầu.
- **Đang tập**: ghi kg và reps từng set, tự đếm giờ nghỉ, xem video tại chỗ, nhắc số lần trước.
- **Bài tập**: 31 bài theo phần cơ, tìm không cần gõ dấu, thêm, sửa, xóa, ghi chú.
- **Giáo án**: 3 lịch 4 buổi/tuần, chọn 4 ngày tập trong tuần, và số set mỗi tuần theo phần cơ.
- **Nhật ký**: các buổi đã tập, sao lưu và khôi phục bằng file.

## Sửa dữ liệu gốc

- `src/data/exercises.ts`: bài tập, link video, các bước thực hiện.
- `src/data/programs.ts`: giáo án, số set, reps, giờ nghỉ.

Nội dung lấy từ tài liệu "Upper Lower.pdf". Video nằm trên Google Drive của người làm tài liệu, web chỉ nhúng lại. Nếu họ xóa hoặc tắt chia sẻ thì video sẽ không xem được.

Dữ liệu tập lưu trong trình duyệt (`localStorage`), không gửi đi đâu.
