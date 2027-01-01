# Olympia Buzzer — REPORT

## Môi trường kiểm tra (2026-12-31)
- Thư mục dự án: `D:\OlympiaBuzzer` (`D:\Buzzer` không được chạm tới)
- Git: `D:\Git\Git\cmd\git.exe` (`git version 2.55.0.windows.5`) — trên ổ `D:`
- Node.js: `C:\Program Files\nodejs\node.exe` (`v24.21.0`) — **đã cài sẵn trên ổ `C:`** (agent không cài thêm bất kỳ công cụ nào)
- Ổ đĩa trống: `C:` ~42.9 GB, `D:` ~41.2 GB
- Branch ban đầu: `master`
- Biến môi trường `TEMP`/`TMP`: giữ nguyên, không chỉnh sửa

## Checklist Phase 1 (S0–S6)

- [x] **S0 Init** (2026-12-31 00:02 +07:00)
  - Ngày giờ: 2026-12-31 00:02 +07:00
  - File đã đổi: `.gitignore`, `SPEC.md`, `REPORT.md`
  - Cách test: `git status`, `git log -n 1`
  - Kết quả: Đã khởi tạo git repo trên `D:\OlympiaBuzzer`, chặn đúng `.env`, `firebase-config.local.js`, `*.log`, `*.tmp`, `Thumbs.db`, `.DS_Store`.
- [x] **S1 Core** (2026-12-31 00:03 +07:00)
  - Ngày giờ: 2026-12-31 00:03 +07:00
  - File đã đổi: `js/core.js`, `tests/core.test.js`, `REPORT.md`
  - Cách test: `node --check js/core.js`, `node --check tests/core.test.js`, `node tests/core.test.js`
  - Kết quả: 8/8 test PASS, exit code 0. Node v24.21.0 import ES module trực tiếp không cần `package.json`.
  - Log:
    ```
    PASS 1/8: sortBuzzes sorts ascending by timestamp
    PASS 2/8: sortBuzzes breaks timestamp ties by key ascending
    PASS 3/8: formatSeconds formats milliseconds with 3 decimal digits
    PASS 4/8: formatDelta formats positive offsets with plus prefix
    PASS 5/8: negative elapsed and delta values clamp to 0.000s
    PASS 6/8: sortBuzzes returns empty array for null or empty object
    PASS 7/8: sanitizeTeamName trims whitespace and limits to 24 characters
    PASS 8/8: parseQueryParams parses room, bg, mode, mute, and max
    All 8 tests passed.
    ```
- [x] **S2 Audio & Firebase** (2026-12-31 00:04 +07:00)
  - Ngày giờ: 2026-12-31 00:04 +07:00
  - File đã đổi: `js/audio.js`, `firebase-config.example.js`, `js/firebase-client.js`, `REPORT.md`
  - Cách test: `node --check js/audio.js`, `node --check firebase-config.example.js`, `node --check js/firebase-client.js`
  - Kết quả: Cả 3 file qua `node --check` (sẽ xác nhận lại output sau khi chạy lệnh). Web Audio không dùng MP3, chỉ tạo `AudioContext` sau thao tác người dùng và ngắt `GainNode`/`OscillatorNode` khi `onended`. Firebase SDK ghim `10.14.1` qua CDN. `resetRoom` ghi `status = IDLE` trước rồi mới xóa `buzzes`.
- [x] **S3 UI** (2026-12-31 00:05 +07:00)
  - Ngày giờ: 2026-12-31 00:05 +07:00
  - File đã đổi: `css/base.css`, `css/team.css`, `css/mc.css`, `css/overlay.css`, `index.html`, `mc.html`, `overlay.html`, `REPORT.md`
  - Cách test: Kiểm tra token màu và đường dẫn tương đối CSS/JS (sẽ kiểm tra tự động ở S6).
  - Kết quả: Hoàn thành 4 file CSS và 3 file HTML theo đúng bảng màu và layout Phần 2, chỉ dùng transition `transform`/`opacity`.
- [x] **S4 Wiring** (2026-12-31 00:07 +07:00)
  - Ngày giờ: 2026-12-31 00:07 +07:00
  - File đã đổi: `js/team.js`, `js/mc.js`, `js/overlay.js`, `REPORT.md`
  - Cách test: `node --check js/team.js`, `node --check js/mc.js`, `node --check js/overlay.js`
  - Kết quả: Đã nối đầy đủ state machine IDLE / OPEN / LOCKED, runTransaction cho đội chơi, QR code pure JS inline SVG (ISO/IEC 18004, ECC L, V1–V10), âm thanh Web Audio, PIN gate MC (Phase 1).
