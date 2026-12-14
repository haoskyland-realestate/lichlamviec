# Theo dõi tin cho thuê căn hộ – batdongsan.com.vn → Google Sheet → Telegram

> ⚠️ **14/12/2026 – Đã kiểm tra thật: batdongsan.com.vn chặn truy cập tự động bằng Cloudflare (HTTP 403, trang "Chờ một chút...").** Cách quét tự động từ máy chủ trong file này sẽ không chạy được. Xem phương án thay thế trong `tasks/plan.md`.

Công cụ tự quét tin cho thuê theo từng dự án/khu vực bạn ghi trong Sheet, ghi tin **mới** vào Sheet (không trùng), rồi nhắn Telegram bản tóm tắt. Mặc định chạy 6 tiếng/lần. Không cần máy chủ và không tốn phí.

## Cài đặt (khoảng 15 phút, làm 1 lần)

### Bước 1 – Tạo bot Telegram
1. Trên Telegram, mở **@BotFather**, gõ `/newbot`, đặt tên. BotFather trả về một **token** dạng `123456:ABC...`. Giữ kín token này.
2. Mở bot vừa tạo, bấm **Start** và nhắn một chữ bất kỳ (ví dụ `hi`).

### Bước 2 – Tạo Google Sheet và dán code
1. Tạo một Google Sheet mới, đặt tên ví dụ `Hao Sky Land – Tin thue`.
2. Vào **Tiện ích mở rộng (Extensions) → Apps Script**.
3. Xóa code mẫu, dán toàn bộ nội dung file `Code.gs` vào, bấm **Lưu**.
4. Bên trái chọn ⚙️ **Cài đặt dự án (Project Settings)** → kéo xuống **Thuộc tính tập lệnh (Script Properties)** → thêm:
   - `TELEGRAM_TOKEN` = token ở Bước 1

### Bước 3 – Chạy lần đầu
Trong trình soạn Apps Script, chọn hàm trong danh sách thả xuống rồi bấm **Chạy (Run)**:
1. `setup`: Google sẽ hỏi quyền (Sheet, gọi web, chạy theo lịch). Chọn tài khoản → *Advanced* → *Go to ... (unsafe)* → *Allow*. Cảnh báo này xuất hiện vì script do bạn tự tạo, chưa qua Google duyệt.
2. `layChatId`: tự lưu `TELEGRAM_CHAT_ID`, bot sẽ nhắn “✅ Đã kết nối…”.

### Bước 4 – Ghi dự án cần theo dõi
1. Lên batdongsan.com.vn, vào mục **Cho thuê → Căn hộ chung cư**, lọc theo dự án/khu vực, giá, số phòng ngủ… như bạn muốn.
2. Copy **link trên thanh địa chỉ** sau khi lọc.
3. Dán vào sheet **Cau hinh**: cột A tên dự án (tên bạn tự đặt), cột B link, tick cột C để **Bật**.
4. Quay lại Apps Script, chạy `quetTinMoi` một lần để kiểm tra. Tin sẽ hiện ở sheet **Tin thue** và bot nhắn tóm tắt.

## Dùng hằng ngày
- Đọc Telegram để xem nhanh. Bấm vào tiêu đề để mở tin gốc.
- Quản lý trong sheet **Tin thue**: cột **Trạng thái** (Mới / Đã xem / Đã liên hệ / Bỏ qua), cột **Ghi chú** ghi tự do. Dùng *Dữ liệu → Tạo bộ lọc* để lọc theo dự án hoặc trạng thái.
- Thêm/bớt dự án: sửa sheet **Cau hinh**, không cần sửa code.
- Đổi tần suất: sửa `everyHours(6)` trong hàm `setup` rồi chạy lại `setup`.
- Lần quét không có tin mới thì bot **không nhắn**, tránh làm phiền.

## Lưu ý quan trọng
- **Có thể bị chặn:** batdongsan.com.vn có lớp chống bot. Nếu bị chặn, bot sẽ nhắn mục **⚠️ Lỗi** (ví dụ `HTTP 403 – bị chặn` hoặc `không đọc được tin nào`). Khi đó báo lại để chuyển sang cách khác (chạy trên máy bạn bằng trình duyệt thật).
- Nếu web đổi giao diện, phần đọc tin (hàm `tachTin`) cần sửa lại. Bot cũng sẽ báo lỗi.
- Chỉ quét với tần suất thấp (mặc định 2 trang/dự án, nghỉ 1,5 giây giữa các trang) để không gây tải cho web. Bạn nên tự đọc điều khoản sử dụng của batdongsan.com.vn. Dữ liệu chỉ dùng nội bộ để tham khảo, không đăng lại.
- Giá và thông tin trong tin đăng là do người đăng tự ghi, **chưa được xác minh**. Cần kiểm tra lại trước khi tư vấn cho khách.

## Kiểm thử phần đọc tin (cho người sửa code)
```
node thue-can-ho/test.js
```
