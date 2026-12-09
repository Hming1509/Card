# Hệ Thống Thiệp Chúc Mừng Pha Lê 3D — Liquid Glass

Hệ thống web thiệp chúc mừng tương tác phong cách **Liquid Glass (Kính lỏng)** với nền **Fluid Mesh Gradient / Aurora** cam pastel, kết nối trực tiếp với **Google Apps Script + Google Sheets**.

![Liquid Glass Card Preview](./frontend/assets/og-preview.png)

## Đường dẫn sử dụng nhanh (GitHub Pages)

- **Trang Tạo & Gửi Thiệp (Dành riêng cho bạn):**
  `https://hming1509.github.io/Congratulation-Card/create/`
- **Trang Mở Thiệp 3D (Gửi cho người nhận):**
  `https://hming1509.github.io/Congratulation-Card/?id=XXXXXX`
  *(Tự động chuyển thanh địa chỉ sang dạng `#thiep-gui-ten-nguoi-nhan` thân thiện và hiển thị Thẻ Xem Trước Open Graph sang trọng trên Zalo / Messenger / Facebook).*

---

## Cấu trúc dự án (Tách biệt Front-end & Back-end)

```text
Congratulation-Card/
├── index.html                  # Trang mở thiệp 3D ngay tại tên miền gốc (không lộ đuôi .html)
├── create/
│   └── index.html              # Đường dẫn ngắn gọn /create/ cho trang tạo thiệp
├── frontend/                   # Toàn bộ mã nguồn Giao diện
│   ├── config.js               # ★ File cấu hình duy nhất chứa API_URL kết nối Google Apps Script
│   ├── assets/
│   │   └── og-preview.png      # Ảnh bìa 1200x630 hiển thị khung thiệp đẹp trên Zalo / Messenger
│   ├── css/
│   │   ├── create.css          # Giao diện Liquid Glass trang tạo thiệp
│   │   └── card.css            # Giao diện Liquid Glass & phong bì 3D trang nhận thiệp
│   ├── js/
│   │   ├── create.js           # Nén ảnh kỷ niệm, gọi API, sao chép Rich Link ẩn địa chỉ
│   │   └── card.js             # Tải thiệp, làm đẹp URL thanh địa chỉ & diễn hoạt phong bì 60fps
│   ├── create.html
│   └── card.html
├── backend/                    # Toàn bộ mã nguồn Back-end Google Apps Script
│   ├── Code.gs                 # API doPost / doGet lưu Google Sheets & gửi Email ẩn URL thô
│   └── appsscript.json         # Cấu hình múi giờ Việt Nam & quyền chuẩn
└── liquid-glass-cards/         # Chuyển hướng tương thích ngược tự động cho các link cũ
```

---

## Các nâng cấp làm đẹp & giấu địa chỉ URL

1. **Rút gọn hoàn toàn đường dẫn:** Loại bỏ phần `/liquid-glass-cards/frontend/card.html` dài dòng — link thiệp chỉ còn đúng tên miền gốc `https://hming1509.github.io/Congratulation-Card/?id=XXXXXX` (các link cũ đã gửi vẫn tự động chuyển hướng sang link mới).
2. **Thẻ xem trước Open Graph trên Zalo / Messenger:** Tự động hiển thị khung thiệp kính cam pastel *"✨ Bạn Có Một Tấm Thiệp Chúc Mừng Đặc Biệt"* kèm ảnh minh họa 1200×630 khi dán link vào khung chat.
3. **Làm đẹp thanh địa chỉ trình duyệt (`history.replaceState`):** Ngay khi người nhận mở thiệp, đuôi `?id=...` tự động biến thành `#thiep-gui-ten-nguoi-nhan--MÃ` (vẫn hỗ trợ nhấn `F5` tải lại hoặc chia sẻ tiếp 100%).
4. **Ẩn URL thô trên giao diện Tạo thiệp & Email:** Hộp kết quả trên trang tạo thiệp hiển thị dạng **Thẻ Thiệp Đã Niêm Phong**, hỗ trợ chép **Rich HTML Link** (ẩn hoàn toàn URL dưới dòng chữ khi dán vào Gmail/Docs/Notion) và ẩn dòng link trần cuối Email trong `backend/Code.gs`.
