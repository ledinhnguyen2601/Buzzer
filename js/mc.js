import { parseQueryParams, sortBuzzes, formatSeconds, formatDelta } from "./core.js";
import { unlockAudio, setMuted, isMuted, playOpenCue, playBuzzCue, playTestCue } from "./audio.js";
import {
  subscribeConnection,
  subscribeRoom,
  openRound,
  lockRound,
  resetRoom,
} from "./firebase-client.js";

const MC_PIN = "1234";
const SESSION_PIN_KEY = "olympia_mc_unlocked";

const initialParams = parseQueryParams(window.location.search);

const state = {
  roomId: initialParams.room,
  roomStatus: "IDLE",
  roundStartTime: 0,
  buzzes: null,
  lastFirstKey: null,
  unsubRoom: null,
  connected: false,
  busy: false,
};

const els = {
  pinOverlay: document.getElementById("pinOverlay"),
  pinForm: document.getElementById("pinForm"),
  pinInput: document.getElementById("pinInput"),
  pinError: document.getElementById("pinError"),
  mcApp: document.getElementById("mcApp"),
  currentRoomLabel: document.getElementById("currentRoomLabel"),
  roomStateChip: document.getElementById("roomStateChip"),
  connectionDot: document.getElementById("connectionDot"),
  connectionText: document.getElementById("connectionText"),
  errorBanner: document.getElementById("errorBanner"),
  openBtn: document.getElementById("openBtn"),
  lockBtn: document.getElementById("lockBtn"),
  resetBtn: document.getElementById("resetBtn"),
  newRoundBtn: document.getElementById("newRoundBtn"),
  testAudioBtn: document.getElementById("testAudioBtn"),
  muteBtn: document.getElementById("muteBtn"),
  mcToast: document.getElementById("mcToast"),
  queueList: document.getElementById("queueList"),
  queueEmpty: document.getElementById("queueEmpty"),
  roomInput: document.getElementById("roomInput"),
  switchRoomBtn: document.getElementById("switchRoomBtn"),
  showQrBtn: document.getElementById("showQrBtn"),
  copyLinkBtn: document.getElementById("copyLinkBtn"),
  overlayDefaultLink: document.getElementById("overlayDefaultLink"),
  overlayGreenLink: document.getElementById("overlayGreenLink"),
  overlayMiniLink: document.getElementById("overlayMiniLink"),
  qrModal: document.getElementById("qrModal"),
  qrContainer: document.getElementById("qrContainer"),
  qrUrlText: document.getElementById("qrUrlText"),
  closeQrBtn: document.getElementById("closeQrBtn"),
};

// --- Minimal pure-JS ISO/IEC 18004 QR Code SVG generator (Byte mode, ECC L, V1-V10) ---
const QR_EXP = new Uint8Array(512);
const QR_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    QR_EXP[i] = x;
    QR_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i += 1) {
    QR_EXP[i] = QR_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return QR_EXP[QR_LOG[a] + QR_LOG[b]];
}

function polyMul(p, q) {
  const res = new Uint8Array(p.length + q.length - 1);
  for (let i = 0; i < p.length; i += 1) {
    for (let j = 0; j < q.length; j += 1) {
      res[i + j] ^= gfMul(p[i], q[j]);
    }
  }
  return res;
}

function rsGenerator(degree) {
  let g = new Uint8Array([1]);
  for (let i = 0; i < degree; i += 1) {
    g = polyMul(g, new Uint8Array([1, QR_EXP[i]]));
  }
  return g;
}

