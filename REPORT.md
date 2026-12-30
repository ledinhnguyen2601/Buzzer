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
- [ ] **S1 Core**
- [ ] **S2 Audio & Firebase**
- [ ] **S3 UI**
- [ ] **S4 Wiring**
- [ ] **S5 Launcher & README**
- [ ] **S6 Audit**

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
