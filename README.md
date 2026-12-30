# Olympia Buzzer

Hệ thống chuông bấm giành quyền trả lời real-time cho PowerPoint, OBS, vMix và VShow. Đội chơi chỉ cần quét mã QR trên điện thoại để tham gia, không cần cài ứng dụng và không cần đăng nhập.

Thứ tự bấm chuông được ghi nhận bằng `serverTimestamp()` của Firebase Realtime Database nên không phụ thuộc đồng hồ của từng điện thoại. Phiên bản này dùng **Firebase Anonymous Auth** và **Rules theo chủ phòng** — mã PIN cũ (`MC_PIN`) đã được loại bỏ hoàn toàn và hệ thống **không dùng mã phòng `"default"` nữa**.

## 1. Cấu trúc thư mục

- `index.html`: Giao diện bấm chuông cho đội chơi (mobile-first).
- `mc.html`: Bảng điều khiển MC (tạo phòng ngẫu nhiên 8 ký tự, mở chuông, khóa tạm, reset, câu mới, hàng đợi, mã QR, link overlay).
- `overlay.html`: Giao diện hiển thị thứ tự bấm chuông cho PowerPoint / OBS / vMix (chỉ đọc, không cần đăng nhập).
- `firebase-rules.json`: Bộ Firebase Realtime Database Rules theo chủ phòng (`owner`).
- `mo_bang_chuong.bat`: Mở nhanh `overlay.html` bằng Edge (dự phòng Chrome) ở chế độ cửa sổ app `400x520` tại vị trí `1480,40`.
- `firebase-config.example.js`: File cấu hình mẫu để sao chép thành `firebase-config.local.js`.
- `js/core.js`: Hàm thuần xử lý sắp xếp, định dạng thời gian, cắt tên đội và đọc tham số URL.
- `js/audio.js`: Tạo âm thanh bằng Web Audio API (không dùng file MP3).
- `js/firebase-client.js`: Kết nối Firebase Realtime Database và Authentication v10 qua CDN (ghim cứng `10.14.1`).
- `tests/core.test.js`: Bộ kiểm thử đơn vị cho `js/core.js`.

## 2. Tạo dự án Firebase và cấu hình

1. Truy cập Firebase Console và tạo một dự án mới.
2. Vào **Build → Realtime Database → Create Database** (nên chọn khu vực `asia-southeast1` gần Việt Nam).
3. Vào **Project Settings → General → Your apps → Web (`</>`)** để lấy thông tin cấu hình.
4. Sao chép `firebase-config.example.js` thành `firebase-config.local.js` rồi điền đầy đủ các khóa thật. File `firebase-config.local.js` đã được chặn trong `.gitignore` nên sẽ không bị commit lên git.

## 3. Bật đăng nhập ẩn danh (Anonymous Auth)

1. Vào **Firebase Console → Build → Authentication**.
2. Chọn tab **Sign-in method**.
3. Chọn **Anonymous** → gạt **Enable** → bấm **Save**.

Nếu chưa bật mục này, cả `mc.html` và `index.html` sẽ báo lỗi xác thực khi khởi động.

## 4. Dán Firebase Rules

1. Mở file `firebase-rules.json` trong thư mục dự án và sao chép toàn bộ nội dung.
2. Vào **Firebase Console → Build → Realtime Database → Rules**.
3. Dán nội dung vừa sao chép vào ô soạn thảo rồi bấm **Publish**.

## 5. Bảo mật và các giới hạn cần biết

- Mã PIN cũ đã bị loại bỏ hoàn toàn; không dùng mã phòng `"default"` nữa. Mỗi phòng mới có mã ngẫu nhiên 8 ký tự `[a-z0-9]` sinh bằng `crypto.getRandomValues`.
- **MC phải dùng ĐÚNG trình duyệt đã tạo phòng.** Xóa dữ liệu trình duyệt hoặc đổi máy sẽ tạo `uid` ẩn danh mới và mất quyền điều khiển phòng cũ; khi đó hãy bấm **Tạo phòng mới**.
- **Đội chơi xóa dữ liệu trình duyệt sẽ có `uid` mới** và có thể bấm lại trong cùng một vòng. MC nên quan sát tên đội trong danh sách hàng đợi để phát hiện trùng.
- **Ai biết mã phòng vẫn có thể ĐỌC trạng thái phòng.** Đây là thiết kế có chủ đích để `overlay.html` hoạt động mà không cần đăng nhập.
- **Chủ phòng không bị chiếm quyền:** Trường `owner` chỉ được ghi đúng một lần khi phòng chưa tồn tại (`!data.exists()`), nên dù không có tài khoản MC thật, người biết mã phòng cũng không thể ghi đè `owner`, `status`, hay xóa `buzzes`. Mã phòng ngẫu nhiên tối thiểu 8 ký tự khiến việc đoán mã gần như bất khả thi.
- **Thứ tự RESET bắt buộc:** Khi MC bấm `RESET` hoặc `CÂU MỚI`, client luôn ghi `status = IDLE` trước rồi mới xóa `buzzes`.

## 6. Deploy và chạy thử

Vì hệ thống dùng ES module thuần và CDN Firebase v10 (`10.14.1`), bạn không cần build step hay `npm install`.

- Chạy cục bộ để thử nghiệm bằng một static server bất kỳ mà bạn đã có sẵn.
- Khi triển khai chính thức, upload toàn bộ thư mục tĩnh lên dịch vụ static hosting (Vercel, Firebase Hosting, GitHub Pages, Netlify...) cùng file `firebase-config.local.js`.
- Mở `mc.html` trên trình duyệt của MC để hệ thống tự tạo mã phòng ngẫu nhiên 8 ký tự, sau đó bấm **Hiện mã QR** cho đội chơi quét (`index.html?room=<mã>`).

## 7. Chế độ PowerPoint (phổ thông)

1. Mở file `mo_bang_chuong.bat` bằng trình soạn thảo văn bản.
2. Cập nhật biến `OVERLAY_URL` ở đầu file thành đường dẫn `overlay.html` thật và đúng mã phòng 8 ký tự hiển thị trong `mc.html`.
3. Chạy `mo_bang_chuong.bat` để mở cửa sổ `400x520` ở góc phải (`1480,40`).
4. Dùng **Microsoft PowerToys → Always on Top** (`Win + Ctrl + T`) để ghim cửa sổ chuông luôn nổi trên PowerPoint khi trình chiếu.

## 8. Chế độ OBS / vMix / VShow (chuyên nghiệp)

Thêm nguồn **Browser Source** với kích thước `1920x1080` trỏ tới `overlay.html` kèm mã phòng từ `mc.html`. Các tham số URL hỗ trợ:

- `?room=<ma_phong>`: Chọn phòng thi (8–32 ký tự `[a-z0-9]`).
- `?bg=green`: Đổi nền thành xanh lá `#00FF00` để tách nền Chroma Key.
- `?mode=mini`: Thu gọn bảng chuông thành thẻ nhỏ ở góc dưới bên phải.
- `?max=5`: Giới hạn số dòng đội hiển thị (từ 1 đến 20, mặc định 5).
- `?mute=1`: Tắt âm thanh trên overlay.

## 9. Chạy kiểm thử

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
