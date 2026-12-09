// Đọc URL Back-end tập trung từ file frontend/config.js
const API_URL =
  window.APP_CONFIG && typeof window.APP_CONFIG.API_URL === "string"
    ? window.APP_CONFIG.API_URL.trim()
    : "";

// Khởi tạo các phần tử DOM
const form = document.getElementById("createCardForm");
const recipientCombo = document.getElementById("recipientCombo");
const salutationDropdown = document.getElementById("salutationDropdown");
const salutationTrigger = document.getElementById("salutationTrigger");
const salutationLabel = document.getElementById("salutationLabel");
const recipientNameEl = document.getElementById("recipient_name");
const titleEl = document.getElementById("title");
const messageEl = document.getElementById("message");
const senderNameEl = document.getElementById("sender_name");
const dateEl = document.getElementById("date");
const recipientEmailEl = document.getElementById("recipient_email");
const emailFieldWrapper = document.getElementById("emailFieldWrapper");
const charCountEl = document.getElementById("charCount");

const tabEmail = document.getElementById("tabEmail");
const tabLink = document.getElementById("tabLink");
const submitBtn = document.getElementById("submitBtn");
const submitBtnIcon = document.getElementById("submitBtnIcon");
const submitBtnText = document.getElementById("submitBtnText");

const resultBox = document.getElementById("resultBox");
const resultStatusLabel = document.getElementById("resultStatusLabel");
const resultIdBadge = document.getElementById("resultIdBadge");
const generatedLinkInput = document.getElementById("generatedLinkInput");
const sealedTicketTitle = document.getElementById("sealedTicketTitle");
const copyLinkBtn = document.getElementById("copyLinkBtn");
const copyBtnText = document.getElementById("copyBtnText");
const copyRawUrlBtn = document.getElementById("copyRawUrlBtn");
const copyRawBtnText = document.getElementById("copyRawBtnText");
const previewCardLink = document.getElementById("previewCardLink");

let lastRecipientForCopy = "";
let lastTitleForCopy = "";
let lastSalutationForCopy = "Thân gửi";
const resetFormBtn = document.getElementById("resetFormBtn");
const toastContainer = document.getElementById("toastContainer");

const memoryPhotoInput = document.getElementById("memory_photo");
const photoDropzone = document.getElementById("photoDropzone");
const photoPreviewImg = document.getElementById("photoPreviewImg");
const photoReadyTag = document.getElementById("photoReadyTag");
const changePhotoBtn = document.getElementById("changePhotoBtn");
const removePhotoBtn = document.getElementById("removePhotoBtn");

let currentMode = "email"; // "email" | "link"
let selectedSalutation = "Thân gửi"; // "Thân gửi" | "Kính gửi"
let selectedImageDataUrl = ""; // Chuỗi ảnh kỷ niệm đã tối ưu sắc nét

// 1. Tự động điền ngày hiện tại theo múi giờ máy người dùng
function setTodayDate() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  dateEl.value = `${yyyy}-${mm}-${dd}`;
}
setTodayDate();

// 2. Bộ đếm ký tự lời chúc
messageEl.addEventListener("input", () => {
  charCountEl.textContent = `${messageEl.value.length} / 1200`;
});

// 3. Dropdown Liquid Glass chọn lời chào (Thân gửi / Kính gửi) & gợi ý tiêu đề
function closeSalutationMenu() {
  salutationDropdown.classList.remove("is-open");
  recipientCombo.classList.remove("is-menu-open");
  salutationTrigger.setAttribute("aria-expanded", "false");
}

function toggleSalutationMenu() {
  const willOpen = !salutationDropdown.classList.contains("is-open");
  salutationDropdown.classList.toggle("is-open", willOpen);
  recipientCombo.classList.toggle("is-menu-open", willOpen);
  salutationTrigger.setAttribute("aria-expanded", String(willOpen));
}

salutationTrigger.addEventListener("click", (e) => {
  e.stopPropagation();
  toggleSalutationMenu();
});

