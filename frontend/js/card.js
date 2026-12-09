// Đọc URL Back-end tập trung từ file frontend/config.js
const API_URL =
  window.APP_CONFIG && typeof window.APP_CONFIG.API_URL === "string"
    ? window.APP_CONFIG.API_URL.trim()
    : "";

// Các phần tử DOM
const glassLoader = document.getElementById("glassLoader");
const fallbackPanel = document.getElementById("fallbackPanel");
const fallbackTitle = document.getElementById("fallbackTitle");
const fallbackDesc = document.getElementById("fallbackDesc");
const loadSampleBtn = document.getElementById("loadSampleBtn");

const cardExperience = document.getElementById("cardExperience");
const envBackLayer = document.getElementById("envBackLayer");
const envFrontLayer = document.getElementById("envFrontLayer");
const envFlapLayer = document.getElementById("envFlapLayer");
const envSealLayer = document.getElementById("envSealLayer");
const envLayers = [envBackLayer, envFrontLayer, envFlapLayer, envSealLayer];

const envFlap = document.getElementById("envFlap");
const envSeal = document.getElementById("envSeal");
const envelopeHitArea = document.getElementById("envelopeHitArea");
const envelopePrompt = document.getElementById("envelopePrompt");
const promptRecipientName = document.getElementById("promptRecipientName");

const readingCard = document.getElementById("readingCard");
const closeCardBtn = document.getElementById("closeCardBtn");
const cardSalutation = document.getElementById("cardSalutation");
const cardRecipient = document.getElementById("cardRecipient");
const cardTitle = document.getElementById("cardTitle");
const cardMessage = document.getElementById("cardMessage");
const cardDate = document.getElementById("cardDate");
const cardSender = document.getElementById("cardSender");
const cardMemoryWrap = document.getElementById("cardMemoryWrap");
const cardMemoryPolaroid = document.getElementById("cardMemoryPolaroid");
const cardMemoryImg = document.getElementById("cardMemoryImg");
const photoLightbox = document.getElementById("photoLightbox");
const photoLightboxImg = document.getElementById("photoLightboxImg");

let cardState = "closed"; // "closed" | "opening" | "open" | "closing"
let sequenceTimers = [];
let activeAnimations = [];

// Nhịp lơ lửng & nghiêng 3D mượt mà ở 60fps khi phong bì đang đóng
let targetRx = 0;
let targetRy = 0;
let currentRx = 0;
let currentRy = 0;
let idleRafId = null;
let floatPhaseStart = performance.now();

function clearSequenceTimers() {
  sequenceTimers.forEach((id) => clearTimeout(id));
  sequenceTimers = [];
}

function cancelActiveAnimations() {
  activeAnimations.forEach((anim) => {
    try { anim.cancel(); } catch (_) {}
  });
  activeAnimations = [];
}

function scheduleStep(fn, delayMs) {
  const id = setTimeout(fn, delayMs);
  sequenceTimers.push(id);
}

function isApiConfigured() {
  return (
    API_URL &&
    API_URL.startsWith("https://script.google.com/") &&
    !API_URL.includes("PASTE_YOUR_")
  );
}