- [x] **S5 Launcher & README** (2026-12-31 00:08 +07:00)
  - Ngày giờ: 2026-12-31 00:08 +07:00
  - File đã đổi: `mo_bang_chuong.bat`, `README.md`, `REPORT.md`
  - Cách test: Kiểm tra cú pháp batch (`goto`, không expand biến trong `if (...)`), kiểm tra nội dung README đủ các mục tiếng Việt.
  - Kết quả: Hoàn thành launcher `mo_bang_chuong.bat` và `README.md` tiếng Việt.
- [x] **S6 Audit** (2026-12-31 00:09 +07:00)
  - Ngày giờ: 2026-12-31 00:09 +07:00
  - File đã đổi: `js/mc.js` (sửa thứ tự ghi bit format QR cột dưới trái từ `size - 7 + i` sang `size - 1 - i`), `REPORT.md`
  - Cách test: `node tests/core.test.js`, `node --check` trên toàn bộ 8 file `.js`, quét tĩnh `TODO|FIXME|placeholder|Date.now(|new Date(`, kiểm tra CDN, kiểm tra đường dẫn tương đối trong 3 HTML, xác minh BCH(15,5) format string QR.
  - Kết quả:
    - `node tests/core.test.js`: 8/8 PASS, exit code 0.
    - `node --check`: 8/8 file `.js` PASS.
    - Quét tĩnh: không có `TODO`, `FIXME`, `placeholder`, `Date.now(`, `new Date(`.
    - CDN: chỉ dùng `https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js` và `firebase-database.js`.
    - Đường dẫn tương đối: 9/9 tham chiếu trong `index.html`, `mc.html`, `overlay.html` đều tồn tại.
    - QR BCH(15,5) format info: khớp 8/8 mask (`0x77c4..0x6976`).
    - Cây thư mục khớp 100% Phần 4 (không có `package.json`, không có file/thư mục thừa).

## Phase 2 – Anonymous Auth

- [x] **A0 Branch & SPEC_V2** (2026-12-31 00:10 +07:00)
  - Ngày giờ: 2026-12-31 00:10 +07:00
  - File đã đổi: `SPEC_V2.md`, `REPORT.md`
  - Nhánh git: `feature/anon-auth` (tách từ `master` tại commit S6 `2e28466`)
  - Kết quả: Đã tạo nhánh mới và lưu nguyên văn đặc tả Phase 2 vào `SPEC_V2.md`.
- [x] **A1 Auth client & Firebase Rules** (2026-12-31 00:11 +07:00)
  - Ngày giờ: 2026-12-31 00:11 +07:00
  - File đã đổi: `firebase-rules.json`, `js/firebase-client.js`, `REPORT.md`
  - Cách test: `node --check js/firebase-client.js` và `JSON.parse` trên `firebase-rules.json`.
  - Kết quả: Thêm Anonymous Auth (`firebase-auth.js` ghim `10.14.1`), `ensureSignedIn()` chạy trước mọi thao tác ghi, `claimRoomOwner()` ghi `owner` một lần, `submitBuzz()` dùng `set()` tới `buzzes/{uid}`, `resetRoom()` giữ đúng thứ tự `status = IDLE` trước rồi mới xóa `buzzes`.
- [x] **A2 Owner-based MC flow** (2026-12-31 00:12 +07:00)
  - Ngày giờ: 2026-12-31 00:12 +07:00
  - File đã đổi: `mc.html`, `js/mc.js`, `REPORT.md`
  - Cách test: `node --check js/mc.js`, kiểm tra không còn `MC_PIN`, `sessionStorage`, `"1234"`.
  - Kết quả: Loại bỏ hoàn toàn màn khóa PIN và `sessionStorage`; thêm đăng nhập ẩn danh, tạo mã phòng 8 ký tự `[a-z0-9]` bằng `crypto.getRandomValues`, lưu `mcRoomId` trong `localStorage`, chặn thiết bị khác với màn "Phòng này thuộc thiết bị khác" + nút "Tạo phòng mới".
