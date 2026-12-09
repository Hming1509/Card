/**
 * ============================================================================
 * BACK-END: HỆ THỐNG THIỆP CHÚC MỪNG LIQUID GLASS (GOOGLE APPS SCRIPT)
 * File: backend/Code.gs
 * ============================================================================
 * Cấu trúc cột Google Sheets (tự động khởi tạo khi chạy lần đầu):
 * ID | Timestamp | Tên người nhận | Email | Tiêu đề | Nội dung | Ký tên | Ngày tháng | Hình thức gửi | Ảnh kỷ niệm
 */

// ============================================================================
// [TÙY CHỌN / KHUYẾN NGHỊ] ĐIỀN ĐỊA CHỈ TRANG card.html CỦA BẠN TẠI ĐÂY
// - Ví dụ GitHub Pages: "https://ten-github.github.io/ten-repo/card.html"
// - Ví dụ Vercel:       "https://ten-du-an.vercel.app/card.html"
// (Lưu ý: Nếu bạn chưa kịp thay dòng dưới, hệ thống vẫn tự động nhận diện
//  đường dẫn card.html gửi lên từ trang create.html của bạn!)
// ============================================================================
// Địa chỉ gốc ngắn gọn mở thiệp trên GitHub Pages (không lộ đuôi .html)
const CARD_PAGE_URL = "https://hming1509.github.io/Congratulation-Card/";

// Tên tab trang tính lưu dữ liệu trong Google Sheets
const SHEET_NAME = "Cards";

// Múi giờ định dạng cột Timestamp
const TIMEZONE = "Asia/Ho_Chi_Minh";

// Tiêu đề các cột chuẩn trong Google Sheets (cột 10+ lưu dữ liệu Ảnh kỷ niệm đã nén)
const SHEET_HEADERS = [
  "ID",
  "Timestamp",
  "Tên người nhận",
  "Email",
  "Tiêu đề",
  "Nội dung",
  "Ký tên",
  "Ngày tháng",
  "Hình thức gửi",
  "Ảnh kỷ niệm"
];