// =========================================================================
// TÍNH TOÁN HÌNH HỌC ĐỘNG CHO TỜ THIỆP NẰM GỌN TRONG TÚI PHONG BÌ
// =========================================================================
function measureCardPocketMetrics() {
  const envW = envBackLayer.offsetWidth || 340;
  const envH = envBackLayer.offsetHeight || 225;
  const cardW = readingCard.offsetWidth || 480;
  const cardH = readingCard.offsetHeight || 420;

  // Tỷ lệ thu gọn để tờ thiệp vừa đẹp ~84% chiều ngang phong bì và luôn nằm trọn trong màn hình khi rút lên
  const maxScaledHeightForViewport = window.innerHeight * 0.42;
  const idealScaleW = (0.84 * envW) / cardW;
  const fitScaleH = (0.86 * envH) / cardH;
  const viewportSafeScale = maxScaledHeightForViewport / cardH;
  const sPocket = Math.min(
    viewportSafeScale,
    Math.max(idealScaleW * 0.76, Math.min(idealScaleW, fitScaleH))
  );

  // Đặt cạnh trên tờ thiệp thấp hơn miệng phong bì ~24px để không lộ vệt trắng thừa ở miệng
  const topMarginInPocket = Math.max(20, envH * 0.11);
  const tuckedY = -envH / 2 + topMarginInPocket + (cardH * sPocket) / 2;

  // Nếu thư rất dài thì cắt phần đáy vượt quá đáy phong bì khi đang cất trong túi
  const cardScaledBottom = tuckedY + (cardH * sPocket) / 2;
  const pocketInnerBottom = envH / 2 - 8;
  const clipBottomPx = Math.max(0, Math.ceil((cardScaledBottom - pocketInnerBottom) / sPocket));

  // Quãng đường rút thiệp lên khỏi miệng phong bì (phong bì hạ nhẹ đối trọng tự nhiên)
  const pullScale = Math.min(1, sPocket * 1.03);
  const pullEnvY = Math.min(116, Math.max(envH * 0.34, (cardH * pullScale - envH * 0.8) * 0.5 + envH * 0.34));
  const envMouthTopAfterDip = -envH / 2 + pullEnvY;
  // Đáy tờ thiệp vừa thoát hoàn toàn lên trên miệng phong bì 8px
  const pullCardY = envMouthTopAfterDip - 8 - (cardH * pullScale) / 2;

  return {
    envW,
    envH,
    cardW,
    cardH,
    sPocket,
    pullScale,
    tuckedY,
    clipBottomPx,
    pullEnvY,
    pullCardY
  };
}

// Đặt tờ thiệp vào trạng thái ẩn hoàn toàn bên trong phong bì khi chưa mở
function applyTuckedCardRestState(floatY = 0) {
  const m = measureCardPocketMetrics();
  readingCard.style.zIndex = "2";
  readingCard.style.opacity = "0";
  readingCard.style.visibility = "hidden";
  readingCard.style.clipPath = `inset(0px 0px ${m.clipBottomPx}px 0px round 28px)`;
  readingCard.style.transform =
    `translate3d(0, ${floatY}px, 0) ` +
    `rotateX(${currentRx.toFixed(2)}deg) rotateY(${currentRy.toFixed(2)}deg) ` +
    `translate3d(0, ${m.tuckedY.toFixed(1)}px, 0) scale(${m.sPocket.toFixed(4)})`;
}

// Vòng lặp 60fps lơ lửng nhẹ + nội suy nghiêng 3D mượt khi phong bì đang đóng
function startIdleEnvelopeLoop() {
  if (idleRafId) cancelAnimationFrame(idleRafId);
  floatPhaseStart = performance.now();

  function tick(now) {
    if (cardState !== "closed") {
      idleRafId = null;
      return;
    }

    const elapsed = (now - floatPhaseStart) / 1000;
    const floatY = Math.sin(elapsed * 1.45) * 7;

    currentRx += (targetRx - currentRx) * 0.12;
    currentRy += (targetRy - currentRy) * 0.12;

    const envTransform =
      `translate3d(0, ${floatY.toFixed(2)}px, 0) ` +
      `rotateX(${currentRx.toFixed(2)}deg) rotateY(${currentRy.toFixed(2)}deg)`;

    envLayers.forEach((layer) => {
      layer.style.transform = envTransform;
      layer.style.opacity = "1";
      layer.style.filter = "none";
    });
    envelopeHitArea.style.transform = `translate3d(0, ${floatY.toFixed(2)}px, 0)`;

    applyTuckedCardRestState(floatY);
    idleRafId = requestAnimationFrame(tick);
  }

  idleRafId = requestAnimationFrame(tick);
}

// Tương tác Hover nghiêng 3D & vệt sáng lướt qua
envelopeHitArea.addEventListener("pointerenter", () => {
  if (cardState === "closed") {
    cardExperience.classList.add("is-hovered");
  }
});

envelopeHitArea.addEventListener("pointermove", (e) => {
  if (cardState !== "closed") return;
  const rect = envelopeHitArea.getBoundingClientRect();
  const xRatio = (e.clientX - rect.left) / rect.width - 0.5;
  const yRatio = (e.clientY - rect.top) / rect.height - 0.5;
  targetRy = xRatio * 16;
  targetRx = -yRatio * 13;
});

