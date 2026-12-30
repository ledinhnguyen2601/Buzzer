NHIỆM VỤ: Nâng cấp Olympia Buzzer từ PIN sang Firebase Anonymous Auth + Rules theo chủ phòng.
Thư mục: D:\OlympiaBuzzer (đã có S0–S6). KHÔNG chỉnh D:\Buzzer.

=== LUẬT NỀN (giữ nguyên tinh thần R1–R8 của phiên trước) ===

R1 Ổ D: mọi file, cache, công cụ đều trên D:. Không đổi biến môi trường trỏ về C:.
R2 Mọi log, diff, output test, lỗi ghi vào REPORT.md. Chat tối đa 5 dòng mỗi bước.
R3 Trước mỗi bước đọc lại SPEC.md, REPORT.md và SPEC_V2.md.
R4 Phạm vi: chỉ sửa các file liệt kê ở Phần 3. KHÔNG tạo package.json, KHÔNG npm install,
   KHÔNG framework, KHÔNG thư viện ngoài. Firebase chỉ dùng SDK v10 qua CDN, PHIÊN BẢN GHIM CỨNG 10.14.1
   (ví dụ https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js). Không dùng "latest".
R5 Cấm TODO, FIXME, pass, "...", placeholder, code cắt cụt. Cấm Date.now() và new Date() để xếp thứ tự chuông.
R6 DỪNG VÀ HỎI TÔI khi: cần firebase-config.local.js thật; cần deploy Rules lên Firebase; cần push GitHub;
   cần bật Anonymous Auth trong Console; test fail sau 2 lần sửa; muốn xóa file đã có.
   Agent KHÔNG được tự deploy Rules, KHÔNG tự bấm Console.
R7 Git: làm trên nhánh mới "feature/anon-auth". Commit "A0: ...", "A1: ...", v.v. KHÔNG push.
R8 UI và README: tiếng Việt có dấu tự nhiên. Tên biến, hàm, file, comment, commit: tiếng Anh ngắn gọn.

=== MỤC TIÊU ===

Loại bỏ hoàn toàn PIN (MC_PIN, sessionStorage lock, màn hình nhập PIN) khỏi hệ thống.
Thay bằng: xác thực ẩn danh của Firebase + quyền ghi theo chủ phòng trong Firebase Rules.
Người chơi chỉ cần: quét QR → nhập tên đội → bấm chuông. Không đăng nhập, không mật khẩu.

=== PHẦN 1: MÔ HÌNH DỮ LIỆU VÀ QUYỀN ===

rooms/{roomId}
  owner: "<uid của MC>"           // ghi MỘT LẦN khi tạo phòng, không ai đổi được
  status: "IDLE" | "OPEN" | "LOCKED"   // chỉ owner ghi
  round_start_time: <serverTimestamp>  // chỉ owner ghi
  buzzes/{uid}: { name: "Đội 1", timestamp: <serverTimestamp> }
     - uid của người chơi là khóa của bấm. Chỉ chính uid đó được tạo, chỉ khi status == OPEN, chỉ một lần.
     - owner được xóa toàn bộ buzzes (lúc RESET).

Mã phòng: crypto.getRandomValues, 8 ký tự [a-z0-9], KHÔNG dùng "default". Link người chơi: index.html?room=<mã>.

=== PHẦN 2: FIREBASE RULES (agent viết ra file firebase-rules.json để tôi tự dán; KHÔNG deploy) ===

{
  "rules": {
    "rooms": {
      "$room": {
        ".read": true,
        ".validate": "$room.matches(/^[a-z0-9]{8,32}$/)",
        "owner": {
          ".write": "!data.exists() && auth != null && newData.val() == auth.uid",
          ".validate": "newData.isString() && newData.val().length <= 128"
        },
        "status": {
          ".write": "auth != null && root.child('rooms/'+$room+'/owner').val() == auth.uid",
          ".validate": "newData.isString() && (newData.val() == 'IDLE' || newData.val() == 'OPEN' || newData.val() == 'LOCKED')"
        },
        "round_start_time": {
          ".write": "auth != null && root.child('rooms/'+$room+'/owner').val() == auth.uid",
          ".validate": "newData.isNumber()"
        },
        "buzzes": {
          ".write": "auth != null && root.child('rooms/'+$room+'/owner').val() == auth.uid",
          "$team": {
            ".write": "auth != null && $team == auth.uid && !data.exists() && root.child('rooms/'+$room+'/status').val() == 'OPEN'",
            ".validate": "newData.hasChildren(['name','timestamp']) && newData.child('name').isString() && newData.child('name').val().length <= 24 && newData.child('timestamp').isNumber() && newData.child('timestamp').val() <= now + 2000 && newData.child('timestamp').val() >= now - 2000",
            "$field": { ".validate": "$field == 'name' || $field == 'timestamp'" }
          }
        },
        "$other": { ".validate": false }
      }
    }
  }
}

Lưu ý thiết kế: không có quyền ghi ở cấp rooms/$room, nên không ai ghi đè cả phòng. Mọi nhánh con đều bị chặn mặc định.

=== PHẦN 3: FILE ĐƯỢC SỬA ===

- firebase-rules.json (MỚI): đúng nội dung Phần 2.
- js/firebase-client.js: khởi tạo Auth v10 (firebase-auth.js). Hàm ensureSignedIn() trả về uid sau khi
  signInAnonymously và onAuthStateChanged. MỌI thao tác ghi phải await ensureSignedIn() trước.
  Gỡ listener khi beforeunload.
