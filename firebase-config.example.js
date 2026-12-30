// Sao chép file này thành firebase-config.local.js và điền thông tin từ Firebase Console.
// Không commit firebase-config.local.js lên git (đã được chặn trong .gitignore).

export const firebaseConfig = {
  apiKey: "REPLACE_WITH_API_KEY",
  authDomain: "REPLACE_WITH_PROJECT_ID.firebaseapp.com",
  databaseURL: "https://REPLACE_WITH_PROJECT_ID-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "REPLACE_WITH_PROJECT_ID",
  storageBucket: "REPLACE_WITH_PROJECT_ID.appspot.com",
  messagingSenderId: "REPLACE_WITH_SENDER_ID",
  appId: "REPLACE_WITH_APP_ID",
};