envelopeHitArea.addEventListener("pointerleave", () => {
  cardExperience.classList.remove("is-hovered");
  targetRx = 0;
  targetRy = 0;
});

// =========================================================================
// MỞ PHONG BÌ -> RÚT THIỆP LÊN -> BAY LIỀN MẠCH TỚI TRƯỚC MẶT (60FPS)
// =========================================================================
function openEnvelopeSequence() {
  if (cardState !== "closed") return;
  cardState = "opening";
  clearSequenceTimers();
  cancelActiveAnimations();
  if (idleRafId) {
    cancelAnimationFrame(idleRafId);
    idleRafId = null;
  }

  cardExperience.classList.remove("is-hovered");
  envelopeHitArea.classList.add("is-disabled");
  targetRx = 0;
  targetRy = 0;

  const m = measureCardPocketMetrics();
  const startTransformEnv = envBackLayer.style.transform || "translate3d(0, 0px, 0)";

  // Đưa góc nghiêng phong bì êm ái về chính diện trong lúc mở con dấu (thiệp vẫn ẩn 100%)
  readingCard.style.opacity = "0";
  readingCard.style.visibility = "hidden";
  envLayers.forEach((layer) => {
    const settleAnim = layer.animate(
      [
        { transform: startTransformEnv },
        { transform: "translate3d(0, 0px, 0) rotateX(0deg) rotateY(0deg)" }
      ],
      { duration: 360, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
    );
    activeAnimations.push(settleAnim);
  });

  // Bước 1: Con dấu mờ dần biến mất
  envSeal.classList.add("is-hidden");
  envelopePrompt.classList.add("is-hidden");

  // Bước 2: Ngay thời điểm nắp phong bì bắt đầu mở (0deg -> 180deg),
  // bức thư đã nằm sẵn bên dưới nắp với độ rõ 100% (opacity: 1) để nắp vừa hé mở là thấy ngay bức thư!
  scheduleStep(() => {
    readingCard.style.visibility = "visible";
    readingCard.style.opacity = "1";
    readingCard.style.transform =
      `translate3d(0, ${m.tuckedY.toFixed(1)}px, 0) scale(${m.sPocket.toFixed(4)}) rotateX(0deg)`;
    envFlap.classList.add("is-open");
  }, 160);

  // Hạ z-index nắp xuống phía sau khi nắp vượt qua 90 độ
  scheduleStep(() => {
    envFlapLayer.classList.add("is-behind");
  }, 420);

  // Bước 3 & 4: Bức thư (đã hiện sẵn ở miệng túi) trượt thẳng lên rồi bay liền mạch tới trước mặt
  const flightDelay = 460;
  const flightDuration = 1200;
  const clearMouthOffset = 0.46;

  scheduleStep(() => {
    readingCard.style.transition = "clip-path 0.36s ease";
    readingCard.style.clipPath = "inset(0px 0px 0px 0px round 28px)";

    const cardFlight = readingCard.animate(
      [
        {
          offset: 0,
          transform: `translate3d(0, ${m.tuckedY.toFixed(1)}px, 0) scale(${m.sPocket.toFixed(4)}) rotateX(0deg)`,
          opacity: 1,
          easing: "cubic-bezier(0.32, 0.08, 0.24, 1)"
        },
        {
          offset: clearMouthOffset,
          transform: `translate3d(0, ${m.pullCardY.toFixed(1)}px, 0) scale(${m.pullScale.toFixed(4)}) rotateX(4deg)`,
          opacity: 1,
          easing: "cubic-bezier(0.18, 0.9, 0.28, 1)"
        },
        {
          offset: 0.78,
          transform: "translate3d(0, -10px, 0) scale(1.012) rotateX(-1.8deg)",
          opacity: 1,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)"
        },
        {
          offset: 1,
          transform: "translate3d(0, 0px, 0) scale(1) rotateX(0deg)",
          opacity: 1
        }
      ],
      { duration: flightDuration, fill: "forwards" }
    );
    activeAnimations.push(cardFlight);

    // Phong bì phía sau nhường nhịp khi rút rồi mờ & lùi nhẹ xuống
    envLayers.forEach((layer) => {
      const envRecede = layer.animate(
        [
          {
            offset: 0,
            transform: "translate3d(0, 0px, 0) scale(1)",
            opacity: 1,
            filter: "blur(0px)",
            easing: "cubic-bezier(0.32, 0.08, 0.24, 1)"
          },
          {
            offset: clearMouthOffset,
            transform: `translate3d(0, ${m.pullEnvY.toFixed(1)}px, 0) scale(0.96)`,
            opacity: 0.92,
            filter: "blur(0px)",
            easing: "cubic-bezier(0.22, 1, 0.36, 1)"
          },
          {
            offset: 1,
            transform: "translate3d(0, 94px, 0) scale(0.85)",
            opacity: 0.28,
            filter: "blur(2.5px)"
          }
        ],
        { duration: flightDuration, fill: "forwards" }
      );
      activeAnimations.push(envRecede);
    });
  }, flightDelay);

  // Đúng khoảnh khắc đáy thiệp vừa thoát hoàn toàn lên khỏi miệng phong bì -> đưa lên lớp trước mặt
  scheduleStep(() => {
    readingCard.style.zIndex = "30";
  }, flightDelay + Math.round(flightDuration * clearMouthOffset));

  // Bước 5: Thiệp yên vị trước mặt -> Bắn hạt sáng Sparkles & Confetti
  scheduleStep(() => {
    cancelActiveAnimations();
    readingCard.style.transition = "";
    readingCard.style.opacity = "1";
    readingCard.style.transform = "translate3d(0, 0px, 0) scale(1) rotateX(0deg)";
    envLayers.forEach((layer) => {
      layer.style.transform = "translate3d(0, 94px, 0) scale(0.85)";
      layer.style.opacity = "0.28";
      layer.style.filter = "blur(2.5px)";
    });

    readingCard.classList.add("is-interactive");
    launchCelebrationParticles();
    cardState = "open";
  }, flightDelay + flightDuration + 20);
}