document.querySelectorAll(".salutation-option").forEach((option) => {
  option.addEventListener("click", (e) => {
    e.stopPropagation();
    selectedSalutation = option.dataset.salutation || "Thân gửi";
    salutationLabel.textContent = selectedSalutation;
    document.querySelectorAll(".salutation-option").forEach((btn) => {
      const isSelected = btn === option;
      btn.classList.toggle("active", isSelected);
      btn.setAttribute("aria-selected", String(isSelected));
    });
    closeSalutationMenu();
    recipientNameEl.focus();
  });
});

document.addEventListener("click", (e) => {
  if (!salutationDropdown.contains(e.target)) {
    closeSalutationMenu();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeSalutationMenu();
  }
});

document.querySelectorAll(".chip-btn").forEach((chip) => {
  chip.addEventListener("click", () => {
    titleEl.value = chip.dataset.title || "";
    titleEl.focus();
  });
});

// 3.5. Tải lên & nén ảnh kỷ niệm sắc nét ngay trên trình duyệt
function compressMemoryImage(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WebP)."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không thể đọc tệp ảnh này."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Định dạng ảnh không được hỗ trợ."));
      img.onload = () => {
        let maxDim = 980;
        let quality = 0.82;
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        function renderAttempt(limitDim, q, mime) {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > limitDim || h > limitDim) {
            const ratio = Math.min(limitDim / w, limitDim / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          canvas.width = w;
          canvas.height = h;
          ctx.clearRect(0, 0, w, h);
          if (mime === "image/jpeg") {
            ctx.fillStyle = "#FFFFFF";
            ctx.fillRect(0, 0, w, h);
          }
          ctx.drawImage(img, 0, 0, w, h);
          return canvas.toDataURL(mime, q);
        }

        // Ưu tiên WebP gọn nhẹ, tự động chuyển sang JPEG nếu trình duyệt không hỗ trợ xuất WebP
        let dataUrl = renderAttempt(maxDim, quality, "image/webp");
        let mimeUsed = "image/webp";
        if (!dataUrl.startsWith("data:image/webp")) {
          mimeUsed = "image/jpeg";
          dataUrl = renderAttempt(maxDim, quality, mimeUsed);
        }

        // Đảm bảo kích thước chuỗi gọn nhẹ (< 175.000 ký tự ~ 128KB) để lưu/tải cực nhanh
        while (dataUrl.length > 175000 && quality > 0.54) {
          quality -= 0.1;
          maxDim = Math.round(maxDim * 0.88);
          dataUrl = renderAttempt(maxDim, quality, mimeUsed);
        }

        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function handleSelectedPhotoFile(file) {
  if (!file) return;
  try {
    photoReadyTag.textContent = "Đang tối ưu ảnh...";
    const compressed = await compressMemoryImage(file);
    selectedImageDataUrl = compressed;
    photoPreviewImg.src = compressed;
    photoDropzone.classList.add("has-image");
    const approxKb = Math.max(1, Math.round((compressed.length * 3) / 4 / 1024));
    photoReadyTag.textContent = `✓ Đã đính kèm vào thư (~${approxKb} KB)`;
  } catch (err) {
    showToast(err.message || "Không thể xử lý hình ảnh vừa chọn.", "error");
  } finally {
    memoryPhotoInput.value = "";
  }
}

function clearSelectedPhoto() {
  selectedImageDataUrl = "";
  photoPreviewImg.removeAttribute("src");
  photoDropzone.classList.remove("has-image");
  memoryPhotoInput.value = "";
}

photoDropzone.addEventListener("click", (e) => {
  if (photoDropzone.classList.contains("has-image")) return;
  memoryPhotoInput.click();
});

photoDropzone.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && !photoDropzone.classList.contains("has-image")) {
    e.preventDefault();
    memoryPhotoInput.click();
  }
});

changePhotoBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  memoryPhotoInput.click();
});

removePhotoBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  clearSelectedPhoto();
});

