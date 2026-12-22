# Lộ trình rà soát lỗi app M&E (lập 22/12/2026, trên bản 1.0.0-d4.55)

Rà lần lượt 7 phiên trong cùng một cuộc trò chuyện, xong phiên này sang ngay phiên kế tiếp. Bị dừng giữa chừng thì mở lại cuộc trò chuyện (hoặc phiên mới, kho `ME`) và nhắn: **Làm tiếp lộ trình rà soát từ chỗ đang dở**.

## Hiện trạng ngày 22/12/2026 (mốc trước khi rà)
- `npm run check`: 268 test máy chủ, lint, quét bí mật đều đạt.
- `npm run test:ui`: xem bảng Theo dõi, dòng "Mốc".
- App Checksheet tách từ cùng mã gốc và đã rà xong 9 phiên (d1.46–d1.54): phần lõi giống nhau nên lỗi lõi tìm được bên đó được dựng lại trên M&E trước khi sửa.

## Bảng theo dõi
| Phiên | Nội dung | Trạng thái | Bản | Kết quả |
| --- | --- | --- | --- | --- |
| Mốc | Chạy toàn bộ test trên d4.55 | Xong | d4.55 | 268/268 máy chủ |
| 1 | Lưu dữ liệu, đồng bộ, mất mạng, ghi trùng | Đang làm | | |
| 2 | Thiết bị, khu vực, cửa đọc cho Checksheet và ISO | Chưa | | |
| 3 | Bảo trì, lịch bảo dưỡng theo năm, sửa chữa | Chưa | | |
| 4 | Kho vật tư, hợp đồng, kiểm định, lộ điện, nhắc hạn, Excel | Chưa | | |
| 5 | Báo cáo, hồ sơ tháng, bản in | Chưa | | |
| 6 | Đăng nhập, quyền, bảo mật | Chưa | | |
| 7 | Sao lưu, thử khôi phục, tốc độ, tổng kết | Chưa | | |

## Tệp của từng phiên
1. **Lưu và đồng bộ** — máy chủ `00 01 02 03 04 05 08 09 12 13`; app `core sync app main router form media offline-files dict`, `pages/drafts`, `pages/docs`, `sw.js`, `index.html`, `config.js`.
2. **Thiết bị, khu vực, cửa đọc** — máy chủ `10 10b 14 22 36 42 46`; app `data eqsort scan labels`, `pages/equipment eqbulk catalog isomap partreplace`.
3. **Bảo trì, lịch năm, sửa chữa** — máy chủ `26 27 28 29 37 38`; app `work plandates mtyear-model`, `pages/work maintenance repairs workmat plangroup mtyear mtannual`.
4. **Kho, hợp đồng, kiểm định** — máy chủ `11 17 18 19 25 31 33`; app `xlsx excel-link`, `pages/materials contracts inspections alerts gmail circuits excel`.
5. **Báo cáo, hồ sơ, bản in** — máy chủ `32 35 39 45` (và phần PDF của `38`); app `chart report-link report-logo labels`, `pages/reports dossier`.
6. **Đăng nhập, quyền, bảo mật** — máy chủ `06 07 20 43`; app `auth bg`, `pages/account admin`.
7. **Sao lưu, khôi phục, tốc độ, tổng kết** — máy chủ `15 16 21 23 24 34 41 44`; app `pages/archive sysreset home misc`, `shell ui`, css, nhãn; dọn tài liệu.

## Cách làm (dành cho Claude)
- Đọc hết tệp của phiên. Nghi vấn nào cũng dựng test hỏng trước rồi mới sửa; sửa kèm test.
- Không thêm tính năng, không đổi bố cục, **không đổi dạng dữ liệu gửi cho Checksheet và ISO**.
- Việc phải đổi cách dùng app → ghi vào "Chờ anh quyết", bỏ qua, làm tiếp.
- Xong một nhóm lỗi, test đạt thì đẩy ngay nhánh làm việc. Không đẩy `main`, không phát hành khi chưa có câu "phát hành M&E".
- Phiên có sửa: tăng số bản (package.json, 00_config.js, config.js, sw.js, tests/helpers.mjs), viết phần mới trong HUONG_DAN, chạy lại toàn bộ test, cập nhật bảng Theo dõi và "Ghi chú cho phiên sau". Không có lỗi thì ghi "không thấy lỗi" và đã kiểm gì.
- Kho công khai: không ghi link /exec, khóa, PIN, email, tên người.

## Lỗi đã sửa
(ghi theo phiên)

## Chờ anh quyết
(chưa có)

## Ghi chú cho phiên sau
(chưa có)
