import { parseQueryParams, sortBuzzes, formatSeconds, formatDelta } from "./core.js";
import { unlockAudio, setMuted, playOpenCue, playBuzzCue } from "./audio.js";
import { subscribeRoom } from "./firebase-client.js";

const params = parseQueryParams(window.location.search);

if (params.bg === "green") {
  document.body.classList.add("bg-green");
}
if (params.mode === "mini") {
  document.body.classList.add("mode-mini");
}
if (params.mute) {
  setMuted(true);
}

const panel = document.getElementById("overlayPanel");
const errorBanner = document.getElementById("overlayError");

let previousStatus = "IDLE";
let previousFirstKey = null;

const unlockOnFirstGesture = () => {
  unlockAudio();
};
window.addEventListener("pointerdown", unlockOnFirstGesture, { once: true, passive: true });
window.addEventListener("keydown", unlockOnFirstGesture, { once: true, passive: true });

function showError(message) {
  if (!message) {
    errorBanner.classList.add("hidden");
    errorBanner.textContent = "";
    return;
  }
  errorBanner.textContent = message;
  errorBanner.classList.remove("hidden");
}

function renderOverlay(roomData) {
  const status = roomData.status || "IDLE";
  const roundStartTime = Number(roomData.round_start_time) || 0;
  const sorted = sortBuzzes(roomData.buzzes, roundStartTime);
  const firstKey = sorted.length > 0 ? sorted[0].key : null;

  if (previousStatus !== "OPEN" && status === "OPEN") {
    playOpenCue();
  }
  if (firstKey && previousFirstKey === null && status !== "IDLE") {
    playBuzzCue();
  }
  previousStatus = status;
  previousFirstKey = status === "IDLE" ? null : firstKey;

  if (status === "IDLE" || sorted.length === 0) {
    panel.classList.remove("visible");
    panel.textContent = "";
    return;
  }

  const visibleItems = sorted.slice(0, params.max);
  const firstElapsed = visibleItems[0].elapsedMs;

  panel.textContent = "";
  visibleItems.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = index === 0 ? "overlay-row first" : "overlay-row";

    const rankEl = document.createElement("span");
    rankEl.className = "overlay-rank tabular-nums";
    rankEl.textContent = `#${index + 1}`;

    const nameEl = document.createElement("span");
    nameEl.className = "overlay-name";
    nameEl.textContent = item.name || item.key;

    const timeEl = document.createElement("span");
    timeEl.className = "overlay-time tabular-nums";
    timeEl.textContent = index === 0
      ? formatSeconds(item.elapsedMs)
      : formatDelta(item.elapsedMs - firstElapsed);

    row.append(rankEl, nameEl, timeEl);
    panel.appendChild(row);
  });

  panel.classList.add("visible");
}

async function start() {
  try {
    await subscribeRoom(
      params.room,
      (roomData) => {
        showError("");
        renderOverlay(roomData);
      },
      (err) => {
        showError(err && err.message ? err.message : "Lỗi đồng bộ dữ liệu Overlay.");
      }
    );
  } catch (err) {
    showError(err && err.message ? err.message : "Không thể kết nối Firebase.");
  }
}

start();
