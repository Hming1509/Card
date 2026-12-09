# Hệ Thống Thiệp Chúc Mừng Tương Tác — Liquid Glass

Dự án đã được tách riêng rõ ràng thành 2 phần **Front-end** và **Back-end** để dễ chỉnh sửa, bảo trì và triển khai.

## Cấu trúc thư mục

```text
liquid-glass-cards/
├── frontend/                   # Giao diện Web (upload nguyên thư mục này lên Vercel / GitHub Pages)
│   ├── config.js               # ★ Nơi DUY NHẤT cần dán link API_URL từ Google Apps Script
│   ├── index.html              # Tự động chuyển hướng vào create.html
│   ├── create.html             # Trang tạo & gửi thiệp (dành cho người gửi)
│   ├── card.html               # Trang mở phong bì 3D & đọc thiệp (dành cho người nhận)
│   ├── css/
│   │   ├── create.css          # Giao diện Liquid Glass trang tạo thiệp
│   │   └── card.css            # Giao diện Liquid Glass & phong bì 3D trang nhận thiệp
│   └── js/
│       ├── create.js           # Xử lý form, nén ảnh kỷ niệm, gọi API & Copy Link
│       └── card.js             # Tải dữ liệu thiệp, diễn hoạt mở phong bì 3D & pháo giấy 60fps
│
├── backend/                    # Máy chủ API không máy chủ (Google Apps Script + Google Sheets)
│   ├── Code.gs                 # Mã nguồn API doPost / doGet lưu Sheets & gửi Gmail tự động
│   └── appsscript.json         # Cấu hình múi giờ Việt Nam & quyền truy cập chuẩn
│
└── README.md                   # Hướng dẫn triển khai chi tiết
```

---

## Hướng dẫn Deploy gửi thiệp thật (Chi tiết từng bước)

### Bước 1: Triển khai Back-end lên Google Apps Script

1. Mở trình duyệt và truy cập **[sheets.new](https://sheets.new)** để tạo một file Google Sheets mới (đặt tên tùy ý, ví dụ: `Database Thiệp Chúc Mừng`).
2. Trên thanh menu của Google Sheets, chọn **Tiện ích mở rộng (Extensions) → Apps Script**.
3. Trong cửa sổ Apps Script vừa mở ra:
   - Xóa hết đoạn `function myFunction() {}` mặc định trong file `Code.gs`.
   - Mở file `backend/Code.gs` của dự án, **Copy toàn bộ** và **Paste** vào trình soạn thảo Apps Script.
   - Nhấn **Ctrl + S** (biểu tượng đĩa mềm) để lưu lại.
4. **Cấp quyền cho Google Sheets & Gmail (Chỉ làm 1 lần duy nhất):**
   - Nhìn lên thanh công cụ phía trên (cạnh nút **Chạy / Run**), bấm vào ô chọn hàm và đổi từ `doPost` sang **`setupAndAuthorize`**.
   - Bấm nút **Chạy (Run)**.
   - Một bảng thông báo yêu cầu quyền hiện ra → bấm **Xem lại quyền (Review permissions)** → chọn tài khoản Gmail của bạn.
   - Nếu Google hiện cảnh báo *"Google hasn't verified this app / Google chưa xác minh ứng dụng này"* (do đây là script cá nhân của riêng bạn):
     - Bấm vào chữ **Nâng cao (Advanced)** ở góc dưới bên trái.
     - Bấm tiếp **Đi tới ... (không an toàn) / Go to Untitled project (unsafe)**.
     - Bấm **Cho phép (Allow)**.
   - Khi khung Nhật ký thực thi bên dưới báo `✅ Khởi tạo bảng tính thành công` và `✅ Quyền gửi Email đã sẵn sàng!` là hoàn tất!
5. **Xuất bản thành Web App API:**
   - Bấm nút màu xanh **Triển khai (Deploy)** ở góc trên bên phải → chọn **Tùy chọn triển khai mới (New deployment)**.
   - Bấm vào biểu tượng bánh răng ⚙️ (cạnh chữ *Chọn loại*) → chọn **Ứng dụng web (Web app)**.
   - Điền cấu hình như sau:
     - **Thực thi dưới dạng (Execute as):** `Tôi (Me)`
     - **Ai có quyền truy cập (Who has access):** **`Bất kỳ ai (Anyone)`** *(Rất quan trọng: phải chọn "Bất kỳ ai" để người nhận mở được thiệp trên điện thoại mà không bị bắt đăng nhập)*.
   - Bấm **Triển khai (Deploy)** → Bấm **Sao chép (Copy)** đường dẫn **URL ứng dụng web (Web app URL)** (có dạng `https://script.google.com/macros/s/AKfycb.../exec`).

---

### Bước 2: Kết nối URL Back-end vào Front-end

1. Mở file `frontend/config.js`.
2. Dán đường dẫn **Web App URL** vừa copy ở Bước 1 vào dòng `API_URL`:
   ```javascript
   window.APP_CONFIG = {
     API_URL: "https://script.google.com/macros/s/AKfycb.../exec"
   };
   ```
3. Lưu file `frontend/config.js` lại.

---

### Bước 3: Đưa thư mục `frontend` lên mạng để gửi link cho người nhận

Để bạn bè mở được thiệp trên điện thoại/máy tính của họ, bạn hãy đưa nguyên thư mục **`frontend`** lên Vercel hoặc GitHub Pages (miễn phí 100%):

- **Cách nhanh nhất (Vercel — khoảng 1 phút):**
  1. Đăng nhập [vercel.com](https://vercel.com) → cài đặt hoặc kéo dự án lên GitHub.
  2. Khi Import Project trên Vercel, ở mục **Root Directory**, bấm **Edit** và chọn thư mục **`frontend`** → bấm **Deploy**.
  3. Bạn sẽ có ngay địa chỉ web thật:
     - Trang tạo thiệp của riêng bạn: `https://ten-web-cua-ban.vercel.app/create.html`
     - Trang mở thiệp của người nhận: `https://ten-web-cua-ban.vercel.app/card.html`

- **Cách 2 (GitHub Pages):**
  1. Tạo 1 repository **Public** trên GitHub, tải toàn bộ các file & thư mục **bên trong `frontend/`** (`config.js`, `index.html`, `create.html`, `card.html`, `css/`, `js/`) lên thẳng nhánh `main`.
  2. Vào **Settings → Pages** → mục **Branch** chọn `main` → **Save**.

> **Lưu ý nhỏ khi sửa `Code.gs` sau này:** Nếu bạn muốn cố định luôn tên miền web trong `Code.gs` (dòng `const CARD_PAGE_URL = ...`), sau khi sửa code trên Apps Script bạn nhớ bấm **Deploy → Manage deployments (Quản lý các tùy chọn triển khai) → biểu tượng cây bút ✏️ → Version: New version (Phiên bản mới) → Deploy** để cập nhật. Tuy nhiên, nếu bạn tạo thiệp trực tiếp từ trang `https://.../create.html` trên web, hệ thống đã tự động lấy đúng tên miền web của bạn để gắn vào link thiệp và Email mà không cần sửa lại `Code.gs`!
