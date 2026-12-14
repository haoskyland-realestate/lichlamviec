# Việc cần làm – Theo dõi tin cho thuê

## Giai đoạn 0 – Kiểm tra sớm phần rủi ro nhất
- [x] **Task 1: Lấy HTML thật và sửa bộ đọc tin** (S) → ❌ BỊ CHẶN: Cloudflare 403. Dừng các Task 2–7, chờ Hào chọn phương án A/B (xem plan.md)
  - Mở mạng tới batdongsan.com.vn (Hào duyệt), dùng Playwright tải 2 link dự án.
  - Đạt khi: lưu được mẫu HTML thật vào `thue-can-ho/fixtures/`; `tachTin` đọc ra ≥ 5 tin, có đủ giá/diện tích/link; test chạy trên mẫu thật.
  - Kiểm tra: `node thue-can-ho/test.js`
- [ ] **Task 2: Thử lấy tin từ GitHub Actions** (S) – phụ thuộc Task 1
  - Đẩy workflow thử chạy khi push lên nhánh; workflow ghi kết quả (mã HTTP, số tin) vào commit trạng thái.
  - Đạt khi: biết chắc Actions có lấy được tin hay bị chặn.
  - Kiểm tra: trạng thái check-run của commit + file báo cáo.

### Điểm dừng 0: báo Hào kết quả, chọn phương án A (Actions) hoặc B (MacBook)

## Giai đoạn 1 – Các phần chính
- [ ] **Task 3: Script lấy tin `thue-can-ho/scrape.js`** (S) – phụ thuộc Task 1
  - Đọc danh sách dự án từ `projects.json`, lấy 2 trang/dự án, trả về danh sách tin; dùng chung bộ đọc tin với test.
  - Đạt khi: chạy được ở máy này và in ra JSON tin thật.
- [ ] **Task 4: Google Sheet + Apps Script nhận dữ liệu** (S)
  - Claude tạo Sheet qua connector (tab Tin thue, tiêu đề, dropdown trạng thái). Viết lại `Code.gs` thành `doPost`: nhận tin, lọc trùng, ghi, trả về danh sách tin mới. Có kiểm tra khóa bí mật.
  - Đạt khi: Hào deploy xong; gửi thử 1 POST → có dòng trong Sheet, gửi lại lần 2 → không bị trùng.
- [ ] **Task 5: Gửi Telegram** (XS) – phụ thuộc Task 3, 4
  - Soạn tin (đã có `soanTinNhan`), tự lấy chat id qua getUpdates, cắt tin dài hơn 4096 ký tự.
  - Đạt khi: Hào nhận được tin nhắn thử.

### Điểm dừng 1: chạy tay toàn bộ luồng một lần (lấy tin → Sheet → Telegram)

## Giai đoạn 2 – Tự chạy
- [ ] **Task 6: Workflow chạy theo lịch** (XS) – phụ thuộc Task 2–5
  - `.github/workflows/thue-can-ho.yml`: chạy 6 tiếng/lần + nút chạy tay, đọc secret, chạy test trước khi lấy tin.
- [ ] **Task 7: Gộp vào `main` + theo dõi lần chạy tự động đầu tiên** (XS) – cần Hào đồng ý
  - Đạt khi: một lần chạy theo lịch tạo dòng mới trong Sheet và gửi Telegram mà không ai bấm gì.
- [ ] **Task 8: Cập nhật `HUONG_DAN.md`** (XS): cách thêm dự án, đổi lịch, xử lý khi bot báo lỗi.

### Điểm dừng cuối: Hào xác nhận đã nhận được tin nhắn từ lần chạy tự động