// =========================================================================
// ĐÓNG THIỆP: BAY NGƯỢC TỪ TRƯỚC MẶT LÊN MIỆNG PHONG BÌ RỒI TRƯỢT VÀO TÚI
// =========================================================================
function closeEnvelopeSequence() {
  if (cardState !== "open") return;
  cardState = "closing";
  clearSequenceTimers();
  cancelActiveAnimations();

  readingCard.classList.remove("is-interactive");
  readingCard.querySelector(".card-body-scroll").scrollTo({ top: 0, behavior: "smooth" });

  const m = measureCardPocketMetrics();
  const reverseDuration = 1060;
  const enterMouthOffset = 0.52;

  const cardReturn = readingCard.animate(
    [
      {
        offset: 0,
        transform: "translate3d(0, 0px, 0) scale(1) rotateX(0deg)",
        opacity: 1,
        easing: "cubic-bezier(0.32, 0, 0.22, 1)"
      },
      {
        offset: enterMouthOffset,
        transform: `translate3d(0, ${m.pullCardY.toFixed(1)}px, 0) scale(${m.pullScale.toFixed(4)}) rotateX(3deg)`,
        opacity: 1,
        easing: "cubic-bezier(0.25, 0.9, 0.32, 1)"
      },
      {
        offset: 1,
        transform: `translate3d(0, ${m.tuckedY.toFixed(1)}px, 0) scale(${m.sPocket.toFixed(4)}) rotateX(0deg)`,
        opacity: 1
      }
    ],
    { duration: reverseDuration, fill: "forwards" }
  );
  activeAnimations.push(cardReturn);

  envLayers.forEach((layer) => {
    const envReturn = layer.animate(
      [
        {
          offset: 0,
          transform: "translate3d(0, 94px, 0) scale(0.85)",
          opacity: 0.28,
          filter: "blur(2.5px)",
          easing: "cubic-bezier(0.32, 0, 0.22, 1)"
        },
        {
          offset: enterMouthOffset,
          transform: `translate3d(0, ${m.pullEnvY.toFixed(1)}px, 0) scale(0.96)`,
          opacity: 1,
          filter: "blur(0px)",
          easing: "cubic-bezier(0.22, 1, 0.36, 1)"
        },
        {
          offset: 1,
          transform: "translate3d(0, 0px, 0) scale(1)",
          opacity: 1,
          filter: "blur(0px)"
        }
      ],
      { duration: reverseDuration, fill: "forwards" }
    );
    activeAnimations.push(envReturn);
  });

  // Ngay khi thiệp bay lùi tới miệng phong bì -> chuyển xuống lớp trong túi để trượt vào sau mặt kính trước
  scheduleStep(() => {
    readingCard.style.zIndex = "2";
    if (m.clipBottomPx > 0) {
      readingCard.style.transition = "clip-path 0.42s ease";
      readingCard.style.clipPath = `inset(0px 0px ${m.clipBottomPx}px 0px round 28px)`;
    }
  }, Math.round(reverseDuration * enterMouthOffset));

  // Gập nắp phong bì 3D đóng lại che kín bức thư bên trong
  scheduleStep(() => {
    envFlapLayer.classList.remove("is-behind");
    envFlap.classList.remove("is-open");
  }, reverseDuration - 60);

  // Khi nắp đã gập kín hoàn toàn (0deg) -> ẩn hẳn bức thư & hiện lại con dấu phát sáng
  scheduleStep(() => {
    cancelActiveAnimations();
    readingCard.style.transition = "";
    readingCard.style.opacity = "0";
    readingCard.style.visibility = "hidden";
    envSeal.classList.remove("is-hidden");
    envelopePrompt.classList.remove("is-hidden");
    envelopeHitArea.classList.remove("is-disabled");
    currentRx = 0;
    currentRy = 0;
    cardState = "closed";
    startIdleEnvelopeLoop();
  }, reverseDuration + 540);
}

