NHIỆM VỤ: Xây dựng hệ thống "Olympia Buzzer" (chuông bấm quyền trả lời real-time cho PowerPoint / OBS).
Thư mục làm việc: D:\OlympiaBuzzer  (TUYỆT ĐỐI KHÔNG chỉnh sửa D:\Buzzer).

=== PHẦN 0: LUẬT NỀN (BẮT BUỘC, ƯU TIÊN CAO NHẤT) ===

R1 Ổ ĐĨA: Mọi file, repo git, thư viện, cache, và công cụ cài đặt đều phải nằm trên ổ D:.
   Trước khi cài bất kỳ thứ gì, kiểm tra đường dẫn cài đặt. Nếu nó sẽ nằm trên C: thì DỪNG và báo tôi.
   Không đổi biến môi trường / cache trỏ về C:.

R2 BÁO CÁO: Tạo và cập nhật D:\OlympiaBuzzer\REPORT.md. Mọi log, diff, output test, lỗi, và giải thích
   đều ghi vào REPORT.md. Chat chỉ được tối đa 5 dòng cho mỗi bước đã hoàn thành.

R3 GROUND TRUTH: Bước đầu tiên, tạo SPEC.md = copy NGUYÊN VĂN toàn bộ prompt này.
   Trước MỖI bước, đọc lại SPEC.md và REPORT.md.

R4 PHẠM VI (ZERO DRIFT):
   - Chỉ tạo đúng các file trong mục PHẦN 4. Không thêm file, thư mục, hay đổi tên.
   - KHÔNG tạo package.json, KHÔNG npm install, KHÔNG framework, KHÔNG build step, KHÔNG thư viện ngoài.
   - KHÔNG login/mật khẩu cho đội chơi. KHÔNG .exe. KHÔNG tính năng ngoài spec.
   - Ý tưởng thêm → chỉ ghi vào mục "Suggestions" của REPORT.md, KHÔNG viết code.
   - Không refactor bước đã xong trừ khi sửa một bug đã ghi trong REPORT.md.

R5 CODE SẠCH: Cấm TODO, FIXME, pass, "...", placeholder, hay code bị cắt cụt.
   Cấm dùng Date.now() hoặc new Date() để xếp thứ tự chuông. Chỉ dùng serverTimestamp().

R6 DỪNG VÀ HỎI TÔI (không tự quyết) khi:
   - Cần firebase-config.local.js thật.
   - Muốn git push lên GitHub, deploy Vercel, hoặc chỉnh Firebase Console.
   - Cần cài thứ gì ngoài Node.js và Git.
   - Một test vẫn fail sau 2 lần sửa.
   - Muốn xóa file đã có.
   - Node không import được ES module từ core.js: báo các phương án, KHÔNG tự thêm package.json.

R7 GIT: git init ở S0. .gitignore phải chặn: .env, firebase-config.local.js, *.log, *.tmp, Thumbs.db, .DS_Store.
   Commit sau mỗi bước: git add -A && git commit -m "Sx: <mô tả ngắn tiếng Anh>".
   KHÔNG git push khi chưa có lệnh của tôi.

R8 NGÔN NGỮ: Mọi chữ hiển thị cho người dùng (UI, nút, thông báo) và README.md viết tiếng Việt có dấu tự nhiên.
   Tên biến, hàm, class CSS, tên file, comment trong code, và commit message viết tiếng Anh ngắn gọn.

=== PHẦN 1: SẢN PHẨM ===

Đội chơi bấm chuông trên điện thoại (quét QR, không cài app). Server Firebase ghi thứ tự bấm
bằng serverTimestamp(), không phụ thuộc đồng hồ điện thoại. Overlay hiện #1 kèm thời gian
(ví dụ 0.842s), các đội sau hiện độ lệch (+0.125s). Khi MC bấm RESET, overlay ẩn hoàn toàn.

