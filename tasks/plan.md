# Kế hoạch: Theo dõi tin cho thuê Sunshine Q7 → Google Sheet → Telegram (chạy thật)

## ⚠️ Kết quả Task 1 (14/12/2026) – đổi hướng
- Đã thử bằng trình duyệt Chromium thật từ máy chủ đám mây: cả 2 link đều trả về **HTTP 403 kèm thử thách Cloudflare** ("Chờ một chút...").
- Lách thử thách chống bot là vượt rào bảo vệ của batdongsan. Claude **không làm** việc này, kể cả khi đã được Hào cho phép, vì quyền đó là của batdongsan chứ không phải của Hào.
- Hệ quả: Apps Script tự quét (bản trước) và GitHub Actions tự quét đều **không dùng được**. Kiến trúc bên dưới đã lỗi thời.
- Phương án hợp lệ thay thế:
  - **A (khuyến nghị nếu có):** dùng chính tính năng *lưu tìm kiếm / nhận thông báo tin mới* của batdongsan gửi về Gmail → Apps Script đọc email → Sheet → Telegram. Tự động 100%. Cần Hào kiểm tra tài khoản batdongsan có tính năng này không.
  - **B:** Hào tự mở trang trên trình duyệt như bình thường, bấm 1 nút (bookmarklet) → tin đang hiển thị được gửi vào Sheet (tự lọc trùng) → Telegram. Bán tự động, mỗi dự án 1 click.

## ✅ Đã chọn phương án B (bookmarklet) – trạng thái xem `tasks/todo.md`. Phần kiến trúc GitHub Actions bên dưới đã lỗi thời.

## Mục tiêu (bản cũ)
Cứ 6 tiếng hệ thống tự chạy, không cần máy của Hào bật: lấy tin cho thuê mới của
Sunshine Sky City (Sunshine City Sài Gòn) và Noble Crystal Riverside (Sunshine Diamond River),
ghi vào Google Sheet (không trùng), rồi nhắn Telegram tóm tắt.
"Xong" = Hào nhận được tin nhắn Telegram thật từ một lần chạy tự động theo lịch, và Sheet có dòng thật.

## Quyết định kiến trúc
| Phần | Chọn | Lý do |
|---|---|---|
| Nơi chạy | GitHub Actions, chạy theo lịch, trong repo này | Miễn phí (repo public), không cần máy Hào bật, Claude tự viết và đẩy code được |
| Lấy tin | Node + Playwright (trình duyệt Chromium thật) | Dễ qua lớp chống bot hơn so với gọi HTTP thường |
| Ghi Sheet | Apps Script Web App (`doPost`) gắn vào Sheet | Không cần tạo Google Cloud service account. Sheet tự lọc trùng rồi trả về danh sách tin mới |
| Telegram | Gọi thẳng Bot API từ Actions; token lưu trong GitHub Secret | Token không nằm trong code hay chat |
| Lọc trùng | Sheet là nguồn dữ liệu duy nhất | Không phải lưu trạng thái trong repo public |

Không đẩy dữ liệu tin đăng lên repo public (tránh việc đăng lại dữ liệu của batdongsan).

## Việc CHỈ Hào làm được (Claude không có quyền hoặc không được phép làm thay)
1. Bấm **Duyệt** khi Claude xin mở mạng tới batdongsan.com.vn và api.telegram.org (1 click).
2. Tạo bot với @BotFather, bấm Start, nhắn "hi" cho bot (2 phút).
3. Trong Sheet Claude tạo sẵn: mở Apps Script, dán code, bấm **Deploy → Web app** (3 phút). Google không cho bên ngoài tự deploy.
4. Vào GitHub → repo → Settings → Secrets → Actions, thêm 2 secret: `TELEGRAM_TOKEN`, `SHEET_WEBHOOK_URL` (2 phút). Proxy chặn Claude đặt secret, và Claude không được nhận token qua chat.
5. Đồng ý cho Claude gộp (merge) vào nhánh `main`. Lịch chạy của GitHub chỉ hoạt động trên nhánh mặc định.

Tổng thời gian Hào cần bỏ ra: khoảng 10 phút. Toàn bộ phần còn lại Claude làm.

## Danh sách việc → xem `tasks/todo.md`

## Rủi ro
| Rủi ro | Mức | Cách xử lý |
|---|---|---|
| batdongsan chặn IP máy chủ (Cloudflare) | Cao | Kiểm tra trước tiên (Task 1–2). Nếu GitHub Actions bị chặn → phương án B: chạy trên MacBook của Hào bằng launchd (IP nhà, chỉ chạy khi máy mở) |
| Giao diện web khác với bộ đọc tin hiện tại (viết theo trí nhớ) | Cao | Task 1 lấy HTML thật, sửa bộ đọc tin, lưu mẫu thật làm test |
| GitHub App không được phép đẩy file workflow | Trung bình | Thử ở Task 2. Nếu bị từ chối → Hào tạo file qua giao diện web GitHub (Claude đưa sẵn nội dung) |
| Link dự án sai hoặc đổi tên | Thấp | Task 1 mở link thật, xác nhận tên dự án trên trang |
| Web đổi giao diện sau này | Trung bình | Lần chạy nào đọc được 0 tin → bot nhắn cảnh báo |

## Câu hỏi còn mở
- Tần suất 6 tiếng/lần có hợp không? (mặc định: 7h, 13h, 19h, 1h giờ VN)