envelopeHitArea.addEventListener("click", openEnvelopeSequence);
envelopePrompt.addEventListener("click", openEnvelopeSequence);
envelopeHitArea.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    openEnvelopeSequence();
  }
});

closeCardBtn.addEventListener("click", closeEnvelopeSequence);
cardMemoryPolaroid.addEventListener("click", () => {
  if (cardState !== "open" || !cardMemoryImg.src) return;
  photoLightboxImg.src = cardMemoryImg.src;
  photoLightbox.classList.add("is-open");
  photoLightbox.setAttribute("aria-hidden", "false");
});

photoLightbox.addEventListener("click", () => {
  photoLightbox.classList.remove("is-open");
  photoLightbox.setAttribute("aria-hidden", "true");
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (photoLightbox.classList.contains("is-open")) {
      photoLightbox.classList.remove("is-open");
      photoLightbox.setAttribute("aria-hidden", "true");
      return;
    }
    if (cardState === "open") {
      closeEnvelopeSequence();
    }
  }
});

window.addEventListener("resize", () => {
  resizeCanvas();
  if (cardState === "closed") {
    applyTuckedCardRestState(0);
  }
});

// =========================================================================
// DỮ LIỆU & LUỒNG TẢI THIỆP (?id=...)
// =========================================================================
function getSampleCardData() {
  const today = new Date();
  const dd = String(today.getDate()).padStart(2, "0");
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const yyyy = today.getFullYear();
  return {
    salutation: "Thân gửi",
    recipient_name: "Minh Anh",
    title: "Chúc Mừng Ngày Thật Rực Rỡ",
    message:
      "Chúc bạn luôn giữ được nụ cười ấm áp như nắng sớm, trái tim bình yên trước mọi bộn bề và thật nhiều cảm hứng trên hành trình phía trước.\n\nMong rằng mọi điều dịu dàng, may mắn và trọn vẹn nhất sẽ luôn tìm đến bên bạn — không chỉ hôm nay mà trong suốt những tháng ngày sắp tới!",
    sender_name: "Thương mến, Người bạn của bạn",
    date: `${dd}/${mm}/${yyyy}`
  };
}

function slugifyVietnamese(str) {
  return String(str || "ban")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32) || "ban";
}