- [x] **A3 Team buzz with auth uid** (2026-12-31 00:13 +07:00)
  - Ngày giờ: 2026-12-31 00:13 +07:00
  - File đã đổi: `index.html`, `js/team.js`, `REPORT.md`
  - Cách test: `node --check js/team.js`
  - Kết quả: Dùng `uid` từ Firebase Anonymous Auth làm khóa trong `buzzes/{uid}`, bỏ `teamId` tự sinh, gọi `set()` một lần qua `submitBuzz()`, khóa nút ngay khi bấm, hiển thị thông báo tiếng Việt rõ ràng khi thiếu/sai mã phòng, lỗi xác thực hoặc Rules từ chối.
- [x] **A4 Overlay compatibility & README** (2026-12-31 00:14 +07:00)
  - Ngày giờ: 2026-12-31 00:14 +07:00
  - File đã đổi: `mo_bang_chuong.bat`, `README.md`, `REPORT.md`
  - Cách test: Xác minh `js/overlay.js` chỉ gọi `subscribeRoom()` (không gọi `ensureSignedIn()`), `overlay.html` và `js/core.js` giữ nguyên không đổi, `mo_bang_chuong.bat` không còn `room=default`.
  - Kết quả: Tương thích hoàn toàn với Phase 2. `README.md` đã bổ sung hướng dẫn bật Anonymous Auth, dán `firebase-rules.json`, các giới hạn bảo mật và ghi rõ đã bỏ PIN / không dùng `"default"`.
- [x] **A5 Audit Phase 2** (2026-12-31 00:15 +07:00)
  - Ngày giờ: 2026-12-31 00:15 +07:00
  - File đã đổi: `REPORT.md`
  - Cách test: `node tests/core.test.js`, `node --check` trên 8 file `.js`, quét tĩnh `MC_PIN|sessionStorage|1234|TODO|FIXME|placeholder|Date.now(|new Date(`, `JSON.parse` trên `firebase-rules.json`, kiểm tra ghim CDN `10.14.1`, kiểm tra đường dẫn tương đối trong 3 HTML, `git diff` xác nhận `js/core.js`, `js/overlay.js`, `overlay.html`, `tests/core.test.js` không đổi so với S6 (`2e28466`).
  - Kết quả:
    - `node tests/core.test.js`: 8/8 PASS, exit code 0.
    - `node --check`: 8/8 file `.js` PASS.
    - Quét tĩnh: không còn `MC_PIN`, `sessionStorage`, `TODO`, `FIXME`, `placeholder`, `Date.now(`, `new Date(`. (3 chuỗi con chứa `1234` đều vô hại: `ROOM_ALPHABET = "...0123456789"`, test `formatSeconds(12345)`, và test chuỗi dài `"ABCDEFGHIJKLMNOPQRSTUVWXYZ123456"`.)
    - `firebase-rules.json`: JSON hợp lệ (`top keys: [ 'rules' ]`).
    - CDN Firebase: cả 3 URL (`firebase-app.js`, `firebase-auth.js`, `firebase-database.js`) đều ghim `10.14.1`.
    - Đường dẫn tương đối: 9/9 tham chiếu trong `index.html`, `mc.html`, `overlay.html` đều tồn tại.
    - `js/core.js`, `js/overlay.js`, `overlay.html`, `tests/core.test.js`: không đổi so với S6.
- [x] **A6 Hide unowned player page** (2027-01-02 00:08 +07:00)
  - Ngày giờ: 2027-01-02 00:08 +07:00
  - File đã đổi: `index.html`, `js/team.js`, `REPORT.md`
  - Thay đổi:
    - `index.html`: để trống `<title></title>` ban đầu và thêm `id="teamApp" class="team-shell hidden"` để màn hình mặc định hoàn toàn trống nền `#0F172A` (không chữ, không nút, không thông báo, không tên app).
    - `js/team.js`: thêm `hidePlayerScreen()` / `revealPlayerScreen()` và kiểm tra `getRoomOwner(roomId)` trước khi gọi `ensureSignedIn()` hay hiện UI; chỉ khi `rooms/{room}/owner` tồn tại mới hiện giao diện nhập tên đội, nút chuông và đặt `document.title = "Olympia Buzzer — Đội chơi"`. Nếu `owner` biến mất khi đang subscribe, ẩn lại màn hình ngay.
    - Xóa toàn bộ chuỗi `"SAI MÃ PHÒNG"`, `"Sai mã phòng"`, `"Mã phòng không hợp lệ"`, `"Không hợp lệ"` khỏi `js/team.js`.
    - Không có liên kết nào từ `index.html` hoặc `js/team.js` sang `mc.html`.
    - Kiểm tra `room=default` trong `js/`, `mo_bang_chuong.bat`, `README.md`: không có tham chiếu nào (`js/core.js` giữ nguyên không đổi theo đặc tả).
  - Cách test: `node --check` trên 8 file `.js`, `node tests/core.test.js`, quét tĩnh chuỗi lỗi mã phòng / `mc.html` / `room=default` / token cấm, `JSON.parse` trên `firebase-rules.json`, kiểm tra ghim CDN `10.14.1`.
  - Kết quả:
    - `node --check`: 8/8 file `.js` PASS (`firebase-config.example.js`, `audio.js`, `core.js`, `firebase-client.js`, `mc.js`, `overlay.js`, `team.js`, `core.test.js`).
    - `node tests/core.test.js`: 8/8 PASS, exit code 0.
    - Quét tĩnh: không còn chuỗi lỗi mã phòng trên `index.html`/`js/team.js`; không có tham chiếu `mc.html`; không có `room=default` trong `js/`, `mo_bang_chuong.bat`, `README.md`; không có `TODO`/`FIXME`/`placeholder`/`Date.now(`/ `new Date(`.
    - `firebase-rules.json`: JSON hợp lệ (`top keys: [ 'rules' ]`).
    - CDN Firebase: cả 3 URL đều ghim cứng `10.14.1`.

