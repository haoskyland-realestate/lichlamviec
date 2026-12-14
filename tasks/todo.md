# Việc cần làm – Nút "Lưu tin BĐS" (phương án B)

Phương án A/tự quét đã loại: batdongsan chặn truy cập tự động (xem plan.md).

## Claude làm
- [x] Viết `Code.gs`: web app nhận tin, lọc trùng, ghi Sheet, nhắn Telegram; trang cài nút
- [x] Bookmarklet đọc tin trên trang Hào đang xem
- [x] Test: `node thue-can-ho/test.js` (máy chủ + bookmarklet chạy trong Chromium) – đạt
- [x] Tạo Google Sheet, tab "Tin thue", tiêu đề, dropdown trạng thái, bộ lọc, múi giờ VN
- [x] Viết `HUONG_DAN.md`

## Hào làm (Claude không có quyền làm thay) – xem HUONG_DAN.md
- [ ] Bước 1: tạo bot @BotFather, bấm Start
- [ ] Bước 2–3: dán code vào Apps Script, thêm TELEGRAM_TOKEN, chạy `layChatId`
- [ ] Bước 4: Deploy web app
- [ ] Bước 5: kéo nút lên thanh dấu trang

## Kiểm tra cuối (cùng làm)
- [ ] Bấm nút trên trang Sunshine Sky City → Sheet có dòng thật + Telegram nhận tin
- [ ] Bấm lần 2 → 0 tin mới, không nhắn lại
- [ ] Nếu bộ đọc tin sai/thiếu cột trên trang thật → Hào gửi file trang đã lưu (Cmd+S) để Claude sửa
