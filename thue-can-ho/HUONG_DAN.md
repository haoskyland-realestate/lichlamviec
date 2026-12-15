# Nút "Lưu tin BĐS" – batdongsan.com.vn → Google Sheet → Telegram

**Một nút, hai cách dùng:**
| Hào đang ở trang | Bấm **Lưu tin BĐS** thì |
|---|---|
| **Danh sách tin** của dự án | Các tin trên trang vào Sheet (tự bỏ tin đã có), tin mới nhắn Telegram |
| **Chi tiết 1 tin** (link kết thúc bằng `-pr` + số) | ① Copy nội dung tin (tiêu đề, giá, thông số, mô tả, link) vào bộ nhớ tạm, dán được ngay (Cmd+V) ② Lưu **ảnh gốc + file `noi-dung.txt`** vào Google Drive, thư mục `Hào Sky Land – Ảnh tin thuê / <mã tin> – <tiêu đề>` ③ Ghi link thư mục vào cột **Thư mục ảnh** trong Sheet ④ Telegram nhắn link thư mục |

Mẹo: nên kéo hết bộ ảnh trên trang chi tiết (bấm xem qua các ảnh) trước khi bấm nút, để ảnh tải chậm cũng được lấy.

Vì sao làm kiểu bấm nút: ngày 14/12/2026 đã kiểm tra, batdongsan.com.vn chặn truy cập tự động từ máy chủ bằng Cloudflare (HTTP 403). Nút này chỉ đọc trang Hào đang xem trên trình duyệt của chính Hào, không vượt rào gì.

**Google Sheet (Claude đã tạo sẵn):** https://docs.google.com/spreadsheets/d/1fKnB1QaUxO268E1dU-oANXGfZYp1KUJT4SochfyL-E4/edit

**Link dự án đang theo dõi:**
- Sunshine City Sài Gòn (trên web tên là Sunshine Sky City): https://batdongsan.com.vn/cho-thue-can-ho-chung-cu-sunshine-sky-city
- Sunshine Diamond River (trên web tên là Noble Crystal Riverside): https://batdongsan.com.vn/cho-thue-can-ho-chung-cu-noble-crystal-riverside-3340

Nên lưu 2 link này vào thư mục dấu trang, cạnh nút "Lưu tin BĐS".

---

## Cài đặt 1 lần (~10 phút, làm trên máy tính)

### Bước 1 – Tạo bot Telegram (2 phút)
1. Trên Telegram, mở **@BotFather**, gõ `/newbot`, đặt tên (ví dụ `Hao Sky Land Tin Thue`) và username (phải kết thúc bằng `bot`).
2. BotFather trả về **token** dạng `123456789:ABC...`. Copy lại, giữ kín.
3. Bấm vào link bot BotFather gửi → **Start** → nhắn `hi`.

### Bước 2 – Dán code vào Sheet (3 phút)
1. Mở Google Sheet ở link phía trên → menu **Tiện ích mở rộng (Extensions) → Apps Script**.
2. Xóa hết code mẫu trong `Code.gs`, dán toàn bộ nội dung file `thue-can-ho/Code.gs` vào → **Lưu** (biểu tượng đĩa mềm).
3. Bên trái bấm ⚙️ **Cài đặt dự án (Project Settings)** → kéo xuống **Thuộc tính tập lệnh (Script Properties)** → **Thêm thuộc tính**: tên `TELEGRAM_TOKEN`, giá trị là token ở Bước 1 → **Lưu**.

### Bước 3 – Chạy kết nối (2 phút)
Quay lại màn hình code (biểu tượng `< >`). Ở thanh trên cùng, chọn hàm rồi bấm **Chạy (Run)**:
1. Chọn `layChatId` → **Chạy**. Google hỏi quyền (Sheet, Drive để lưu ảnh, gọi web) → chọn tài khoản → **Advanced (Nâng cao)** → **Go to ... (unsafe)** → **Allow**. Cảnh báo này hiện vì script do Hào tự tạo, chưa qua Google duyệt.
   → Telegram nhận được "✅ Đã kết nối bot với Google Sheet." là đạt.
2. (Không bắt buộc) chọn `setup` → **Chạy**. Sheet đã được tạo sẵn, hàm này chỉ đảm bảo đúng định dạng.