function rsRemainder(data, ecCount) {
  const gen = rsGenerator(ecCount);
  const buf = new Uint8Array(data.length + ecCount);
  buf.set(data, 0);
  for (let i = 0; i < data.length; i += 1) {
    const coef = buf[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        buf[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return buf.slice(data.length);
}

// ISO/IEC 18004 ECC-L specs for Versions 1..10: [dataCodewords, ecPerBlock, blocks]
const QR_SPECS_L = [
  null,
  [19, 7, [19]],
  [34, 10, [34]],
  [55, 15, [55]],
  [80, 20, [80]],
  [108, 26, [108]],
  [136, 18, [68, 68]],
  [156, 20, [78, 78]],
  [194, 24, [97, 97]],
  [232, 30, [116, 116]],
  [274, 18, [68, 68, 69, 69]],
];

const QR_ALIGN = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];

function bchEncode(value, bits, genPoly, totalBits) {
  let rem = value << (totalBits - bits);
  const topBit = 1 << (totalBits - bits);
  for (let i = bits - 1; i >= 0; i -= 1) {
    if (rem & (topBit << i)) {
      rem ^= genPoly << i;
    }
  }
  return (value << (totalBits - bits)) | rem;
}

function buildQrMatrix(text) {
  const utf8 = new TextEncoder().encode(text);
  let version = 1;
  while (version <= 10) {
    const lenBits = version <= 9 ? 8 : 16;
    const capacityBits = QR_SPECS_L[version][0] * 8;
    const neededBits = 4 + lenBits + utf8.length * 8;
    if (neededBits <= capacityBits) {
      break;
    }
    version += 1;
  }
  if (version > 10) {
    throw new Error("URL quá dài để tạo mã QR.");
  }

  const [dataTotal, ecPerBlock, blockSizes] = QR_SPECS_L[version];
  const bits = [];
  const pushBits = (val, count) => {
    for (let i = count - 1; i >= 0; i -= 1) {
      bits.push((val >> i) & 1);
    }
  };
  pushBits(0b0100, 4);
  pushBits(utf8.length, version <= 9 ? 8 : 16);
  for (const byte of utf8) {
    pushBits(byte, 8);
  }
  const maxBits = dataTotal * 8;
  const term = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < term; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j += 1) {
      b = (b << 1) | bits[i + j];
    }
    dataBytes.push(b);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataBytes.length < dataTotal) {
    dataBytes.push(padBytes[padIdx % 2]);
    padIdx += 1;
  }

  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (const size of blockSizes) {
    const slice = new Uint8Array(dataBytes.slice(offset, offset + size));
    offset += size;
    dataBlocks.push(slice);
    ecBlocks.push(rsRemainder(slice, ecPerBlock));
  }

  const codewords = [];
  const maxBlockLen = Math.max(...blockSizes);
  for (let i = 0; i < maxBlockLen; i += 1) {
    for (const blk of dataBlocks) {
      if (i < blk.length) codewords.push(blk[i]);
    }
  }
  for (let i = 0; i < ecPerBlock; i += 1) {
    for (const ec of ecBlocks) {
      codewords.push(ec[i]);
    }
  }

  const size = 17 + version * 4;
  const grid = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));

  const setModule = (r, c, val, isFunc = true) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    grid[r][c] = val ? 1 : 0;
    if (isFunc) reserved[r][c] = 1;
  };

  const placeFinder = (tr, tc) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const dark = inBox && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        setModule(tr + r, tc + c, dark, true);
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  const centers = QR_ALIGN[version];
  for (const ar of centers) {
    for (const ac of centers) {
      if ((ar === 6 && ac === 6) || (ar === 6 && ac === size - 7) || (ar === size - 7 && ac === 6)) {
        continue;
      }
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setModule(ar + dr, ac + dc, dark, true);
        }
      }
    }
  }

  for (let i = 8; i < size - 8; i += 1) {
    setModule(6, i, i % 2 === 0, true);
    setModule(i, 6, i % 2 === 0, true);
  }
  setModule(size - 8, 8, true, true);

  // Reserve format info cells
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      reserved[8][i] = 1;
      reserved[i][8] = 1;
    }
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][size - 1 - i] = 1;
    reserved[size - 1 - i][8] = 1;
  }

  if (version >= 7) {
    const vInfo = bchEncode(version, 6, 0x1f25, 18);
    for (let i = 0; i < 18; i += 1) {
      const bit = (vInfo >> i) & 1;
      const r = Math.floor(i / 3);
      const c = size - 11 + (i % 3);
      setModule(r, c, bit, true);
      setModule(c, r, bit, true);
    }
  }

  // Place data bits (mask 0 initially)
  const bitStream = [];
  for (const cw of codewords) {
    for (let b = 7; b >= 0; b -= 1) {
      bitStream.push((cw >> b) & 1);
    }
  }
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let step = 0; step < size; step += 1) {
      const r = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc += 1) {
        const c = col - dc;
        if (!reserved[r][c]) {
          grid[r][c] = bitIdx < bitStream.length ? bitStream[bitIdx] : 0;
          bitIdx += 1;
        }
      }
    }
    upward = !upward;
  }

  const maskFn = (maskId, r, c) => {
    switch (maskId) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    }
  };

  const applyFormat = (mat, maskId) => {
    const raw = (0b01 << 3) | maskId;
    const fmt = bchEncode(raw, 5, 0x537, 15) ^ 0x5412;
    for (let i = 0; i <= 5; i += 1) mat[8][i] = (fmt >> (14 - i)) & 1;
    mat[8][7] = (fmt >> 8) & 1;
    mat[8][8] = (fmt >> 7) & 1;
    mat[7][8] = (fmt >> 6) & 1;
    for (let i = 0; i <= 5; i += 1) mat[5 - i][8] = (fmt >> i) & 1;
    for (let i = 0; i < 8; i += 1) mat[8][size - 1 - i] = (fmt >> i) & 1;
    for (let i = 0; i < 7; i += 1) mat[size - 7 + i][8] = (fmt >> (14 - i)) & 1;
  };

  let bestScore = Infinity;
  let bestMatrix = null;
  for (let m = 0; m < 8; m += 1) {
    const candidate = grid.map((row) => new Int8Array(row));
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (!reserved[r][c] && maskFn(m, r, c)) {
          candidate[r][c] ^= 1;
        }
      }
    }
    applyFormat(candidate, m);
    let score = 0;
    for (let r = 0; r < size; r += 1) {
      let run = 1;
      for (let c = 1; c < size; c += 1) {
        if (candidate[r][c] === candidate[r][c - 1]) {
          run += 1;
        } else {
          if (run >= 5) score += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let c = 0; c < size; c += 1) {
      let run = 1;
      for (let r = 1; r < size; r += 1) {
        if (candidate[r][c] === candidate[r - 1][c]) {
          run += 1;
        } else {
          if (run >= 5) score += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let r = 0; r < size - 1; r += 1) {
      for (let c = 0; c < size - 1; c += 1) {
        const v = candidate[r][c];
        if (v === candidate[r][c + 1] && v === candidate[r + 1][c] && v === candidate[r + 1][c + 1]) {
          score += 3;
        }
      }
    }
    if (score < bestScore) {
      bestScore = score;
      bestMatrix = candidate;
    }
  }
  return bestMatrix;
}

function renderQrSvg(url) {
  const matrix = buildQrMatrix(url);
  const quiet = 4;
  const dim = matrix.length + quiet * 2;
  let path = "";
  for (let r = 0; r < matrix.length; r += 1) {
    for (let c = 0; c < matrix.length; c += 1) {
      if (matrix[r][c] === 1) {
        path += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges" role="img" aria-label="Mã QR vào phòng"><rect width="${dim}" height="${dim}" fill="#FFFFFF"/><path d="${path}" fill="#000000"/></svg>`;
}

// --- UI helpers ---
function showError(message) {
  if (!message) {
    els.errorBanner.classList.add("hidden");
    els.errorBanner.textContent = "";
    return;
  }
  els.errorBanner.textContent = message;
  els.errorBanner.classList.remove("hidden");
}

function showToast(message) {
  els.mcToast.textContent = message;
}

function buildAppUrl(page, queryObj = {}) {
  const base = new URL(page, window.location.href);
  Object.entries(queryObj).forEach(([key, value]) => {
    base.searchParams.set(key, value);
  });
  return base.toString();
}

function updateLinks() {
  els.currentRoomLabel.textContent = state.roomId;
  els.roomInput.value = state.roomId;

  const defaultUrl = buildAppUrl("overlay.html", { room: state.roomId });
  const greenUrl = buildAppUrl("overlay.html", { room: state.roomId, bg: "green" });
  const miniUrl = buildAppUrl("overlay.html", { room: state.roomId, mode: "mini" });

  els.overlayDefaultLink.href = defaultUrl;
  els.overlayDefaultLink.textContent = defaultUrl;
  els.overlayGreenLink.href = greenUrl;
  els.overlayGreenLink.textContent = greenUrl;
  els.overlayMiniLink.href = miniUrl;
  els.overlayMiniLink.textContent = miniUrl;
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

function renderRoomState() {
  els.roomStateChip.textContent = state.roomStatus;
  els.roomStateChip.classList.remove("open", "locked");
  if (state.roomStatus === "OPEN") {
    els.roomStateChip.classList.add("open");
  } else if (state.roomStatus === "LOCKED") {
    els.roomStateChip.classList.add("locked");
  }

  const sorted = sortBuzzes(state.buzzes, state.roundStartTime);
  els.queueList.textContent = "";

  if (sorted.length === 0) {
    els.queueEmpty.classList.remove("hidden");
    return;
  }

  els.queueEmpty.classList.add("hidden");
  const firstElapsed = sorted[0].elapsedMs;

  sorted.forEach((item, index) => {
    const li = document.createElement("li");
    li.className = index === 0 ? "mc-queue-item rank-first" : "mc-queue-item";

    const rankEl = document.createElement("span");
    rankEl.className = "mc-queue-rank tabular-nums";
    rankEl.textContent = `#${index + 1}`;

    const nameEl = document.createElement("span");
    nameEl.className = "mc-queue-name";
    nameEl.textContent = item.name || item.key;

    const timeEl = document.createElement("span");
    timeEl.className = "mc-queue-time tabular-nums";
    timeEl.textContent = index === 0
      ? formatSeconds(item.elapsedMs)
      : formatDelta(item.elapsedMs - firstElapsed);

    li.append(rankEl, nameEl, timeEl);
    els.queueList.appendChild(li);
  });
}

async function runAction(actionFn, toastText) {
  unlockAudio();
  if (state.busy) {
    return;
  }
  state.busy = true;
  try {
    await actionFn();
    showError("");
    showToast(toastText);
  } catch (err) {
    showError(err && err.message ? err.message : "Thao tác thất bại.");
  } finally {
    state.busy = false;
  }
}

async function attachRoomListener(targetRoomId) {
  if (typeof state.unsubRoom === "function") {
    state.unsubRoom();
    state.unsubRoom = null;
  }
  state.roomId = targetRoomId;
  state.lastFirstKey = null;
  updateLinks();

  try {
    state.unsubRoom = await subscribeRoom(
      state.roomId,
      (roomData) => {
        const prevStatus = state.roomStatus;
        state.roomStatus = roomData.status || "IDLE";
        state.roundStartTime = Number(roomData.round_start_time) || 0;
        state.buzzes = roomData.buzzes || null;

        const sorted = sortBuzzes(state.buzzes, state.roundStartTime);
        const firstKey = sorted.length > 0 ? sorted[0].key : null;

        if (prevStatus !== "OPEN" && state.roomStatus === "OPEN") {
          playOpenCue();
        }
        if (firstKey && firstKey !== state.lastFirstKey && state.lastFirstKey === null) {
          playBuzzCue();
        }
        state.lastFirstKey = firstKey;

        showError("");
        renderRoomState();
      },
      (err) => {
        showError(err && err.message ? err.message : "Lỗi đồng bộ dữ liệu phòng.");
      }
    );
  } catch (err) {
    setConnectionUi("disconnected", "Mất kết nối");
    showError(err && err.message ? err.message : "Không thể kết nối Firebase.");
  }
}

function unlockMcPanel() {
  els.pinOverlay.classList.add("hidden");
  els.mcApp.classList.remove("hidden");
  startDashboard();
}

let dashboardStarted = false;
async function startDashboard() {
  if (dashboardStarted) {
    return;
  }
  dashboardStarted = true;
  updateLinks();
  renderRoomState();

  try {
    await subscribeConnection((isConnected) => {
      state.connected = isConnected;
      setConnectionUi(
        isConnected ? "connected" : "disconnected",
        isConnected ? "Đã kết nối" : "Mất kết nối"
      );
    });
  } catch (err) {
    setConnectionUi("disconnected", "Mất kết nối");
    showError(err && err.message ? err.message : "Không thể kết nối Firebase.");
  }

  await attachRoomListener(state.roomId);
}

els.pinForm.addEventListener("submit", (event) => {
  event.preventDefault();
  unlockAudio();
  if (els.pinInput.value.trim() === MC_PIN) {
    window.sessionStorage.setItem(SESSION_PIN_KEY, "1");
    els.pinError.classList.add("hidden");
    unlockMcPanel();
  } else {
    els.pinError.textContent = "Mã PIN không đúng.";
    els.pinError.classList.remove("hidden");
  }
});

els.openBtn.addEventListener("click", () => {
  runAction(() => openRound(state.roomId), "Đã mở chuông.");
});

els.lockBtn.addEventListener("click", () => {
  runAction(() => lockRound(state.roomId), "Đã khóa tạm chuông.");
});

els.resetBtn.addEventListener("click", () => {
  runAction(() => resetRoom(state.roomId), "Đã reset phòng.");
});

els.newRoundBtn.addEventListener("click", () => {
  runAction(() => resetRoom(state.roomId), "Đã chuyển sang câu mới.");
});

els.testAudioBtn.addEventListener("click", () => {
  const ok = playTestCue();
  showToast(ok ? "Đang phát âm thanh thử." : "Trình duyệt không hỗ trợ Web Audio.");
});

els.muteBtn.addEventListener("click", () => {
  unlockAudio();
  const nextMuted = !isMuted();
  setMuted(nextMuted);
  els.muteBtn.textContent = nextMuted ? "Tắt tiếng: Có" : "Tắt tiếng: Không";
});

els.switchRoomBtn.addEventListener("click", () => {
  const nextRoom = els.roomInput.value.trim();
  if (!nextRoom) {
    showError("Vui lòng nhập mã phòng hợp lệ.");
    return;
  }
  const url = new URL(window.location.href);
  url.searchParams.set("room", nextRoom);
  window.history.replaceState({}, "", url.toString());
  attachRoomListener(nextRoom);
  showToast(`Đã chuyển sang phòng ${nextRoom}.`);
});

els.showQrBtn.addEventListener("click", () => {
  const playerUrl = buildAppUrl("index.html", { room: state.roomId });
  try {
    els.qrContainer.innerHTML = renderQrSvg(playerUrl);
    els.qrUrlText.textContent = playerUrl;
    els.qrModal.classList.remove("hidden");
  } catch (err) {
    showError(err && err.message ? err.message : "Không thể tạo mã QR.");
  }
});

els.closeQrBtn.addEventListener("click", () => {
  els.qrModal.classList.add("hidden");
});

els.qrModal.addEventListener("click", (event) => {
  if (event.target === els.qrModal) {
    els.qrModal.classList.add("hidden");
  }
});

els.copyLinkBtn.addEventListener("click", async () => {
  const playerUrl = buildAppUrl("index.html", { room: state.roomId });
  try {
    await navigator.clipboard.writeText(playerUrl);
    showToast("Đã sao chép link đội chơi.");
  } catch (_err) {
    showToast(playerUrl);
  }
});

if (window.sessionStorage.getItem(SESSION_PIN_KEY) === "1") {
  unlockMcPanel();
}
