# Olympia Buzzer

Hệ thống chuông bấm giành quyền trả lời real-time cho PowerPoint, OBS, vMix và VShow. Đội chơi chỉ cần quét mã QR trên điện thoại để tham gia, không cần cài ứng dụng và không cần đăng nhập.

Thứ tự bấm chuông được ghi nhận bằng `serverTimestamp()` của Firebase Realtime Database nên không phụ thuộc đồng hồ của từng điện thoại.

## 1. Cấu trúc thư mục

- `index.html`: Giao diện bấm chuông cho đội chơi (mobile-first).
- `mc.html`: Bảng điều khiển MC (mở chuông, khóa tạm, reset, câu mới, hàng đợi, mã QR, link overlay).
- `overlay.html`: Giao diện hiển thị thứ tự bấm chuông cho PowerPoint / OBS / vMix.
- `mo_bang_chuong.bat`: Mở nhanh `overlay.html` bằng Edge (dự phòng Chrome) ở chế độ cửa sổ app `400x520` tại vị trí `1480,40`.
- `firebase-config.example.js`: File cấu hình mẫu để sao chép thành `firebase-config.local.js`.
- `js/core.js`: Hàm thuần xử lý sắp xếp, định dạng thời gian, cắt tên đội và đọc tham số URL.
- `js/audio.js`: Tạo âm thanh bằng Web Audio API (không dùng file MP3).
- `js/firebase-client.js`: Kết nối Firebase Realtime Database v10 qua CDN (`10.14.1`).
- `tests/core.test.js`: Bộ kiểm thử đơn vị cho `js/core.js`.

## 2. Tạo dự án Firebase và cấu hình

1. Truy cập Firebase Console và tạo một dự án mới.
2. Vào **Build → Realtime Database → Create Database** (nên chọn khu vực `asia-southeast1` gần Việt Nam).
3. Vào **Project Settings → General → Your apps → Web (`</>`)** để lấy thông tin cấu hình.
4. Sao chép `firebase-config.example.js` thành `firebase-config.local.js` rồi điền đầy đủ các khóa thật. File `firebase-config.local.js` đã được chặn trong `.gitignore` nên sẽ không bị commit lên git.

## 3. Dán Firebase Rules (Phase 1)

Vào **Realtime Database → Rules**, dán nội dung sau rồi bấm **Publish**:

```json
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
```

## 4. Lưu ý về mã PIN MC

Màn khóa PIN trong `mc.html` dùng hằng số `MC_PIN` (mặc định `1234`) nằm trong `js/mc.js`.

**Lưu ý quan trọng:** Mã PIN này chỉ để chặn thao tác vô tình, **KHÔNG phải bảo mật**, vì bất kỳ ai xem mã nguồn trình duyệt đều có thể thấy được.

## 5. Deploy và chạy thử

Vì hệ thống dùng ES module thuần và CDN Firebase v10, bạn không cần build step hay `npm install`.

- Chạy cục bộ để thử nghiệm bằng một static server bất kỳ (ví dụ `python -m http.server 8000` hoặc `npx serve .` — chỉ khi bạn đã có sẵn công cụ).
- Khi triển khai chính thức, upload toàn bộ thư mục tĩnh lên dịch vụ static hosting (Vercel, Firebase Hosting, GitHub Pages, Netlify...) cùng file `firebase-config.local.js` (hoặc cấu hình bảo mật tương ứng).

## 6. Chế độ PowerPoint (phổ thông)

1. Mở file `mo_bang_chuong.bat` bằng trình soạn thảo văn bản.
2. Cập nhật biến `OVERLAY_URL` ở đầu file thành đường dẫn `overlay.html` thật của bạn.
3. Chạy `mo_bang_chuong.bat` để mở cửa sổ `400x520` ở góc phải (`1480,40`).
4. Dùng **Microsoft PowerToys → Always on Top** (`Win + Ctrl + T`) để ghim cửa sổ chuông luôn nổi trên PowerPoint khi trình chiếu.

## 7. Chế độ OBS / vMix / VShow (chuyên nghiệp)

Thêm nguồn **Browser Source** với kích thước `1920x1080` trỏ tới `overlay.html`. Các tham số URL hỗ trợ:

- `?room=<ma_phong>`: Chọn phòng thi.
- `?bg=green`: Đổi nền thành xanh lá `#00FF00` để tách nền Chroma Key.
- `?mode=mini`: Thu gọn bảng chuông thành thẻ nhỏ ở góc dưới bên phải.
- `?max=5`: Giới hạn số dòng đội hiển thị (từ 1 đến 20, mặc định 5).
- `?mute=1`: Tắt âm thanh trên overlay.

## 8. Chạy kiểm thử

Chạy các lệnh sau trong thư mục `D:\OlympiaBuzzer`:

```powershell
node tests/core.test.js
node --check js/core.js
node --check js/audio.js
node --check js/firebase-client.js
node --check js/team.js
node --check js/mc.js
node --check js/overlay.js
```