memoryPhotoInput.addEventListener("change", () => {
  if (memoryPhotoInput.files && memoryPhotoInput.files[0]) {
    handleSelectedPhotoFile(memoryPhotoInput.files[0]);
  }
});

photoDropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  photoDropzone.classList.add("is-dragover");
});

photoDropzone.addEventListener("dragleave", () => {
  photoDropzone.classList.remove("is-dragover");
});

photoDropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  photoDropzone.classList.remove("is-dragover");
  if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
    handleSelectedPhotoFile(e.dataTransfer.files[0]);
  }
});

// 4. Chuyển đổi giữa 2 hình thức gửi
function setDeliveryMode(mode) {
  currentMode = mode;
  const isEmail = mode === "email";

  tabEmail.classList.toggle("active", isEmail);
  tabEmail.setAttribute("aria-selected", String(isEmail));
  tabLink.classList.toggle("active", !isEmail);
  tabLink.setAttribute("aria-selected", String(!isEmail));

  emailFieldWrapper.classList.toggle("is-hidden", !isEmail);
  recipientEmailEl.required = isEmail;

  if (isEmail) {
    submitBtnIcon.textContent = "✉️";
    submitBtnText.textContent = "Lưu & Gửi Email ngay";
  } else {
    submitBtnIcon.textContent = "🔗";
    submitBtnText.textContent = "Tạo Link Thiệp";
  }
}

tabEmail.addEventListener("click", () => setDeliveryMode("email"));
tabLink.addEventListener("click", () => setDeliveryMode("link"));

