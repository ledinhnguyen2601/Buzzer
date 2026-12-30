// Pure ranking, formatting, and parsing helpers (no DOM, no Firebase).

export const MAX_TEAM_NAME_LENGTH = 24;
export const DEFAULT_MAX_OVERLAY_ROWS = 5;

function clampMs(ms) {
  const numeric = Number(ms);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return 0;
  }
  return numeric;
}

export function sortBuzzes(buzzesObj, roundStartTime = 0) {
  if (!buzzesObj || typeof buzzesObj !== "object") {
    return [];
  }

  const startMs = Number.isFinite(Number(roundStartTime)) ? Number(roundStartTime) : 0;
  const entries = Object.entries(buzzesObj);
  if (entries.length === 0) {
    return [];
  }

  const list = [];
  for (const [key, value] of entries) {
    if (!value || typeof value !== "object") {
      continue;
    }
    const timestamp = Number(value.timestamp);
    if (!Number.isFinite(timestamp)) {
      continue;
    }
    const rawElapsed = timestamp - startMs;
    const elapsedMs = rawElapsed < 0 ? 0 : rawElapsed;
    list.push({
      key,
      name: sanitizeTeamName(value.name),
      timestamp,
      elapsedMs,
    });
  }

  list.sort((a, b) => {
    if (a.timestamp !== b.timestamp) {
      return a.timestamp - b.timestamp;
    }
    if (a.key < b.key) {
      return -1;
    }
    if (a.key > b.key) {
      return 1;
    }
    return 0;
  });

  return list;
}

export function formatSeconds(ms) {
  const safeMs = clampMs(ms);
  return `${(safeMs / 1000).toFixed(3)}s`;
}

export function formatDelta(ms) {
  const safeMs = clampMs(ms);
  return `+${(safeMs / 1000).toFixed(3)}s`;
}

export function sanitizeTeamName(name) {
  if (typeof name !== "string") {
    return "";
  }
  const trimmed = name.trim();
  if (trimmed.length <= MAX_TEAM_NAME_LENGTH) {
    return trimmed;
  }
  return trimmed.slice(0, MAX_TEAM_NAME_LENGTH).trim();
}

export function parseQueryParams(searchString = "") {
  const normalized = typeof searchString === "string"
    ? (searchString.startsWith("?") ? searchString.slice(1) : searchString)
    : "";
  const params = new URLSearchParams(normalized);

  const rawRoom = (params.get("room") || "").trim();
  const rawBg = (params.get("bg") || "").trim().toLowerCase();
  const rawMode = (params.get("mode") || "").trim().toLowerCase();
  const rawMute = (params.get("mute") || "").trim().toLowerCase();
  const rawMax = Number.parseInt(params.get("max") || "", 10);

  const max = Number.isInteger(rawMax) && rawMax > 0
    ? Math.min(rawMax, 20)
    : DEFAULT_MAX_OVERLAY_ROWS;

  return {
    room: rawRoom || "default",
    bg: rawBg,
    mode: rawMode,
    mute: rawMute === "1" || rawMute === "true",
    max,
  };
}
