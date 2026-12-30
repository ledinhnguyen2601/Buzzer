// Firebase Realtime Database v10 modular client (CDN pinned to 10.14.1).

import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getDatabase,
  ref,
  set,
  onValue,
  runTransaction,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

let appInstance = null;
let dbInstance = null;
let initPromise = null;
const activeUnsubscribes = new Set();

function registerCleanupHook() {
  if (typeof window === "undefined") {
    return;
  }
  window.addEventListener("beforeunload", () => {
    cleanupListeners();
  });
}

registerCleanupHook();

export function trackUnsubscribe(unsubFn) {
  if (typeof unsubFn !== "function") {
    return () => {};
  }
  activeUnsubscribes.add(unsubFn);
  return () => {
    activeUnsubscribes.delete(unsubFn);
    unsubFn();
  };
}

export function cleanupListeners() {
  for (const unsub of activeUnsubscribes) {
    try {
      unsub();
    } catch (_err) {
      // Ignore listener teardown errors on page unload.
    }
  }
  activeUnsubscribes.clear();
}

export async function initFirebase() {
  if (dbInstance) {
    return { app: appInstance, db: dbInstance };
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    let configModule;
    try {
      configModule = await import("../firebase-config.local.js");
    } catch (err) {
      throw new Error(
        "Chưa tìm thấy file firebase-config.local.js. Hãy sao chép từ firebase-config.example.js và điền cấu hình Firebase."
      );
    }

    const config = configModule && configModule.firebaseConfig;
    if (!config || !config.databaseURL || String(config.databaseURL).includes("REPLACE_WITH_")) {
      throw new Error(
        "Cấu hình firebase-config.local.js chưa hợp lệ. Hãy điền đúng databaseURL và các khóa từ Firebase Console."
      );
    }

    const existing = getApps();
    appInstance = existing.length > 0 ? existing[0] : initializeApp(config);
    dbInstance = getDatabase(appInstance);
    return { app: appInstance, db: dbInstance };
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}

export async function subscribeConnection(onStatus) {
  const { db } = await initFirebase();
  const connectedRef = ref(db, ".info/connected");
  const unsub = onValue(connectedRef, (snapshot) => {
    onStatus(Boolean(snapshot.val()));
  });
  return trackUnsubscribe(unsub);
}

export async function subscribeRoom(roomId, onData, onError) {
  const { db } = await initFirebase();
  const roomRef = ref(db, `rooms/${roomId}`);
  const unsub = onValue(
    roomRef,
    (snapshot) => {
      const value = snapshot.val();
      onData(value || { status: "IDLE", round_start_time: 0, buzzes: null });
    },
    (err) => {
      if (typeof onError === "function") {
        onError(err);
      }
    }
  );
  return trackUnsubscribe(unsub);
}

export async function openRound(roomId) {
  const { db } = await initFirebase();
  await set(ref(db, `rooms/${roomId}/round_start_time`), serverTimestamp());
  await set(ref(db, `rooms/${roomId}/status`), "OPEN");
}

export async function lockRound(roomId) {
  const { db } = await initFirebase();
  await set(ref(db, `rooms/${roomId}/status`), "LOCKED");
}

export async function resetRoom(roomId) {
  const { db } = await initFirebase();
  // Required order for Rules: set status = IDLE BEFORE deleting buzzes.
  await set(ref(db, `rooms/${roomId}/status`), "IDLE");
  await set(ref(db, `rooms/${roomId}/buzzes`), null);
}

export async function submitBuzz(roomId, teamId, name) {
  const { db } = await initFirebase();
  const buzzRef = ref(db, `rooms/${roomId}/buzzes/${teamId}`);
  const result = await runTransaction(buzzRef, (currentValue) => {
    if (currentValue !== null) {
      return undefined;
    }
    return {
      name,
      timestamp: serverTimestamp(),
    };
  });
  return result.committed;
}