// 5. Toast Notification
function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast toast--${type}`;
  toast.innerHTML = `
    <span class="toast-dot" aria-hidden="true"></span>
    <div>${escapeHtml(message)}</div>
  `;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.classList.add("is-leaving");
    setTimeout(() => toast.remove(), 260);
  }, 4200);
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function isApiConfigured() {
  return (
    API_URL &&
    API_URL.startsWith("https://script.google.com/") &&
    !API_URL.includes("PASTE_YOUR_")
  );
}

function formatDisplayDate(isoOrRaw) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrRaw)) {
    const [y, m, d] = isoOrRaw.split("-");
    return `${d}/${m}/${y}`;
  }
  return isoOrRaw;
}

// Suy luận đường dẫn mở thiệp ngắn gọn nhất (trỏ thẳng về trang gốc không lộ /frontend/card.html)
function buildLocalCardBaseUrl() {
  if (window.location.protocol === "file:") {
    const filePath = window.location.pathname;
    const relTarget = /\/create\/index\.html$/i.test(filePath) ? "../index.html" : "./card.html";
    const localUrl = new URL(relTarget, window.location.href);
    localUrl.search = "";
    localUrl.hash = "";
    return localUrl.toString();
  }

  const path = window.location.pathname;
  const base = /\/(create|frontend)(\/|$)/i.test(path)
    ? new URL("../", window.location.href)
    : new URL("./", window.location.href);
  base.search = "";
  base.hash = "";
  return base.toString();
}

// Trạng thái Loading trên nút bấm
function setSubmitting(loading) {
  submitBtn.disabled = loading;
  submitBtn.classList.toggle("is-loading", loading);
  if (loading) {
    submitBtnText.textContent =
      currentMode === "email" ? "Đang lưu & gửi email..." : "Đang khởi tạo link thiệp...";
  } else {
    setDeliveryMode(currentMode);
  }
}

// Kiểm tra hợp lệ dữ liệu trước khi gọi API
function validateForm() {
  if (!recipientNameEl.value.trim()) {
    showToast("Vui lòng nhập Tên người nhận.", "error");
    recipientNameEl.focus();
    return false;
  }
  if (!messageEl.value.trim()) {
    showToast("Vui lòng viết Nội dung lời chúc.", "error");
    messageEl.focus();
    return false;
  }
  if (!senderNameEl.value.trim()) {
    showToast("Vui lòng nhập Chữ ký người gửi.", "error");
    senderNameEl.focus();
    return false;
  }
  if (currentMode === "email") {
    const emailVal = recipientEmailEl.value.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailVal || !emailRegex.test(emailVal)) {
      showToast("Vui lòng nhập địa chỉ Email người nhận hợp lệ.", "error");
      recipientEmailEl.focus();
      return false;
    }
  }
  return true;
}

// Hiển thị kết quả sau khi tạo thành công (ẩn đường dẫn URL thô)
function displayResult(cardId, cardUrl, mode, isDemoLocal = false) {
  lastRecipientForCopy = recipientNameEl.value.trim() || "bạn";
  lastTitleForCopy = titleEl.value.trim() || "Lời Chúc Đặc Biệt";
  lastSalutationForCopy = selectedSalutation || "Thân gửi";

  resultIdBadge.textContent = `Mã: ${cardId}`;
  generatedLinkInput.value = cardUrl;
  previewCardLink.href = cardUrl;
  sealedTicketTitle.textContent = `${lastSalutationForCopy} ${lastRecipientForCopy} — "${lastTitleForCopy}"`;

  if (isDemoLocal) {
    resultStatusLabel.textContent = "✦ Thiệp xem thử cục bộ (Demo)";
  } else if (mode === "email") {
    resultStatusLabel.textContent = "✓ Đã lưu & gửi Email thành công!";
  } else {
    resultStatusLabel.textContent = "✓ Đã niêm phong Thiệp thành công!";
  }

  copyLinkBtn.classList.remove("copied");
  copyBtnText.textContent = "✨ Sao chép Lời mời & Thiệp";
  copyRawUrlBtn.classList.remove("copied");
  copyRawBtnText.textContent = "🔗 Chỉ chép link gọn";
  resultBox.classList.add("is-visible");
  resultBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// 6. Xử lý Gửi Form lên Google Apps Script
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!validateForm()) return;

  const payload = {
    salutation: selectedSalutation,
    recipient_name: recipientNameEl.value.trim(),
    title: titleEl.value.trim() || "Lời Chúc Đặc Biệt",
    message: messageEl.value.trim(),
    sender_name: senderNameEl.value.trim(),
    date: formatDisplayDate(dateEl.value.trim()),
    recipient_email: currentMode === "email" ? recipientEmailEl.value.trim() : "",
    delivery_method: currentMode,
    card_base_url: buildLocalCardBaseUrl(),
    image_data: selectedImageDataUrl
  };

  // Chế độ xem thử cục bộ nếu chưa cấu hình URL Google Apps Script
  if (!isApiConfigured()) {
    if (currentMode === "email") {
      showToast(
        "Bạn chưa điền API_URL của Google Apps Script trong file frontend/config.js để gửi Email thật. Hãy chuyển sang tab 'Copy Link' nếu muốn xem thử giao diện ngay trên máy!",
        "error"
      );
      return;
    }

    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 550));
    const localId = "LOCAL-" + Math.random().toString(36).substring(2, 8).toUpperCase();
    try {
      localStorage.setItem(`lg_card_${localId}`, JSON.stringify({ id: localId, ...payload }));
    } catch (_) {}
    const demoUrl = `${buildLocalCardBaseUrl()}?id=${encodeURIComponent(localId)}`;
    setSubmitting(false);
    displayResult(localId, demoUrl, "link", true);
    showToast("Đã tạo thiệp xem thử cục bộ! Dán API_URL vào file frontend/config.js khi triển khai lên web.", "info");
    return;
  }

  setSubmitting(true);

  try {
    // Lưu ý kỹ thuật: dùng Content-Type text/plain để tránh lỗi CORS OPTIONS preflight trên Google Apps Script
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify(payload),
      redirect: "follow"
    });

    if (!response.ok) {
      throw new Error(`Máy chủ phản hồi mã lỗi ${response.status}`);
    }

    const result = await response.json();

    if (result.status !== "success") {
      throw new Error(result.message || "Không thể tạo thiệp lúc này.");
    }

    displayResult(result.id, result.cardUrl, currentMode, false);

    if (currentMode === "email") {
      showToast(`Đã lưu thiệp và gửi email tới ${payload.recipient_email}!`, "success");
    } else {
      showToast("Tạo link thiệp thành công! Bấm Copy Link để gửi ngay.", "success");
    }
  } catch (error) {
    console.error(error);
    showToast(error.message || "Kết nối tới Back-end thất bại. Vui lòng kiểm tra lại API_URL.", "error");
  } finally {
    setSubmitting(false);
  }
});

// 7. Sao chép Lời mời & Rich Link (tự ẩn URL dưới chữ trên app hỗ trợ HTML + hiện thẻ đẹp trên Zalo/Messenger)
async function copyTextWithFallback(plainText, htmlText) {
  if (navigator.clipboard && window.isSecureContext) {
    if (htmlText && typeof window.ClipboardItem === "function" && navigator.clipboard.write) {
      try {
        const item = new ClipboardItem({
          "text/plain": new Blob([plainText], { type: "text/plain" }),
          "text/html": new Blob([htmlText], { type: "text/html" })
        });
        await navigator.clipboard.write([item]);
        return;
      } catch (_) {}
    }
    await navigator.clipboard.writeText(plainText);
    return;
  }

  const tempArea = document.createElement("textarea");
  tempArea.value = plainText;
  tempArea.style.position = "fixed";
  tempArea.style.opacity = "0";
  document.body.appendChild(tempArea);
  tempArea.select();
  document.execCommand("copy");
  tempArea.remove();
}

copyLinkBtn.addEventListener("click", async () => {
  const urlToCopy = generatedLinkInput.value;
  if (!urlToCopy) return;

  const recipient = lastRecipientForCopy || "bạn";
  const title = lastTitleForCopy || "Lời Chúc Đặc Biệt";
  const salutation = lastSalutationForCopy || "Thân gửi";
  const plainInvite = `💌 ${salutation} ${recipient} một tấm thiệp "${title}" — chạm để mở phong bì nhé:\n${urlToCopy}`;
  const richHtmlInvite =
    `💌 ${escapeHtml(salutation)} <strong>${escapeHtml(recipient)}</strong>: ` +
    `<a href="${escapeHtml(urlToCopy)}">✨ Chạm để mở tấm thiệp "${escapeHtml(title)}" dành riêng cho bạn</a>`;

  try {
    await copyTextWithFallback(plainInvite, richHtmlInvite);
    copyLinkBtn.classList.add("copied");
    copyBtnText.textContent = "✓ Đã sao chép thiệp!";
    showToast("Đã sao chép lời mời kèm thiệp! Hãy dán gửi qua Zalo, Messenger hoặc Email.", "success");

    setTimeout(() => {
      copyLinkBtn.classList.remove("copied");
      copyBtnText.textContent = "✨ Sao chép Lời mời & Thiệp";
    }, 2600);
  } catch (_) {
    showToast("Không thể truy cập bộ nhớ tạm trên trình duyệt này.", "error");
  }
});

copyRawUrlBtn.addEventListener("click", async () => {
  const urlToCopy = generatedLinkInput.value;
  if (!urlToCopy) return;

  try {
    await copyTextWithFallback(urlToCopy, null);
    copyRawUrlBtn.classList.add("copied");
    copyRawBtnText.textContent = "✓ Đã sao chép!";
    showToast("Đã sao chép đường dẫn rút gọn!", "success");

    setTimeout(() => {
      copyRawUrlBtn.classList.remove("copied");
      copyRawBtnText.textContent = "🔗 Chỉ chép link gọn";
    }, 2400);
  } catch (_) {
    showToast("Không thể sao chép tự động.", "error");
  }
});

// 8. Làm mới để soạn tấm thiệp tiếp theo
resetFormBtn.addEventListener("click", () => {
  recipientNameEl.value = "";
  messageEl.value = "";
  recipientEmailEl.value = "";
  charCountEl.textContent = "0 / 1200";
  clearSelectedPhoto();
  setTodayDate();
  resultBox.classList.remove("is-visible");
  recipientNameEl.focus();
});