function extractCardIdFromLocation() {
  const params = new URLSearchParams(window.location.search);
  const queryId = (params.get("id") || "").trim();
  if (queryId) return queryId;

  const rawHash = decodeURIComponent(window.location.hash || "").replace(/^#/, "").trim();
  if (!rawHash) return "";
  if (rawHash.includes("--")) {
    return rawHash.split("--").pop().trim();
  }
  return rawHash;
}

function beautifyBrowserAddressBar(cardId, recipientName, salutation) {
  if (!cardId || window.location.protocol === "file:") return;
  try {
    const prefixSlug = slugifyVietnamese(salutation || "Thân gửi");
    const slug = slugifyVietnamese(recipientName);
    const cleanPath = window.location.pathname.replace(/index\.html$/i, "");
    const prettyUrl = `${cleanPath}#${prefixSlug}-${slug}--${encodeURIComponent(cardId)}`;
    window.history.replaceState({ cardId }, "", prettyUrl);
  } catch (_) {}
}

async function hydrateCardUI(data) {
  const salutation = String(data.salutation || "Thân gửi").trim() || "Thân gửi";
  const recipient = data.recipient_name || "Bạn";
  const title = data.title || "Lời Chúc Đặc Biệt";
  const message = data.message || "";
  const sender = data.sender_name || "Thân mến";
  const dateStr = data.date || "";
  const imageData = String(data.image_data || "").trim();

  document.title = "Thông điệp";
  promptRecipientName.textContent = recipient;

  if (data.id) {
    beautifyBrowserAddressBar(data.id, recipient, salutation);
  }

  if (cardSalutation) {
    cardSalutation.textContent = salutation;
  }
  cardRecipient.textContent = recipient;
  cardTitle.textContent = title;
  cardMessage.textContent = message;
  cardDate.textContent = dateStr;
  cardSender.textContent = sender;

  if (imageData && (/^data:image\//i.test(imageData) || /^https?:\/\//i.test(imageData))) {
    cardMemoryImg.src = imageData;
    cardMemoryWrap.classList.add("has-photo");
    try {
      if (typeof cardMemoryImg.decode === "function") {
        await cardMemoryImg.decode();
      }
    } catch (_) {}
  } else {
    cardMemoryImg.removeAttribute("src");
    cardMemoryWrap.classList.remove("has-photo");
  }

  glassLoader.classList.add("is-hidden");
  fallbackPanel.classList.remove("is-visible");

  // Canh chỉnh vị trí tờ thiệp gọn trong túi phong bì trước khi hiện khung cảnh
  requestAnimationFrame(() => {
    applyTuckedCardRestState(0);
    cardExperience.classList.add("is-ready");
    startIdleEnvelopeLoop();
  });
}

function showFallback(titleText, descText) {
  glassLoader.classList.add("is-hidden");
  fallbackTitle.textContent = titleText;
  fallbackDesc.textContent = descText;
  fallbackPanel.classList.add("is-visible");
}

async function initCardLoader() {
  const params = new URLSearchParams(window.location.search);
  const cardId = extractCardIdFromLocation();

  if (params.get("demo") === "1" || cardId.toUpperCase() === "DEMO") {
    await new Promise((r) => setTimeout(r, 420));
    hydrateCardUI(getSampleCardData());
    return;
  }

  if (!cardId) {
    await new Promise((r) => setTimeout(r, 360));
    showFallback(
      "Chưa có mã định danh thiệp",
      "Đường dẫn hiện tại thiếu tham số ?id=... trên thanh địa chỉ. Bạn có thể bấm nút bên dưới để trải nghiệm thiệp mẫu ngay!"
    );
    return;
  }

  if (cardId.startsWith("LOCAL-")) {
    await new Promise((r) => setTimeout(r, 380));
    try {
      const raw = localStorage.getItem(`lg_card_${cardId}`);
      if (raw) {
        hydrateCardUI(JSON.parse(raw));
        return;
      }
    } catch (_) {}
  }

  if (!isApiConfigured()) {
    await new Promise((r) => setTimeout(r, 380));
    showFallback(
      "Chưa cấu hình API_URL",
      "Hãy dán URL Web App của Google Apps Script vào biến API_URL trong file frontend/config.js để tải dữ liệu thực tế, hoặc xem ngay thiệp mẫu bên dưới."
    );
    return;
  }

  try {
    const requestUrl = `${API_URL}${API_URL.includes("?") ? "&" : "?"}id=${encodeURIComponent(cardId)}`;
    const response = await fetch(requestUrl, {
      method: "GET",
      redirect: "follow"
    });

    if (!response.ok) {
      throw new Error(`Mã phản hồi HTTP ${response.status}`);
    }

    const result = await response.json();
    if (result.status !== "success" || !result.data) {
      throw new Error(result.message || "Không tìm thấy thông tin lời chúc.");
    }

    hydrateCardUI(result.data);
  } catch (err) {
    console.error(err);
    showFallback(
      "Không tìm thấy tấm thiệp này",
      err.message || "Liên kết thiệp có thể không chính xác hoặc kết nối tạm thời bị gián đoạn."
    );
  }
}

loadSampleBtn.addEventListener("click", () => {
  hydrateCardUI(getSampleCardData());
});

// =========================================================================
// ENGINE HẠT SÁNG SPARKLES & CONFETTI MỀM MẠI (CANVAS 60FPS)
// =========================================================================
const fxCanvas = document.getElementById("fxCanvas");
const ctx = fxCanvas.getContext("2d");
let particles = [];
let animFrameId = null;

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  fxCanvas.width = window.innerWidth * dpr;
  fxCanvas.height = window.innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeCanvas();

function launchCelebrationParticles() {
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight * 0.44;
  const palette = [
    "#FFB07C",
    "#FF8B54",
    "#FFD6A5",
    "#FFF3E6",
    "#F59E6C",
    "#FFE699",
    "#FFC2B4"
  ];

  for (let i = 0; i < 76; i++) {
    const isSparkle = i >= 42;
    const angle = Math.random() * Math.PI * 2;
    const speed = isSparkle ? 2.5 + Math.random() * 6.8 : 3.2 + Math.random() * 8.5;

    particles.push({
      type: isSparkle ? "sparkle" : "confetti",
      x: cx + (Math.random() - 0.5) * 80,
      y: cy + (Math.random() - 0.5) * 40,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (2.2 + Math.random() * 3.4),
      gravity: isSparkle ? 0.045 : 0.11,
      drag: isSparkle ? 0.965 : 0.978,
      size: isSparkle ? 5 + Math.random() * 7 : 6 + Math.random() * 6,
      color: palette[Math.floor(Math.random() * palette.length)],
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.16,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.06 + Math.random() * 0.07,
      alpha: 1,
      decay: isSparkle ? 0.013 + Math.random() * 0.012 : 0.007 + Math.random() * 0.007
    });
  }

  if (!animFrameId) {
    renderParticles();
  }
}

function drawFourPointSparkle(x, y, radius, rotation, color, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;

  ctx.beginPath();
  const inner = radius * 0.24;
  for (let i = 0; i < 4; i++) {
    const outerAngle = (i * Math.PI) / 2;
    const innerAngle = outerAngle + Math.PI / 4;
    ctx.lineTo(Math.cos(outerAngle) * radius, Math.sin(outerAngle) * radius);
    ctx.lineTo(Math.cos(innerAngle) * inner, Math.sin(innerAngle) * inner);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function renderParticles() {
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.vx *= p.drag;
    p.vy = p.vy * p.drag + p.gravity;
    p.wobble += p.wobbleSpeed;
    p.x += p.vx + Math.sin(p.wobble) * 0.65;
    p.y += p.vy;
    p.rotation += p.spin;
    p.alpha -= p.decay;

    if (p.alpha <= 0) {
      particles.splice(i, 1);
      continue;
    }

    if (p.type === "sparkle") {
      const twinkle = 0.65 + 0.35 * Math.sin(p.wobble * 2.4);
      drawFourPointSparkle(p.x, p.y, p.size, p.rotation, p.color, p.alpha * twinkle);
    } else {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.scale(Math.cos(p.wobble), 1);
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") {
        ctx.roundRect(-p.size / 2, -p.size * 0.32, p.size, p.size * 0.64, 2);
      } else {
        ctx.rect(-p.size / 2, -p.size * 0.32, p.size, p.size * 0.64);
      }
      ctx.fill();
      ctx.restore();
    }
  }

  if (particles.length > 0) {
    animFrameId = requestAnimationFrame(renderParticles);
  } else {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    animFrameId = null;
  }
}

// Khởi chạy tải thiệp
initCardLoader();