/**
 * API POST: Nhận dữ liệu từ frontend/create.html -> Lưu Google Sheets -> Gửi Email -> Trả về link thiệp
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    if (!e || !e.postData || !e.postData.contents) {
      return createJsonResponse_({
        status: "error",
        message: "Không nhận được dữ liệu gửi lên (payload trống)."
      });
    }

    const payload = JSON.parse(e.postData.contents);

    // Chuẩn hóa dữ liệu đầu vào
    const recipientName = String(payload.recipient_name || "").trim();
    const title = String(payload.title || "Lời Chúc Đặc Biệt").trim() || "Lời Chúc Đặc Biệt";
    const message = String(payload.message || "").trim();
    const senderName = String(payload.sender_name || "").trim();
    const recipientEmail = String(payload.recipient_email || "").trim();
    const deliveryMethod = String(payload.delivery_method || "link").trim().toLowerCase();
    const clientCardBaseUrl = String(payload.card_base_url || "").trim();
    const rawImageData = String(payload.image_data || "").trim();
    const imageData = /^data:image\/[a-zA-Z0-9.+-]+;base64,/i.test(rawImageData) ? rawImageData : "";

    let dateStr = String(payload.date || "").trim();
    if (!dateStr) {
      dateStr = Utilities.formatDate(new Date(), TIMEZONE, "dd/MM/yyyy");
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      const parts = dateStr.split("-");
      dateStr = parts[2] + "/" + parts[1] + "/" + parts[0];
    }

    // Kiểm tra các trường bắt buộc
    if (!recipientName || !message || !senderName) {
      return createJsonResponse_({
        status: "error",
        message: "Vui lòng điền đầy đủ Tên người nhận, Nội dung lời chúc và Chữ ký người gửi."
      });
    }

    if (deliveryMethod === "email") {
      if (!recipientEmail || !isValidEmail_(recipientEmail)) {
        return createJsonResponse_({
          status: "error",
          message: "Địa chỉ email người nhận không hợp lệ."
        });
      }
    }

    // Lấy (hoặc tự động khởi tạo) Sheet lưu trữ
    const sheet = getOrCreateSheet_();

    // Sinh mã ID ngẫu nhiên 7 ký tự không trùng lặp
    const cardId = generateUniqueId_(sheet, 7);
    const timestamp = Utilities.formatDate(new Date(), TIMEZONE, "dd/MM/yyyy HH:mm:ss");
    const deliveryLabel = deliveryMethod === "email" ? "Gửi Email" : "Copy Link";

    // Xác định URL trang mở thiệp hoàn chỉnh
    const baseCardUrl = resolveCardBaseUrl_(clientCardBaseUrl);
    const separator = baseCardUrl.indexOf("?") === -1 ? "?" : "&";
    const cardUrl = baseCardUrl + separator + "id=" + encodeURIComponent(cardId);

    // Chia chuỗi Base64 ảnh thành từng phần <= 45.000 ký tự để không vượt giới hạn 50.000 ký tự/ô của Google Sheets
    const imageChunks = splitIntoChunks_(imageData, 45000);

    // Lưu 1 dòng mới vào Google Sheets
    sheet.appendRow([
      cardId,
      timestamp,
      recipientName,
      deliveryMethod === "email" ? recipientEmail : (recipientEmail || ""),
      title,
      message,
      senderName,
      dateStr,
      deliveryLabel
    ].concat(imageChunks));

    // Đảm bảo cột ID và Ngày tháng giữ định dạng văn bản thuần
    const lastRow = sheet.getLastRow();
    sheet.getRange(lastRow, 1).setNumberFormat("@");
    sheet.getRange(lastRow, 8).setNumberFormat("@");

    // Nếu chọn hình thức Gửi qua Email -> Gửi email HTML thiết kế đẹp
    if (deliveryMethod === "email") {
      sendGreetingCardEmail_({
        recipientEmail: recipientEmail,
        recipientName: recipientName,
        senderName: senderName,
        title: title,
        dateStr: dateStr,
        cardUrl: cardUrl
      });
    }

    return createJsonResponse_({
      status: "success",
      id: cardId,
      cardUrl: cardUrl
    });

  } catch (err) {
    return createJsonResponse_({
      status: "error",
      message: "Lỗi máy chủ: " + (err && err.message ? err.message : String(err))
    });
  } finally {
    lock.releaseLock();
  }
}

/**
 * API GET: Nhận tham số ?id=... từ frontend/card.html -> Tra cứu Google Sheets -> Trả về thông tin thiệp
 */
function doGet(e) {
  try {
    const cardId = e && e.parameter && e.parameter.id ? String(e.parameter.id).trim() : "";

    if (!cardId) {
      return createJsonResponse_({
        status: "error",
        message: "Thiếu mã định danh thiệp (?id=...)."
      });
    }

    const sheet = getOrCreateSheet_();
    const lastRow = sheet.getLastRow();

    if (lastRow < 2) {
      return createJsonResponse_({
        status: "error",
        message: "Không tìm thấy thiệp này hoặc thiệp chưa được khởi tạo."
      });
    }

    // Đọc toàn bộ các cột (bao gồm các cột lưu mảnh dữ liệu Ảnh kỷ niệm từ cột 10 trở đi)
    const totalCols = Math.max(10, sheet.getLastColumn());
    const rows = sheet.getRange(2, 1, lastRow - 1, totalCols).getDisplayValues();
    const targetIdUpper = cardId.toUpperCase();

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (String(row[0]).trim().toUpperCase() === targetIdUpper) {
        const imageData = row.length > 9 ? row.slice(9).join("").trim() : "";
        return createJsonResponse_({
          status: "success",
          data: {
            id: row[0],
            recipient_name: row[2],
            title: row[4],
            message: row[5],
            sender_name: row[6],
            date: row[7],
            image_data: imageData
          }
        });
      }
    }

    return createJsonResponse_({
      status: "error",
      message: "Không tìm thấy thiệp tương ứng với mã ID: " + cardId
    });

  } catch (err) {
    return createJsonResponse_({
      status: "error",
      message: "Không thể tải dữ liệu thiệp: " + (err && err.message ? err.message : String(err))
    });
  }
}