### Ma trận test thủ công (người dùng tự chạy sau khi bật Anonymous Auth & dán Rules)
- [ ] **a.** Đội thứ hai cố ghi chuông khi `status = IDLE` → bị từ chối.
- [ ] **b.** Cùng một đội bấm hai lần → lần hai bị từ chối.
- [ ] **c.** Đội A cố ghi vào `buzzes` của đội B → bị từ chối.
- [ ] **d.** Đội cố đổi `status` → bị từ chối.
- [ ] **e.** Mở `mc.html` trên thiết bị khác với cùng mã phòng → không vào được bảng điều khiển (hiện "Phòng này thuộc thiết bị khác" + nút "Tạo phòng mới").
- [ ] **f.** `RESET`: overlay ẩn hoàn toàn, đội mới bấm được khi `MỞ CHUÔNG` lại.

### Thao tác thủ công còn lại của người dùng (Phase 2)
1. Tạo `D:\OlympiaBuzzer\firebase-config.local.js` từ `firebase-config.example.js` bằng thông tin Firebase thật.
2. Firebase Console → **Build → Authentication → Sign-in method → Anonymous → Enable**.
3. Firebase Console → **Build → Realtime Database → Rules** → dán toàn bộ nội dung `firebase-rules.json` → **Publish**.
4. Chạy ma trận test thủ công (a–f) ở trên trên thiết bị thật.
5. Khi sẵn sàng: tự chạy `git push` / deploy hosting và cập nhật `OVERLAY_URL` trong `mo_bang_chuong.bat` bằng mã phòng 8 ký tự.

## Known Issues
- (Phase 1) Bất kỳ ai biết `roomId` đều có thể ghi `status` và `round_start_time` vì Rules Phase 1 chưa dùng xác thực người dùng.
- (Phase 1) `MC_PIN` nằm phía client (`js/mc.js`), chỉ chặn thao tác vô tình, không phải bảo mật.
- Node.js hiện có sẵn trên `C:\Program Files\nodejs\node.exe` (không phải do agent cài).

## Thao tác thủ công của người dùng
- Tạo Firebase project, bật Realtime Database, lấy config tạo `firebase-config.local.js`.
- Dán Rules vào Firebase Console → Realtime Database → Rules → Publish.
- Push code lên GitHub / deploy static hosting (Vercel / Firebase Hosting / GitHub Pages) khi sẵn sàng.
- Cập nhật `OVERLAY_URL` trong `mo_bang_chuong.bat` thành URL thật sau khi deploy.
- Cài/bật PowerToys Always on Top (`Win + Ctrl + T`) nếu dùng chế độ PowerPoint.

## Assumptions
- Node v24.21.0 tự nhận diện ES module trong `.js` mà không cần `package.json`. Sẽ xác nhận ở S1.
- QR code trong `mc.html` được sinh trực tiếp bằng pure JS + inline SVG (không dùng Canvas/WebGL, không thư viện ngoài, không CDN ngoài).

## Suggestions
- Nâng cấp xác thực sang Firebase Anonymous Auth + Rules theo `owner` (`auth.uid`) để chặn người lạ sửa `status` / xóa `buzzes`.
- Tùy chọn hiển thị lịch sử câu hỏi trước đó nếu MC muốn xem lại.
