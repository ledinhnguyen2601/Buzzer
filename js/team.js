import { sanitizeTeamName, sortBuzzes } from "./core.js";
import { unlockAudio, playOpenCue } from "./audio.js";
import {
  ensureSignedIn,
  getRoomOwner,
  subscribeConnection,
  subscribeRoom,
  submitBuzz,
} from "./firebase-client.js";

const STORAGE_TEAM_NAME = "olympia_team_name";
const ROOM_ID_PATTERN = /^[a-z0-9]{8,32}$/;

const urlParams = new URLSearchParams(window.location.search);
const roomId = (urlParams.get("room") || "").trim().toLowerCase();
const roomValid = ROOM_ID_PATTERN.test(roomId);

const els = {
  teamApp: document.getElementById("teamApp"),
  teamNameDisplay: document.getElementById("teamNameDisplay"),
  renameTeamBtn: document.getElementById("renameTeamBtn"),
  connectionDot: document.getElementById("connectionDot"),
  connectionText: document.getElementById("connectionText"),
  errorBanner: document.getElementById("errorBanner"),
  buzzerBtn: document.getElementById("buzzerBtn"),
  buzzerLabel: document.getElementById("buzzerLabel"),
  buzzerSub: document.getElementById("buzzerSub"),
  teamFeedback: document.getElementById("teamFeedback"),
  roomLabel: document.getElementById("roomLabel"),
  joinOverlay: document.getElementById("joinOverlay"),
  joinForm: document.getElementById("joinForm"),
  teamNameInput: document.getElementById("teamNameInput"),
};

const state = {
  uid: null,
  ownerVerified: false,
  authReady: false,
  authFailed: false,
  teamName: sanitizeTeamName(window.localStorage.getItem(STORAGE_TEAM_NAME) || ""),
  roomStatus: "IDLE",
  roundStartTime: 0,
  buzzes: null,
  connected: false,
  pendingBuzz: false,
  lastError: "",
};

function showError(message) {
  if (!message) {
    els.errorBanner.classList.add("hidden");
    els.errorBanner.textContent = "";
    return;
  }
  els.errorBanner.textContent = message;
  els.errorBanner.classList.remove("hidden");
}

function setConnectionUi(status, text) {
  els.connectionDot.classList.remove("connected", "connecting");
  if (status === "connected") {
    els.connectionDot.classList.add("connected");
  } else if (status === "connecting") {
    els.connectionDot.classList.add("connecting");
  }
  els.connectionText.textContent = text;
}

function formatTeamError(err) {
  const code = err && err.code ? String(err.code) : "";
  const msg = err && err.message ? String(err.message) : "";
  if (code === "auth/operation-not-allowed") {
    return "Hệ thống chưa bật đăng nhập ẩn danh (Anonymous Auth) trong Firebase Console.";
  }
  if (code === "PERMISSION_DENIED" || msg.includes("PERMISSION_DENIED")) {
    return "Không thể gửi chuông: bạn đã bấm ở câu này hoặc chuông chưa mở.";
  }
  return msg || "Không thể gửi chuông. Vui lòng thử lại khi chuông mở.";
}

function hidePlayerScreen() {
  state.ownerVerified = false;
  document.title = "";
  els.teamApp.classList.add("hidden");
  els.joinOverlay.classList.add("hidden");
}

function revealPlayerScreen() {
  state.ownerVerified = true;
  document.title = "Olympia Buzzer — Đội chơi";
  els.teamApp.classList.remove("hidden");
}

function renderTeamHeader() {
  if (!state.ownerVerified) {
    els.joinOverlay.classList.add("hidden");
    return;
  }
  els.roomLabel.textContent = roomId;
  if (state.teamName) {
    els.teamNameDisplay.textContent = state.teamName;
    els.renameTeamBtn.classList.remove("hidden");
    els.joinOverlay.classList.add("hidden");
  } else {
    els.teamNameDisplay.textContent = "Chưa chọn tên đội";
    els.renameTeamBtn.classList.add("hidden");
    if (!state.authFailed) {
      els.joinOverlay.classList.remove("hidden");
      els.teamNameInput.focus();
    } else {
      els.joinOverlay.classList.add("hidden");
    }
  }
}