Chế độ phổ thông: mo_bang_chuong.bat mở Edge (dự phòng Chrome) với --app và cửa sổ 400x520,
vị trí 1480,40, URL lấy từ biến OVERLAY_URL ở đầu file .bat. Người dùng ghim bằng PowerToys
(Win + Ctrl + T).
Chế độ chuyên nghiệp: overlay.html làm Browser Source 1920x1080 trong OBS / vMix / VShow.
Hỗ trợ ?bg=green (#00FF00) cho Chroma Key.

Ràng buộc hiệu năng: không requestAnimationFrame loop liên tục, không Canvas/WebGL.
Chỉ dùng transition của transform và opacity.

=== PHẦN 2: GIAO DIỆN ===

Font: "Inter", "Segoe UI", system-ui, sans-serif. Mọi số (timer, hạng, delta) dùng font-variant-numeric: tabular-nums.
Bảng màu:
  Nền: #0F172A; thẻ: #1E293B; chữ chính: #F8FAFC; chữ phụ: #94A3B8 (đạt WCAG AA >= 4.5:1).
  IDLE/LOCKED: #475569. OPEN: #22C55E (hover #16A34A). #1 / BUZZED: #F59E0B; viền đỏ cảnh báo: #EF4444.
  Nền overlay: transparent, hoặc #00FF00 khi ?bg=green.

index.html (đội chơi, mobile-first, 100dvh, overflow: hidden):
  - Thanh trên: badge tên đội + chấm trạng thái (Đã kết nối / Mất kết nối).
  - Giữa: nút chuông tròn chiếm ~65% chiều cao màn hình.
  - Lần đầu: hộp nhập "Tên đội" (lưu localStorage) + nút "Vào phòng". Không đăng ký.
  - Khi bấm hợp lệ: navigator.vibrate(100) (kiểm tra tính năng trước), hiện "BẠN XẾP THỨ #X".

mc.html (MC, điện thoại và laptop):
  - Nút lớn: MỞ CHUÔNG / KHÓA TẠM / RESET / CÂU MỚI.
  - Danh sách hàng đợi: thứ tự và thời gian từng đội.
  - Chuyển phòng, nút "Hiện mã QR" (modal), nút "Sao chép link", các link Overlay (mặc định / xanh / mini).
  - Nút "Test âm thanh" và nút Mute.
  - Màn khóa PIN (mặc định 1234, hằng số MC_PIN trong js/mc.js). GHI RÕ trong README: PIN chỉ là
    chặn thao tác vô tình, KHÔNG phải bảo mật, vì ai xem source cũng thấy.

overlay.html (hiển thị PPTX / OBS, tự ẩn):
  - IDLE hoặc không có chuông: opacity: 0; pointer-events: none; transform: translateY(16px).
  - Có chuông: transition transform 0.25s ease, opacity 0.25s ease.
  - Thẻ #1: hạng, tên đội, thời gian (ví dụ 0.842s). Dưới đó: #2, #3... với delta (+0.125s).
    Tối đa 5 dòng, chỉnh bằng ?max=.
  - Tham số URL: ?room=default, ?bg=green, ?mode=mini (thẻ nhỏ góc), ?mute=1.

=== PHẦN 3: LOGIC & DỮ LIỆU ===

3.1 Schema RTDB:
{
  "rooms": {
    "default": {
      "status": "IDLE",            // IDLE | OPEN | LOCKED
      "round_start_time": 0,       // serverTimestamp khi MC bấm MỞ CHUÔNG
      "buzzes": {
        "<teamId>": { "name": "Đội 1", "timestamp": 1735568900123 }   // serverTimestamp
      }
    }
  }
}
teamId: sinh một lần rồi lưu localStorage, giữ nguyên khi tải lại trang.

3.2 Bảng trạng thái:
  IDLE   : MC bấm RESET/CÂU MỚI. Nút đội xám, khóa. Overlay ẩn. Không âm thanh.
  OPEN   : MC bấm MỞ CHUÔNG. Nút đội xanh, bật. Âm "chíp" mở chuông. Overlay ẩn đến khi có chuông đầu.
  LOCKED : MC bấm KHÓA TẠM. Nút đội xám, khóa. Overlay giữ hàng đợi hiện tại.
  Khi có chuông (buzzes không rỗng): overlay hiện, sắp xếp tăng dần theo timestamp; âm "tít" khi #1 xuất hiện.
  Tên đội: cắt khoảng trắng 2 đầu, tối đa 24 ký tự (sanitizeTeamName).

3.3 Chống gian lận (2 lớp):
  Lớp 1, client: nút khóa ngay khi bấm; chỉ gửi một lần mỗi vòng (runTransaction trên buzzes/{teamId},
    abort nếu đã tồn tại).
  Lớp 2, server (Firebase Rules, mục 3.4): quyết định cuối cùng.

3.4 Firebase Rules đề xuất (để tôi tự dán vào Console; agent KHÔNG deploy):
{
  "rules": {
    "rooms": {
      "$room": {
        ".read": true,
        "status": {
          ".write": true,
          ".validate": "newData.isString() && (newData.val() == 'IDLE' || newData.val() == 'OPEN' || newData.val() == 'LOCKED')"
        },
        "round_start_time": {
          ".write": true,
          ".validate": "newData.isNumber()"
        },
        "buzzes": {
          "$team": {
            ".write": "(!data.exists() && root.child('rooms/'+$room+'/status').val() == 'OPEN') || (data.exists() && !newData.exists() && root.child('rooms/'+$room+'/status').val() != 'OPEN')",
            ".validate": "newData.hasChildren(['name','timestamp']) && newData.child('timestamp').val() == now && newData.child('name').isString() && newData.child('name').val().length <= 24",
            "name": { ".validate": "newData.isString()" },
            "timestamp": { ".validate": "newData.isNumber()" },
            "$other": { ".validate": false }
          }
        }
      }
    }
  }
}
  Ghi chú: MC RESET phải làm theo thứ tự: ghi status = IDLE TRƯỚC, rồi mới xóa buzzes.
  Ghi giới hạn này vào REPORT.md ở "Known Issues": bất kỳ ai biết roomId vẫn có thể ghi status.
  Đề xuất Anonymous Auth + Rules theo uid vào "Suggestions", KHÔNG tự làm.

3.5 Thứ tự ngoài: serverTimestamp() cho round_start_time và timestamp. delta = timestamp - round_start_time,
    kẹp về 0 nếu âm. Thời gian tính bằng mili giây, hiển thị bằng giây 3 chữ số.

3.6 Dọn dẹp: gỡ listener Firebase khi beforeunload. AudioContext chỉ tạo sau thao tác người dùng.
    Đóng GainNode không dùng.

=== PHẦN 4: CẤU TRÚC (KHÓA CỨNG, KHÔNG THÊM / BỚT) ===

D:\OlympiaBuzzer\
├── .gitignore
├── SPEC.md
├── REPORT.md
├── README.md
├── mo_bang_chuong.bat
├── firebase-config.example.js
├── index.html
├── mc.html
├── overlay.html
├── css/ base.css, team.css, mc.css, overlay.css
├── js/  core.js, audio.js, firebase-client.js, team.js, mc.js, overlay.js
└── tests/ core.test.js

core.js: CHỈ hàm thuần, không DOM, không Firebase:
  sortBuzzes(buzzesObj, roundStartTime) -> mảng {key, name, timestamp, elapsedMs}, sắp tăng dần, hòa thì theo key.
  formatSeconds(ms), formatDelta(ms), sanitizeTeamName(name), parseQueryParams(searchString).
  buzzes null hoặc rỗng -> [].

=== PHẦN 5: KIỂM THỬ ===

1. node tests/core.test.js → thoát mã 0. Test phải phủ:
   - sắp xếp tăng dần theo timestamp; hòa thì theo key;
   - formatSeconds (0.842s) và formatDelta (+0.125s);
   - delta âm kẹp về 0.000s;
   - buzzes null/rỗng → [];
   - sanitizeTeamName cắt khoảng trắng, tối đa 24 ký tự;
   - parseQueryParams với ?room=abc&bg=green&mode=mini&mute=1.
2. node --check trên mọi file .js.
3. Kiểm tra tĩnh: không có TODO/FIXME/placeholder; không có Date.now() trong logic xếp hạng;
   không có import từ CDN ngoài Firebase v10; đường dẫn tương đối trong 3 file HTML đều tồn tại.
4. Nếu test FAIL: sửa tối đa 2 lần. Vẫn fail thì DỪNG và báo tôi.

=== PHẦN 6: CÁC BƯỚC ===

S0 Init: git init, .gitignore, SPEC.md (copy prompt), REPORT.md (checklist S0-S6 có:
   Ngày giờ, File đã đổi, Cách test, Known Issues, Thao tác thủ công, Assumptions, Suggestions).
   Commit: "S0: initialize repo, SPEC.md, REPORT.md, and gitignore"
S1 Core: js/core.js, tests/core.test.js, chạy test. Commit: "S1: add pure ranking logic and unit tests"
S2 Audio & Firebase: js/audio.js (Web Audio, không MP3), firebase-config.example.js,
   js/firebase-client.js (v10 modular CDN, serverTimestamp, runTransaction, unsubscribe).
   Commit: "S2: add Web Audio cues and Firebase RTDB client"
S3 UI: css (4 file, token màu ở Phần 2) + 3 HTML. Commit: "S3: build team, MC, and overlay UIs"
S4 Wiring: js/team.js, js/mc.js, js/overlay.js theo bảng Phần 3.2. Commit: "S4: wire real-time state machine"
S5 Launcher & README: mo_bang_chuong.bat (OVERLAY_URL ở đầu file, dùng goto khi if defined,
   tránh expand biến trong khối if (...)), README.md tiếng Việt đầy đủ: tạo Firebase, dán Rules (Phần 3.4),
   deploy, chế độ PowerPoint, OBS/vMix, chạy test. Commit: "S5: add .bat launcher and Vietnamese README"
S6 Audit: chạy lại Phần 5, ghi kết quả thật vào REPORT.md, liệt kê thao tác thủ công của tôi.
   Commit: "S6: final audit and report completion"

BẮT ĐẦU NGAY: tạo D:\OlympiaBuzzer, kiểm tra Node và Git đang nằm ổ nào, rồi làm R3 và S0.
Chat chỉ báo tiến độ, tối đa 5 dòng mỗi bước.