/**
 * [BƯỚC BẮT BUỘC TRƯỚC KHI DEPLOY]
 * Chọn hàm `setupAndAuthorize` trên thanh công cụ Apps Script -> Bấm "Chạy (Run)"
 * để tự tạo các cột trong Google Sheets và cấp quyền gửi Email cho tài khoản của bạn.
 */
function setupAndAuthorize() {
  const sheet = getOrCreateSheet_();
  const quota = MailApp.getRemainingDailyQuota();
  Logger.log("✅ Khởi tạo bảng tính thành công: " + sheet.getName());
  Logger.log("✅ Quyền gửi Email đã sẵn sàng! Hạn mức còn lại hôm nay: " + quota + " email.");
}

/* ============================================================================
 * CÁC HÀM BỔ TRỢ NỘI BỘ (PRIVATE HELPERS)
 * ============================================================================ */

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    const firstSheet = ss.getSheets()[0];
    if (firstSheet && firstSheet.getLastRow() === 0) {
      firstSheet.setName(SHEET_NAME);
      sheet = firstSheet;
    } else {
      sheet = ss.insertSheet(SHEET_NAME);
    }
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(SHEET_HEADERS);
    const headerRange = sheet.getRange(1, 1, 1, SHEET_HEADERS.length);
    headerRange
      .setFontWeight("bold")
      .setBackground("#FFE8D6")
      .setFontColor("#5C2D16");
    sheet.setFrozenRows(1);
    sheet.getRange("A:A").setNumberFormat("@");
    sheet.getRange("H:H").setNumberFormat("@");
  } else if (sheet.getLastColumn() === 9) {
    const col10Header = sheet.getRange(1, 10);
    col10Header
      .setValue("Ảnh kỷ niệm")
      .setFontWeight("bold")
      .setBackground("#FFE8D6")
      .setFontColor("#5C2D16");
  }

  return sheet;
}

function splitIntoChunks_(str, chunkSize) {
  if (!str) return [""];
  const chunks = [];
  for (let i = 0; i < str.length; i += chunkSize) {
    chunks.push(str.substring(i, i + chunkSize));
  }
  return chunks;
}

function generateUniqueId_(sheet, length) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const existingIds = {};
  const lastRow = sheet.getLastRow();

  if (lastRow >= 2) {
    const idValues = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
    for (let i = 0; i < idValues.length; i++) {
      const val = String(idValues[i][0]).trim().toUpperCase();
      if (val) existingIds[val] = true;
    }
  }

  let newId = "";
  let attempts = 0;
  do {
    newId = "";
    for (let j = 0; j < length; j++) {
      const idx = Math.floor(Math.random() * chars.length);
      newId += chars.charAt(idx);
    }
    attempts++;
  } while (existingIds[newId] && attempts < 50);

  return newId;
}

function resolveCardBaseUrl_(clientCardBaseUrl) {
  if (CARD_PAGE_URL && CARD_PAGE_URL.indexOf("TEN-CUA-BAN") === -1) {
    return CARD_PAGE_URL.trim();
  }
  if (clientCardBaseUrl && /^https?:\/\//i.test(clientCardBaseUrl)) {
    return clientCardBaseUrl;
  }
  return CARD_PAGE_URL.trim();
}

