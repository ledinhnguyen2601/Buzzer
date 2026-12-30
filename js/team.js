import { parseQueryParams, sanitizeTeamName, sortBuzzes } from "./core.js";
import { unlockAudio, playOpenCue } from "./audio.js";
import { subscribeConnection, subscribeRoom, submitBuzz } from "./firebase-client.js";

const STORAGE_TEAM_ID = "olympia_team_id";
const STORAGE_TEAM_NAME = "olympia_team_name";

const params = parseQueryParams(window.location.search);
const roomId = params.room;

const els = {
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

function getOrCreateTeamId() {
  const existing = window.localStorage.getItem(STORAGE_TEAM_ID);
  if (existing) {
    return existing;
  }
  let created;
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    created = window.crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  } else {
    const bytes = new Uint8Array(8);
    window.crypto.getRandomValues(bytes);
    created = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  window.localStorage.setItem(STORAGE_TEAM_ID, created);
  return created;
}

const state = {
  teamId: getOrCreateTeamId(),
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

function renderTeamHeader() {
  els.roomLabel.textContent = roomId;
  if (state.teamName) {
    els.teamNameDisplay.textContent = state.teamName;
    els.renameTeamBtn.classList.remove("hidden");
    els.joinOverlay.classList.add("hidden");
  } else {
    els.teamNameDisplay.textContent = "Chưa chọn tên đội";
    els.renameTeamBtn.classList.add("hidden");
    els.joinOverlay.classList.remove("hidden");
    els.teamNameInput.focus();
  }
}

function renderBuzzerState() {
  const sorted = sortBuzzes(state.buzzes, state.roundStartTime);
  const rankIndex = sorted.findIndex((item) => item.key === state.teamId);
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
    const committed = await submitBuzz(roomId, state.teamId, state.teamName);
    if (committed) {
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate(100);
      }
    } else {
      state.lastError = "Bạn đã bấm chuông ở câu này rồi.";
    }
  } catch (err) {
    state.lastError = "Không thể gửi chuông. Vui lòng thử lại khi chuông mở.";
    showError(err && err.message ? err.message : state.lastError);
  } finally {
    state.pendingBuzz = false;
    renderBuzzerState();
  }
}

els.joinForm.addEventListener("submit", (event) => {
  event.preventDefault();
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
  els.teamNameInput.value = state.teamName;
  els.joinOverlay.classList.remove("hidden");
  els.teamNameInput.focus();
});

els.buzzerBtn.addEventListener("click", handleBuzzClick);

async function start() {
  renderTeamHeader();
  renderBuzzerState();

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
        showError(err && err.message ? err.message : "Lỗi đồng bộ dữ liệu phòng.");
      }
    );
  } catch (err) {
    setConnectionUi("disconnected", "Mất kết nối");
    showError(err && err.message ? err.message : "Không thể khởi tạo kết nối Firebase.");
  }
}

start();