### Bước 4 – Triển khai web app (2 phút)
1. Góc phải trên: **Triển khai (Deploy) → Tùy chọn triển khai mới (New deployment)**.
2. Bấm ⚙️ cạnh "Chọn loại" → **Ứng dụng web (Web app)**.
3. **Thực thi với tư cách (Execute as):** *Tôi (Me)*. **Ai có quyền truy cập (Who has access):** *Bất kỳ ai (Anyone)*.
4. **Triển khai (Deploy)** → copy **URL ứng dụng web** (kết thúc bằng `/exec`). Giữ kín link này: ai có link đều gửi được dữ liệu vào Sheet.

### Bước 5 – Cài nút vào trình duyệt (1 phút)
1. Dán URL `/exec` vào trình duyệt → hiện trang **"Cài nút Lưu tin BĐS"**.
2. Bật thanh dấu trang (**Cmd + Shift + B** trên Mac) → **kéo nút xanh** thả lên thanh dấu trang.
   Nếu kéo không được: làm theo "Cách 2" trên trang đó (tạo dấu trang mới, dán đoạn mã vào ô URL).

### Bước 6 – Thử
Mở link Sunshine Sky City ở trên → bấm **Lưu tin BĐS** → hiện thông báo "Đã lưu N tin mới…" → kiểm tra Sheet và Telegram. Bấm lần 2 → "Đã lưu 0 tin mới" (không trùng) và Telegram không nhắn.

---

## Quản lý
- Cột **Trạng thái**: Mới / Đã xem / Đã liên hệ / Bỏ qua. Cột **Ghi chú** ghi tự do.
- Bộ lọc đã bật sẵn ở dòng tiêu đề: lọc theo Dự án hoặc Trạng thái.
- Muốn quét trang 2, 3: lật trang trên web rồi bấm nút lại.
- Thêm dự án: không cần sửa gì. Mở trang tin cho thuê của dự án bất kỳ rồi bấm nút. Tên dự án lấy theo tiêu đề trang.
- Nút trên điện thoại: bookmarklet khó dùng trên điện thoại, nên dùng trên máy tính.

## Khi gặp lỗi
| Hiện tượng | Cách xử lý |
|---|---|
| "Không thấy tin nào trên trang này" | Đang không ở trang danh sách, hoặc web đổi giao diện → gửi Claude ảnh chụp trang + lưu trang (Cmd+S) |
| Bấm nút mở ra tab mới báo kết quả | Bình thường: trang chặn cách gửi chính nên dùng cách dự phòng |
| "Lỗi: Thiếu TELEGRAM_TOKEN…" | Xem lại Bước 2.3 và Bước 3 |
| "Đã lưu 0/N ảnh" hoặc "Có ảnh tải lỗi" | Máy chủ ảnh của batdongsan chặn Google tải → báo Claude. Tạm thời: mở ảnh, bấm chuột phải → Lưu ảnh |
| Lỗi "không có quyền DriveApp" sau khi cập nhật code | Chạy hàm `setup` một lần trong Apps Script để cấp lại quyền, rồi Deploy phiên bản mới (dòng dưới) |
| Sửa code xong mà nút không đổi | Deploy → **Quản lý triển khai** → sửa (✏️) → Phiên bản: **Phiên bản mới** → Deploy. Giữ nguyên URL |

## Lưu ý
- Giá và thông tin trong tin là do người đăng tự ghi, **chưa được xác minh**. Cần kiểm tra lại trước khi tư vấn khách.
- Dữ liệu chỉ dùng nội bộ. **Ảnh và mô tả thuộc quyền người đăng tin**: dùng để tham khảo hoặc gửi khách kèm nguồn thì ổn. Không đăng lại thành tin của mình khi chưa được chủ tin/môi giới đồng ý.
- Sau khi cập nhật `Code.gs` lên bản mới: dán lại code → chạy `setup` (cấp quyền Drive) → Deploy → Quản lý triển khai → ✏️ → Phiên bản mới. **Không cần cài lại nút** nếu giữ nguyên triển khai cũ; nếu tạo triển khai mới thì mở link `/exec` mới và kéo nút lại.

## Kiểm thử (cho người sửa code)
`node thue-can-ho/test.js` – kiểm tra lọc dữ liệu, lọc trùng, soạn tin Telegram, và chạy thật bookmarklet trong Chromium trên trang mô phỏng.
