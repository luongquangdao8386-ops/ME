# M&E · 机电管理

App quản lý cơ điện: Google Sheets + Apps Script (máy chủ) + PWA trên GitHub Pages (iPhone và máy tính).
Giao diện luôn song ngữ Việt · 中文. Đăng nhập bằng mã nhân viên + PIN 6 số.

**Trạng thái:** phiên bản `1.0.0-d4.48` (d4.45–d4.48: điện nước tách hẳn sang app Checksheet, schema 1.5.8 bỏ 5 sheet điện nước và `migrateSchema` xóa dữ liệu thử; d4.35: cửa chỉ-đọc `feed.isoEvidence` cho app ISO, khóa bằng mã kết nối `FEED_KEY_ISO`; d4.12: cửa chỉ-đọc `feed.equipment` cho app Checksheet, mã `FEED_KEY_CS`) — cả 4 đợt đang chạy THẬT (Đợt 1–3 từ 16/10/2026, Đợt 4 Xóa sạch từ 21/10/2026).
- Đợt 1 (thiết bị, kho vật tư, kiểm định, hợp đồng, nhắc hạn/Gmail, quản trị, sao lưu, nhập/xuất Excel, tem QR) — đang chạy THẬT.
- Đợt 2 (bảo trì, sửa chữa, vật tư trên phiếu, Công việc) và Đợt 3 (tra cứu lộ điện: tủ ↔ thiết bị, đường cấp; báo cáo: 8 mẫu, Excel/PDF không logo app (từ d4.11 có logo công ty nếu quản trị tải lên), báo cáo đã lưu có QR) — đang thử trên THỬ với dữ liệu mẫu.
- Máy chủ bật từng đợt theo `schema_version` (chạy `migrateSchema` sau khi dán `Code.gs` mới).

## Cấu trúc

| Thư mục | Nội dung |
| --- | --- |
| `index.html`, `config.js`, `sw.js`, `manifest.webmanifest`, `css/`, `js/` | App tĩnh (GitHub Pages, phạm vi `/ME/`) |
| `assets/` | Logo 57 (SVG, icon 180/192/512), ảnh nền đã thu nhỏ |
| `vendor/` | Thư viện cố định phiên bản (jsQR, qrcode-generator, SheetJS) — xem `vendor/README.md` |
| `server/src/` | Mã máy chủ theo mô-đun |
| `apps-script/` | `Code.gs` (tạo bằng `npm run build`) và `appsscript.json` để dán vào Apps Script |
| `tests/` | Giả lập Apps Script cho Node, test máy chủ, test thư viện `vendor/`, test giao diện Playwright |
| `tools/` | Ghép `Code.gs`, quét bí mật trước khi push |

## Lệnh

```
npm install          # chỉ cần cho test giao diện (Playwright)
npm run build        # ghép server/src → apps-script/Code.gs, kiểm phiên bản khớp
npm test             # test máy chủ + thư viện vendor/
npm run test:ui      # test giao diện 390×844 và 1440×900
node tools/scan-secrets.mjs
```

Triển khai: xem `HUONG_DAN_TRIEN_KHAI.md`.

## Quy ước

- Không commit đặc tả, bản vẽ, ảnh nhà máy gốc, ID bảng tính, dữ liệu, PIN, khóa bí mật. Bí mật nằm trong Thuộc tính tập lệnh của Apps Script.
- Mọi tên lưu trữ trình duyệt có tiền tố `me` (IndexedDB `me_*`, Cache `me-*`, localStorage `me.*`) vì có thể chung origin với app khác.
- Logo 57 chỉ ở biểu tượng iPhone, màn đăng nhập và trang chủ. Logo công ty trên báo cáo/PDF/Excel (d4.11) do quản trị tải lên trong app, lưu riêng tư trên Drive — không có trong repo.