function isValidEmail_(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function escapeHtml_(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sendGreetingCardEmail_(info) {
  const safeRecipient = escapeHtml_(info.recipientName);
  const safeSender = escapeHtml_(info.senderName);
  const safeTitle = escapeHtml_(info.title);
  const safeDate = escapeHtml_(info.dateStr);
  const safeUrl = escapeHtml_(info.cardUrl);

  const subject = "✨ " + info.senderName + " vừa gửi tặng bạn một tấm thiệp: " + info.title;

  const htmlBody =
    '<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>' +
    '<body style="margin:0;padding:0;background-color:#FFF5EE;font-family:\'Plus Jakarta Sans\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Arial,sans-serif;color:#3D2114;">' +
    '  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:linear-gradient(145deg,#FFF4EC 0%,#FFE4D1 52%,#FFF8F3 100%);padding:40px 16px;">' +
    '    <tr><td align="center">' +
    '      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;background-color:#FFFFFF;border-radius:28px;border:1px solid #FFD8BE;box-shadow:0 20px 50px rgba(186,88,38,0.12);overflow:hidden;">' +
    '        <tr>' +
    '          <td style="background:linear-gradient(135deg,#FFAD7A 0%,#F07845 100%);padding:34px 32px 28px;text-align:center;">' +
    '            <div style="display:inline-block;padding:6px 16px;border-radius:999px;background:rgba(255,255,255,0.26);border:1px solid rgba(255,255,255,0.5);color:#FFFFFF;font-size:12px;letter-spacing:1.4px;text-transform:uppercase;font-weight:600;">Thiệp Pha Lê Tương Tác</div>' +
    '            <h1 style="margin:16px 0 6px;font-family:Georgia,\'Times New Roman\',serif;font-size:28px;line-height:1.3;color:#FFFFFF;font-weight:700;">' + safeTitle + '</h1>' +
    '            <p style="margin:0;color:rgba(255,255,255,0.92);font-size:14px;">' + safeDate + '</p>' +
    '          </td>' +
    '        </tr>' +
    '        <tr>' +
    '          <td style="padding:36px 32px 32px;text-align:center;">' +
    '            <p style="margin:0 0 12px;font-size:16px;color:#7D5340;">Thân gửi <strong style="color:#3D2114;">' + safeRecipient + '</strong>,</p>' +
    '            <p style="margin:0 0 28px;font-size:15px;line-height:1.7;color:#5C3A28;">Bạn vừa nhận được một chiếc phong bì kính lấp lánh mang theo lời chúc đặc biệt từ <strong style="color:#D95F2B;">' + safeSender + '</strong>. Hãy chạm vào nút bên dưới để mở phong bì và đọc trọn vẹn lời nhắn nhé!</p>' +
    '            <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 26px;">' +
    '              <tr>' +
    '                <td align="center" style="border-radius:999px;background:linear-gradient(135deg,#F37A3E 0%,#D9531E 100%);box-shadow:0 10px 24px rgba(217,83,30,0.32);">' +
    '                  <a href="' + safeUrl + '" target="_blank" style="display:inline-block;padding:15px 36px;font-size:16px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:999px;letter-spacing:0.3px;">✨ Mở Thiệp Ngay</a>' +
    '                </td>' +
    '              </tr>' +
    '            </table>' +
    '            <div style="padding-top:20px;border-top:1px dashed #F3D5C1;font-size:12px;line-height:1.6;color:#9A725E;">' +
    '              Nếu nút bấm không hiển thị, bạn có thể <a href="' + safeUrl + '" target="_blank" style="color:#D95F2B;font-weight:600;text-decoration:underline;">bấm vào đây để mở thiệp trực tiếp trên trình duyệt</a>.' +
    '            </div>' +
    '          </td>' +
    '        </tr>' +
    '      </table>' +
    '    </td></tr>' +
    '  </table>' +
    '</body></html>';

  const plainTextBody =
    "Thân gửi " + info.recipientName + ",\n\n" +
    info.senderName + " vừa gửi tặng bạn tấm thiệp \"" + info.title + "\" (" + info.dateStr + ").\n" +
    "Nhấn vào đường dẫn dưới đây để mở phong bì và đọc lời chúc:\n" +
    info.cardUrl + "\n";

  MailApp.sendEmail({
    to: info.recipientEmail,
    subject: subject,
    body: plainTextBody,
    htmlBody: htmlBody,
    name: info.senderName + " (Thiệp Chúc Mừng)"
  });
}

function createJsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
