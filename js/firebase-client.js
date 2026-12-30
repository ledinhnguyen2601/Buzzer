// Firebase Realtime Database + Anonymous Auth v10 modular client (pinned to 10.14.1).

import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getDatabase,
  ref,
  get,
  set,
  onValue,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

let appInstance = null;
let authInstance = null;
let dbInstance = null;
let initPromise = null;
let authPromise = null;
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
  if (dbInstance && authInstance) {
    return { app: appInstance, auth: authInstance, db: dbInstance };
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    let configModule;
    try {
      configModule = await import("../firebase-config.local.js");
    } catch (_err) {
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
    authInstance = getAuth(appInstance);
    dbInstance = getDatabase(appInstance);
    return { app: appInstance, auth: authInstance, db: dbInstance };
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}

export async function ensureSignedIn() {
  const { auth } = await initFirebase();
  if (auth.currentUser && auth.currentUser.uid) {
    return auth.currentUser.uid;
  }
  if (authPromise) {
    return authPromise;
  }

  authPromise = new Promise((resolve, reject) => {
    let settled = false;
    let unsubscribe = () => {};

    const finish = (err, uid) => {
      if (settled) {
        return;
      }
      settled = true;
      unsubscribe();
      if (err) {
        reject(err);
      } else {
        resolve(uid);
      }
    };

    unsubscribe = onAuthStateChanged(
      auth,
      async (user) => {
        if (user && user.uid) {
          finish(null, user.uid);
          return;
        }
        try {
          const cred = await signInAnonymously(auth);
          finish(null, cred.user.uid);
        } catch (err) {
          finish(err);
        }
      },
      (err) => {
        finish(err);
      }
    );
  }).finally(() => {
    authPromise = null;
  });

  return authPromise;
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
      onData(value || { owner: null, status: "IDLE", round_start_time: 0, buzzes: null });
    },
    (err) => {
      if (typeof onError === "function") {
        onError(err);
      }
    }
  );
  return trackUnsubscribe(unsub);
}

export async function getRoomOwner(roomId) {
  const { db } = await initFirebase();
  const snap = await get(ref(db, `rooms/${roomId}/owner`));
  return snap.exists() ? String(snap.val()) : null;
}

export async function claimRoomOwner(roomId) {
  const uid = await ensureSignedIn();
  const { db } = await initFirebase();
  const ownerRef = ref(db, `rooms/${roomId}/owner`);
  const snap = await get(ownerRef);
  if (snap.exists()) {
    const existingOwner = String(snap.val());
    return { roomId, owner: existingOwner, isOwner: existingOwner === uid };
  }
  await set(ownerRef, uid);
  return { roomId, owner: uid, isOwner: true };
}

export async function openRound(roomId) {
  await ensureSignedIn();
  const { db } = await initFirebase();
  await set(ref(db, `rooms/${roomId}/round_start_time`), serverTimestamp());
  await set(ref(db, `rooms/${roomId}/status`), "OPEN");
}

export async function lockRound(roomId) {
  await ensureSignedIn();
  const { db } = await initFirebase();
  await set(ref(db, `rooms/${roomId}/status`), "LOCKED");
}

export async function resetRoom(roomId) {
  await ensureSignedIn();
  const { db } = await initFirebase();
  // Required order for Rules: set status = IDLE BEFORE deleting buzzes.
  await set(ref(db, `rooms/${roomId}/status`), "IDLE");
  await set(ref(db, `rooms/${roomId}/buzzes`), null);
}

export async function submitBuzz(roomId, name) {
  const uid = await ensureSignedIn();
  const { db } = await initFirebase();
  const buzzRef = ref(db, `rooms/${roomId}/buzzes/${uid}`);
  await set(buzzRef, {
    name,
    timestamp: serverTimestamp(),
  });
  return uid;
}