function renderBuzzerState() {
  if (!state.ownerVerified) {
    return;
  }
  const sorted = sortBuzzes(state.buzzes, state.roundStartTime);
  const rankIndex = state.uid ? sorted.findIndex((item) => item.key === state.uid) : -1;
  const hasBuzzed = rankIndex !== -1;

  els.buzzerBtn.classList.remove("state-idle", "state-open", "state-locked", "state-buzzed");
  els.teamFeedback.classList.remove("rank-highlight", "error-text");

  if (hasBuzzed) {
    const rank = rankIndex + 1;
    els.buzzerBtn.classList.add("state-buzzed");
    els.buzzerBtn.disabled = true;
    els.buzzerLabel.textContent = `#${rank}`;
    els.buzzerSub.textContent = "Đã ghi nhận chuông";
    els.teamFeedback.textContent = `BẠN XẾP THỨ #${rank}`;
    els.teamFeedback.classList.add("rank-highlight");
    return;
  }

  if (state.pendingBuzz) {
    els.buzzerBtn.classList.add("state-buzzed");
    els.buzzerBtn.disabled = true;
    els.buzzerLabel.textContent = "ĐANG GỬI";
    els.buzzerSub.textContent = "Vui lòng chờ giây lát";
    els.teamFeedback.textContent = "";
    return;
  }

  if (state.authFailed) {
    els.buzzerBtn.classList.add("state-locked");
    els.buzzerBtn.disabled = true;
    els.buzzerLabel.textContent = "LỖI XÁC THỰC";
    els.buzzerSub.textContent = "Không thể kết nối phòng";
    return;
  }

  if (!state.authReady) {
    els.buzzerBtn.classList.add("state-idle");
    els.buzzerBtn.disabled = true;
    els.buzzerLabel.textContent = "ĐANG KẾT NỐI";
    els.buzzerSub.textContent = "Vui lòng chờ giây lát";
    return;
  }

  if (state.roomStatus === "OPEN") {
    els.buzzerBtn.classList.add("state-open");
    els.buzzerBtn.disabled = !state.teamName || !state.connected;
    els.buzzerLabel.textContent = "BẤM CHUÔNG";
    els.buzzerSub.textContent = "Nhấn ngay để giành quyền";
    els.teamFeedback.textContent = state.lastError || "Chuông đã mở!";
    if (state.lastError) {
      els.teamFeedback.classList.add("error-text");
    }
    return;
  }

  if (state.roomStatus === "LOCKED") {
    els.buzzerBtn.classList.add("state-locked");
    els.buzzerBtn.disabled = true;
    els.buzzerLabel.textContent = "ĐÃ KHÓA";
    els.buzzerSub.textContent = "MC đang tạm khóa chuông";
    els.teamFeedback.textContent = state.lastError;
    if (state.lastError) {
      els.teamFeedback.classList.add("error-text");
    }
    return;
  }

  els.buzzerBtn.classList.add("state-idle");
  els.buzzerBtn.disabled = true;
  els.buzzerLabel.textContent = "CHỜ MC";
  els.buzzerSub.textContent = "Chuông đang khóa";
  els.teamFeedback.textContent = state.lastError;
  if (state.lastError) {
    els.teamFeedback.classList.add("error-text");
  }
}

async function handleBuzzClick() {
  unlockAudio();
  if (!state.ownerVerified || !roomValid || !state.authReady || !state.uid) {
    return;
  }
  if (!state.teamName) {
    els.joinOverlay.classList.remove("hidden");
    return;
  }
  if (state.pendingBuzz || state.roomStatus !== "OPEN") {
    return;
  }

  state.pendingBuzz = true;
  state.lastError = "";
  renderBuzzerState();

  try {
    await submitBuzz(roomId, state.teamName);
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(100);
    }
  } catch (err) {
    state.lastError = formatTeamError(err);
    showError(state.lastError);
  } finally {
    state.pendingBuzz = false;
    renderBuzzerState();
  }
}

els.joinForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!state.ownerVerified) {
    return;
  }
  unlockAudio();
  const nextName = sanitizeTeamName(els.teamNameInput.value);
  if (!nextName) {
    return;
  }
  state.teamName = nextName;
  window.localStorage.setItem(STORAGE_TEAM_NAME, nextName);
  renderTeamHeader();
  renderBuzzerState();
});

els.renameTeamBtn.addEventListener("click", () => {
  if (!state.ownerVerified) {
    return;
  }
  els.teamNameInput.value = state.teamName;
  els.joinOverlay.classList.remove("hidden");
  els.teamNameInput.focus();
});

els.buzzerBtn.addEventListener("click", handleBuzzClick);

async function start() {
  hidePlayerScreen();
  if (!roomValid) {
    return;
  }

  let owner = null;
  try {
    owner = await getRoomOwner(roomId);
  } catch (_err) {
    hidePlayerScreen();
    return;
  }

  if (!owner) {
    hidePlayerScreen();
    return;
  }

  revealPlayerScreen();
  setConnectionUi("connecting", "Đang kết nối");
  renderTeamHeader();
  renderBuzzerState();

  try {
    state.uid = await ensureSignedIn();
    state.authReady = true;
  } catch (err) {
    state.authFailed = true;
    setConnectionUi("disconnected", "Lỗi xác thực");
    showError(formatTeamError(err));
    renderTeamHeader();
    renderBuzzerState();
    return;
  }

  try {
    await subscribeConnection((isConnected) => {
      state.connected = isConnected;
      if (isConnected) {
        setConnectionUi("connected", "Đã kết nối");
      } else {
        setConnectionUi("disconnected", "Mất kết nối");
      }
      renderBuzzerState();
    });

    await subscribeRoom(
      roomId,
      (roomData) => {
        if (!roomData || !roomData.owner) {
          hidePlayerScreen();
          return;
        }
        const previousStatus = state.roomStatus;
        state.roomStatus = roomData.status || "IDLE";
        state.roundStartTime = Number(roomData.round_start_time) || 0;
        state.buzzes = roomData.buzzes || null;
        if (state.roomStatus === "IDLE") {
          state.lastError = "";
        }
        if (previousStatus !== "OPEN" && state.roomStatus === "OPEN") {
          playOpenCue();
        }
        showError("");
        renderBuzzerState();
      },
      (err) => {
        showError(formatTeamError(err));
      }
    );
  } catch (err) {
    setConnectionUi("disconnected", "Mất kết nối");
    showError(formatTeamError(err));
  }
}

start();