- js/mc.js: BỎ PIN. Luồng:
  1. Đăng nhập ẩn danh. Đọc localStorage "mcRoomId".
  2. Nếu có mcRoomId: đọc rooms/{id}/owner. Nếu owner == uid → vào bảng điều khiển.
     Nếu owner khác uid (máy khác tạo) → hiện "Phòng này thuộc thiết bị khác" + nút "Tạo phòng mới".
  3. Nếu không có: sinh mã mới, ghi owner = uid (set với điều kiện chưa tồn tại), lưu localStorage, vào bảng điều khiển.
  Nút MỞ CHUÔNG / KHÓA TẠM: ghi status.
  Nút RESET / CÂU MỚI, THỨ TỰ BẮT BUỘC: (a) ghi status = IDLE; (b) xóa buzzes (set null). Không đảo ngược.
  Trạng thái tự thay đổi hẳn: không có màn PIN, không có sessionStorage.
- js/team.js: đăng nhập ẩn danh; tên đội lưu localStorage; nút bấm gọi set() tới buzzes/{uid} với
  name và serverTimestamp(). Nếu Rules từ chối (đã bấm, hoặc phòng không OPEN) hiện thông báo tiếng Việt.
  Không dùng uid tự sinh khác với uid của Auth. Nút khóa ngay khi bấm.
- js/overlay.js: chỉ đọc, không cần đăng nhập. Không đổi logic hiển thị.
- js/core.js: không đổi.
- mc.html, index.html: bỏ màn PIN, thêm trạng thái "Đang kết nối" / "Đã kết nối" / lỗi xác thực.
- mo_bang_chuong.bat và overlay.html: không đổi, trừ URL mặc định nếu có room=default.
- README.md: thêm mục "Bảo mật" và "Bật đăng nhập ẩn danh" (xem Phần 5).

=== PHẦN 4: KIỂM THỬ ===

1. node tests/core.test.js → exit 0 (giữ nguyên 8 test).
2. node --check trên mọi file .js.
3. Kiểm tra tĩnh: không còn MC_PIN, sessionStorage cho PIN, hay "1234"; không có Date.now() trong xếp hạng;
   firebase-rules.json là JSON hợp lệ (JSON.parse không lỗi); mọi CDN Firebase đều ghim 10.14.1.
4. Ghi vào REPORT.md ma trận test thủ công (agent KHÔNG tự chạy, chỉ liệt kê để tôi làm):
   a. Đội thứ hai cố ghi chuông khi status = IDLE → bị từ chối.
   b. Cùng một đội bấm hai lần → lần hai bị từ chối.
   c. Đội A cố ghi vào buzzes của đội B → bị từ chối.
   d. Đội cố đổi status → bị từ chối.
   e. Mở mc.html trên thiết bị khác với cùng mã phòng → không vào được bảng điều khiển.
   f. RESET: overlay ẩn, đội mới bấm được khi MỞ CHUÔNG lại.
5. Nếu test fail: sửa tối đa 2 lần, vẫn fail thì DỪNG và báo tôi.

=== PHẦN 5: NỘI DUNG README (tiếng Việt) ===

- Bật Anonymous Auth: Firebase Console → Build → Authentication → Sign-in method → Anonymous → Enable.
- Dán Rules: Realtime Database → Rules → dán nội dung firebase-rules.json → Publish.
- Giới hạn cần nói rõ:
  * MC phải dùng ĐÚNG trình duyệt đã tạo phòng. Xóa dữ liệu trình duyệt hoặc đổi máy sẽ mất quyền điều khiển phòng đó.
    Khi đó tạo phòng mới.
  * Đội chơi xóa dữ liệu trình duyệt sẽ có uid mới và có thể bấm lại trong cùng vòng. MC nên nhìn tên đội để phát hiện trùng.
  * Ai biết mã phòng vẫn có thể ĐỌC trạng thái phòng (đây là thiết kế có chủ đích để overlay hoạt động).
  * Không có tài khoản thật cho MC nên không chặn được người có mã phòng chiếm... (không chiếm được vì
    owner chỉ ghi một lần cho phòng chưa tồn tại; mã ngẫu nhiên ≥ 8 ký tự làm việc đoán mã gần như bất khả thi).
- Ghi rõ: PIN cũ đã bị bỏ; không dùng "default" nữa.

=== PHẦN 6: BƯỚC ===

A0: tạo nhánh feature/anon-auth, copy SPEC.md thành SPEC_V2.md (nguyên văn prompt này), cập nhật REPORT.md với mục "Phase 2 – Anonymous Auth". Commit "A0: branch, SPEC_V2, report phase 2".
A1: firebase-client.js + firebase-rules.json. Commit "A1: add anonymous auth and owner-based rules".
A2: mc.js + mc.html (bỏ PIN, luồng owner). Commit "A2: owner-based MC flow, remove PIN".
A3: team.js + index.html (uid làm teamId, set() một lần). Commit "A3: team buzz with auth uid".
A4: overlay kiểm tra tương thích, README. Commit "A4: docs and compatibility check".
A5: chạy Phần 4, ghi REPORT.md, liệt kê thao tác thủ công. Commit "A5: audit phase 2".

BẮT ĐẦU: tạo nhánh, sao chép SPEC_V2.md, đọc REPORT.md, rồi làm A0. Chat chỉ báo tiến độ, tối đa 5 dòng mỗi bước.
