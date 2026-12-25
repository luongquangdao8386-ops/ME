# Hướng dẫn triển khai M&E — bản 1.0.0-d4.70 (cả 4 đợt đang chạy THẬT từ 21/10/2026 · d4.12 nối app Checksheet · d4.13 lịch tháng mới, tab Thuật ngữ nhanh · d4.14–d4.15 thanh nút dưới to hơn, ô Quét QR nổi · d4.16–d4.17 Kế hoạch bảo trì năm · d4.18 kế hoạch cho cả loại máy + chốt/duyệt kế hoạch năm — cần dán Code.gs và `migrateSchema` · d4.19 PDF kế hoạch năm 2 phần + xem việc từng tháng · d4.20 Enter = xác nhận trong hộp thoại PIN · d4.21 in thay biểu mẫu ISO: phiếu BT/SC, lý lịch thiết bị, lịch tháng, nhật ký dịch vụ nhà thầu, mã biểu mẫu trên PDF — cần dán Code.gs, không cần `migrateSchema` · d4.22 báo cáo tháng Điện nước có các ngày, biểu đồ mới, mỗi báo cáo gọn một mặt A4, lịch không còn mục Chỉ số — cần dán Code.gs, không cần `migrateSchema` · d4.23 menu trái trên máy tính có màu nhẹ — chỉ đổi app · d4.24 phối màu "Xanh biển": trang chủ chia 3 khu màu nhẹ — chỉ đổi app · … · d4.35 cửa đọc cho app ISO, mã biểu ISO của checklist, sổ dừng máy có cột Ca và Phản hồi — cần dán Code.gs và `migrateSchema` (Phần AA) · d4.36 Quản trị tự thay ảnh nền màn đăng nhập và trang chủ — cần dán Code.gs, không cần `migrateSchema` (Phần AB) · d4.37 cột còn thiếu để in thay biểu BM-CĐ-02-01 và 06-05 — cần dán Code.gs và `migrateSchema` (Phần AC) · d4.38 rà soát toàn app, sửa vài lỗi nhỏ — chỉ dán Code.gs khi tiện, không `migrateSchema` (Phần AD) · d4.39 Sửa nhiều chỉ số một lượt (dời ngày / hủy) — cần dán Code.gs + Phiên bản mới, không `migrateSchema` (Phần AE) · d4.40 rà soát vòng 2: lưu không đổi gì thì không ghi, vài lỗi nhỏ — dán Code.gs + Phiên bản mới, không `migrateSchema` (Phần AF) · d4.41 rà soát lượt 3: tìm kiếm thấy cả chữ gõ kiểu Unicode tổ hợp — app có tác dụng ngay, Code.gs dán khi tiện (Phần AG) · d4.42 rà soát lượt 4: dữ liệu lớn tải đủ, checklist dài, chữ quá dài, Excel báo cáo > 2 000 dòng — app có tác dụng ngay, nên dán Code.gs (Phần AH) · d4.43 rà soát lượt 5: hai người sửa cùng hồ sơ không còn mắc kẹt — chỉ đổi app (Phần AI) · d4.44 rà soát lượt 6: bảo mật phiên, đồng bộ hiện/ẩn (Phần AJ) · d4.45 tách điện nước Phiên 1: gỡ Điện nước khỏi giao diện app — chỉ đổi app, không dán Code.gs (Phần AK) · d4.46 tách điện nước Phiên 2: gỡ phần điện nước ở máy chủ (báo cáo, cân bằng, Excel, lưu trữ, nguồn ISO) — dán Code.gs + Phiên bản mới, không `migrateSchema` (Phần AL) · d4.47 tách điện nước Phiên 3: gỡ thao tác điện nước, đồng bộ, tem QR đồng hồ, vai trò Đọc điện nước — dán Code.gs + Phiên bản mới, không `migrateSchema` (Phần AM) · d4.48 tách điện nước Phiên 4 (xong): xóa dữ liệu thử điện nước, schema 1.5.8 — dán Code.gs + Phiên bản mới + **`migrateSchema`** (Phần AN) · d4.49 Thêm nhiều thiết bị một lần (bảng nhập, lưu một lượt) — dán Code.gs + Phiên bản mới, không `migrateSchema` (Phần AO) · d4.50 tem QR: bỏ mã và loại hồ sơ, chữ đặt dưới mã QR — chỉ đổi app (Phần AP) · d4.51 Đơn giản duyệt (Phần AQ) · d4.52 In hồ sơ tháng (Phần AR) · d4.53 Nhập bảo dưỡng 2027 (Phần AS) · d4.54 lịch bảo trì theo ngày KH năm + cửa đọc lịch bảo trì cho Checksheet — dán Code.gs + Phiên bản mới + **`migrateSchema`** (Phần AT) · d4.55 thiết bị xếp theo tên máy (#1 #2 #3… liền nhau) — app có tác dụng ngay, dán Code.gs khi tiện cho báo cáo (Phần AU) · d4.56–d4.62 rà soát lỗi toàn app (Phần AV) · d4.63 dùng app như nơi lưu hồ sơ: ghi một lần là xong, bớt hỏi PIN — dán Code.gs, không `migrateSchema` (Phần AW) · d4.64 tem QR: tên Việt in đậm, tên dài gọn trong mã QR, bỏ khu vực — chỉ đổi app (Phần AX) · d4.65 video nền màn đăng nhập, ô đăng nhập gọn — dán Code.gs, không `migrateSchema` (Phần AY) · d4.66 khung Video nền hỏi thẳng máy chủ — chỉ đổi app (Phần AY) · d4.67 video chạy cả ở màn chờ mở app, thẻ màn chờ gọn ở đáy, hình nét hơn — chỉ đổi app (Phần AY) · d4.68 màn chờ chạy hết video ít nhất một lượt rồi mới vào — chỉ đổi app (Phần AY) · d4.69 iPhone bật Chế độ nguồn điện thấp vẫn chạy video — chỉ đổi app (Phần AY) · d4.70 kế hoạch bảo trì năm của từng thiết bị, tải PDF/Excel để đối ứng ISO — dán Code.gs + Phiên bản mới, không `migrateSchema` (Phần AZ))

Làm trên **máy tính**, trong **hồ sơ Chrome của tài khoản Google M&E** (không dùng tài khoản đang chạy app Cơ Điện).

## Hai môi trường

| | **THẬT** (dùng hằng ngày) | **THỬ** (chỉ dữ liệu mẫu "MẪU") |
| --- | --- | --- |
| Địa chỉ app | <https://luongquangdao8386-ops.github.io/ME/> (in trên tem QR) | <https://luongquangdao8386-ops.github.io/ME-thu/> |
| Mã app | Repo `ME`, nhánh **`main`** — chỉ nhận bản đã thử xong trên THỬ | Repo `ME-thu` (bản sao mã, Claude đẩy mỗi phiên) |
| Máy chủ Apps Script | `ME_MayChu_THAT` (thuộc tính `ENV` = `THAT`) | `ME_MayChu_THU` (`ENV` = `THU`) |
| Dữ liệu Drive | `ME_HeThong` | `ME_HeThong_THU` |
| Nhãn trong app | không có | **THỬ · 测试** ở đầu trang; tên trên Màn hình chính "M&E THỬ" |

- Hai app cùng một mã; app tự chọn máy chủ theo địa chỉ trang. Một iPhone cài được cả hai biểu tượng, dữ liệu không lẫn nhau.
- Bàn thử PoC, tem thử và các hàm `poc…` chỉ chạy ở THỬ. THẬT không có ô nhập link máy chủ ở màn Đăng nhập.
- Không nhập dữ liệu thật vào THỬ; không in tem thật từ THỬ.

**Bản d4.35 (cửa đọc cho app ISO · mã biểu ISO của checklist · sổ dừng máy BM-CĐ-04-03 có cột Ca và Phản hồi) — CẦN dán Code.gs + Phiên bản mới + `migrateSchema` (schema 1.5.6):** app ISO đọc được từ M&E "mã biểu nào có hồ sơ vào ngày nào" (chỉ đọc, mỗi giờ) để biểu in từ M&E tự có ✓ bên ISO; mẫu checklist có ô **Mã biểu mẫu ISO** (vd BM-CĐ-03-03a); báo cáo **Sự cố và sửa chữa** (sổ dừng máy) thêm cột **Ca** và **Phản hồi (phút)**. Làm theo **Phần AA** (bên dưới).

**Bản d4.34 (Quản trị tự duyệt được) — CẦN dán Code.gs + Phiên bản mới (KHÔNG migrateSchema):** tài khoản cấp **Quản trị** được tự duyệt / nghiệm thu / xác minh việc của chính mình (chứng nhận kiểm định, gia hạn hợp đồng, nghiệm thu dịch vụ, phiếu bảo trì, phiếu sửa chữa, đề nghị vật tư, lượng dùng, linh kiện theo máy, sự kiện đồng hồ, biểu giá, xác minh tủ/lộ, bản vẽ, kế hoạch năm, lô Excel nhạy cảm). Nhật ký ghi rõ "ADMIN_SELF". **Trưởng bộ phận và các cấp khác giữ nguyên** quy tắc không tự duyệt. Trước khi dán Code.gs mới, app vẫn chạy như cũ (không hiện nút tự duyệt). Muốn tắt: Tài khoản → Quản trị → Trạng thái hệ thống → cấu hình **Quản trị được tự duyệt việc của mình** = tắt.

**Bản d4.33 (Điện nước: "thiếu số đầu kỳ" báo sớm) — app tự sửa ngay; nên dán Code.gs + Phiên bản mới (KHÔNG migrateSchema) để báo cáo cũng đúng:** xem kỳ **1 ngày = hôm nay** mà đồng hồ chưa đọc hôm nay thì trước đây ghi đỏ **Thiếu số đo · thiếu số đầu kỳ**, dù còn tới 00:00 hôm sau mới hết hạn đọc. Nay ghi **Kỳ chưa kết thúc · chưa đọc số đầu kỳ · hạn …**; chỉ khi qua hạn mà vẫn không có lần đọc nào mới báo Thiếu. Bấm dòng đồng hồ trong bảng → trang đồng hồ có khung **Kỳ đang xem**: số đầu kỳ, số cuối kỳ (hoặc cần đọc trong khoảng giờ nào), lần đọc gần nhất trước kỳ.

**Bản d4.32 (màu ô chức năng trang chủ) — chỉ đổi app, không cần dán Code.gs:** biểu tượng và nhãn số của 9 ô chức năng (Thiết bị, Bảo trì, Kiểm định…) và biểu tượng khung **Danh mục** đổi từ xanh ngọc sang **xanh logo PAISHING** (`#0054A7`, ô biểu tượng nền xanh nhạt). Sau khi phát hành: **Ctrl+Shift+R** trên máy tính; iPhone đóng hẳn app rồi mở lại.

**Bản d4.31 (sửa ô Quá hạn ở bảng Việc cần làm) — chỉ đổi app, không cần dán Code.gs:** trước đây ô **Quá hạn** và mục Quá hạn của bảng Việc cần làm chỉ lấy kiểm định/hợp đồng quá hạn và phiếu bảo trì của **tuần này** → phiếu bảo trì quá hạn từ tuần trước (vd hạn 29/10) có ở bảng **Công việc hôm nay** bên dưới nhưng bảng trên ghi 0. Nay lấy cùng nguồn với Công việc hôm nay: kiểm định/hợp đồng quá hạn + **mọi phiếu bảo trì đang mở đã quá hạn** + dịch vụ hợp đồng quá hạn chưa làm; quá hạn lâu nhất đứng đầu.

**Bản d4.30 (trang chủ bố cục mới — người dùng chọn Mẫu 3 trong 3 mẫu xem thử ở d4.29) — chỉ đổi app, không cần dán Code.gs:** bên trái là **9 ô chức năng** to (máy tính: biểu tượng bên trái, chữ bên phải; iPhone: 3 × 3); bên phải là bảng **Việc cần làm · 待办事项**: 3 ô số **Quá hạn / Sắp tới hạn / Việc tuần này** (bấm để mở Nhắc hạn, Lịch tháng), dải **7 ngày** của tuần (hôm nay nền xanh, ngày có việc có chấm màu theo loại), rồi danh sách: việc **quá hạn** (kèm "Quá N ngày") → việc **từng ngày** từ hôm nay tới Chủ nhật → việc **sắp tới hạn sau tuần này** (kèm "Còn N ngày"). Không có việc thì chỉ một dòng xanh "Không có việc quá hạn hay sắp tới hạn". Máy tính: hai cột luôn cao bằng nhau, danh sách dài thì cuộn trong khung; bảng **Công việc hôm nay** vẫn ở dưới. Dải nút chọn bố cục ở THỬ đã bỏ. Sau khi phát hành: **Ctrl+Shift+R** trên máy tính; iPhone đóng hẳn app rồi mở lại.

**Bản d4.28 (tự sửa lẫn bản: hiện "arc.title · arc.title") — chỉ đổi app, không bắt buộc dán Code.gs:** ngay sau phát hành, máy có thể còn giữ tệp từ điển nhãn cũ trong khi màn hình đã mới → chữ hiện dạng mã (vd "arc.title · arc.title" ở Quản trị). Nay app thấy nhãn thiếu thì **tự tải lại bản mới một lần**. Gặp lại thì bấm **Ctrl+Shift+R** (iPhone: đóng hẳn app rồi mở lại). Thêm nhãn "Kết nối app Checksheet" ở Trạng thái hệ thống (trước hiện mã `health.checksheet_feed`).

**Bản d4.27 (Lưu trữ theo năm) — cần dán Code.gs, KHÔNG cần `migrateSchema`:**
- **Tài khoản → Quản trị → Lưu trữ theo năm** (chỉ Quản trị). Chuyển dữ liệu phát sinh của **năm đã kết thúc** sang một tệp Google Sheets riêng `ME_LuuTru_<năm>` trong thư mục **Backups/LuuTru** để app không chậm dần: chỉ số đồng hồ (giữ lần đọc cuối năm mỗi đồng hồ để tính tiếp, giữ chỉ số Cần xem lại), dòng ảnh chỉ số (tệp ảnh vẫn ở Drive), nhật ký thao tác, thao tác đã xong, dòng nhập Excel của lô đã xong.
- **Giữ nguyên:** thiết bị, đồng hồ, tủ/lộ, tem QR, danh mục, kế hoạch, checklist, hợp đồng, kiểm định, phiếu bảo trì/sửa chữa (lý lịch máy), báo cáo đã lưu.
- Chỉ chọn được năm đã kết thúc, **từ 01/02 năm sau** (vd năm 2026 từ 01/02/2027). Máy chủ **tự sao lưu trước** (phải "Đã kiểm chứng"), chép sang tệp lưu trữ rồi mới xóa khỏi bảng chính; mất vài phút; giữ trang mở tới khi xong (đóng giữa chừng thì mở lại → **Chạy tiếp**). Làm ngoài giờ ghi phiếu.
- Tệp lưu trữ có sheet **Tổng kết** (tiêu thụ từng tháng mỗi đồng hồ + cả năm), **Cân bằng** (tổng – nhánh từng tháng), **Thông tin**, và mỗi bảng đã chuyển một sheet. Sau khi lưu trữ, báo cáo Điện nước các tháng của năm đó trong app không còn số — xem trong tệp lưu trữ.
- **THỬ:** link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/claude/optimistic-hamilton-dewikm/apps-script/Code.gs` → dán vào **ME_MayChu_THU** → Lưu → **Triển khai → Quản lý bản triển khai** → bút chì → **Phiên bản mới** `THỬ d4.27` → Triển khai. Năm 2026 chỉ chạy được từ 01/02/2027, nên bây giờ trang chỉ hiện "Chưa có năm nào để lưu trữ".
- **THẬT (sau khi nói "phát hành THẬT"):** như Phần Z3, link raw nhánh `main`, Phiên bản mới `THẬT d4.27`.

**Bản d4.26 (lọc từng đồng hồ + cân bằng đồng hồ tổng – nhánh, theo dõi thất thoát) — cần dán Code.gs, KHÔNG cần `migrateSchema`:**
- **Báo cáo → Điện nước** có ô **Đồng hồ · 计量表** (mặc định Tất cả; đồng hồ nhánh có dấu ↳). Chọn một đồng hồ → báo cáo chỉ của đồng hồ đó (biểu đồ, bảng theo ngày).
- Báo cáo có bảng **Cân bằng đồng hồ tổng – nhánh**: mỗi đồng hồ có nhánh một dòng — Tổng, Cộng nhánh, **Chênh lệch (%)**, Ngưỡng, Kết luận (**Đạt** / **Vượt ngưỡng** / **Nhánh lớn hơn tổng** / Thiếu số liệu / Kỳ chưa kết thúc). Nhánh nhiều cấp: mỗi cấp so với nhánh trực tiếp của nó. Kết luận theo số cả tháng; số từng ngày chỉ tham khảo (tổng và nhánh đọc lệch giờ).
- Chọn **một đồng hồ tổng**: thêm ô **Thất thoát** (đỏ khi vượt ngưỡng), **Phân bổ theo nhánh** (10 nhánh dùng nhiều nhất + các nhánh khác + phần thất thoát), **Cân bằng theo ngày** (ngày vượt ngưỡng chữ đỏ). Có cả trong PDF và Excel (sheet **Cân bằng · 平衡**).
- **Ngưỡng:** mặc định điện **3 %**, nước **5 %**. **Tài khoản → Quản trị → Ngưỡng thất thoát điện nước**: Quản trị sửa ngưỡng chung; Trưởng bộ phận / Quản trị đặt **ngưỡng riêng** cho từng đồng hồ tổng (cũng sửa được ở trang đồng hồ tổng → **Sửa ngưỡng**). Mọi lần sửa hỏi PIN.
- **Chờ bạn xử lý** (Trưởng bộ phận, Quản trị): tháng vừa kết thúc có đồng hồ tổng vượt ngưỡng hoặc nhánh lớn hơn tổng → một dòng, bấm vào mở báo cáo của đồng hồ đó. **Sang tháng sau tự hết.**
- Đồng hồ nhánh phải chọn đúng **Đồng hồ tổng** (Sửa đồng hồ → ô Đồng hồ tổng) thì mới được tính.
- **THỬ:** link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/claude/optimistic-hamilton-dewikm/apps-script/Code.gs` → dán vào **ME_MayChu_THU** → Lưu → **Triển khai → Quản lý bản triển khai** → bút chì → **Phiên bản mới** `THỬ d4.26` → Triển khai. Ctrl+Shift+R → Tài khoản → Thông tin: app + máy chủ **1.0.0-d4.26**. Chưa dán Code.gs thì app vẫn chạy như cũ (không có ô cân bằng, mục ngưỡng không hiện).
- **THẬT (sau khi nói "phát hành THẬT"):** như Phần Z3, link raw nhánh `main`, Phiên bản mới `THẬT d4.26`.

**Bản d4.25 (bảng "Theo ngày" của báo cáo Điện nước kẻ khung từng dòng) — PDF cần dán Code.gs, không cần `migrateSchema`:** bảng **Theo ngày · 按日** kẻ khung **mọi ô** (nhìn ngang không lẫn sang ngày khác), cột **Ngày** nền xám xanh nhạt (cũng là chỗ ngăn nửa trái 1–16 với nửa phải 17–31), giờ đọc sau chỉ số (vd `1 993 818 13:36`) chữ nhạt và nhỏ hơn để tách khỏi số, hàng cao hơn một chút; mỗi loại vẫn vừa **một trang A4**. Bản xem trước trong app cũng vậy (máy tính rê chuột lên dòng thì cả dòng tô xanh nhạt) — phần này tự cập nhật, không cần dán gì.
- **THỬ:** link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/claude/optimistic-hamilton-dewikm/apps-script/Code.gs` → Ctrl+A → Ctrl+C → **ME_MayChu_THU** → `Code.gs` → Ctrl+A → xóa → dán → **Lưu** → **Triển khai → Quản lý bản triển khai** → bút chì → **Phiên bản mới** `THỬ d4.25` → **Triển khai**. Ctrl+Shift+R → **Tài khoản → Thông tin**: app và máy chủ **1.0.0-d4.25**. Thử: Báo cáo → Điện nước → tháng 10 → **PDF**.
- **THẬT (sau khi nói "phát hành THẬT"):** như Phần Z3, link raw nhánh `main`, Phiên bản mới `THẬT d4.25`.

**Bản d4.24 (phối màu "Xanh biển" — kiểu 1 trong 3 kiểu đã xem) chỉ đổi app — không dán Code.gs:** trang chủ chia **3 khu**, mỗi khu một nền nhạt và vạch màu trên đầu: **Lịch tuần này** (xanh dương, ô hôm nay viền xanh), **Thời hạn quan trọng** (vàng hổ phách; chữ "Sắp tới hạn"/"Quá hạn" giữ màu cũ), **các ô chức năng** Thiết bị … Kiểm định (xanh ngọc, gom trong một khung, biểu tượng trong ô màu nhạt); menu trái giữ nền xanh xám của d4.23. Có cả trên iPhone (trừ menu trái — iPhone không có). Mở app → Ctrl+Shift+R (iPhone: đóng hẳn app rồi mở lại) → Tài khoản → Thông tin: app **1.0.0-d4.24**.

**Bản d4.23 (menu trái trên máy tính có màu nhẹ cho rõ) chỉ đổi app — không dán Code.gs:** cột **Danh mục · 功能菜单** có nền xanh xám nhạt, mỗi biểu tượng nằm trong ô trắng nhỏ; mục đang mở là thẻ trắng có vạch navy bên trái và ô biểu tượng navy. iPhone không đổi. Trang THỬ `/ME-thu/`: Ctrl+Shift+R → Tài khoản → Thông tin: app **1.0.0-d4.23** (máy chủ vẫn ghi bản đang chạy — bình thường). Ưng thì nói **"phát hành THẬT"**. Nếu chưa làm Phần Z/Z3 (dán Code.gs d4.22) thì dán luôn Code.gs mới nhất — số bản máy chủ đọc được là bản mới nhất (**1.0.0-d4.24**), các bước khác giữ nguyên.

**Bản d4.22 (báo cáo tháng Điện nước có từng ngày, biểu đồ kiểu mới, mỗi báo cáo gọn trong một mặt A4, lịch tuần/tháng không còn mục "Chỉ số") cần dán Code.gs, không cần `migrateSchema`:** làm **Phần Z** (THỬ) → thử theo **Phần Z2** → ưng thì nói **"phát hành THẬT"** → **Phần Z3** (THẬT). App mới chạy được với máy chủ cũ (chỉ thiếu bảng theo ngày và PDF bố cục mới) nên không cần làm cùng lúc.

**Bản d4.21 (in từ app thay biểu mẫu ISO) cần dán Code.gs, không cần `migrateSchema`:** làm **Phần X** (THỬ) → thử theo **Phần X2** → ưng thì nói **"phát hành THẬT"** → **Phần Y** (THẬT). Bản này: phiếu bảo trì (thay BM-CĐ-03-03), phiếu sửa chữa (thay 04-01 + 04-02), **lý lịch thiết bị** (thay 02-02), lịch bảo trì tháng (thay 03-02), báo cáo Hợp đồng thêm cột dịch vụ + mẫu mới **Nhật ký dịch vụ nhà thầu** (thay 05-06), trang **Tài khoản → Quản trị → Mã biểu mẫu trên PDF** để in mã BM-CĐ-xx trên từng loại PDF.

**Bản d4.20 (bấm Enter là xác nhận) chỉ đổi app — không dán Code.gs:** trong mọi hộp thoại (hỏi lại PIN khi duyệt/ký, nhập lý do, thêm link…) gõ xong bấm **Enter** = bấm nút chính (OK / Xác nhận / Duyệt / Lưu); hộp có nhiều ô thì Enter chuyển sang ô kế tiếp, tới ô cuối mới xác nhận; ô ghi chú nhiều dòng Enter vẫn xuống dòng; đang gõ tiếng Trung (bộ gõ còn khung chọn chữ) Enter chỉ chọn chữ; **Esc** = Hủy. Trang THỬ `/ME-thu/` tự cập nhật: Ctrl+Shift+R → Tài khoản → Thông tin: app **1.0.0-d4.20** (máy chủ vẫn ghi bản đang chạy — bình thường). Bàn phím số của iPhone không có phím Enter, nên trên iPhone vẫn bấm OK như cũ. Chưa dán Code.gs d4.19 (Phần V/W) thì dán luôn bản Code.gs mới nhất — số bản đọc được sẽ là **1.0.0-d4.20**, các bước khác giữ nguyên. Ưng thì nói **"phát hành THẬT"**.

**Bản d4.19 (PDF kế hoạch năm hai phần: Tổng quan năm dạng chấm theo tháng + Việc từng tháng có nội dung checklist, an toàn, người làm, thời gian, ô Đã làm/Ký; chọn in Cả năm / Chỉ tổng quan / Một tháng; tab Kế hoạch năm có hàng T1…T12 "Xem việc từng tháng") cũng cần dán Code.gs mới.** Chưa làm Phần V/W thì làm luôn với mã d4.19 (số bản trong các bước đọc là **1.0.0-d4.19**). Đã làm Phần V/W với d4.18 rồi: chỉ dán Code.gs mới → Lưu → **Phiên bản mới** (`THỬ d4.19` / `THẬT d4.19`), **không** cần chạy lại `migrateSchema`. Bản chốt lưu từ d4.19 có sẵn nội dung từng việc; bản chốt cũ thì PDF lấy nội dung từ kế hoạch hiện tại.

**Bản d4.18 (kế hoạch cho cả loại máy + chốt/duyệt kế hoạch năm) phải nâng máy chủ:** làm **Phần V** (THỬ) → thử theo **Phần V2** → ưng thì nói **"phát hành THẬT"** → **Phần W** (THẬT). Lần này **có** dán `Code.gs`, cấp quyền nếu Google hỏi, **Phiên bản mới**, và **sau cùng** chạy `migrateSchema` (thêm cột `plan_group_id` vào Kế hoạch bảo trì và sheet `AnnualPlans`, schema **1.5.5**). Trước khi `migrateSchema`, app mới vẫn chạy như d4.17 (chưa có nút "Kế hoạch cho cả loại", chưa có khung chốt/duyệt).

## Phần BB — Bản 1.0.0-d4.72: Nút Xóa tài khoản không dùng nữa (25/12/2026)

**Xóa:** Tài khoản → Quản trị → **Người dùng và PIN tạm** → **Hiện tài khoản đã khóa**:
- **Xóa hết tài khoản đã khóa (N)** ở phía trên: xóa cả danh sách một lần.
- **Xóa** ở từng tài khoản: xóa một người.
- App hiện danh sách sắp xóa → bấm **Xóa** → nhập PIN.

**Cần biết:**
- Chỉ Quản trị xóa được, và chỉ xóa được tài khoản **đã khóa**. Tài khoản đang dùng thì bấm **Khóa** trước. Không xóa được chính mình và chủ hệ thống.
- Xóa rồi không lấy lại được. Mã nhân viên cũ dùng lại được cho tài khoản mới.
- PIN, email và vai trò bị xóa. Phiếu bảo trì, sửa chữa, nhật ký và PDF cũ **vẫn ghi tên người làm**.
- **Không xóa dòng bằng tay trong sheet `Users`**: làm vậy phiếu và nhật ký cũ mất tên. Dòng có mã dạng `~KTV01~…` trong sheet là tài khoản đã xóa, cứ để nguyên.

**Cài (làm một lần, sau khi nói "phát hành M&E"):** như 6 bước ở cuối Phần AV, cùng link Code.gs nhánh `main`, Phiên bản mới ghi `THẬT d4.72`. **Không** chạy `migrateSchema`. Dán một lần này là có luôn phần của d4.71. Chưa dán thì app ghi "Chưa có nút Xóa vì máy chủ còn bản cũ".

## Phần BA — Bản 1.0.0-d4.71: Kế hoạch năm từng máy ghi rõ bảo trì phần gì (24/12/2026)

Tệp của bản d4.70 chỉ ghi tên việc ("Bảo dưỡng quý"). Nay tab **Kế hoạch năm** của thiết bị, tệp **PDF** và tệp **Excel** có thêm phần **Nội dung bảo trì từng việc**:
- Mỗi kế hoạch một bảng: hạng mục – tiêu chuẩn, giới hạn đo (nếu có), cách làm và lưu ý, hai tiếng Việt – Trung.
- Phía trên bảng ghi mã kế hoạch, các ngày làm trong năm và mã biểu mẫu của checklist (nếu có).
- Dưới bảng là lưu ý an toàn của kế hoạch.
- Trên app: bấm vào tên kế hoạch để mở danh sách hạng mục. Excel: trang tính **ND**.

**Nội dung lấy từ đâu:** từ **checklist gắn với kế hoạch**, luôn là phiên bản mới nhất. Muốn sửa chữ thì sửa ở Bảo trì → Checklist rồi tải lại tệp.
- Kế hoạch chưa gắn checklist thì tab và tệp ghi "Kế hoạch này chưa gắn checklist nên chưa có hạng mục". Bấm **Gắn checklist** ngay tại đó để chọn mẫu.

Bảng từng lần trong PDF có thêm cột **Mã** kế hoạch, mỗi lần gọn một dòng nên không bị cắt đôi ở cuối trang.

**Cài (làm một lần, sau khi nói "phát hành M&E"):** như 6 bước ở cuối Phần AV, cùng link Code.gs nhánh `main`, Phiên bản mới ghi `THẬT d4.71`. **Không** chạy `migrateSchema`. Chưa dán thì tab và **Tải Excel** đã có nội dung, riêng **Tải PDF** vẫn ra bản cũ chưa có nội dung.

## Phần AZ — Bản 1.0.0-d4.70: Kế hoạch bảo trì năm của từng thiết bị (24/12/2026)

**Xem:** Thiết bị → chọn máy (hoặc quét tem QR) → tab **Kế hoạch năm**. Bấm **‹ ›** để đổi năm.
- Mỗi việc của máy một dải 12 tháng: kế hoạch bảo trì, kiểm định, dịch vụ nhà thầu.
- Bên dưới là từng lần: ngày kế hoạch, ngày làm, số phiếu, người làm, kết quả. Bấm vào là mở phiếu.
- Máy chưa có kế hoạch thì ghi rõ; Trưởng bộ phận, Quản trị thấy nút **Thêm kế hoạch** đã điền sẵn máy.

**Tải tệp khi đoàn ISO kiểm** (tên tệp có mã máy và năm, vd `KeHoachBaoTri_TB-0012_2026`):
- **Tải PDF**: A4 ngang, có logo công ty, mã biểu mẫu, bảng 12 tháng, bảng từng lần và chỗ ký Người lập – Người duyệt. In ra ký là dùng được. Máy nằm trong kế hoạch năm đã duyệt thì tệp ghi số kế hoạch và người duyệt.
- **Tải Excel**: cùng nội dung, hai trang tính (KH: cả năm, TH: từng lần).
- iPhone: bấm tải xong thì bấm tiếp **Mở / Lưu**.

**Mã biểu mẫu trên PDF:** Tài khoản → Quản trị → **Mã biểu mẫu trên PDF** → dòng **Kế hoạch bảo trì năm của một thiết bị**. Để trống thì PDF không in mã.

**Cần biết**
- Lịch chỉ tính từ ngày lập kế hoạch trong app; các tháng trước đó để trống, không báo bỏ sót.
- Dấu ✕ là lần quá ngày mà chưa có phiếu hoặc phiếu chưa xong. Đã làm thật thì ghi vào phiếu của lần đó rồi tải lại tệp.
- Người tải PDF phải có quyền **Xuất** của Thiết bị và quyền xem Bảo trì. Máy đã ngừng sử dụng không có tab này.

**Cài (làm một lần, sau khi nói "phát hành M&E"):** như 6 bước ở cuối Phần AV, cùng link Code.gs nhánh `main`, Phiên bản mới ghi `THẬT d4.70`. **Không** chạy `migrateSchema`. Chưa dán thì tab và **Tải Excel** vẫn dùng được, riêng **Tải PDF** báo máy chủ đang chạy bản cũ.

## Phần AY — Bản 1.0.0-d4.65: Video nền màn đăng nhập, ô đăng nhập gọn (23/12/2026)

**Đổi gì**
- **Ô đăng nhập nhỏ gọn, không che hình:** iPhone là một thẻ thấp nằm dưới hình; máy tính là một thanh mỏng ở đáy màn hình. Có hay không có video đều như vậy.
- **Video nền:** Quản trị tải lên trong app. Video chạy lặp, không tiếng. Video chạy cả ở màn chờ lúc mở app (từ d4.67).
- Video nằm **riêng tư trên Drive của app**, không nằm trong mã app (kho mã để công khai).

**Cài (làm một lần, sau khi nói "phát hành M&E"):** như 6 bước ở cuối Phần AV, cùng link Code.gs nhánh `main`, Phiên bản mới ghi `THẬT d4.65`. **Không** chạy `migrateSchema`. Lần dán này gồm cả d4.63 nếu chưa dán. Chưa dán thì ô đăng nhập vẫn gọn, riêng thẻ video ghi máy chủ đang chạy bản nào.

**d4.66 (chỉ đổi app, không dán Code.gs):** bản d4.65 có lúc báo nhầm "Máy chủ chưa lên bản có video nền" dù máy chủ đã lên d4.65. Nay khung video hỏi thẳng máy chủ. Còn báo máy chủ đang chạy bản cũ hơn d4.65 nghĩa là đã Lưu Code.gs nhưng chưa triển khai: **Triển khai → Quản lý các bản triển khai → bút chì → Phiên bản: Phiên bản mới → Triển khai**, rồi bấm **Thử lại**. Đừng dùng "Triển khai mới" (tạo ra link máy chủ khác, app không dùng link đó).

**d4.67 (chỉ đổi app, không dán Code.gs):** máy còn đăng nhập thì mở app chỉ thấy **màn chờ**, không thấy màn đăng nhập — nay màn chờ cũng chạy video, và ô "Xin chào…" ở giữa hình thành thanh mỏng ở đáy (iPhone: thẻ thấp dưới hình). Hình nét hơn: ảnh cảnh đầu giữ 1920 px, bỏ hiệu ứng phóng to dần khi có video. Video đã tải trước bản này thì **tải lại một lần** (Thay video khác) để ảnh cảnh đầu được làm lại.

**d4.68 (chỉ đổi app, không dán Code.gs):** màn chờ mở app **chạy hết video ít nhất một lượt** rồi mới vào trang chính. Hết lượt mà chưa tải xong thì video lặp lại, tải xong lúc nào vào lúc đó. Người đang vội (vd quét tem ở máy) bấm **Vào ngay**, nút này hiện khi dữ liệu đã sẵn sàng.
- Mỗi lần mở app vì vậy lâu bằng độ dài video (video 8 giây → khoảng 8 giây). Muốn nhanh hơn thì thay video ngắn hơn; video dài thì app chờ tối đa khoảng 20 giây.
- Không có video, máy tắt hiệu ứng chuyển động hoặc máy không chạy được video: vào ngay như trước, không giữ lại. Màn đăng nhập (gõ mã, PIN) không giữ lại.

**d4.69 (chỉ đổi app, không dán Code.gs):** iPhone bật **Chế độ nguồn điện thấp** (pin màu vàng) chặn mọi video tự phát, trước đây chỉ hiện ảnh cảnh đầu. Nay app chạy video ở dạng ảnh động; nếu máy vẫn không cho thì **chạm vào màn hình** là video chạy. Chắc chắn nhất vẫn là tắt chế độ này: Cài đặt → Pin.

**Đặt video:** Tài khoản → Quản trị → **Ảnh nền đăng nhập, trang chủ** → khung **Video nền màn đăng nhập** → **Chọn video** → xem trước → **Dùng video này** → PIN.
- Tệp **MP4 (H.264), tối đa 3 MB**. Quay bằng iPhone thường là .MOV và rất nặng: phải nén trước.
- Để nét trên máy tính, giữ **1920×1080** rồi nén còn dưới 3 MB (8 giây khoảng 2,6 MB); thu nhỏ khung hình sẽ mờ.
- Nên dùng video ngang 16:9, khoảng 5–15 giây, cảnh cuối giống cảnh đầu để lặp không bị giật; chủ thể nằm giữa hơi lệch trái, chừa phần đáy cho thanh đăng nhập.
- Đổi: **Thay video khác**. Bỏ: **Bỏ video** → màn đăng nhập về ảnh nền.

**Cần biết**
- Mỗi máy nhận video sau lần đăng nhập (đồng bộ) kế tiếp, tải một lần rồi giữ trên máy. Máy chưa đăng nhập lần nào chỉ thấy ảnh mặc định.
- iPhone bật **Giảm chuyển động**, Windows tắt **Animation effects** (Settings → Accessibility → Visual effects): hiện ảnh cảnh đầu, không chạy video. Đăng nhập vẫn bình thường. Khung Video nền có dòng nhắc khi máy đang mở bị như vậy.
- **Trạng thái hệ thống** có dòng báo khi tệp video trên Drive bị xóa tay.

## Phần AX — Bản 1.0.0-d4.64: Tem QR — tên đậm, tên dài gọn trong mã QR, bỏ khu vực (23/12/2026)

- Tên **tiếng Việt in đậm**; tên tiếng Trung giữ nét thường.
- Tên rộng hơn mã QR thì tự xuống **2 dòng** và thu cỡ chữ cho vừa bề ngang mã QR, **không cắt chữ**. Chỉ tên quá dài (tem lớn khoảng trên 60 ký tự, tem nhỏ khoảng trên 45) mới rộng hơn mã QR, để chữ còn đọc được — nên rút ngắn tên máy đó trong app.
- **Bỏ dòng khu vực** (vd `KV-014`) ở tem thiết bị và tủ điện. Tem phiếu bảo trì, phiếu sửa chữa, kế hoạch vẫn có mã máy; tem lộ điện vẫn có mã tủ.
- Mã QR, cỡ QR và cỡ tem không đổi: tem đã in vẫn quét được, không phải in lại.

**Chỉ đổi app — không dán Code.gs.** Sau khi phát hành: máy tính bấm **Ctrl+Shift+R** rồi in lại.

## Phần AW — Bản 1.0.0-d4.63: Dùng app như nơi lưu hồ sơ (12/2026)

Công ty đã có hệ thống riêng, app này chỉ để bộ phận lưu và tra hồ sơ, nên các bước thừa được bỏ. Áp dụng khi cấu hình **Bắt buộc gửi duyệt / nghiệm thu** (`approval_required`) đang **Tắt** (mặc định). Bật lại thì mọi thứ như bản d4.62.

**Việc đã làm xong: ghi một lần là thành hồ sơ**
- **Báo sự cố** → đầu trang chọn **Đang hỏng** (như cũ) hoặc **Đã sửa xong**. Đã sửa xong: ghi hiện tượng, mức độ, việc đã làm, giờ sửa xong (điền sẵn bây giờ), chạy thử, ảnh → **Lưu hồ sơ** là Hoàn thành, có mã SC và tem QR. Có dừng máy thì tự chọn giờ dừng.
- **Lập phiếu bảo trì** → chọn **Cần làm** (như cũ) hoặc **Đã làm xong**: máy, nội dung, giờ xong, kết quả → **Lưu hồ sơ**. Việc theo kế hoạch hoặc có checklist, vật tư thì vẫn mở phiếu của nó mà ghi.
- Mất mạng vẫn lưu được, có mạng tự gửi. Trưởng bộ phận, Quản trị ghi thay người khác: **Thêm chi tiết** → **Người làm**.

**Phiếu đang mở: vào là điền được**
- Không phải bấm Bắt đầu trước. Bấm **Bắt đầu sửa / Bắt đầu làm** chỉ khi muốn ghi giờ bắt đầu; không bấm thì giờ bắt đầu **để trống**, app không tự điền.
- Để trống giờ kết thúc thì lấy lúc bấm **Xong / Hoàn thành**. Checklist đủ mục thì Kết quả chung tự ra, chọn lại được.
- Ô ít dùng (chẩn đoán, nguyên nhân, đơn vị ngoài, việc con, giờ công…) gom vào **Thêm chi tiết**. **Đề nghị vật tư** thu gọn ở cuối khung Vật tư, bấm mở khi cần.

**Hồ sơ đã xong**
- Chỉ hiện ô có dữ liệu, không còn dãy ô khóa. Kỹ thuật vẫn thêm được ảnh, biên bản vào hồ sơ đã Hoàn thành.
- Nhập Excel **Sự cố (lịch sử)**: hồ sơ giấy cũ không ghi giờ bắt đầu sửa vẫn nhập được.

**Bớt hỏi PIN:** không hỏi lại PIN khi mở lại phiếu, sửa điều khoản hoặc gia hạn hợp đồng, xác nhận dịch vụ, ban hành kế hoạch năm, duyệt/xác minh hồ sơ. Nhật ký vẫn ghi ai làm, lúc nào. **Vẫn hỏi PIN:** thu hồi kiểm định, đóng hợp đồng, ghi lô Excel, tài khoản, phân quyền, cấu hình, sao lưu, xóa sạch.

**Không đổi:** quyền của từng người, dữ liệu gửi cho Checksheet và ISO, báo cáo, bản in.

**Ai xem được:** phải có tài khoản mới vào app. Ảnh hiện trường và ảnh thiết bị lưu trên Drive kiểu "ai có link đều xem" (để ảnh hiện nhanh trên iPhone); hợp đồng, chứng nhận, bản vẽ, báo cáo thì riêng tư.

**Cài (làm một lần, sau khi nói "phát hành M&E"):** như 6 bước ở cuối Phần AV, dùng cùng link Code.gs nhánh `main`, Phiên bản mới ghi `THẬT d4.63`. **Không** chạy `migrateSchema`. Chưa dán Code.gs thì app vẫn chạy như trước, chưa có nút **Đã sửa xong / Đã làm xong**.

## Phần AV — Đợt rà soát lỗi toàn app, từ bản 1.0.0-d4.56 (12/2026)

Đợt này **chỉ sửa lỗi**: không thêm tính năng, không đổi bố cục, không đổi dữ liệu gửi cho Checksheet và ISO. Rà theo 7 phiên (xem `LO_TRINH_RA_SOAT.md`); cài **một lần** khi xong cả đợt, theo các bước ở cuối phần này.

**d4.56 — Lưu dữ liệu, đồng bộ, mất mạng, ghi trùng**
- Bấm **Lưu** mà mất sóng rồi bấm lại: không còn thành hai hồ sơ (thiết bị, hợp đồng, kế hoạch, báo cáo đã lưu, bản vẽ…).
- Sóng chập chờn mà điện thoại vẫn báo có mạng: việc làm được khi mất mạng (báo sự cố, phiếu bảo trì/sửa chữa, giờ chạy máy, đề nghị và lượng dùng vật tư, thay linh kiện, ghi dịch vụ hợp đồng, nộp chứng nhận, ảnh) tự vào hàng chờ, không mất chữ đã gõ, ảnh không mất và không thành hai.
- Hàng chờ: app đang mở thì tự gửi lại mỗi phút; một phiếu lỗi không chặn phiếu khác; đổi người dùng giữa lúc gửi thì dừng; sửa thêm đúng lúc đang gửi không bị mất; đồng hồ điện thoại chỉnh lùi thì ảnh vẫn đi sau phiếu.
- Mở app bằng PIN lúc máy chủ chậm: có mạng lại thì tự nối và gửi (trước đây phải thoát ra vào lại).
- Bộ nhớ điện thoại lỗi hoặc đầy: báo rõ, không làm mất danh sách trên máy.
- Máy chủ bị Google cắt giữa lúc ghi: thao tác được làm nốt hoặc báo lại đúng, không để dữ liệu ghi một nửa mà máy khác không thấy.

**d4.57 — Thiết bị, khu vực, biểu mẫu, tem QR**
- Sửa hồ sơ mà khu vực, nhà cung cấp, loại hoặc người phụ trách đã ngừng dùng: giá trị đang có vẫn được giữ (trước đây ô trống và bấm Lưu là mất).
- Bản nháp cũ chỉ giữ những ô mình đã đổi, không đè lên thay đổi của người khác.
- Ô số giữ đủ số lẻ đã nhập; thông số thiết bị giữ đơn vị và giá trị chữ.
- Xóa trống ô mã khi sửa (hoặc để trống trong Excel) thì giữ mã cũ, tem đã in vẫn đúng.
- Máy muốn bỏ thì bấm **Lưu trữ**; trạng thái "Ngừng sử dụng" không đặt riêng qua Excel nữa. Máy đã lưu trữ thì ngừng được yêu cầu kiểm định và kế hoạch của nó.
- In QR nhiều hơn 240 máy một lần được; quét tem vật tư, hợp đồng, tủ, lộ được khi mất mạng.
- **Thêm nhiều thiết bị**: mất sóng rồi sửa tiếp và lưu lại không mất phần sửa, không báo trùng mã.
- Lịch bảo trì gửi sang Checksheet: phiếu ghép đúng ngày kế hoạch khi một tháng có nhiều lần.

**d4.58 — Bảo trì, kế hoạch năm, sửa chữa, vật tư trên phiếu**
- Dời hạn một phiếu bảo trì không làm lệch các lần sau của kế hoạch; sửa tên hoặc người làm của kế hoạch không đổi hạn kế tiếp.
- Thay đồng hồ giờ chạy (tick "thay / đặt lại"): mốc bảo dưỡng theo giờ tự dời theo đồng hồ mới. Xóa trống ô giờ chạy trên phiếu thì số ghi nhầm được bỏ.
- Máy đã lưu trữ, kế hoạch đã ngừng: hoàn thành phiếu cuối không sinh phiếu mới.
- Bấm **Hoàn thành** bị báo thiếu thì bổ sung rồi bấm lại được, không còn báo xung đột. Ô số gõ sai được báo ngay dưới ô.
- Sửa việc con khi mất mạng không làm mất người đang được giao.
- Gõ lại nội dung bằng tiếng Trung thay chữ Việt (hoặc ngược lại): màn hiện chữ mới, chữ kia dịch lại.
- Đơn giá vật tư giữ đủ số lẻ; dòng có vật tư đã ngừng dùng vẫn sửa được số lượng.

**d4.59 — Kho vật tư, hợp đồng, kiểm định, lộ điện, Excel**
- Kiểm định: thu hồi chứng nhận nhập nhầm rồi nộp lại bản đúng thì bản đúng thành bản hiện hành, kể cả khi ngày sớm hơn. Ảnh không đọc được, tệp quá lớn được báo rõ tên tệp; bấm nút hai lần không còn thành hai lần kiểm định.
- Hợp đồng: dòng dịch vụ dự kiến đi theo máy và ngày dịch vụ tới (đổi ngày thì dời, bỏ máy thì bỏ, gia hạn thì sang phiên mới); hợp đồng đã kết thúc không còn báo dịch vụ quá hạn; tem hợp đồng vẫn mở được sau khi gia hạn.
- Hợp đồng: đơn giá gõ "1.200.000" được báo ngay ở dòng máy (trước đây lưu thành trống); xóa trống giá trị, đơn giá, chi phí thì được bỏ; ghi lại kết quả dịch vụ không đổi ngày đã làm.
- Ô số gõ kiểu "1.250": app hỏi lại (hiểu là 1,25) trước khi lưu. Hồ sơ đang có số ba chữ số lẻ thì sửa phần khác lưu được bình thường.
- Thêm phụ tải cho lộ điện: nhập sai thì hộp thoại còn nguyên chữ. Gắn linh kiện trên iPhone: gõ tìm thì danh sách rút gọn.
- Nhập Excel: đổi mã khóa hoặc xóa ô bắt buộc được báo ở bước xem trước; máy chủ bận thì dòng còn lại ghi tiếp được; lô còn dòng lỗi bấm ghi lại được; ô tham chiếu tới hồ sơ đã ngừng dùng mà không đổi thì vẫn nhập được.

**d4.60 — Báo cáo, hồ sơ tháng, bản in**
- PDF: chữ nghiêng, chữ đậm không còn lan sang bảng và ô ký; số đo nhỏ (0,00125) in đủ; đầu báo cáo ghi đủ bộ lọc bằng hai thứ tiếng.
- Tổng giờ dừng máy cộng từ thời gian thật, nhiều lần dừng ngắn không còn thành 0 giờ.
- **In hồ sơ tháng**: Google hoặc mạng trục trặc ở bước cuối thì app tự hỏi lại, không phải in lại từ đầu, Drive chỉ có một tệp. Sang màn khác trong lúc in rồi quay lại vẫn thấy tiến độ và nút Mở / Lưu.
- Báo cáo: vào lại thì lấy số liệu mới; đổi kỳ trong lúc đang tải được chạy ngay; Excel, PDF xuất đúng kỳ đang hiện; "Đến ngày" mặc định theo hôm nay.
- Máy dùng chung: người đăng nhập sau không thấy số liệu báo cáo của người trước.

**d4.61 — Đăng nhập, quyền, bảo mật**
- **Cấp PIN tạm** mà mạng rớt đúng lúc đó: app nói rõ PIN không hiện lại được, bấm **Cấp PIN tạm** lần nữa. Lời nhắc ghi đúng số giờ đặt ở Cấu hình.
- **Đổi PIN** mà mạng rớt: app tự gửi lại và vào bằng PIN mới.
- Tài khoản đang bị khóa do nhập sai PIN có cả hai nút **Khóa** và **Mở khóa**.
- **Nhật ký thao tác**: việc của Lộ điện, Báo cáo, Kế hoạch năm nằm đúng mục; người bị tắt quyền xem giá không thấy chi phí trong nhật ký.
- Đăng xuất lúc mất mạng hoặc máy chủ bận: phiên bị thu hồi ngay khi có mạng lại. Người khác đăng nhập trên cùng máy: app tải lại trang, không còn dữ liệu của người trước.

**d4.62 — Sao lưu, khôi phục, tốc độ, lên bản mới**
- **Khôi phục** từ bản tự sao lưu trước khi **Xóa sạch**: dữ liệu vừa lấy lại không còn bị xóa thêm lần nữa; ảnh đã về riêng tư hoặc vào thùng rác được mở lại (nhiều ảnh thì mở dần trong vài giờ). Lưu trữ năm hoặc Xóa sạch đang dở trong bản cũ được hủy.
- **Sao lưu ngay** không còn kẹt "đang chờ"; dọn bản cũ không đụng tới tệp đang dùng làm dữ liệu; sao lưu lỗi thì luôn ghi rõ là lỗi.
- **Lưu trữ theo năm**: mã có số 0 ở đầu và chữ bắt đầu bằng "=" vào tệp lưu trữ đúng nguyên chữ.
- Email nhắc hạn hằng ngày vẫn gửi khi bước dọn nhật ký gặp lỗi.
- **Nhanh hơn khi dữ liệu nhiều**: việc nền sinh phiếu bảo trì (3 giờ một lần) không còn khóa ghi lâu dần theo số phiếu cũ; sửa lịch cả nhóm máy, nhập Excel nhiều dòng, phiếu nhiều bước đều nhanh hơn.
- **Lên bản mới**: app để mở suốt ngày tự lên bản mới. Đang gõ dở thì đợi sang màn khác mới tải lại, không mất chữ. Ô **Phiên bản app tối thiểu** (Trạng thái hệ thống) nay có tác dụng: máy đang chạy bản cũ tự lấy bản mới; không nhận số cao hơn bản máy chủ.
- Bấm **Lưu** rồi sang ngay màn khác trong lúc máy chủ còn đang ghi: không bị kéo về hồ sơ vừa lưu, không mất chữ đang gõ. Máy chủ không nhận thì có báo "Chưa lưu được nội dung vừa gửi".

**Cài (làm một lần, sau khi nói "phát hành M&E"):**
1. App: **Tài khoản → Quản trị → Sao lưu → Sao lưu ngay**, chờ "Đã kiểm chứng".
2. Apps Script `ME_MayChu_THAT` → `Code.gs` → Ctrl+A, Delete → mở `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs` → Ctrl+A, Ctrl+C → dán → **Lưu**.
3. Chọn hàm `healthCheck` → **Chạy** (Google hỏi quyền thì cho phép).
4. **Triển khai → Quản lý các bản triển khai → bút chì → Phiên bản mới → Triển khai.**
5. **Không** chạy `migrateSchema`.
6. Máy tính Ctrl+Shift+R; iPhone đóng hẳn app rồi mở lại → Tài khoản → Thông tin: App và Máy chủ cùng một số bản.

## Phần AU — Bản 1.0.0-d4.55: Thiết bị xếp theo tên máy (17/12/2026)

Trước đây danh sách thiết bị xếp theo **mã**, nên máy nhập ở hai đợt bị tách ra (Máy sấy lạnh #1, #2 ở TB-0007, TB-0008; #3, #4 nhập sau thành TB-0031, TB-0032). Nay xếp theo **tên máy**, số trong tên theo thứ tự (#2 trước #10), cùng tên thì theo mã:

- **Thiết bị**: mặc định **Xếp theo tên máy**; ô bên cạnh bộ lọc chọn được **Xếp theo mã thiết bị** (máy nhớ lựa chọn).
- Các ô **chọn máy** (kế hoạch bảo trì, kế hoạch cho cả loại, báo sự cố, giờ chạy, kiểm định, hợp đồng, tủ/lộ điện), tab **Vật tư theo máy**, **Kế hoạch năm** cũng theo tên máy.
- Máy chủ: báo cáo **Thiết bị** (RPT_EQUIPMENT) và danh sách việc từng tháng của PDF kế hoạch năm theo tên máy.

Cài: app có tác dụng ngay (mở lại app, Ctrl+Shift+R trên máy tính). Báo cáo Thiết bị theo tên máy khi dán Code.gs mới: sao lưu → dán `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs` vào `ME_MayChu_THAT` → Lưu → Triển khai → Quản lý → Phiên bản mới `THẬT d4.55`. **Không** chạy `migrateSchema`.

Mẹo đặt tên: máy cùng loại nên đặt tên chung + số, ví dụ `Máy sấy lạnh #1`, `Máy sấy lạnh #2` (không viết `#01` ở máy này, `số 2` ở máy kia) để đứng liền nhau.

## Phần AT — Bản 1.0.0-d4.54: Lịch bảo dưỡng theo ngày KH năm + cửa đọc cho Checksheet (16/12/2026)

**Kiểu chu kỳ mới "Theo ngày KH năm"** (`DATES`) cho kế hoạch bảo trì: thay cho "mỗi N tháng từ ngày mốc", kế hoạch giữ **đúng danh sách ngày** chép từ Kế hoạch bảo trì năm (Word "KH bảo trì 2027"):

- Form kế hoạch (và **Kế hoạch cho cả loại**, **Sửa cả nhóm**): chọn Kiểu chu kỳ **Theo ngày KH năm** → ô **Ngày theo KH năm** thay ô chu kỳ và ngày mốc. Gõ ngày `dd/mm/yyyy`, cách nhau dấu phẩy hoặc xuống dòng; app xem trước "N ngày" theo năm và báo ngay ngày sai (vd 31/02). Tối đa 400 ngày.
- Phiếu tự sinh trước mỗi ngày 7 ngày (như cũ). Làm xong / hủy phiếu → sang **ngày kế tiếp trong danh sách**. Sửa danh sách không đưa lại ngày đã làm/đã hủy. Hết ngày → trang kế hoạch ghi "Hết ngày trong danh sách — thêm ngày năm sau": đầu năm sau thêm ngày 2028 (sửa kế hoạch, hoặc Xuất Excel → sửa cột → nhập lại).
- Excel mẫu *Kế hoạch bảo trì và checklist*: cột mới **`plan_dates`** (Ngày theo KH năm), `interval_type` = `DATES`, để trống `interval_value`, `anchor_date`.
- Tab **Kế hoạch năm** chấm đúng các ngày trong danh sách.

**Cửa đọc `feed.maintenance` cho app Checksheet:** cùng mã kết nối `FEED_KEY_CS` và link /exec đã dùng cho `feed.equipment` (không cần mã mới). Checksheet đọc được lịch + kết quả bảo trì cả năm (mỗi kế hoạch: máy, tên việc, checklist, từng ngày kế hoạch với trạng thái Đã làm / Trễ / Đang mở / Quá hạn / Bỏ lỡ / Hủy / Kế hoạch, mã phiếu, ngày làm, người làm). Chỉ đọc; phần hiển thị bên Checksheet làm ở phiên Checksheet sau.

**Tệp nhập lại 2027:** `NhapBaoDuong_ME_2027.xlsx` (gửi trong chat, **không** để trong repo) — cùng 29 kế hoạch + 29 checklist (44 bước) như Phần AS, nhưng mỗi kế hoạch là kiểu **Theo ngày KH năm** với **đúng ngày trong 11 tệp Word KH 2027** (vd Tháp giải nhiệt: quý 25/03, 24/06, 23/09, 23/12; năm 25/03; Tủ điện: quý 13/02, 30/04, 08/08, 24/11). Sheet *Huong dan* có bảng tra ngày từng kế hoạch. **Dùng tệp này thay tệp d4.53** (anh chưa nhập tệp cũ).

**Việc anh làm (máy chủ THẬT, ngoài giờ ghi phiếu):**
1. **Sao lưu:** Tài khoản → Quản trị → Sao lưu → **Sao lưu ngay**, chờ trạng thái Đã kiểm chứng.
2. Mở dự án Apps Script `ME_MayChu_THAT` → `Code.gs` → Ctrl+A, Delete → mở `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs` → Ctrl+A, Ctrl+C → dán → **Lưu**.
3. Chọn hàm `healthCheck` → **Chạy** (Google hỏi quyền thì cho phép bằng tài khoản Google M&E).
4. **Triển khai → Quản lý các bản triển khai → bút chì → Phiên bản mới** → mô tả `THẬT d4.54` → **Triển khai**.
5. **Sau cùng** chọn hàm `migrateSchema` → **Chạy** → nhật ký có `schema_version=1.5.9` (thêm cột `plan_dates`).
6. Máy tính: Ctrl+Shift+R trang app (iPhone: đóng hẳn app rồi mở lại) → Tài khoản → Thông tin: App và Máy chủ **1.0.0-d4.54**.
7. Nhập tệp: làm bước 4–5 của Phần AS (mã thiết bị, Thiết bị trước nếu chưa có) với tệp **`NhapBaoDuong_ME_2027.xlsx` mới** → xem trước **73 dòng thêm mới, 0 lỗi** → **Nhập dữ liệu** (PIN).
8. Kiểm tra: Bảo trì → Kế hoạch → mở KH bất kỳ: dòng **Chu kỳ: Theo ngày KH năm · N ngày** và khung **Ngày theo KH năm 2027: …**; tab **Kế hoạch năm** 2027 chấm đúng ngày.

Xem trước báo `interval_type` không hợp lệ, hoặc form không có lựa chọn "Theo ngày KH năm" = chưa chạy `migrateSchema` (bước 5) hoặc chưa Phiên bản mới (bước 4).

## Phần AS — Bản 1.0.0-d4.53: Nhập bảo dưỡng định kỳ 2027 (10/12/2026)

36 mục **"Làm ở = M&E"** của *Danh mục hạng mục kiểm tra 2027* (11 biểu KB) thành **29 kế hoạch bảo trì + 29 mẫu checklist (44 bước)**, nhập bằng tệp Excel Claude gửi trong chat (tệp có dữ liệu công ty nên **không** để trong repo):

- `NhapBaoDuong_ME_2027.xlsx` — mẫu **Kế hoạch bảo trì và checklist**. Mỗi hệ thống × mỗi chu kỳ (tháng / quý / 6 tháng / năm) = một kế hoạch có checklist riêng; tên mẫu bắt đầu bằng mã biểu (`KB-05 · Bảo dưỡng quý – Chiller`). Mỗi bước: hạng mục + tiêu chuẩn; dòng *Lưu ý an toàn* của bước ghi **Cách làm** và **Không đạt** (Việt + Trung). Mục có số đo (cách điện, tiếp địa, lệch tâm, điện dung tụ, thời gian chạy có tải) có thêm bước **Ghi số đo** có giới hạn → ngoài giới hạn tự Không đạt. *Lưu ý an toàn* của kế hoạch ghi theo mã lý do M1–M6.
- Ngày mốc: ngày bảo dưỡng của máy theo lịch Word KH 2027 bên Checksheet, dời khi rơi vào Chủ nhật / lễ / Tết; lần quý (tháng 3·6·9·12), 6 tháng (6·12), năm (12) **trùng ngày** với nhau → dừng máy một lần làm hết. Sheet **Huong dan** của tệp có bảng tra (mã thiết bị, ngày mốc, các ngày năm 2027). Phiếu tự sinh trước hạn 7 ngày.
- `ThietBi_BaoDuong_ME.xlsx` — mẫu **Thiết bị và thông số**, 11 thiết bị/hệ thống với mã gợi ý (`MNK-01`, `MSHT-01`, `MSL-01`, `BTK-01`, `CHL-01`, `HT-THAPBOM`, `MHA-01`, `HT-MAYPHAT`, `HT-KHITHAI`, `TM-01`, `HT-TUDIEN`). Chỉ nhập khi M&E **chưa có** các máy này.
- Bản d4.53 thêm đơn vị **MΩ, kΩ, Ω** (gõ `Mohm`, `ohm` cũng được; `mΩ` mili-ôm không bị đổi thành MΩ) cho số đo trong checklist và thông số thiết bị.

**Việc anh làm (máy chủ THẬT):**
1. Mở dự án Apps Script `ME_MayChu_THAT` → `Code.gs` → Ctrl+A, Delete → mở `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs` → Ctrl+A, Ctrl+C → dán → **Lưu**.
2. **Triển khai → Quản lý các bản triển khai → bút chì → Phiên bản mới** → mô tả `THẬT d4.53` → **Triển khai**. **Không** cần `migrateSchema`.
3. Máy tính: Ctrl+Shift+R trang app → Tài khoản → Thông tin: App và Máy chủ **1.0.0-d4.53**.
4. **Mã thiết bị:** Thiết bị → tìm từng máy. Máy đã có nhưng **mã khác** → mở `NhapBaoDuong_ME_2027.xlsx`, sheet `maintenance_plans`, cột `equipment_code`: Ctrl+H thay mã gợi ý bằng mã thật. Máy **chưa có** → Thiết bị → **Nhập/xuất Excel** → Nhập Excel → chọn `ThietBi_BaoDuong_ME.xlsx` → **Nhập dữ liệu**. Có **nhiều máy cùng loại** (vd 2 máy nén) → chép các dòng kế hoạch của loại đó, đổi mã (dùng chung checklist).
5. Bảo trì → **Nhập/xuất Excel** (mẫu *Kế hoạch bảo trì và checklist*) → Nhập Excel → chọn `NhapBaoDuong_ME_2027.xlsx` → xem trước phải là **73 dòng thêm mới, 0 lỗi** → **Nhập dữ liệu** (PIN).
6. Kiểm tra: Bảo trì → Kế hoạch có 29 kế hoạch KH-…; tab **Kế hoạch năm** 2027 có lịch theo tháng; mở một mẫu checklist xem bước + cách làm hai tiếng.

Báo lỗi `Đơn vị không thuộc danh sách cho phép` ở bước số đo = máy chủ chưa d4.53 (làm lại bước 1–2).

## Phần AR — Bản 1.0.0-d4.52: In hồ sơ tháng — một PDF cả tập (10/12/2026)

Báo cáo → thẻ **In hồ sơ tháng** (chỉ Trưởng bộ phận, Quản trị). Chọn **tháng** (tùy chọn **Khu vực**, **Loại thiết bị**) → **In hồ sơ tháng MM/YYYY** → app hiện thanh tiến độ, máy chủ dựng từng phần rồi trả **một tệp PDF** `HoSo_ME_YYYY-MM.pdf` để in, ký, cất bìa ISO:

- **Trang đầu:** dải đầu (mã biểu mẫu nếu đặt `DOSSIER` trong Mã biểu mẫu PDF, số BC-…, giờ lập), ô tóm tắt, **mục lục** (thứ tự từng mục), **việc chưa xong trong tháng** (phiếu bảo trì tới hạn trong tháng chưa làm, sự cố báo trong tháng chưa xong), **ô ký xác nhận cả tập**.
- **Mỗi phiếu bảo trì / sửa chữa đã xong trong tháng** in từ trang mới, đúng mẫu PDF phiếu như khi in lẻ; ô mã bên phải ghi **Phần N/T**.
- **Bảng kiểm định – hiệu chuẩn** (ngày kiểm định trong tháng) và **bảng dịch vụ nhà thầu** (ngày làm trong tháng), mỗi bảng một trang mới.
- Tháng chưa tới không in được; tháng không có gì → báo "không có phiếu…". Tập quá 300 mục → chọn khu vực hoặc loại thiết bị.
- Máy tính: tệp tự tải về. iPhone: in xong bấm **Mở / Lưu**.
- Ô **Lưu một bản trên Drive** (mặc định tick): bản PDF lưu riêng tư trong thư mục Drive của app `HoSo/YYYY/MM`. Phần **Hồ sơ đã lưu** bên dưới liệt kê theo năm, bấm **Tải về** để lấy lại.
- Đang in mà mất mạng một lúc: app tự hỏi lại, không in trùng. Bấm **Dừng** để bỏ. Để màn mở tới khi xong (tập lớn có thể vài phút).

**Việc anh làm (máy chủ THẬT):**
1. Mở dự án Apps Script `ME_MayChu_THAT` → tệp `Code.gs` → Ctrl+A, Delete.
2. Mở link `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs` → Ctrl+A, Ctrl+C → dán vào `Code.gs` → **Lưu**.
3. **Triển khai → Quản lý các bản triển khai → bút chì → Phiên bản: Phiên bản mới** → mô tả `THẬT d4.52` → **Triển khai**. **Không** cần `migrateSchema`. Nếu Google hỏi cấp quyền (Google Docs/Drive) thì bấm cho phép bằng tài khoản Google M&E.
4. Trên máy tính: Ctrl+Shift+R trang app (iPhone: đóng hẳn app rồi mở lại); Tài khoản → Thông tin: App và Máy chủ đều **1.0.0-d4.52**.
5. Thử: Báo cáo → **In hồ sơ tháng** → chọn tháng có phiếu đã xong → In → mở tệp PDF xem trang đầu và từng phiếu; xem mục **Hồ sơ đã lưu** có dòng vừa in.
6. (Tùy chọn) Tài khoản → Quản trị → **Mã biểu mẫu trên PDF**: điền mã cho 3 dòng "Hồ sơ tháng – …" nếu ISO có mã riêng.

Chưa dán Code.gs: thẻ In hồ sơ tháng không hiện (máy chủ cũ chưa có quyền này).

## Phần AQ — Bản 1.0.0-d4.51: Đơn giản duyệt — lưu là có hiệu lực (09/12/2026)

Cấu hình mới **Bắt buộc gửi duyệt / nghiệm thu** (`approval_required`), **mặc định Tắt**. Khi Tắt (từ lúc dán Code.gs mới):

- **Bảo trì:** không cần Giao việc. Mở phiếu (quét QR, danh sách, lịch) → **Bắt đầu làm** (ai bấm thì nhận việc) → ghi checklist, khung Thực hiện, vật tư → **Hoàn thành** là xong (người làm là người xác nhận; kế hoạch tự sang hạn sau). Trưởng bộ phận vẫn giao việc được nếu muốn.
- **Sửa chữa:** ai cũng báo hỏng → kỹ thuật bấm **Bắt đầu sửa** (không cần phân công) → ghi xử lý, chạy thử → **Xong** là hoàn thành.
- **Lưu là có hiệu lực, không gửi/duyệt:** đề nghị vật tư (lưu là Đã duyệt, sửa tiếp được khi phiếu còn mở), lượng dùng (lưu là Đã xác nhận), linh kiện theo máy, nộp kiểm định (hạn mới có hiệu lực ngay), gia hạn hợp đồng (nút **Áp dụng gia hạn**), ghi dịch vụ hợp đồng, kế hoạch năm (nút **Ban hành**, có mã KHN), tủ/lộ điện (lưu là đã xác minh), bản vẽ (tải lên là bản hiện hành), lô Excel nhạy cảm (người nhập tự ghi được).
- **Giữ nguyên:** nhật ký thao tác (ghi rõ "không bắt duyệt"), PIN khi xóa/đặt lại, quyền theo người/khu vực, khối ký trên PDF.
- Công việc, Bảo trì, Sửa chữa không còn nhóm **Chờ nghiệm thu**. Phiếu/hồ sơ cũ đang chờ duyệt (dữ liệu thử) vẫn đóng được: người làm bấm **Hoàn thành**/**Xong**, hoặc trưởng bộ phận bấm Nghiệm thu/Duyệt như cũ (kể cả việc của mình).
- Muốn quay lại luồng gửi duyệt cũ: Tài khoản → Quản trị → **Trạng thái hệ thống** → Cấu hình → `approval_required` → tick → Lưu (nhập PIN). Bật lại thì mọi thứ y như bản d4.50.

**Việc anh làm (máy chủ THẬT):**
1. Mở dự án Apps Script `ME_MayChu_THAT` → tệp `Code.gs` → Ctrl+A, Delete.
2. Mở link `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs` → Ctrl+A, Ctrl+C → dán vào `Code.gs` → **Lưu**.
3. **Triển khai → Quản lý các bản triển khai → bút chì → Phiên bản: Phiên bản mới** → mô tả `THẬT d4.51` → **Triển khai**. **Không** cần `migrateSchema`.
4. Trên máy tính: Ctrl+Shift+R trang app (iPhone: đóng hẳn app rồi mở lại); Tài khoản → Thông tin: App và Máy chủ đều **1.0.0-d4.51**.
5. Thử: đăng nhập tài khoản kỹ thuật → mở một phiếu bảo trì chưa giao → **Bắt đầu làm** → ghi kết quả → **Hoàn thành** → phiếu thành Hoàn thành ngay.

Chưa dán Code.gs: app mới vẫn chạy luồng gửi duyệt cũ (máy chủ cũ không gửi cấu hình này).

## Phần AP — Bản 1.0.0-d4.50: Tem QR gọn — chữ dưới mã QR (09/12/2026)

Tem QR (In tem QR, cả tem nhỏ 70 × 37 mm và tem lớn 105 × 74 mm) **không còn in** dòng mã hồ sơ (vd `TB-0007`) và dòng loại hồ sơ (`Thiết bị · 设备`). Mã QR nằm giữa phía trên; bên dưới, căn giữa: tên tiếng Việt, tên tiếng Trung, mã khu vực. Dòng "dịch máy · 机器翻译" chỉ hiện trên màn hình, không ra giấy (như trước).

- Tem nhỏ: mã QR 24 mm (trước 28 mm) để đủ chỗ cho chữ bên dưới; tên dài quá một dòng thì cắt bằng "…". Tem lớn: mã QR 48 mm.
- Tem đã in vẫn dùng được (mã QR không đổi).

**Việc anh làm:** không cần dán Code.gs. Trên máy tính Ctrl+Shift+R trang app (iPhone: đóng hẳn app rồi mở lại); Tài khoản → Thông tin: App **1.0.0-d4.50**. In thử một tờ tem nhỏ, quét bằng nút **Quét** trong app xem đọc được không.

## Phần AO — Bản 1.0.0-d4.49: Thêm nhiều thiết bị một lần (09/12/2026)

Bấm **Thêm** ở Thiết bị nay mở **bảng nhập nhiều thiết bị** (máy tính: bảng nhiều cột; iPhone: mỗi máy một thẻ). Điền nhiều dòng rồi bấm **Lưu tất cả** — cả bảng gửi máy chủ **một lần** (một lượt chờ 3–6 giây thay vì mỗi máy một lượt), tối đa 50 máy mỗi lần.

- Chỉ bắt buộc **Tên** (tiếng Việt hoặc tiếng Trung). Ô **Mã** để trống → máy chủ tự cấp TB-xxxx; mỗi máy vẫn có mã, tem QR, hồ sơ riêng như trước.
- Máy tính: **dán từ Excel** — chép nhiều dòng trong Excel (các cột xếp đúng thứ tự cột của bảng), bấm vào ô bắt đầu rồi Ctrl+V. Loại thiết bị, Khu vực khớp theo mã hoặc tên (không cần đúng dấu); không khớp thì ô tô đỏ, ghi chữ đã dán.
- **Nhân đôi dòng**: chép loại, khu vực, hãng, model… sang dòng mới (bỏ tên, mã, serial, số đăng ký).
- Có lỗi (thiếu tên, ngày sai, mã trùng) → **không lưu máy nào**, các dòng lỗi tô đỏ, danh sách lỗi bấm được để tới dòng đó. Sửa rồi bấm Lưu tất cả lần nữa.
- Đang điền mà rời màn: nội dung giữ trên máy, vào lại còn nguyên tới khi lưu xong.
- Nhà cung cấp, hạn bảo hành, người phụ trách, thông số: thêm sau trong hồ sơ từng máy, hoặc dùng link **Biểu mẫu đầy đủ (một thiết bị)** ở đầu bảng.

**Việc anh làm (máy chủ THẬT):**
1. Mở dự án Apps Script `ME_MayChu_THAT` → tệp `Code.gs` → Ctrl+A, Delete.
2. Mở link `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs` → Ctrl+A, Ctrl+C → dán vào `Code.gs` → **Lưu**.
3. **Triển khai → Quản lý các bản triển khai → bút chì → Phiên bản: Phiên bản mới** → mô tả `THẬT d4.49` → **Triển khai**. **Không** cần `migrateSchema`.
4. Trên máy tính: Ctrl+Shift+R trang app; Tài khoản → Thông tin: App và Máy chủ đều **1.0.0-d4.49**.
5. Thử: Thiết bị → **Thêm** → điền 2–3 dòng → **Lưu tất cả** → danh sách có đủ máy mới.

Chưa dán Code.gs mà bấm Lưu tất cả: app báo "Máy chủ chưa cập nhật bản có Lưu tất cả", không ghi gì — dán Code.gs là được (link **Biểu mẫu đầy đủ** vẫn thêm từng máy như cũ).

## Phần AN — Bản 1.0.0-d4.48: Tách điện nước – Phiên 4 (phiên cuối) — xóa dữ liệu thử điện nước, schema 1.5.8 (04/12/2026)

Tách điện nước **xong**: điện nước từ nay chỉ ở **app Checksheet**. Bản này xóa hẳn phần dữ liệu thử điện nước còn nằm ở máy chủ M&E. Việc xóa chạy trong hàm **`migrateSchema`** (một lần bấm), gồm:
- **5 sheet** trong tệp dữ liệu: Meters, MeterSegments, MeterReadings, MeterEvents, UtilityTariffs.
- **Ảnh chỉ số đồng hồ** trên Drive và tài liệu gắn đồng hồ → vào **Thùng rác** của Drive (Google tự xóa sau 30 ngày; không cần khôi phục).
- **Báo cáo Điện nước** đã lưu (cả tệp Excel/PDF/bản chụp) và mẫu báo cáo Điện nước; **tem QR đồng hồ**; **lô nhập Excel** đồng hồ/biểu giá (cả tệp đã tải lên).
- Dòng cấu hình cũ (cửa sổ chốt kỳ, giờ tự sửa chỉ số, ngưỡng thất thoát); dòng nguồn "chỉ số điện nước" trong bảng **Kết nối app ISO**; mã biểu mẫu PDF của báo cáo Điện nước.
- **Phân quyền** nhóm Điện nước → mọi máy đang mở app tự **tải lại dữ liệu một lần** (bình thường, chờ vài giây).
- **Vai trò Đọc điện nước:** tài khoản **chỉ** có vai trò này → thành **Tra cứu** (phải đăng nhập lại); tài khoản còn vai trò khác (vd Kỹ thuật viên) → giữ vai trò khác, vẫn cấp Nhân viên.
- **Xóa sạch** (owner, Dữ liệu hệ thống): nhóm "Điện nước, lộ điện" đổi tên thành **Lộ điện** (tủ, lộ, phụ tải).
- **Trạng thái hệ thống** thêm dòng **Dữ liệu điện nước cũ còn lại** (OK khi đã xóa xong).
- App: bỏ các nhãn chữ và kiểu hiển thị điện nước không còn dùng — không màn nào đổi.

**Máy chủ THẬT: dán Code.gs + Phiên bản mới + `migrateSchema`.** Làm trên máy tính, hồ sơ Chrome M&E, ngoài giờ ghi phiếu (mất khoảng 5 phút):
1. (Khuyên làm, không bắt buộc) App THẬT → **Tài khoản → Quản trị → Sao lưu** → **Sao lưu ngay** → chờ **Đã kiểm chứng**.
2. Mở <https://script.google.com> → dự án **ME_MayChu_THAT** → tệp **Code.gs** → bấm vào vùng mã → **Ctrl+A** → **Delete**.
3. Mở tab mới: <https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs> → **Ctrl+A** → **Ctrl+C** → quay lại tab Apps Script → **Ctrl+V** → **Lưu** (biểu tượng đĩa) → chờ "Đã lưu".
4. Chọn hàm **healthCheck** ở ô chọn hàm → **Chạy**. Nhật ký thực thi lúc này **đúng** khi có:
   - `CẢNH BÁO  schema_version: 1.5.7 (1.5.8)`;
   - `CẢNH BÁO  retired_utilities: …` kèm các số (vd `sheets 5, documents 12, …`) — chính là phần sắp xóa.
5. **Triển khai → Quản lý các bản triển khai** → bút chì → **Phiên bản: Phiên bản mới** → mô tả `THẬT d4.48` → **Triển khai**. Link /exec giữ nguyên.
6. **Sau cùng** chọn hàm **migrateSchema** → **Chạy**. Nhật ký:
   - `migrateSchema xong. Thêm: không có. Đã xóa dữ liệu điện nước cũ: sheets 5, documents …, schema_version=1.5.8` → xong.
   - `migrateSchema CHƯA XONG: đang xóa ảnh điện nước cũ, còn N tài liệu…` (nhiều ảnh, mỗi lần chạy tối đa 4 phút) → bấm **Chạy** lại tới khi ra dòng "migrateSchema xong".
   - Báo lỗi "Đang có đợt Xóa sạch chưa xong" → owner vào app hoàn tất đợt Xóa sạch đó (Tài khoản → Quản trị → Dữ liệu hệ thống) rồi chạy lại.
7. Chạy lại **healthCheck**: `ĐẠT  schema_version: 1.5.8`, `ĐẠT  retired_utilities: 0`, `ĐẠT  retired_subrole: 0`.
8. Mở app THẬT trên máy tính → **Ctrl+Shift+R** → **Tài khoản → Thông tin**: App **1.0.0-d4.48**, máy chủ **1.0.0-d4.48**. iPhone: đóng hẳn app rồi mở lại (app tự tải lại dữ liệu một lần).
9. Thử nhanh:
   - **Tài khoản → Quản trị → Trạng thái hệ thống**: dòng **Dữ liệu điện nước cũ còn lại** = OK, 0.
   - **Người dùng và PIN tạm**: ai trước đây chỉ là Đọc điện nước nay là **Tra cứu** — cần thì **Đổi cấp/vai trò** cho họ (vd Nhân viên + Kỹ thuật viên).
   - **Báo cáo**, **Lộ điện**, **Kết nối app ISO** mở bình thường. Mở tệp Google Sheets dữ liệu của M&E: không còn 5 sheet Meters…UtilityTariffs.

Ghi chú: chưa chạy `migrateSchema` thì app vẫn chạy bình thường như d4.47 (chỉ dòng Trạng thái hệ thống báo dữ liệu cũ còn lại).

---

## Phần AM — Bản 1.0.0-d4.47: Tách điện nước – Phiên 3 — gỡ thao tác điện nước, đồng bộ, tem QR, vai trò Đọc điện nước (04/12/2026)

Máy chủ bỏ phần lõi của điện nước (điện nước chuyển sang **app Checksheet**; dữ liệu điện nước trong M&E là dữ liệu thử, Phiên 4 mới xóa):
- **Thao tác:** bỏ hết — xem điện nước, ghi/sửa chỉ số, sửa nhiều chỉ số một lượt, đồng hồ, sự kiện đồng hồ, biểu giá. Lần đọc đồng hồ còn kẹt trong **Nháp** của máy nào thì ghi "Không còn dùng" → bấm **Xóa**.
- **Đồng bộ:** máy chủ không gửi đồng hồ / chỉ số / biểu giá nữa; app tự xóa các bản ghi đó trên máy ở lần đồng bộ đầu tiên.
- **Tem QR đồng hồ cũ:** quét → "Không tìm thấy hoặc không có quyền xem". Không in được tem đồng hồ nữa (tem Tủ điện, Lộ điện giữ nguyên).
- **Vai trò Đọc điện nước · 抄表员:** bỏ hẳn. **Phân quyền** không còn cột ĐN và nhóm Điện nước. Tài khoản còn vai trò này vẫn đăng nhập được nhưng chỉ còn quyền như **Tra cứu** (xem) cho tới khi Quản trị chọn vai trò khác.
- **Cấu hình** (Trạng thái hệ thống) bỏ 3 mục: cửa sổ chốt kỳ đồng hồ, số giờ tự sửa chỉ số, ngưỡng thất thoát. Dòng cũ còn trong sheet Settings tới Phiên 4 — không ảnh hưởng gì.
- **Trạng thái hệ thống** thêm dòng **Tài khoản còn vai trò Đọc điện nước (đã gỡ)**.

**Máy chủ THẬT: dán Code.gs + Phiên bản mới, không sao lưu, không `migrateSchema`.**
1. Máy tính, hồ sơ Chrome M&E: mở <https://script.google.com> → dự án **ME_MayChu_THAT** → tệp **Code.gs**.
2. Bấm vào vùng mã → **Ctrl+A** → **Delete**.
3. Mở tab mới: <https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs> → **Ctrl+A** → **Ctrl+C** → quay lại tab Apps Script → **Ctrl+V**.
4. Bấm **Lưu** (biểu tượng đĩa) → chờ chữ "Đã lưu".
5. (Nên làm) chọn hàm **healthCheck** ở ô chọn hàm → **Chạy** → Nhật ký thực thi ghi phiên bản **1.0.0-d4.47**, không dòng lỗi.
6. **Triển khai → Quản lý các bản triển khai** → bút chì → **Phiên bản: Phiên bản mới** → mô tả `THẬT d4.47` → **Triển khai**. Link /exec giữ nguyên.
7. Mở app THẬT trên máy tính → **Ctrl+Shift+R** → **Tài khoản → Thông tin**: App **1.0.0-d4.47**, máy chủ **1.0.0-d4.47**. iPhone: đóng hẳn app rồi mở lại.
8. **Tài khoản → Quản trị → Trạng thái hệ thống** → dòng **Tài khoản còn vai trò Đọc điện nước (đã gỡ)**:
   - **OK, số 0** → xong.
   - **Cảnh báo** kèm danh sách mã nhân viên → **Tài khoản → Quản trị → Người dùng và PIN tạm** → tài khoản có nhãn vàng **Đọc điện nước (không còn dùng)** → **Đổi cấp/vai trò** → chọn vai trò mới → **Lưu** → nhập PIN. Gợi ý: người còn đi kiểm tra/sửa máy → cấp **Nhân viên** + **Kỹ thuật viên**; người chỉ cần xem → cấp **Tra cứu**; không còn dùng M&E → **Khóa**. Lưu xong nhãn vàng mất, dòng Trạng thái về OK.
9. Thử nhanh: **Tài khoản → Quản trị → Phân quyền** không còn cột ĐN; **Báo cáo**, **Lộ điện** mở bình thường.

Còn lại: **Phiên 4** — đã xong ở d4.48 (Phần AN).

---

## Phần AL — Bản 1.0.0-d4.46: Tách điện nước – Phiên 2 — gỡ phần điện nước ở máy chủ (03/12/2026)

Máy chủ bỏ các phần phụ của điện nước (điện nước chuyển sang **app Checksheet**; dữ liệu điện nước trong M&E là dữ liệu thử, Phiên 4 mới xóa):
- **Báo cáo:** bỏ mẫu **Điện nước** (còn 8 mẫu: Thiết bị, Bảo trì, Sửa chữa, Vật tư, Lộ điện, Hợp đồng, Kiểm định, Nhật ký dịch vụ nhà thầu). Dòng mẫu Điện nước cũ trong sheet và báo cáo Điện nước đã lưu không còn hiện với ai.
- **Cân bằng / ngưỡng thất thoát** điện nước: bỏ hẳn.
- **Excel:** bỏ mẫu **Đồng hồ + chỉ số** và **Biểu giá** (mẫu **Lộ điện** giữ nguyên).
- **Lưu trữ theo năm** (Tài khoản → Quản trị): chỉ còn chuyển **Nhật ký thao tác, Thao tác đã xong, Dòng nhập Excel đã xong**; không còn bước chỉ số / ảnh chỉ số, tệp lưu trữ không còn sheet Tổng kết / Cân bằng.
- **Kết nối app ISO:** bỏ nguồn **chỉ số điện nước** (mã BM-CĐ-08-01 không còn trong bảng mặc định, còn 14 dòng). Nếu bảng đang lưu có dòng đó, trang **Tài khoản → Quản trị → Kết nối app ISO** hiện dải vàng "Dòng có nguồn không còn dùng…: BM-CĐ-08-01" — bấm **Lưu** (nhập PIN) là bỏ hẳn; chưa bấm thì app ISO cũng không nhận gì từ dòng đó.

**Máy chủ THẬT: dán Code.gs + Phiên bản mới, không sao lưu, không `migrateSchema`.**
1. Máy tính, hồ sơ Chrome M&E: mở <https://script.google.com> → dự án **ME_MayChu_THAT** → tệp **Code.gs**.
2. Bấm vào vùng mã → **Ctrl+A** → **Delete**.
3. Mở tab mới: <https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs> → **Ctrl+A** → **Ctrl+C** → quay lại tab Apps Script → **Ctrl+V**.
4. Bấm **Lưu** (biểu tượng đĩa) → chờ chữ "Đã lưu".
5. (Nên làm) chọn hàm **healthCheck** ở ô chọn hàm → **Chạy** → Nhật ký thực thi ghi phiên bản **1.0.0-d4.46**, không dòng lỗi.
6. **Triển khai → Quản lý các bản triển khai** → bút chì → **Phiên bản: Phiên bản mới** → mô tả `THẬT d4.46` → **Triển khai**. Link /exec giữ nguyên.
7. Mở app THẬT trên máy tính → **Ctrl+Shift+R** → **Tài khoản → Thông tin**: App **1.0.0-d4.46**, máy chủ **1.0.0-d4.46**.
8. Thử nhanh: **Báo cáo** có 8 mẫu, không có Điện nước; **Tài khoản → Quản trị → Kết nối app ISO** mở được (nếu có dải vàng thì bấm Lưu + PIN).

Còn lại: **Phiên 3** gỡ action, đồng bộ, QR, vai trò Đọc điện nước (dán Code.gs); **Phiên 4** sao lưu → xóa dữ liệu thử + schema mới (dán Code.gs + `migrateSchema` + hàm xóa).

---

## Phần AK — Bản 1.0.0-d4.45: Tách điện nước – Phiên 1 — gỡ Điện nước khỏi giao diện app (03/12/2026)

Điện nước từ nay quản lý ở **app Checksheet** (làm sau, ở phiên Checksheet). Dữ liệu điện nước trong M&E là dữ liệu thử, sẽ xóa ở Phiên 4. Phiên 1 chỉ đổi app:
- Trang chủ còn **8 ô** (bỏ ô Điện nước; iPhone 2 cột ô nằm ngang, máy rất hẹp ô dựng đứng); menu trái máy tính bỏ mục Điện nước; trang chủ, lịch không còn "N cần đọc".
- Địa chỉ cũ `#/utilities…` (đánh dấu, link cũ) mở ra trang **"Điện nước không còn dùng trong M&E"**. Quét **tem đồng hồ cũ** báo **"Tem đồng hồ này không còn dùng trong M&E"**.
- Báo cáo: không còn mẫu Điện nước (danh sách, trang chạy, báo cáo đã lưu, lập mẫu mới). Excel: không còn mẫu Đồng hồ / Biểu giá (mẫu **Lộ điện** vẫn còn).
- "Chờ bạn xử lý" không còn báo thất thoát; Tài khoản → Quản trị không còn **Ngưỡng thất thoát**.
- Nháp: lần đọc đồng hồ còn trong hàng chờ ghi **"Không còn dùng"** (xóa nháp đó được).

**Không cần dán Code.gs, không migrateSchema.** Trên máy tính mở app THẬT → Ctrl+Shift+R; Tài khoản → Thông tin: **App 1.0.0-d4.45** (máy chủ vẫn ghi bản cũ là đúng). iPhone: nếu còn thấy ô Điện nước thì đóng hẳn app (vuốt lên khỏi danh sách app) rồi mở lại.

Các phiên sau (mỗi phiên có phần hướng dẫn riêng): **Phiên 2** gỡ báo cáo / Excel / cân bằng / lưu trữ điện nước trên máy chủ (dán Code.gs); **Phiên 3** gỡ action, đồng bộ, QR, vai trò Đọc điện nước (dán Code.gs); **Phiên 4** sao lưu → xóa dữ liệu thử + schema mới (dán Code.gs + `migrateSchema` + hàm xóa).

---

## Phần AJ — Bản 1.0.0-d4.44: rà soát lượt 6 (lượt cuối) — bảo mật phiên, đồng bộ hiện/ẩn bản ghi (02/12/2026)

**Đã rà thêm:**
- **Bảo mật phiên:** token sửa tay trên máy (đổi hạn, đổi mã phiên, sai chữ ký), phiên hết hạn khi đang mở app, Quản trị thu hồi phiên / Đăng xuất mọi máy,
  mở khóa ngoại tuyến sai 5 lần (khóa 15 phút, PIN đúng cũng không mở) và bị khóa lần thứ 3, đăng nhập sai PIN 5 lần (khóa 15 phút cả đăng nhập lẫn
  hỏi lại PIN), hỏi lại PIN quá 5 phút, đổi máy chủ — máy chủ đều chặn đúng; app về màn Đăng nhập đúng lúc.
- **Đồng bộ:** mỗi phiên trong toàn bộ test máy chủ giữ một "máy giả" (tải đầu + nhận thay đổi như app), sau mỗi lần ghi so với một lần tải mới
  (7 077 lần so); thêm kịch bản đổi quyền xem (mẫu báo cáo đổi cấp / ngừng / dùng lại, bản vẽ chờ duyệt → duyệt, gỡ ảnh, sửa bảng quyền, đổi cấp
  người dùng, hợp đồng có giá).

**Đã sửa:**
- **Báo cáo đã lưu theo mẫu bị ẩn/ngừng:** Quản trị đổi "cấp được xem" hoặc ngừng một mẫu báo cáo thì máy người không còn quyền **vẫn hiện các báo cáo
  đã lưu** của mẫu đó (mở ra báo Không có quyền); dùng lại mẫu thì máy **thiếu** các báo cáo đã lưu tới lần tải lại toàn bộ. Nay đổi mẫu là máy mọi
  người cập nhật ngay ở lần đồng bộ sau.
- **Cấu hình hệ thống** (Tài khoản → Quản trị → Trạng thái hệ thống → Cấu hình: Quản trị tự duyệt, cửa sổ chốt kỳ điện nước, giờ tự sửa chỉ số, mã biểu
  mẫu PDF…) trước chỉ xuống máy khi đăng nhập lại hoặc máy chủ lên bản mới — máy đang mở có thể dùng giá trị cũ tới 30 ngày. Nay xuống ở lần đồng bộ sau.
- **Chỉ số điện nước cũ tích lại trên máy:** máy chỉ cần 45 ngày gần nhất + lần đọc mới nhất mỗi đồng hồ, nhưng số cũ hơn (và số đã chuyển sang Lưu trữ
  theo năm) không bao giờ được bỏ khỏi máy → app nặng dần theo năm. Nay mỗi lần đồng bộ app tự dọn theo đúng quy tắc đó (lịch sử đầy đủ vẫn xem ở trang
  đồng hồ khi có mạng).
- **Đổi người trên máy dùng chung:** người trước hết phiên, người sau đăng nhập mà lần tải dữ liệu lỗi giữa chừng thì **vẫn thấy dữ liệu và menu theo
  quyền của người trước**. Nay app nhận ra đổi người và xóa dữ liệu của người trước ngay khi đăng nhập (nháp giữ lại như cũ).
- **Mở khóa ngoại tuyến bị khóa lần thứ 3:** trước chỉ xóa PIN ngoại tuyến và phiên, **dữ liệu vẫn nằm trên máy**; nay xóa luôn dữ liệu (nháp giữ lại).

**Máy chủ THẬT (cần cho 2 mục đầu):** sao lưu không bắt buộc (không đổi dữ liệu), **KHÔNG migrateSchema**:
1. Mở dự án Apps Script **`ME_MayChu_THAT`** (tài khoản Google M&E).
2. Mở link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs` → Ctrl+A, Ctrl+C → dán đè toàn bộ `Code.gs` → Lưu.
3. **Triển khai → Quản lý các bản triển khai → ✏️ → Phiên bản: Phiên bản mới**, mô tả `THẬT d4.44` → Triển khai.
4. Trên máy tính mở app THẬT, Tài khoản → Thông tin: **Máy chủ 1.0.0-d4.44**. Phần app (3 mục sau) có tác dụng ngay khi trang tải bản mới (Ctrl+Shift+R).

---

## Phần AI — Bản 1.0.0-d4.43: rà soát lượt 5 — hai người sửa cùng hồ sơ, hàng chờ offline, quyền theo vai trò (27/11/2026)

**Đã rà thêm:** mở **10 loại biểu mẫu sửa** (Thiết bị, Vật tư, Đồng hồ, Biểu giá, Tủ điện, Lộ điện, Hợp đồng, Kế hoạch bảo trì, Yêu cầu kiểm định, Phiếu báo sự cố) trong lúc người khác lưu trước; nút thao tác (Nghiệm thu…) khi người khác vừa xử lý; **hàng chờ khi mất mạng**: tạo + sửa nối tiếp + gộp, **rớt mạng giữa lúc gửi**, **mất phản hồi** (máy chủ đã ghi mà máy không nhận), người khác sửa trước, **đổi người dùng** khi còn mục chưa gửi — đều đúng (không ghi trùng, không mất, không gửi hộ người khác); mỗi vai trò (Kỹ thuật, Đọc điện nước, Hợp đồng, Xem, Trưởng bộ phận) bấm thử 356 nút thao tác hiện ra — không nút nào bị từ chối "Không có quyền".

**Đã sửa:**
- **Hai người sửa cùng hồ sơ** (lỗi chính): ngoài Thiết bị và Vật tư, mọi biểu mẫu sửa khi người khác đã lưu trước chỉ báo "Xung đột, cần xử lý"; bấm Lưu lại vẫn báo y như vậy — **người dùng mắc kẹt**, phải thoát ra làm lại. Nay mọi biểu mẫu hiện hộp **Xử lý xung đột** (Bản của tôi / Bản máy chủ, ai sửa, lúc nào):
  - **Sửa tiếp trên bản máy chủ**: biểu mẫu mở lại theo bản mới nhất **và tự điền lại các ô bạn đã sửa** (giữ thay đổi của người kia ở các ô khác) → kiểm tra rồi bấm Lưu. Ô mà **người kia cũng vừa sửa** thì giữ giá trị của họ, bên dưới ghi "Bản của tôi: …" để bạn tự chọn (app không tự ghi đè).
  - **Dùng bản máy chủ**: bỏ phần bạn sửa, biểu mẫu hiện bản mới nhất.
  - Thiết bị / Vật tư trước đây "Sửa tiếp" phải gõ lại mọi ô — nay cũng tự điền lại các ô không trùng.
- **Nút thao tác** (duyệt, nghiệm thu, nhận việc…) khi người khác vừa xử lý: nay báo rõ "Hồ sơ vừa được người khác cập nhật — app đã tải bản mới, hãy xem lại rồi thao tác lại" và mở lại màn với bản mới (trước chỉ báo "Xung đột" mà màn vẫn cũ). Hộp thoại sửa (danh mục…) báo đóng rồi mở lại.

**Máy chủ THẬT:** lượt này **chỉ đổi app** — có tác dụng ngay, **không cần dán Code.gs** cho lượt này (vẫn nên dán bản d4.42 như Phần AH nếu chưa dán).

---

## Phần AH — Bản 1.0.0-d4.42: rà soát lượt 4 — dữ liệu lớn, báo cáo, màn hẹp (27/11/2026)

**Đã rà thêm:** dựng dữ liệu cỡ vài năm dùng (1 000 thiết bị, 5 000 phiếu bảo trì × 10 bước = 50 000 kết quả, 30 đồng hồ × 670 ngày = 20 000 chỉ số) rồi đo tải dữ liệu ban đầu, đồng bộ, các màn tính ở máy chủ; gửi chữ dài 60 000 ký tự vào **từng trường** của mọi thao tác ghi (15 239 lượt); đủ 9 mẫu báo cáo với **0 dòng / vài dòng / 600–2 100 dòng** (xem, lưu, Excel, PDF, lọc khu vực trống, khoảng ngày tương lai, mẫu đã ẩn cột); mở mọi màn ở **320 px** (iPhone SE, 6 vai trò) và **1024 px** (máy tính bảng chạm và máy tính nhỏ).

**Đã sửa:**
- **Tải dữ liệu lần đầu bị thiếu khi dữ liệu nhiều** (lỗi chính): app dừng sau 50 trang mà vẫn lưu — khoảng từ 25 000 bản ghi trở lên (vài năm phiếu bảo trì và kết quả checklist) là máy thiếu dữ liệu mà không báo. Nay app tải tới hết; nếu vì lý do gì chưa hết thì báo "Chưa tải hết dữ liệu", giữ nguyên dữ liệu cũ trên máy.
- **Tải dữ liệu nhanh hơn với bảng lớn:** bảng quá lớn để máy chủ giữ trong bộ nhớ đệm (vd 50 000 kết quả checklist) trước bị đọc lại cả bảng ở mỗi trang 500 dòng; nay mỗi trang của bảng đó tới 2 000 dòng (thử: 115 trang → 32 trang, nhanh ~3,5 lần).
- **Checklist dài (khoảng 55 bước trở lên)**: lưu mẫu checklist hoặc lưu kết quả cả phiếu báo **"Lỗi máy chủ"** dù dữ liệu thực ra đã ghi (ô nhật ký thao tác trên Google Sheets tối đa 50 000 ký tự). Nay lưu bình thường.
- **Dán chữ rất dài** (trên 20 000 ký tự) vào ô ghi chú/mô tả: trước báo "Lỗi máy chủ" ở 62 trường (Sheets không nhận ô quá 50 000 ký tự). Nay ô nhập trong app giới hạn 20 000 ký tự, máy chủ báo **"Nội dung quá dài (tối đa 20 000 ký tự)…"** đúng ô; dòng Excel quá dài báo theo số dòng.
- **Lưu trữ theo năm chạy đúng lúc một máy đang tải dữ liệu lần đầu**: máy đó có thể sót một số chỉ số gần đây (vị trí trang bị lệch). Nay máy chủ tìm lại đúng dòng.
- **Báo cáo trên 2 000 dòng xuất Excel**: tệp chỉ gồm 2 000 dòng đầu nhưng không ghi chú → nay ghi rõ ở trang Tóm tắt và Điều kiện lọc.
- Bộ nhớ đệm máy chủ không cắt đôi ký tự biểu tượng (emoji 👍) giữa hai khúc (phòng chữ thành dấu "?").

**Máy chủ THẬT:** phần app có tác dụng ngay. **Nên dán Code.gs** `main` vào `ME_MayChu_THAT` + **Phiên bản mới** `THẬT d4.42` khi tiện (không sao lưu, không `migrateSchema`) — **dán ngay** nếu đang dùng checklist trên ~50 bước. Gồm luôn d4.41 nếu chưa dán. Bước như Phần AF.

---

## Phần AG — Bản 1.0.0-d4.41: rà soát lượt 3 (26/11/2026)

**Đã rà thêm:** xuất Excel → nhập lại nguyên tệp cho **mọi mẫu** (16 mẫu phía máy chủ, 14 mẫu qua tệp .xlsx thật trên trình duyệt) với dữ liệu khó (chữ Trung, mã có số 0 đầu, ngày 29/02, số lẻ, chữ có dấu); giả lập **16 tháng** sinh phiếu bảo trì (cuối tháng 31, tháng 2 năm nhuận 2028, quý, năm, tuần; tác vụ nền chạy hai lần mỗi ngày) — đúng ngày, không trùng, không sót; tìm ra test thỉnh thoảng hỏng.

**Đã sửa:**
- **Chữ tiếng Việt gõ kiểu "Unicode tổ hợp"** (dấu tách rời — Unikey trên Windows có thể đặt chế độ này): nhìn giống hệt chữ thường nhưng máy coi là khác, nên **ô tìm kiếm không thấy** tên đó khi gõ trên iPhone (và ngược lại), xuất Excel rồi nhập lại báo "Cập nhật" giả. Nay mọi chữ được đưa về một dạng: ô nhập của biểu mẫu, ô tìm kiếm, phép so khi tìm (tên cũ đã lưu kiểu tổ hợp vẫn tìm thấy), và máy chủ khi nhận dữ liệu.
- Test cửa đọc Checksheet thỉnh thoảng hỏng (khoảng 1/64 lần) do cách tạo "mã sai" trong test — sửa test (app không lỗi).

**Máy chủ THẬT:** phần app có tác dụng ngay. Dán Code.gs `main` vào `ME_MayChu_THAT` + **Phiên bản mới** khi tiện (máy chủ đưa chữ về một dạng khi lưu) — các bước như Phần AF.

---

## Phần AF — Bản 1.0.0-d4.40: rà soát vòng 2 (26/11/2026)

**Đã rà thêm:** bắn dữ liệu lỗi vào mọi thao tác máy chủ (6 109 lượt ngẫu nhiên + 29 591 lượt làm hỏng từng trường của các request thật trong 254 test, có chụp/khôi phục dữ liệu mỗi lượt) — chỉ 1 chỗ báo "Lỗi máy chủ"; so cách tính kỳ điện nước của app và máy chủ cho mọi ngày 2024–2028 (khớp); mở 87 màn khi **mất mạng** (không lỗi); bấm Lưu khi **để trống** ở 22 biểu mẫu (đều báo đúng ô, không tạo bản ghi rác); Sửa nhiều chỉ số trên đồng hồ đã **thay** (hai giai đoạn).

**Đã sửa:**
- **Bấm Lưu mà không sửa gì** ở biểu mẫu sửa (Thiết bị, Vật tư, Hợp đồng, Đồng hồ, Biểu giá, Tủ điện, Lộ điện, Kế hoạch bảo trì, Sửa phiếu báo sự cố, Yêu cầu / Loại kiểm định, Khu vực / Nhà cung cấp / Danh mục): trước đây vẫn gửi máy chủ (chờ 2–4 giây, tăng phiên bản làm người khác đang sửa cùng hồ sơ bị báo xung đột, thêm nhật ký rỗng). Nay app báo **"Không có thay đổi nào để lưu"** và quay về hồ sơ, không gửi gì.
- **Mẫu checklist** lưu lại y nguyên không còn sinh **phiên bản mới giống hệt**.
- **Sửa nhiều chỉ số**: ngày thay/reset đồng hồ có sẵn số chốt/số mở do sự kiện — dời một số thường vào ngày đó không còn bị báo nhầm "trùng ngày".
- **Hợp đồng**: danh sách thiết bị/dịch vụ gửi sai dạng báo "Dữ liệu chưa hợp lệ" thay vì "Lỗi máy chủ" (app vốn gửi đúng dạng, người dùng không gặp).
- **Biểu giá** để trống Đơn giá: báo ngay **"Bắt buộc nhập"** (trước báo "Giá trị không hợp lệ" sau khi gửi máy chủ).

**Máy chủ THẬT:** dán Code.gs `main` vào `ME_MayChu_THAT` → **Phiên bản mới** `THẬT d4.40` (không sao lưu, không `migrateSchema`) — gồm luôn d4.39 (Sửa nhiều chỉ số) nếu chưa dán. Bước: <https://script.google.com> → **ME_MayChu_THAT** → **Code.gs** → Ctrl+A → Delete → mở <https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs> → Ctrl+A → Ctrl+C → dán → **Lưu** → **Triển khai → Quản lý các bản triển khai** → bút chì → **Phiên bản mới** → **Triển khai** → app Ctrl+Shift+R → **Tài khoản → Thông tin**: máy chủ **1.0.0-d4.40**.

---

## Phần AE — Bản 1.0.0-d4.39: Sửa nhiều chỉ số một lượt (dời ngày / hủy)

**Có gì mới** (Trưởng bộ phận, Quản trị; cần mạng; hỏi PIN): trang đồng hồ → tab **Lịch sử chỉ số** → nút **Sửa nhiều chỉ số** → tick các dòng (hoặc **Chọn hết / bỏ chọn**) → thanh dưới:
- **Dời ngày…**: chọn **+1 / +2 / +3 ngày** (hoặc lùi), **Giờ đọc** (để trống = giữ giờ cũ), xem bảng *Lúc đọc hiện tại → Sau khi dời*, ghi lý do → **Dời ngày** → PIN.
- **Hủy các số đã chọn**: ghi lý do → **Hủy chỉ số** → PIN (vd bỏ số nhập thử).
- App kiểm cả lượt trước khi ghi: có dòng nào không hợp lệ thì **không đổi gì** và hiện danh sách lỗi theo từng chỉ số — trùng ngày với chỉ số khác chưa chọn, làm số sau nhỏ hơn số trước, thời điểm ở tương lai, chỉ số đã hủy, số mở/chốt do sự kiện thay/reset đồng hồ. Mốc gốc (lần đọc đầu tiên) dời được, không hủy được. Ghi một dòng nhật ký cho cả lượt; máy khác nhận ở lần đồng bộ sau.

**Đưa lên máy chủ THẬT** (khoảng 3 phút, không cần sao lưu, không `migrateSchema`):
1. <https://script.google.com> → dự án **ME_MayChu_THAT** → tệp **Code.gs** → Ctrl+A → Delete → mở <https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs> → Ctrl+A → Ctrl+C → dán → **Lưu** (Ctrl+S).
2. **Triển khai → Quản lý các bản triển khai** → bút chì → **Phiên bản mới** → mô tả `THẬT d4.39` → **Triển khai**.
3. Mở app → Ctrl+Shift+R → **Tài khoản → Thông tin**: máy chủ **1.0.0-d4.39**. Chưa dán Code.gs thì nút **Sửa nhiều chỉ số** chưa hiện.

**Sửa 8 số chép sổ giấy lệch ngày (18–25/11/2026):** mở đồng hồ → **Sửa nhiều chỉ số** → **Chọn hết** → bỏ tick dòng **26/11 đã hủy** (dòng đã hủy tự không chọn được) → **Dời ngày…** → **+1 ngày**, **Giờ đọc 08:00** → kiểm bảng: 18/11 → 19/11 08:00 … 25/11 → 26/11 08:00 → lý do "Chép sổ giấy lệch ngày" → **Dời ngày** → PIN. Biểu đồ theo ngày: 22/11 (Chủ nhật) và 24/11 (nghỉ điện) còn khoảng 1 000 kWh.

---

## Phần AD — Bản 1.0.0-d4.38: rà soát toàn app (25/11/2026)

**Đã rà:** chạy toàn bộ 252 test máy chủ + 146 test giao diện; ESLint toàn bộ Code.gs và app (không có hàm/biến chưa định nghĩa); đối chiếu bảng quyền với hàm xử lý; mọi mã lỗi có câu báo hai thứ tiếng; theo dõi quy tắc đồng bộ (mọi lần ghi bảng đồng bộ đều tăng phiên bản để máy khác nhận); mở 87 màn × 6 cấp người dùng × iPhone/máy tính (không lỗi console, không chữ "undefined", không tràn ngang, máy chủ không lỗi nội bộ); dò chèn mã (XSS), tính năng Safari iOS 16.4, ngày giờ UTC/Việt Nam, Lưu trữ theo năm.

**Đã sửa (nhỏ):**
- Ảnh nền: người không phải Quản trị mở thẳng trang Ảnh nền thì báo **Không có quyền** (trước báo nhầm "Máy chủ chưa lên bản có Ảnh nền").
- Ảnh nền: tệp ảnh trên Drive bị xóa tay → **Trạng thái hệ thống** dòng *Ảnh nền đăng nhập, trang chủ* báo CẢNH BÁO "tệp trên Drive đã mất" (app vẫn tự về ảnh mặc định).
- Excel: ngày trong tên tệp tải về theo giờ Việt Nam (trước lùi một ngày nếu xuất lúc 0h–7h sáng).

**Máy chủ:** chỉ dòng Trạng thái hệ thống đổi — dán Code.gs `main` vào `ME_MayChu_THAT` + **Phiên bản mới** khi tiện (nếu chưa làm Phần AC thì làm Phần AC, có `migrateSchema`). Không làm cũng không ảnh hưởng việc dùng hằng ngày.

---

## Phần AC — Bản 1.0.0-d4.37: in thay biểu BM-CĐ-02-01 (danh mục thiết bị) và BM-CĐ-06-05 (danh mục & kế hoạch kiểm định)

**Có gì mới**
- **Hồ sơ thiết bị** (Thiết bị → hồ sơ → **Sửa**, hoặc **Thêm thiết bị**) có 3 ô mới: **Năm đưa vào sử dụng**, ô tick **Thiết bị nghiêm ngặt về an toàn** (Có — thuộc danh mục máy, thiết bị có yêu cầu nghiêm ngặt về an toàn lao động), **Số đăng ký thiết bị** (số đăng ký với cơ quan quản lý). Hồ sơ, **Lý lịch thiết bị** (PDF) hiện đủ 3 ô.
- **Excel thiết bị** (Thiết bị → Excel → Xuất / Tải mẫu / Nhập): sheet `equipment` thêm cột `in_service_year` (ngay sau Năm sản xuất), `strict_safety` (ghi **Có / Không**; để trống = Không) và `registration_no` (giữ dạng chữ, số 0 đầu không mất).
- **Báo cáo → Hồ sơ và linh kiện thiết bị** (in thay **BM-CĐ-02-01**): cột theo thứ tự biểu — Mã thiết bị · Tên · Loại · Model · Hãng · Số serial · **Năm đưa vào sử dụng** · **Công suất (kW)** · Khu vực · Người phụ trách · Mức quan trọng · **Thiết bị nghiêm ngặt (Có/Không)** · Tình trạng; hai cột riêng của app (Linh kiện gắn máy, Sự cố đang mở) để cuối. Ô tóm tắt thêm **Thiết bị nghiêm ngặt: N**.
  - **Năm đưa vào sử dụng** chưa nhập thì lấy năm của **Ngày lắp đặt**.
  - **Công suất (kW)** lấy từ thông số **Công suất điện** ở tab **Thông số** của thiết bị (đơn vị W tự chia 1 000, HP tự đổi ra kW). Chưa có thông số thì ô trống. Nhập nhiều máy một lượt: Excel thiết bị → sheet `equipment_specs`, `spec_key` = `electrical_power`, `value_num` = số, `unit` = `kW`.
- **Báo cáo → Kiểm định** (in thay **BM-CĐ-06-05**): cột theo thứ tự biểu — Mã thiết bị · Thiết bị · **Số đăng ký thiết bị** · Khu vực · Loại kiểm định · Ngày kiểm định · Hiệu lực đến · **Đơn vị kiểm định** · Số chứng nhận · Tình trạng hồ sơ; cột riêng của app (Còn ngày, Trạng thái hạn, Mã yêu cầu, Chi phí) để cuối.
  - **Số đăng ký** lấy từ hồ sơ thiết bị; **Đơn vị kiểm định** lấy từ chứng nhận đang hiệu lực (ô **Đơn vị kiểm định** khi nộp chứng nhận — trước đây ô này tên "Nhà cung cấp"). Đơn vị kiểm định phải có trong **Danh mục chung → Nhà cung cấp**.
- PDF, Excel và bản xem trước của hai báo cáo đều có các cột mới. Mẫu báo cáo nào Quản trị **đã sửa cột** trước đây thì cột mới không tự hiện: Báo cáo → **Xuất mẫu** (mở danh sách mẫu báo cáo) → bấm mẫu → tick thêm cột mới → **Lưu**.

**Đưa lên THẬT** (`ME_MayChu_THAT`, link raw nhánh `main`). Làm ngoài giờ ghi phiếu, trên máy tính:
1. App → **Tài khoản → Quản trị → Sao lưu** → **Sao lưu ngay** → chờ "Đã kiểm chứng".
2. <https://script.google.com> → dự án **ME_MayChu_THAT** → tệp **Code.gs** → Ctrl+A → Delete → mở <https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs> → Ctrl+A → Ctrl+C → dán → **Lưu** (Ctrl+S).
3. Chọn hàm **`healthCheck`** → **Chạy**. Dòng `schema_version` báo CẢNH BÁO `1.5.6 (1.5.7)` là đúng lúc này.
4. **Triển khai → Quản lý các bản triển khai** → bút chì → Phiên bản: **Phiên bản mới** → mô tả `THẬT d4.37` → **Triển khai**. Link `/exec` giữ nguyên.
5. **Sau cùng** chọn hàm **`migrateSchema`** → **Chạy** → Nhật ký: `migrateSchema xong. Thêm: Equipment(in_service_year,strict_safety,registration_no). schema_version=1.5.7`.
6. Chạy lại **`healthCheck`**: `schema_version` = 1.5.7 ĐẠT.
7. Mở app → Ctrl+Shift+R → **Tài khoản → Thông tin** ghi `1.0.0-d4.37` (iPhone: đóng hẳn app rồi mở lại). Trước bước 5, form thiết bị chưa có 3 ô mới và mẫu Excel chưa có 3 cột — bình thường.

**Điền dữ liệu**
1. Nhiều máy: **Thiết bị → Excel → Xuất Excel** → điền cột `in_service_year`, `strict_safety` (Có/Không), `registration_no`; công suất điền ở sheet `equipment_specs` (thêm dòng `equipment_key` = mã thiết bị, `spec_key` = `electrical_power`, `value_num`, `unit` = `kW`) → **Nhập Excel** → xem trước → **Nhập dữ liệu**.
2. Từng máy: hồ sơ → **Sửa** → 3 ô mới → **Lưu**; công suất ở tab **Thông số → Thêm thông số → Công suất điện**.
3. Kiểm: **Báo cáo → Hồ sơ và linh kiện thiết bị → Xem** → PDF / Xuất Excel; **Báo cáo → Kiểm định → Xem** → PDF / Xuất Excel. Mã biểu mẫu in ở góc phải: Tài khoản → Quản trị → **Mã biểu mẫu trên PDF** → `RPT_EQUIPMENT` = `BM-CĐ-02-01`, `RPT_INSPECTIONS` = `BM-CĐ-06-05`.

---

## Phần AB — Bản 1.0.0-d4.36: Quản trị tự thay ảnh nền màn đăng nhập và trang chủ

**Có gì mới** (giống app ISO bản 1.0.0-d3.3)
- **Tài khoản → Quản trị → Ảnh nền đăng nhập, trang chủ** (chỉ Quản trị cấp 4): hai khung **Màn đăng nhập** (ảnh ở đầu màn đăng nhập và màn chờ lúc mở app) và **Trang chủ** (ảnh sau logo, tên, ngày). Mỗi khung: xem trước đúng phần ảnh hiện trên iPhone, nút **Chọn ảnh / Thay ảnh khác**, nút **Dùng ảnh mặc định** (về ảnh có sẵn trong app). Đổi ảnh hỏi PIN.
- Ảnh chụp iPhone dùng được ngay: app tự thu nhỏ còn khoảng 1600 px (JPEG) trước khi gửi. Ảnh lưu **riêng tư trên Drive của máy chủ M&E** (thư mục dữ liệu app), **không đưa lên repo/trang công khai**; mỗi máy chủ (THỬ, THẬT) giữ ảnh riêng.
- Mọi máy nhận ảnh mới ở **lần đồng bộ kế tiếp** rồi giữ trong bộ nhớ của trình duyệt trên máy → màn đăng nhập dùng ảnh mới cả khi chưa đăng nhập, mở app không chớp ảnh cũ. Máy **chưa đăng nhập lần nào** (hoặc vừa xóa dữ liệu trình duyệt) thấy ảnh mặc định tới khi đăng nhập.
- Bộ nhớ riêng của M&E (`me.bg` / cache `me-bg`; trang THỬ `me_thu.bg` / `me_thu-bg`) — không đụng app ISO, THỬ và THẬT không lẫn ảnh.
- Trạng thái hệ thống có dòng **Ảnh nền đăng nhập, trang chủ** (ảnh riêng / ảnh mặc định); Nhật ký thao tác ghi mỗi lần đổi (`bg.set`).

**Đưa lên máy chủ** (THỬ trước: `ME_MayChu_THU`, link raw nhánh `claude/tender-hamilton-5ff7ki`; THẬT sau khi nói "phát hành THẬT": `ME_MayChu_THAT`, link raw nhánh `main`). **Không cần `migrateSchema`.**
1. <https://script.google.com> → dự án máy chủ → tệp **Code.gs** → Ctrl+A → Delete → mở link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/<nhánh>/apps-script/Code.gs` → Ctrl+A → Ctrl+C → dán → **Lưu** (Ctrl+S).
2. **Triển khai → Quản lý các bản triển khai** → bút chì → Phiên bản: **Phiên bản mới** → mô tả `THỬ d4.36` (THẬT: `THẬT d4.36`) → **Triển khai**. Link `/exec` giữ nguyên.
3. Mở app → Ctrl+Shift+R (máy tính) → **Tài khoản → Thông tin** ghi máy chủ `1.0.0-d4.36`. Chưa dán Code.gs mà mở trang Ảnh nền thì app báo "Máy chủ chưa lên bản có Ảnh nền".

**Thay ảnh** (iPhone hoặc máy tính, tài khoản Quản trị):
1. **Tài khoản → Quản trị → Ảnh nền đăng nhập, trang chủ**.
2. Khung **Màn đăng nhập** → **Chọn ảnh** → chọn ảnh (nên ảnh ngang, nhà máy ở giữa) → xem trước → **Dùng ảnh này** → PIN → nhãn đổi thành **Ảnh riêng**.
3. Khung **Trang chủ** → làm như trên (PIN còn hạn 5 phút thì không hỏi lại) → về **Trang chủ** thấy ảnh mới ngay.
4. Kiểm: **Đăng xuất** → màn đăng nhập ảnh mới; tắt hẳn app rồi mở lại → màn chờ, màn đăng nhập ảnh mới ngay từ đầu.
5. Máy khác (iPhone người dùng): mở app → đăng nhập/đồng bộ một lần → lần sau màn đăng nhập ảnh mới.
6. Quay về ảnh cũ: bấm **Dùng ảnh mặc định** ở khung tương ứng → xác nhận → PIN.

---

## Phần AA — Bản 1.0.0-d4.35: nối app ISO (cửa đọc `feed.isoEvidence`), mã biểu ISO của checklist, cột Ca / Phản hồi ở sổ dừng máy

**Có gì mới**
- **Cửa chỉ-đọc cho app ISO** (`feed.isoEvidence`, hợp đồng ở Phần K hướng dẫn của repo ISO): app ISO hỏi mỗi giờ "mã biểu nào có hồ sơ vào ngày nào" trong 400 ngày gần nhất. Chỉ trả **mã biểu, ngày, số hồ sơ** — không tên thiết bị, giá, người, ảnh. Khóa bằng **mã kết nối riêng** `FEED_KEY_ISO` (khác mã của Checksheet), tạo bằng hàm **`adminCreateFeedKeyIso`**.
- **Tài khoản → Quản trị → Kết nối app ISO** (chỉ Quản trị): bảng **Mã biểu ISO → lấy ngày có hồ sơ từ đâu** (mặc định đúng bảng Phần K của app ISO: 02-01/02-02 thiết bị, 03-01/03-02 kế hoạch bảo trì, 03-03 phiếu bảo trì nghiệm thu, 04-01 ngày báo sự cố, 04-02/04-03 ngày hoàn thành sửa chữa, 05-06 dịch vụ hợp đồng, 06-05 kiểm định, 05-01 vật tư, 06-01 kiểm định loại Hiệu chuẩn, 08-01 chỉ số điện nước, 09-09 kiểm định dụng cụ an toàn, 14-01 báo cáo bảo trì / sửa chữa đã lưu). Mỗi dòng hiện **số ngày có hồ sơ, ngày gần nhất** — đúng như app ISO sẽ nhận. Sửa được: đổi nguồn, thêm/xóa dòng, **Xem trước**, **Lưu** (PIN). Dòng `iso_form_map` ở Trạng thái hệ thống dẫn sang trang này.
- **Bảo trì → Mẫu checklist → ô Mã biểu mẫu ISO**: phiếu bảo trì dùng mẫu này (khi nghiệm thu) được tính cho **mã của checklist** (vd 9 checklist BM-CĐ-03-03a…i, BM-CĐ-07-08, 07-09); checklist không có mã thì tính cho BM-CĐ-03-03. PDF phiếu bảo trì in mã của checklist thay mã chung. Đổi mã = phiên bản mới của mẫu (như sửa mẫu). Excel mẫu kế hoạch: sheet `checklists` có cột `form_code`.
- **Sổ dừng máy BM-CĐ-04-03** (Báo cáo → **Sự cố và sửa chữa**, xem trước, PDF, Excel) thêm 2 cột: **Ca** — ca lúc máy dừng (máy không dừng thì lúc báo), theo giờ bắt đầu các ca ở Cấu hình `shift_starts` (mặc định `06:00,14:00,22:00` = Ca 1, 2, 3; ca cuối qua nửa đêm: 02:00 thuộc ca 3 hôm trước); **Phản hồi (phút)** — từ lúc báo tới lúc bắt đầu sửa.

**Đưa lên máy chủ** (THỬ trước: `ME_MayChu_THU`, link raw nhánh `claude/beautiful-darwin-29uitm`; THẬT sau khi nói "phát hành THẬT": `ME_MayChu_THAT`, link raw nhánh `main`). Làm ngoài giờ ghi phiếu, trên máy tính:
1. App → **Tài khoản → Quản trị → Sao lưu** → **Sao lưu ngay** → chờ "Đã kiểm chứng".
2. <https://script.google.com> → dự án máy chủ → tệp **Code.gs** → Ctrl+A → Delete → mở link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/<nhánh>/apps-script/Code.gs` → Ctrl+A → Ctrl+C → dán → **Lưu** (Ctrl+S).
3. Chọn hàm **`healthCheck`** → **Chạy** (không hỏi quyền mới). Dòng `schema_version` báo CẢNH BÁO `1.5.5 (1.5.6)` là đúng lúc này.
4. **Triển khai → Quản lý các bản triển khai** → bút chì → Phiên bản: **Phiên bản mới** → mô tả `THỬ d4.35` (THẬT: `THẬT d4.35`) → **Triển khai**. Link `/exec` giữ nguyên.
5. **Sau cùng** chọn hàm **`migrateSchema`** → **Chạy** → Nhật ký: `migrateSchema xong. Thêm: ChecklistTemplates(form_code). schema_version=1.5.6`.
6. Chạy lại **`healthCheck`**: `schema_version` = 1.5.6 ĐẠT; dòng mới **`iso_feed` = OFF** (chưa có mã kết nối).
7. Mở app → **Tài khoản → Thông tin** ghi `1.0.0-d4.35` (màn báo lỗi thì bấm **Tải lại bản mới**; máy tính Ctrl+Shift+R).

**Nối app ISO** (app ISO chỉ có THẬT → nối với M&E **THẬT**; THỬ chỉ để xem trước trang Kết nối):
1. Trình soạn Apps Script của **`ME_MayChu_THAT`** → chọn hàm **`adminCreateFeedKeyIso`** → **Chạy** → **Nhật ký thực thi** có dòng "Mã kết nối cho app ISO: …" → chép **cả dãy ký tự** sau dấu hai chấm (khoảng 43 ký tự). Chạy lại lúc nào cũng in lại đúng mã đó. **Không gửi mã qua chat.**
2. Chép **link `/exec`** của `ME_MayChu_THAT` (Triển khai → Quản lý các bản triển khai → URL ứng dụng web).
3. App **ISO** trên máy tính → **Tài khoản → Quản trị → Kết nối M&E / Checksheet** → thẻ **App M&E** → dán link `/exec` và mã → **Thử kết nối** → khung xanh "Kết nối được: N dòng ngày, ghép được M biểu" → **Lưu** → PIN.
4. App **M&E** → **Tài khoản → Quản trị → Kết nối app ISO**: khung xanh "Đã tạo mã kết nối"; cột **400 ngày gần nhất** có số ngày ở các mã đã có hồ sơ. `healthCheck` bên M&E: `iso_feed` = ON.
5. Mã biểu bên app ISO báo "không có trong danh mục" hoặc "biểu in từ app chưa nhận ngày nào" → sửa mã ở trang **Kết nối app ISO** (bảng) hoặc ở **Mẫu checklist** (ô Mã biểu mẫu ISO) cho khớp danh mục ISO.

**Việc nên làm sau khi nối**
- **Bảo trì → Mẫu checklist**: mở từng mẫu → điền **Mã biểu mẫu ISO** đúng như danh mục (vd BM-CĐ-03-03a cho checklist máy nén khí) → Lưu.
- **Tài khoản → Quản trị → Trạng thái hệ thống → Cấu hình** → dòng **Giờ bắt đầu các ca** (`shift_starts`) → Sửa → giờ bắt đầu ca của nhà máy, cách nhau dấu phẩy, tăng dần (vd hai ca 12 giờ: `07:00,19:00`) → PIN.
- **Tài khoản → Quản trị → Mã biểu mẫu trên PDF**: dòng **Sự cố và sửa chữa** (`RPT_REPAIRS`) điền `BM-CĐ-04-03` nếu muốn PDF sổ dừng máy in mã biểu.
- Lộ mã: xóa thuộc tính `FEED_KEY_ISO` (Cài đặt dự án → Thuộc tính tập lệnh) → chạy lại `adminCreateFeedKeyIso` → nhập mã mới bên app ISO.

---

## Phần Z — Đưa d4.22 lên THỬ (`ME_MayChu_THU`)

1. Trang THỬ tự cập nhật app: mở <https://luongquangdao8386-ops.github.io/ME-thu/> → Ctrl+Shift+R → **Tài khoản → Thông tin**: Phiên bản app **1.0.0-d4.24**.
2. Mở link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/claude/lucid-goodall-x1vb66/apps-script/Code.gs` → Ctrl+A → Ctrl+C.
3. <https://script.google.com> → dự án **ME_MayChu_THU** → `Code.gs` → Ctrl+A → xóa → dán → **Lưu**.
4. **Triển khai → Quản lý bản triển khai** → bút chì → **Phiên bản mới** → Mô tả `THỬ d4.22` → **Triển khai** (giữ nguyên link).
5. Không cần `migrateSchema`, không cần cấp quyền mới.
6. App THỬ: Ctrl+Shift+R → **Tài khoản → Thông tin**: máy chủ **1.0.0-d4.24** (d4.22, d4.23 cũng được).

### Phần Z2 — Thử trên THỬ (máy tính)

1. **Trang chủ → Lịch tuần:** không còn ô "Chỉ số · 抄表" ở các ngày (ô **Điện nước** của lưới 9 mục vẫn ghi số đồng hồ cần đọc). **Lịch tháng** cũng không còn loại "Chỉ số".
2. **Báo cáo** (danh sách mẫu, máy tính): ô **Từ ngày** `01/10/2026`, **Đến ngày** `31/10/2026` → bấm **Điện nước** → bản xem trước bên phải là **tháng 10** (trước đây luôn ra tháng hiện tại nên "không ra dữ liệu"). Bấm **Tạo báo cáo**.
3. Trang báo cáo: kỳ **1 tháng** có ô chọn **‹ Tháng 10/2026 ›** — bấm ‹ › để đổi tháng (không đi quá tháng hiện tại). Khoảng khác (vd 05/10–20/10) dùng **Tùy chọn**; khoảng ≤ 2 tháng cũng có từng ngày.
4. Mỗi loại một trang riêng: trang **Điện · 电**, trang **Nước · 水**. Mỗi trang:
   - Dải đầu một hàng: **logo công ty | tên báo cáo + loại | mã biểu mẫu, số, thời gian lập**; dưới là một dòng nhỏ (kỳ, khu vực · người lập).
   - Ô tóm tắt thấp: **Tiêu thụ trong kỳ · Trung bình mỗi ngày · Ngày cao nhất · Ngày đủ số liệu** (vd 29/31), thêm Kỳ trước, Chi phí nếu có.
   - **Biểu đồ theo ngày** kiểu mới: cột bo góc, đường nét đứt = trung bình ngày, dải xám nhạt = Chủ nhật, số ghi trên cột ngày cao nhất; rê chuột/chạm vào cột thấy ngày và số. Ngày thiếu số đo là vòng tròn nhỏ dưới đáy; ngày chưa tới để trống.
   - **Bảng theo ngày** chia hai nửa (ngày 1–16 | 17–31): Ngày + thứ, **Chỉ số đầu ngày** (giờ đọc), **Tiêu thụ**. Ngày thiếu số ghi **—**, hôm nay **…**, ngày chưa tới để trống, ngày cao nhất chữ đậm. Có 2–4 đồng hồ cùng loại thì mỗi đồng hồ một cột + cột **Tổng** (đồng hồ nhánh có dấu ↳, không cộng vào Tổng).
   - **Chi tiết đồng hồ** (chỉ số trước/mới kèm giờ đọc, tiêu thụ), chú thích cách tính, khối **Người lập / Người duyệt**.
   - Cách tính mỗi ngày: số đầu ngày hôm sau − số đầu ngày đó (số đầu ngày = lần đọc hợp lệ đầu tiên trong 24 giờ sau 00:00). Thiếu một lần đọc thì **hai ngày** quanh đó không có số — không chia đều, không đoán.
5. **PDF**: bấm **PDF** → tệp có **2 trang A4 dọc** (Điện một trang, Nước một trang), biểu đồ giống trên màn. Lọc **Loại = Điện** thì chỉ một trang.
6. **Xuất Excel**: thêm sheet **Theo ngày · 按日** (mỗi dòng một ngày: chỉ số đầu ngày, tiêu thụ từng đồng hồ, tổng từng loại).
7. Báo cáo khác (Thiết bị, Bảo trì, Sửa chữa…), phiếu BT/SC, lý lịch thiết bị, kế hoạch năm: phần đầu cũng gọn thành **một dải** (logo | tiêu đề | mã biểu mẫu, số, thời gian lập) — bảng chi tiết lên cao hơn, ít trang hơn.
8. Màn **Điện nước** (UT-01): biểu đồ theo kỳ cũng đổi sang kiểu mới.

## Phần Z3 — Phát hành d4.22 lên THẬT (sau khi nói "phát hành THẬT")

1. Claude đẩy đúng bản đã thử lên `main` của repo ME. Chờ 2–3 phút (Actions xanh).
2. Mở `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs` → Ctrl+A → Ctrl+C.
3. <https://script.google.com> → **ME_MayChu_THAT** → `Code.gs` → Ctrl+A → xóa → dán → **Lưu** → **Triển khai → Quản lý bản triển khai** → bút chì → **Phiên bản mới** → `THẬT d4.22` → **Triển khai**.
4. Không cần `migrateSchema`. App THẬT: Ctrl+Shift+R → Tài khoản → Thông tin: app và máy chủ **1.0.0-d4.24** (d4.22, d4.23 cũng được). Trên iPhone: đóng hẳn app rồi mở lại (gặp lỗi bấm **Tải lại bản mới**).

## Phần X — Đưa d4.21 lên THỬ (`ME_MayChu_THU`)

1. Trang THỬ tự cập nhật app: mở <https://luongquangdao8386-ops.github.io/ME-thu/> → Ctrl+Shift+R → **Tài khoản → Thông tin**: Phiên bản app **1.0.0-d4.21**.
2. Mở link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/claude/bieu-iso-pdf/apps-script/Code.gs` → Ctrl+A → Ctrl+C.
3. <https://script.google.com> → dự án **ME_MayChu_THU** → `Code.gs` → Ctrl+A → xóa → dán → **Lưu**.
4. **Triển khai → Quản lý bản triển khai** → bút chì → **Phiên bản mới** → Mô tả `THỬ d4.21` → **Triển khai** (giữ nguyên link).
5. Không cần `migrateSchema`. Mẫu báo cáo mới **Nhật ký dịch vụ nhà thầu** tự thêm trong vòng 3 giờ (trigger nền). Muốn có ngay: ô chọn hàm → **`migrateSchema`** → **Chạy** (an toàn, chỉ thêm mẫu còn thiếu; nhật ký ghi `Thêm: không có`).
6. App THỬ: Ctrl+Shift+R → **Tài khoản → Thông tin**: máy chủ **1.0.0-d4.21**.

Chưa làm Phần V (d4.18) trên THỬ thì làm Phần V với mã này (có `migrateSchema`) — PDF lịch tháng cần kế hoạch năm của d4.18.

### Phần X2 — Thử trên THỬ (máy tính, tài khoản Quản trị)

1. **Tài khoản → Quản trị → Mã biểu mẫu trên PDF** → điền (để trống ô nào thì PDF đó không in mã):

   | Loại PDF | Mã |
   | --- | --- |
   | Kế hoạch bảo trì năm (cả năm, tổng quan) | BM-CĐ-03-01 |
   | Lịch bảo trì tháng (PDF một tháng) | BM-CĐ-03-02 |
   | Phiếu bảo trì | BM-CĐ-03-03 |
   | Phiếu sửa chữa | BM-CĐ-04-02 (phiếu gộp cả yêu cầu 04-01) |
   | Lý lịch thiết bị | BM-CĐ-02-02 |
   | Hồ sơ và linh kiện thiết bị `RPT_EQUIPMENT` | BM-CĐ-02-01 |
   | Sự cố và sửa chữa `RPT_REPAIRS` | BM-CĐ-04-03 |
   | Kiểm định `RPT_INSPECTIONS` | BM-CĐ-06-05 |
   | Hợp đồng thuê ngoài `RPT_CONTRACTS` | BM-CĐ-05-06 |
   | Nhật ký dịch vụ nhà thầu `RPT_CONTRACT_SERVICES` | BM-CĐ-05-06 |

   → Lý do → **Lưu** → PIN. (Ở Trạng thái hệ thống, dòng "Mã biểu mẫu in trên PDF" có nút Sửa dẫn sang trang này.)
2. **Phiếu bảo trì:** Bảo trì → mở một phiếu đã làm → **Xuất PDF**. Thấy: Kế hoạch bảo trì, Lưu ý an toàn, Dừng máy (từ → đến), Giờ chạy lúc làm, Thời gian công, Gửi nghiệm thu, Nghiệm thu; checklist có cột **Giới hạn**; bảng **Vật tư – phụ tùng sử dụng**; **Thay, lắp, tháo linh kiện** (nếu phiếu có thay); khối ký **Người thực hiện · Người nghiệm thu · Sản xuất xác nhận**; mã BM-CĐ-03-03 ở góc phải và chân trang.
3. **Phiếu sửa chữa:** Sửa chữa → mở phiếu đã xong → **Xuất PDF**. Thấy: Người báo, Dừng máy, Người phụ trách, sáu mốc giờ, **Thời gian dừng máy**, **Từ báo đến bắt đầu sửa**, **Thời gian sửa**, Nguyên nhân gốc, Chạy thử, Nghiệm thu; bảng Việc con, Vật tư; khối ký Người sửa chữa · Người nghiệm thu · Sản xuất xác nhận.
4. **Lý lịch thiết bị:** Thiết bị → mở máy → **Xuất PDF** (khổ ngang). Thấy: ô tóm tắt (số lần bảo trì, bảo trì gần nhất, số lần sửa chữa, tổng giờ dừng máy), **A. Thông tin chung**, Thông số, **Kiểm định – hiệu chuẩn**, **Linh kiện gắn máy**, **B. Lịch sử** (bảo trì, sửa chữa đã hoàn thành, kiểm định đã duyệt, dịch vụ nhà thầu đã làm, thay linh kiện — cũ đến mới, có phụ tùng thay, giờ dừng, giờ chạy, người làm, người xác nhận).
5. **Lịch bảo trì tháng:** Bảo trì → tab **Kế hoạch năm** → khung bản chốt → **Xuất PDF** → **Một tháng** → chọn tháng có phiếu. Cột mới: **Phụ tùng – vật tư chuẩn bị** (lấy từ đề nghị vật tư của phiếu), **Dừng máy (từ–đến)**, **Số phiếu – Đã làm / Ký** (✓ ngày xong), **SX xác nhận** (☐ để ký tay), **Dời sang ngày, lý do** (phiếu đã đổi hạn ghi "→ ngày mới"; lý do ghi tay). Lần chưa có phiếu: các ô để trống để ghi tay khi họp với sản xuất.
6. **Hợp đồng:** Báo cáo → **Hợp đồng thuê ngoài** → thêm cột Người phụ trách, Dịch vụ gần nhất, Hạn dịch vụ kế tiếp, Dịch vụ chưa nghiệm thu. Báo cáo → **Nhật ký dịch vụ nhà thầu** → chọn Từ–Đến (lọc được theo trạng thái) → Xuất PDF / Excel.
7. iPhone: các nút Xuất PDF như cũ (bấm tiếp **Mở / Lưu**).

Ưng thì nói **"phát hành THẬT"**.

## Phần Y — Phát hành d4.21 lên THẬT (sau khi nói "phát hành THẬT")

1. Claude đẩy bản đã thử lên `main` của ME. Chờ 2–3 phút → mở <https://luongquangdao8386-ops.github.io/ME/> → Ctrl+Shift+R → Tài khoản → Thông tin: app **1.0.0-d4.21**.
2. **Sao lưu ngay** trên THẬT (Tài khoản → Quản trị → Sao lưu ngay → PIN → Đã kiểm chứng).
3. Link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs` → dán vào dự án **ME_MayChu_THAT** → **Lưu** → **Phiên bản mới** `THẬT d4.21` → Triển khai. Máy chủ THẬT chưa làm Phần W (d4.18) thì sau bước này chạy **`migrateSchema`** (Phần W bước 7–8); đã làm rồi thì chỉ cần chạy `migrateSchema` nếu muốn có ngay mẫu Nhật ký dịch vụ nhà thầu.
4. Trên THẬT: **Tài khoản → Quản trị → Mã biểu mẫu trên PDF** → điền lại bảng mã ở Phần X2 bước 1 (mỗi máy chủ lưu riêng) → Lưu → PIN.
5. Xuất thử một phiếu bảo trì, một phiếu sửa chữa, một lý lịch thiết bị để xem bản in thật.

## Phần V — Đưa d4.18 lên THỬ (`ME_MayChu_THU`)

1. Trang THỬ đã tự cập nhật app: mở <https://luongquangdao8386-ops.github.io/ME-thu/> → Ctrl+Shift+R → **Tài khoản → Thông tin**: Phiên bản app **1.0.0-d4.19**.
2. **Sao lưu THỬ trước:** Tài khoản → Quản trị → **Sao lưu ngay** → PIN → chờ **Đã kiểm chứng**.
3. Mở link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/claude/lucid-lovelace-r60wfl/apps-script/Code.gs` → Ctrl+A → Ctrl+C.
4. <https://script.google.com> → dự án **ME_MayChu_THU** → `Code.gs` → Ctrl+A → xóa → dán → **Lưu**.
5. Ô chọn hàm → **`healthCheck`** → **Chạy** (Google hỏi quyền thì cho phép). Nhật ký: `CẢNH BÁO schema_version: 1.5.4 (1.5.5)` — đúng, chưa nâng.
6. **Triển khai → Quản lý bản triển khai** → bút chì → **Phiên bản mới** → Mô tả `THỬ d4.19` → **Triển khai** (giữ nguyên link).
7. Ô chọn hàm → **`migrateSchema`** → **Chạy**. Nhật ký: `migrateSchema xong. Thêm: MaintenancePlans(plan_group_id); AnnualPlans. schema_version=1.5.5`. Chạy lại nhiều lần vẫn an toàn (lần sau: `Thêm: không có`).
8. **`healthCheck`** → `schema_version: 1.5.5`, `server_version: 1.0.0-d4.19` — ĐẠT.
9. App THỬ: Ctrl+Shift+R (iPhone: tắt hẳn app rồi mở lại 1–2 lần) → **Tài khoản → Thông tin**: máy chủ **1.0.0-d4.19**.

### Phần V2 — Thử trên THỬ

Cần ít nhất **2 tài khoản cấp 3–4** (người lập và người duyệt khác nhau; người lập/gửi không tự duyệt được).

1. **Thiết bị:** chọn **Loại** cho các máy (ví dụ 3 máy nén khí cùng loại "Máy nén khí").
2. **Bảo trì → Kế hoạch cho cả loại:** chọn loại → các máy đã tick sẵn (máy Ngừng sử dụng không tick) → nhập tên việc, chu kỳ (ví dụ 3 tháng), **ngày bắt đầu**, **rải lịch cách 2 ngày** → mỗi máy hiện ngày mốc riêng → **Tạo N kế hoạch** → mở ra trang **Nhóm kế hoạch**.
3. Trang nhóm: **Sửa cả nhóm** → đổi chu kỳ hoặc người làm → bỏ tick máy nào không muốn đổi → **Áp cho N máy**. Mở một kế hoạch trong nhóm: có dòng "Thuộc nhóm kế hoạch N máy · Mở nhóm"; nút **Sửa** ở đó chỉ sửa riêng máy đó.
4. Thêm một máy mới cùng loại → mở lại trang nhóm: mục **Máy cùng loại chưa có trong nhóm** → tick → **Thêm vào nhóm**. Tab **Kế hoạch năm** cũng ghi "Máy chưa có kế hoạch bảo trì: <loại> N" (bấm để lập).
5. **Kế hoạch năm** (người lập, ví dụ cấp 3): khung **Kế hoạch năm … — bản chốt và duyệt** → **Chốt kế hoạch năm** (bản Nháp lần 01) → **Xuất PDF** → chọn **Cả năm** (trang đầu: Tổng quan năm — mỗi dòng một máy × một việc, ô tháng có chấm ● bảo trì / ◆ kiểm định / ■ dịch vụ / ◌ ước tính kèm ngày, dòng loại đếm số việc mỗi tháng, khối Người lập/Người duyệt; các trang sau: mỗi tháng một trang với ngày, máy, việc, **nội dung chính** từ checklist, lưu ý an toàn, người làm, thời gian, ô Đã làm/Ký), hoặc **Chỉ tổng quan**, hoặc **Một tháng** (để giao việc) → **Gửi duyệt**. Người lập không thấy nút Duyệt. Hàng **Xem việc từng tháng: T1 … T12** (máy tính bấm cả tiêu đề cột tháng) mở danh sách việc của tháng ngay trong app.
6. Người duyệt (tài khoản khác, cấp 3–4): Trang chủ → **Chờ bạn xử lý: Kế hoạch năm chờ duyệt** → bấm → **Duyệt kế hoạch** → nhập PIN → có mã **KHN-<năm>-01**; PDF có tên người duyệt + ngày. (Thử cả **Trả lại** kèm lý do: người lập thấy lý do, sửa → **Cập nhật theo lịch hiện tại** → gửi lại.)
7. Sau khi duyệt: đầu tab có **So với bản đã duyệt KHN-…** (kế hoạch theo bản duyệt, % hoàn thành/đúng hạn, bỏ sót, làm ngoài kế hoạch). **Xuất Excel** có thêm sheet **TH <năm>** (thực hiện theo tháng, quý, cả năm). Muốn đổi giữa năm: **Lập lần điều chỉnh 02** → ghi lý do khi gửi → duyệt xong bản 01 thành "Đã được thay".
8. (Tùy chọn) Mã biểu mẫu in trên PDF: **Tài khoản → Quản trị → Trạng thái hệ thống → Cấu hình** → dòng `annual_plan_form_code` → ví dụ `BM-BT-01`.
9. Từ **01/12** hằng năm, người có quyền lập thấy "Lập kế hoạch bảo trì năm sau" trong **Chờ bạn xử lý** tới khi bản năm sau được lập.

## Phần W — Phát hành d4.18 lên THẬT (sau khi nói "phát hành THẬT")

Giống Phần V nhưng ở **THẬT**, nên làm lúc ít người ghi phiếu: (1) Claude đưa bản đã thử lên `main` của `ME`; (2) app THẬT **Sao lưu ngay** → chờ Đã kiểm chứng; (3) link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs` → dán vào **`ME_MayChu_THAT`** → Lưu; (4) `healthCheck` (cho phép quyền nếu hỏi) → `CẢNH BÁO schema_version: 1.5.4 (1.5.5)`; (5) **Phiên bản mới** `THẬT d4.19` → Triển khai (giữ link); (6) **sau cùng** `migrateSchema` → `schema_version=1.5.5`; (7) `healthCheck` ĐẠT; (8) mọi người tắt hẳn app rồi mở lại → **Tài khoản**: app và máy chủ **1.0.0-d4.19**. Dữ liệu thật giữ nguyên; kế hoạch cũ không thuộc nhóm nào vẫn chạy như trước.

**Bản d4.16–d4.17 (Bảo trì → tab Kế hoạch năm; d4.17: các tab màn hình xuống dòng, iPhone thấy đủ 4 tab) chỉ đổi app — không dán Code.gs:** trang THỬ `/ME-thu/` tự cập nhật; mở app → Ctrl+Shift+R (iPhone: tắt hẳn app rồi mở lại) → Tài khoản → Thông tin: app **1.0.0-d4.17**. Thử: **Bảo trì → Kế hoạch năm** — bảng 12 tháng gom theo **Loại thiết bị** (Thiết bị → Loại; máy chưa chọn loại vào nhóm "Chưa phân loại"), mỗi máy một dòng cho từng kế hoạch bảo trì, hạn kiểm định và dịch vụ hợp đồng. Ký hiệu: ○ dự kiến · ● xanh xong đúng hạn · ● cam xong trễ · ◐ đang làm · ✕ quá hạn · ⊘ huỷ · ≈ ước tính theo giờ chạy (cần ≥ 2 lần ghi giờ chạy cách ≥ 7 ngày). % hoàn thành/đúng hạn chỉ tính lần đã tới hạn — chưa có lần nào thì ghi "—", không ghi 0 %. Nút **‹ ›** đổi năm, **Xuất Excel** (có logo công ty nếu đã tải lên). Kế hoạch lập giữa năm chỉ tính từ ngày lập. Ưng thì nói **"phát hành THẬT"**.

**Bản d4.14–d4.15 (thanh 5 nút dưới iPhone to hơn, ô vàng Quét QR to và nổi lên) cũng chỉ đổi app — không dán Code.gs;** iPhone tắt hẳn app rồi mở lại, Tài khoản → Thông tin: **1.0.0-d4.15**.

**Bản d4.13 (lịch tháng, tab Thuật ngữ) chỉ đổi app — không phải dán Code.gs:** trang THỬ `/ME-thu/` tự cập nhật; mở app → Ctrl+Shift+R (iPhone: tắt hẳn app rồi mở lại) → Tài khoản → Thông tin: app **1.0.0-d4.13**. Thử: **Nhắc hạn → Lịch tháng** (bộ lọc theo loại, bấm ngày, Hôm nay; máy tính có danh sách bên phải) và **Tài khoản → Quản trị → Danh mục chung → Thuật ngữ** (đổi tab ngay). Ưng thì nói **"phát hành THẬT"**.

**Thứ tự lần này (d4.12 — nối app Checksheet):** Phần U (dán Code.gs d4.12 vào máy chủ THỬ, tạo mã kết nối, nhập bên Checksheet THỬ) → thử → nói **"phát hành THẬT"** → làm lại Phần U ở máy chủ THẬT (nhập mã bên Checksheet THẬT).

**Thứ tự lần trước (d4.11 — báo cáo/PDF đẹp + logo công ty):** Phần S (đưa lên THỬ, tải logo, thử) → báo Claude chỗ chưa ưng → nói **"phát hành THẬT"** → Phần T. Đợt 4 (Phần P–R) đã xong và chạy THẬT từ 21/10/2026.

**Thứ tự lần này (Đợt 4 — Xóa sạch dữ liệu):** Phần P (đưa máy chủ Đợt 4 lên THỬ) → Phần Q (thử Đợt 4 trên `/ME-thu/`) → báo Claude kết quả → khi muốn dùng ở THẬT, nói **"phát hành THẬT"** → Phần R. **Trạng thái 16/10/2026:** Đợt 1, 2, 3 đang chạy THẬT (Phần M, N, O của Đợt 3 đã xong). Phần J–L (Đợt 2), F–I (dựng THẬT), A–E (Đợt 1) giữ để tra cứu.

Cần 2 tệp trong thư mục `apps-script/` của repo: `appsscript.json` và `Code.gs`. Tệp `Code.gs` lớn: mở link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/<nhánh>/apps-script/Code.gs` → Ctrl+A → Ctrl+C.

---

## Phần U — Bản 1.0.0-d4.12: nối app Checksheet (lấy danh sách thiết bị một chiều)

Bản này chỉ thêm **một cửa chỉ-đọc** (`feed.equipment`) để app Checksheet lấy **khu vực và thiết bị** (mã, tên, khu vực, trạng thái, loại, model, mã QR) mỗi giờ. Không có giá, hợp đồng, người dùng hay dữ liệu khác; Checksheet không sửa được gì bên M&E. **Không thêm sheet, không cần `migrateSchema`, không cần cấp quyền mới.** App M&E trên điện thoại không đổi gì.

Làm ở máy chủ **THỬ** trước (Checksheet THỬ nối M&E THỬ); khi phát hành thì làm lại ở máy chủ **THẬT** (Checksheet THẬT nối M&E THẬT).

1. Mở dự án Apps Script `ME_MayChu_THU` (THẬT: `ME_MayChu_THAT`) → tệp **Code.gs** → Ctrl+A, Delete.
2. Mở link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/claude/lucid-lovelace-r60wfl/apps-script/Code.gs` (THẬT: `…/ME/main/…` sau khi Claude đẩy `main`) → Ctrl+A → Ctrl+C → dán vào Code.gs → **Lưu** (Ctrl+S).
3. **Triển khai → Quản lý các bản triển khai** → bút chì → Phiên bản: **Phiên bản mới** → mô tả `d4.12` → **Triển khai**. Link `/exec` giữ nguyên.
4. Chọn hàm **`adminCreateFeedKey`** → **Chạy** → **Nhật ký thực thi** hiện dòng "Đã tạo mã kết nối Checksheet: …" — chép **cả dãy ký tự** sau dấu hai chấm (dài khoảng 43 ký tự). Chạy lại lúc nào cũng in lại đúng mã đó.
5. Chép **link `/exec`** của chính máy chủ này (Triển khai → Quản lý các bản triển khai → URL ứng dụng web).
6. Mở **app Checksheet** (cùng môi trường: THỬ với THỬ, THẬT với THẬT) bằng tài khoản Quản trị → **Tài khoản → Quản trị → Kết nối M&E** → dán link `/exec` và mã kết nối → **Lưu và lấy danh sách** → nhập PIN. Thành công: hiện số khu vực, số thiết bị vừa lấy.
7. Chạy `healthCheck` bên M&E: dòng `checksheet_feed` = ON.

- Mã kết nối giống mật khẩu: không gửi qua chat, không dán vào nơi khác ngoài màn Kết nối M&E của Checksheet.
- Lộ mã: xóa thuộc tính `FEED_KEY_CS` (Cài đặt dự án → Thuộc tính tập lệnh) → chạy lại `adminCreateFeedKey` → nhập mã mới bên Checksheet.
- Từ lúc nối, thiết bị **chỉ sửa ở M&E**; Checksheet tự cập nhật trong vòng 1 giờ (hoặc bấm **Cập nhật từ M&E** trong Checksheet).

---

## Phần S — Bản 1.0.0-d4.11 trên THỬ: báo cáo/PDF đẹp hơn + logo công ty

Bản này chỉ đổi cách trình bày báo cáo và thêm logo công ty; **không thêm sheet, không cần `migrateSchema`, không cần cấp quyền mới**.
- **PDF** (Báo cáo, Xuất PDF hồ sơ thiết bị, phiếu bảo trì, phiếu sửa chữa): logo công ty ở đầu **mỗi trang**; tiêu đề tiếng Việt to, tiếng Trung dòng dưới; thông tin hai cột (kỳ, khu vực | số báo cáo, thời gian lập, người lập); **ô tóm tắt**; **biểu đồ thanh**; bảng chi tiết có **cột #**, độ rộng cột theo nội dung, số căn phải, hàng xen kẽ; checklist **Đạt** chữ xanh / **Không đạt** chữ đỏ; khối **Người lập / Người duyệt** có dòng "Ký, ghi rõ họ tên"; chân trang mỗi trang ghi tên báo cáo, số báo cáo, thời gian lập. Google Docs không cho chèn số trang nên PDF không có số trang.
- **Bản xem trước** trong app cùng bố cục với PDF. **Excel báo cáo**: logo ở góc trang **Tóm tắt** (trang Chi tiết giữ nguyên để lọc/sắp xếp).
- **Logo** do quản trị (cấp 4) tải lên ở **Tài khoản → Quản trị → Logo trên báo cáo**; lưu riêng tư trong thư mục dữ liệu của từng máy chủ (THỬ và THẬT tải riêng). Chưa tải logo thì báo cáo như trên nhưng không có ảnh. Logo app 57 vẫn không xuất hiện trên báo cáo.

1. Mở link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/claude/lucid-lovelace-r60wfl/apps-script/Code.gs` → Ctrl+A → Ctrl+C.
2. <https://script.google.com> → dự án **ME_MayChu_THU** → `Code.gs` → Ctrl+A → xóa → dán → **Lưu**.
3. **Triển khai → Quản lý bản triển khai** → bút chì → **Phiên bản mới** → Mô tả `THỬ d4.11` → **Triển khai** (giữ nguyên link).
4. Mở <https://luongquangdao8386-ops.github.io/ME-thu/> → Ctrl+Shift+R → **Tài khoản → Thông tin**: app **1.0.0-d4.11**, máy chủ **1.0.0-d4.11**.
5. Đăng nhập **NV001** → **Tài khoản → Quản trị → Logo trên báo cáo** → **Chọn ảnh logo** → chọn tệp `paishing-logo.png` (Claude gửi trong chat) → xem mẫu đầu trang → **Lưu** → nhập PIN. Trang hiện logo đang dùng.
6. **Báo cáo** → Xem **Hồ sơ và linh kiện thiết bị**: bản xem trước có logo, ô tóm tắt, biểu đồ, cột #, khối ký. Bấm **PDF** → mở tệp: logo đầu mỗi trang, chân trang có tên báo cáo. Bấm **Xuất Excel** → trang Tóm tắt có logo.
7. Báo cáo **Điện nước**, **Sự cố và sửa chữa** → **PDF** (xem biểu đồ thanh: kỳ chưa đủ số ghi chữ, không vẽ thanh 0). **Lưu báo cáo** rồi PDF → chân trang có số **BC-…**.
8. **Thiết bị** → một máy → **Xuất PDF**; một **phiếu bảo trì** đã làm → **Xuất PDF**: checklist Đạt xanh / Không đạt đỏ; một **phiếu sửa chữa** → **Xuất PDF**.
9. iPhone (app THỬ): mở một báo cáo → logo hiện, không tràn ngang; PDF → **Mở / Lưu**.
10. Chụp PDF gửi Claude, ghi chỗ chưa ưng (cỡ chữ, khoảng cách, màu, vị trí logo…).

## Phần T — Phát hành d4.11 lên THẬT (sau khi nói "phát hành THẬT")

1. Claude đẩy đúng bản đã thử lên `main` của ME (trang `/ME/` tự cập nhật sau 2–3 phút).
2. Link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs` → Ctrl+A → Ctrl+C → dự án **ME_MayChu_THAT** → `Code.gs` → xóa → dán → **Lưu** → **Triển khai → Quản lý bản triển khai** → **Phiên bản mới** `THẬT d4.11` → **Triển khai**. Không chạy `migrateSchema`.
3. App THẬT: Ctrl+Shift+R → Tài khoản → Thông tin: app và máy chủ **1.0.0-d4.11** (gặp lỗi bấm **Tải lại bản mới**).
4. **Tải logo lại trên THẬT**: Tài khoản → Quản trị → **Logo trên báo cáo** → chọn `paishing-logo.png` → Lưu → PIN.
5. Xuất thử một PDF báo cáo và một PDF phiếu trên THẬT.

---

## Phần P — Đưa Đợt 4 (Xóa sạch dữ liệu) lên THỬ (`ME_MayChu_THU`)

Đợt 4 thêm **2 sheet** (`ResetRuns` — các đợt xóa sạch, `ResetFiles` — danh sách file tạm trong lúc xóa) và mục **Tài khoản → Quản trị → Dữ liệu hệ thống** (chỉ owner). Không thêm cấu hình, không cần cài trigger: khi xóa sạch, máy chủ tự tạo trigger `resetContinue` (mỗi phút) và tự gỡ khi xong.

Thứ tự như Phần M: **dán mã → Phiên bản mới → sau cùng mới `migrateSchema`** (máy chủ đang chạy mã Đợt 3 mà thấy sheet đã nâng thì tự lùi về Đợt 1).

1. Trang THỬ đã tự cập nhật app: mở <https://luongquangdao8386-ops.github.io/ME-thu/> → Ctrl+Shift+R → **Tài khoản → Thông tin**: Phiên bản app **1.0.0-d4.1**. Lúc này chưa có mục **Dữ liệu hệ thống** — đúng (máy chủ chưa nâng).
2. **Sao lưu THỬ trước:** Tài khoản → Quản trị → **Sao lưu ngay** → PIN → chờ **Đã kiểm chứng**.
3. Mở link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/claude/dot-4/apps-script/Code.gs` → Ctrl+A → Ctrl+C.
4. <https://script.google.com> → dự án **ME_MayChu_THU** → `Code.gs` → Ctrl+A → xóa → dán → **Lưu**.
5. Ô chọn hàm → **`healthCheck`** → **Chạy** (Google hỏi quyền thì cho phép như Phần M bước 5). Nhật ký: `CẢNH BÁO schema_version: 1.5.3 (1.5.4)` — đúng, chưa nâng.
6. **Triển khai → Quản lý bản triển khai** → bút chì → **Phiên bản mới** → Mô tả `THỬ d4.1` → **Triển khai** (giữ nguyên link). Cửa sổ ẩn danh → link `/exec` của THỬ thêm `?action=system.health` → `"ok":true`.
7. Ô chọn hàm → **`migrateSchema`** → **Chạy**. Nhật ký: `migrateSchema xong. Thêm: ResetRuns; ResetFiles. schema_version=1.5.4`.
8. **`healthCheck`** → `schema_version: 1.5.4`, `server_version: 1.0.0-d4.1`, dòng `reset_run: OK` — ĐẠT.
9. App THỬ: Ctrl+Shift+R → đăng nhập **NV001** (owner) → **Tài khoản → Quản trị** có thêm **Dữ liệu hệ thống**. Tài khoản cấp 4 khác, cấp 3 không có mục này.

(Tùy chọn) Chế độ **Xóa vĩnh viễn file** cần dịch vụ nâng cao Drive API: trình soạn → **Dịch vụ (+)** → **Drive API** → **Thêm** → Lưu → **Phiên bản mới**. Không bật thì lựa chọn này mờ; hai chế độ kia (giữ file, thùng rác) vẫn dùng được.

## Phần Q — Thử Đợt 4 trên THỬ

**Lưu ý:** Xóa sạch trên THỬ xóa **toàn bộ dữ liệu thử** (dữ liệu MẪU, mọi thứ đã nhập khi thử Phần N). Muốn có lại dữ liệu mẫu: trình soạn `ME_MayChu_THU` → **`pocSeedSampleData`** → Chạy. Tài khoản, PIN, phân quyền giữ nguyên.

### Bước 1 — Chuẩn bị
1. iPhone, **MAU-KT**: bật **chế độ máy bay** → Sửa chữa → Báo sự cố một máy → Lưu (nằm ở **Chờ gửi**). Giữ máy bay.
2. Máy tính: mở một hồ sơ có QR (ví dụ đồng hồ `DH-0001`) → **Xem QR** → **chụp màn hình** mã QR (Windows: phím Windows + Shift + S) và giữ ảnh đó để quét lại ở Bước 5.

### Bước 2 — SYS-RESET-01 Dữ liệu hệ thống (máy tính, NV001)
**Tài khoản → Quản trị → Dữ liệu hệ thống.**

**Đúng khi:** có mã **Thế hệ dữ liệu hiện tại** (8 ký tự), bảng **Dữ liệu hiện có** 8 nhóm (Danh mục, Công việc, Điện nước–lộ điện, Hợp đồng–kiểm định, Báo cáo–Excel, Nhắc hạn, Tem QR, Ảnh–tài liệu) kèm số bản ghi, **Lần sao lưu gần nhất**, nút đỏ **Xóa sạch dữ liệu vận hành**, dòng hướng dẫn khôi phục thủ công. Không có logo. Đăng nhập MAU-C3: không có mục này.

### Bước 3 — SYS-RESET-02 Xem trước và xác nhận
1. Bấm **Xóa sạch dữ liệu vận hành**.
   **Đúng khi:** dòng vàng "Tất cả tem QR hiện có sẽ hết hiệu lực…", bảng **Sẽ xóa (máy chủ đếm)**, **Được giữ** (tài khoản/PIN, phân quyền, cấu hình, người nhận Gmail, từ điển thuật ngữ…), 3 lựa chọn **Ảnh và tài liệu** (Giữ file — chọn sẵn; Thùng rác; Xóa vĩnh viễn — mờ nếu chưa bật Drive API), đếm ngược **10:00**.
2. Nhập PIN, gõ `XOA TOAN BO` (không dấu) → nút **Xác nhận xóa sạch** vẫn mờ. Gõ đúng `XÓA TOÀN BỘ` → nút sáng. Giữ **Giữ file, bỏ khỏi app**.
3. (Tùy chọn) Để đếm ngược về 0 → báo hết hạn, có nút **Xem lại**.

### Bước 4 — SYS-RESET-03 Tiến độ
1. Bấm **Xác nhận xóa sạch** → app rời khung, sang trang **Tiến độ xóa sạch**: Chuẩn bị → Sao lưu → Xóa → Kiểm tra → Hoàn tất (thường vài phút), số đã xóa/tổng theo nhóm.
2. Trong lúc đang chạy: iPhone **MAU-C3** (có mạng, app ≥ 1.0.0-d4.5) đóng hẳn app rồi mở lại → màn **Mở bằng PIN** có dòng đỏ **Hệ thống đang bảo trì…** → nhập PIN → app mở dữ liệu trên máy, dải đỏ trên cùng **Hệ thống đang bảo trì — chỉ xem dữ liệu trên máy** (không phải chỉ "Ngoại tuyến"). Bấm **Đăng nhập** ở màn PIN rồi đăng nhập cũng báo **Hệ thống đang bảo trì**.
   Khi xóa xong: trong vòng 1 phút (hoặc khi mở lại app) iPhone này tự về màn Đăng nhập báo **Dữ liệu đã được đặt lại, cần tải lại**.

**Đúng khi:** **Hoàn tất**, có số đã xóa theo nhóm, dòng File (giữ … · thùng rác 0 · …), **Bản sao lưu trước khi xóa: yyyy-mm-dd_HHmm**, dòng vàng nhắc in tem QR mới, nút **Đăng nhập lại** và **Nhập dữ liệu mới**.

### Bước 5 — Sau khi xóa
1. Bấm **Đăng nhập lại** → đăng nhập NV001 → Thiết bị, Kho vật tư, Điện nước, Lộ điện… **trống**; Tài khoản → Quản trị → **Người dùng**, **Phân quyền** còn nguyên; Báo cáo còn 8 mẫu chuẩn.
2. Drive của tài khoản M&E: `ME_HeThong_THU` → `ME_Backups_THU` có thư mục mới đúng tên ở biên nhận; ảnh cũ trong `ME_Data_THU` vẫn còn nhưng **Quyền truy cập chung: Bị hạn chế** (link cũ không xem được).
3. Thêm 1 thiết bị mới → mã **tiếp số cũ** (không quay về số 1, để không trùng chữ in trên tem cũ).
4. iPhone → **Quét QR** → quét ảnh QR đã chụp ở Bước 1 (mở ảnh trên màn hình máy tính) → **Tem đã hết hiệu lực**.
5. iPhone **MAU-KT** tắt máy bay → mở app → màn đăng nhập báo **Dữ liệu đã được đặt lại, cần tải lại** → đăng nhập → **Tài khoản → Đồng bộ → Nháp chờ đồng bộ** → tab **Nháp thế hệ dữ liệu cũ**: phiếu báo sự cố nằm ở đó, không tự gửi (xuất dự phòng hoặc xóa được).
6. **Nhập dữ liệu mới** (nút ở biên nhận, hoặc mỗi module → Nhập/xuất Excel) theo thứ tự: khu vực, nhà cung cấp, danh mục → vật tư → thiết bị → linh kiện theo máy → tủ, lộ, đồng hồ → kế hoạch, hợp đồng, kiểm định.

### Bước 6 — (Tùy chọn) Ngắt giữa chừng
1. `pocSeedSampleData` để có dữ liệu lại → làm lại Bước 3–4; ngay khi thấy bước **Sao lưu** đang chạy thì **đóng hẳn trình duyệt**.
2. Chờ 2–3 phút → mở lại app THỬ → màn đăng nhập báo **Hệ thống đang bảo trì (Xóa sạch dữ liệu)…** → đăng nhập NV001 → vào thẳng trang **Tiến độ** đúng đợt đó, chạy tiếp tới **Hoàn tất** (máy chủ tự làm tiếp mỗi phút kể cả khi app đóng).
3. Nếu trang Tiến độ báo **Lỗi, cần xử lý tiếp**: đọc mã lỗi, nhập PIN → **Tiếp tục** (cùng đợt, không đổi lại dữ liệu đã xóa). Lỗi ở bước Sao lưu (chưa xóa gì) thì có thêm **Hủy đợt** → app mở lại bình thường với dữ liệu cũ. Chụp màn hình gửi Claude.

**Đúng khi (toàn Phần Q):** chỉ owner thấy/dùng; sao lưu trước khi xóa; không nhắc hạn/Gmail cũ; tem cũ hết hiệu lực; nháp cũ không gửi lại; tài khoản/quyền/cấu hình còn nguyên.

## Phần R — Phát hành Đợt 4 lên THẬT — đã xong bước 1–7 ngày 21/10/2026 (bản 1.0.0-d4.5, commit 39be0e7; THẬT schema 1.5.4, mọi dòng Đạt)

Phát hành **chỉ thêm chức năng**, không xóa gì: dữ liệu thật giữ nguyên. Thứ tự như Phần O: **sao lưu → dán mã → Phiên bản mới → sau cùng mới `migrateSchema`**. Nên làm lúc ít người đang ghi phiếu. **Không bấm Xóa sạch trên THẬT** trừ khi thật sự muốn xóa toàn bộ dữ liệu vận hành và nhập lại từ đầu.

1. (Claude đã làm) Đưa đúng bản đã thử trên THỬ lên `main` của repo `ME` → trang `/ME/` tự cập nhật app. App mới vẫn chạy như Đợt 3 tới khi máy chủ THẬT nâng (chưa có mục Dữ liệu hệ thống — đúng).
2. App THẬT (máy tính, NV001): **Tài khoản → Quản trị → Sao lưu → Sao lưu ngay** → PIN → chờ dòng mới **Đã kiểm chứng**.
3. Mở link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs` → Ctrl+A → Ctrl+C → <https://script.google.com> → dự án **`ME_MayChu_THAT`** (đúng THẬT, không phải THU) → `Code.gs` → Ctrl+A → Delete → Ctrl+V → **Lưu** (Ctrl+S).
4. Ô chọn hàm → **`healthCheck`** → **Chạy** (Google hỏi quyền thì cho phép như Phần O bước 4). Nhật ký: `CẢNH BÁO schema_version: 1.5.3 (1.5.4)` — đúng, chưa nâng.
5. **Triển khai → Quản lý bản triển khai** → bút chì → **Phiên bản: Phiên bản mới** → Mô tả `THẬT d4.5` → **Triển khai** (giữ nguyên link). Cửa sổ ẩn danh → link `/exec` THẬT thêm `?action=system.health` → thấy `"ok":true`.
6. Ô chọn hàm → **`migrateSchema`** → **Chạy** → Nhật ký: `migrateSchema xong. Thêm: ResetRuns; ResetFiles. schema_version=1.5.4`. Chạy lại **`healthCheck`** → `schema_version: 1.5.4`, `server_version: 1.0.0-d4.5`, dòng `reset_run` OK, các dòng khác ĐẠT.
7. Mở `/ME/` → **Ctrl+Shift+R** → **Tài khoản**: Phiên bản app **1.0.0-d4.5**, Phiên bản máy chủ **1.0.0-d4.5**; **Quản trị → Trạng thái hệ thống**: schema **1.5.4**; owner thấy thêm **Quản trị → Dữ liệu hệ thống** (chỉ xem, không bấm nút đỏ). Các chức năng khác như cũ; chữ web to hơn, trang chủ ảnh mới.
8. iPhone mọi người: đóng hẳn app rồi mở lại (1–2 lần) → **Tài khoản**: Phiên bản app **1.0.0-d4.5**.

## Phần M — Đưa Đợt 3 lên THỬ (`ME_MayChu_THU`) — đã xong 16/10/2026

Đợt 3 thêm **10 sheet** (Đồng hồ, Giai đoạn đồng hồ, Chỉ số, Sự kiện đồng hồ, Biểu giá, Tủ điện, Lộ điện, Phụ tải, Mẫu báo cáo, Báo cáo đã lưu), 3 cột duyệt bản vẽ ở sheet Tài liệu, 2 cấu hình (`meter_boundary_window_hours` = 24: số chốt kỳ là lần đọc hợp lệ đầu tiên trong 24 giờ sau mốc 00:00; `reading_self_edit_hours` = 24: người đọc tự sửa chỉ số của mình trong 24 giờ) và **8 mẫu báo cáo** có sẵn. Máy chủ mới cần thêm **một quyền Google**: tạo Google Tài liệu tạm để xuất PDF (báo cáo, hồ sơ thiết bị, phiếu).

Thứ tự lần này **khác Phần J**: cấp quyền → triển khai bản mới → **sau cùng** mới `migrateSchema`. Lý do: máy chủ đang triển khai (mã Đợt 2) mà thấy sheet đã nâng thì tự lùi về Đợt 1 — Bảo trì, Sửa chữa mờ đi cho tới khi triển khai bản mới. Mã mới thì chạy như Đợt 2 cho tới khi `migrateSchema` xong, nên làm theo thứ tự dưới đây app không lúc nào bị gián đoạn.

1. Trang THỬ đã tự cập nhật app: mở <https://luongquangdao8386-ops.github.io/ME-thu/> → Ctrl+Shift+R → **Tài khoản → Thông tin**: Phiên bản app **1.0.0-d3.10**. Lúc này Điện nước, Báo cáo, Tra cứu lộ điện còn mờ "Sắp có" — đúng (máy chủ chưa nâng).
2. **Sao lưu THỬ trước:** Tài khoản → Quản trị → **Sao lưu ngay** → PIN → chờ dòng **Đã kiểm chứng**.
3. Mở link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/claude/dot-3/apps-script/Code.gs` → Ctrl+A → Ctrl+C.
4. <https://script.google.com> → dự án **ME_MayChu_THU** → `Code.gs` → Ctrl+A → xóa → dán → **Lưu** (Ctrl+S).
5. **Cấp quyền mới:** ô chọn hàm → **`healthCheck`** → **Chạy** → Google hỏi quyền: **Xem xét quyền** → chọn tài khoản M&E → **Nâng cao** → **Đi tới ME_MayChu_THU (không an toàn)** → **Cho phép** (có thêm dòng xem/sửa/tạo Google Tài liệu). Nhật ký: dòng `CẢNH BÁO schema_version: 1.5.2 (1.5.3)` — đúng, chưa nâng. Không hỏi quyền cũng được (đã cấp trước đó).
6. **Triển khai** → **Quản lý bản triển khai** → bút chì → Phiên bản: **Phiên bản mới** → Mô tả `THỬ d3.10` → **Triển khai** (giữ nguyên link). Cửa sổ ẩn danh → link `/exec` của THỬ thêm `?action=system.health` → thấy `"ok":true`, `"app_id":"ME"`. App THỬ lúc này vẫn chạy như Đợt 2 (Bảo trì, Sửa chữa dùng bình thường).
7. Ô chọn hàm → **`migrateSchema`** → **Chạy**. Nhật ký: `migrateSchema xong. Thêm: Documents(approval_status,approved_by,approved_at); Meters; MeterSegments; MeterReadings; MeterEvents; UtilityTariffs; Panels; Circuits; CircuitLoads; ReportDefinitions; ReportRuns. schema_version=1.5.3`. Chạy lại nhiều lần vẫn an toàn (lần sau: `Thêm: không có`).
8. Chạy **`healthCheck`** → `schema_version: 1.5.3`, `server_version: 1.0.0-d3.10` ĐẠT (cảnh báo cũ đã biết thì bỏ qua). Không cần cài thêm trigger.
9. App THỬ: Ctrl+Shift+R (máy tính) / đóng hẳn rồi mở lại app (iPhone; app đang mở thì hiện thông báo "mở lại app") → lưới 9 ô **sáng hết**. **Tài khoản → Quản trị → Trạng thái hệ thống**: schema **1.5.3**, máy chủ **d3.10**.

**Đã làm Phần M rồi, chỉ cập nhật bản mới** (ví dụ bản 1.0.0-d3.10): làm bước 3, 4 (dán Code.gs mới vào `ME_MayChu_THU` → Lưu) rồi bước 6 (**Phiên bản mới**, mô tả theo số bản). **Không** cần chạy lại `migrateSchema`. App: máy tính Ctrl+Shift+R, iPhone đóng hẳn rồi mở lại → **Tài khoản → Thông tin** đúng số bản.

## Phần N — Thử Đợt 3 trên THỬ — đã xong 16/10/2026

Làm sau Phần M, **theo đúng thứ tự** (bước sau dùng dữ liệu của bước trước). Máy tính: Chrome, trang `/ME-thu/`. iPhone: app **M&E THỬ**. Tài khoản: **NV001** (quản trị), **MAU-C3** (trưởng bộ phận), **MAU-KT** (kỹ thuật, không xem giá), **MAU-DN** (tạo ở bước 0). Người lập **không** tự duyệt việc của mình (biểu giá, sự kiện đồng hồ, xác minh, bản vẽ).

Quét QR khi chưa in tem: trên máy tính mở hồ sơ → biểu tượng **QR** (Xem QR) để mã hiện trên màn hình; trên iPhone bấm **Quét QR** (nút vàng giữa thanh dưới) rồi đưa camera vào màn hình.

### Bước 0 — Chuẩn bị
1. Máy tính, NV001: **Tài khoản → Quản trị → Người dùng và PIN tạm → Thêm người dùng**: mã `MAU-DN`, tên `Đọc điện nước (MẪU)`, cấp **Nhân viên**, vai trò **Đọc điện nước** → Lưu → ghi lại PIN tạm.
2. iPhone: đăng xuất người đang dùng (hoặc dùng máy khác) → đăng nhập **MAU-DN** bằng PIN tạm → đổi PIN mới.

### Bước 1 — Thêm 2 đồng hồ (máy tính, NV001)
1. **Điện nước → Đồng hồ → Thêm đồng hồ**.
2. Tên `Điện xưởng A`; Loại **Đồng hồ điện**; Mã đồng hồ để trống; Khu vực: chọn một khu vực; Hệ số nhân `1`; Chu kỳ đọc chỉ số **5 ngày**.
3. Khung **Chỉ số ban đầu**: ô **Chỉ số trên đồng hồ** `12350`, ô **Đọc lúc** `01/10/2026 07:45` → **Lưu**.
4. Thêm đồng hồ thứ hai: Tên `Nước xưởng A`, Loại **Đồng hồ nước**, chu kỳ **5 ngày**, chỉ số ban đầu `600` lúc `01/10/2026 07:00` → Lưu.

**Đúng khi:** có **DH-0001** (kWh) và **DH-0002** (m³). Nhãn trạng thái theo mốc đọc của **hôm nay** (chu kỳ 5 ngày: mốc ngày 1, 6, 11, 16, 21, 26): hôm nay là ngày mốc và chưa hết ngày → **Cần đọc** (vàng); qua hết ngày mốc mà chưa đọc → **Đã qua mốc chưa đọc** (đỏ); đã đọc trong ngày mốc → **Đã đọc mốc này** (xanh).

### Bước 2 — Ví dụ B1: 130 kWh
1. Máy tính: mở DH-0001 → **Xem QR**.
2. iPhone, MAU-DN: **Quét QR** → app mở thẳng màn **Nhập chỉ số** của DH-0001.
3. **Ngày giờ đọc**: ô tự điền giờ hiện tại — chạm vào ô, đổi thành ngày `06/10/2026`, giờ `08:00` (iPhone hiện dạng "08:00 ngày 6 thg 10, 2026") → dòng **Chỉ số trước** hiện `12 350 · 01/10/2026 07:45`.
4. **Chỉ số mới** `12480` → dòng **Tiêu thụ kỳ đo** hiện **130 kWh** → **Gửi chỉ số** → báo "Đã lưu chỉ số — tiêu thụ 130 kWh".
5. Máy tính, NV001: **Điện nước** → kỳ **5 ngày** → bấm **‹** tới **01/10/2026 – 05/10/2026**.

**Đúng khi:** ô Điện **130 kWh**; bảng dưới: DH-0001 **Đủ dữ liệu**. Bấm **‹** thêm một lần (26/09 – 30/09): DH-0001 ghi **Mốc gốc**, ô Điện "—" (không phải 0).

### Bước 3 — B1: thiếu số chốt
1. iPhone, MAU-DN: DH-0002 → **Nhập chỉ số** → Ngày giờ đọc `07/10/2026 00:30`, Chỉ số mới `625` → Gửi chỉ số.
2. Máy tính: Điện nước → kỳ **01/10/2026 – 05/10/2026**.

**Đúng khi:** DH-0002 **Thiếu số đo** (lần đọc đầu sau mốc 06/10 00:00 đã quá 24 giờ); ô Nước "—"; biểu đồ nước ở kỳ đó không có cột, chỉ có dấu tròn. Không chia đều, không ghi 0.

### Bước 4 — Biểu giá, chi phí
1. Máy tính, NV001: Điện nước → **Biểu giá → Thêm biểu giá**: Loại **Điện**, Khu vực áp dụng **Toàn nhà máy**, Tên `Giá điện thử`, Hiệu lực từ `01/09/2026`, Đơn giá `2000`, Tiền tệ `VND`, Thuế (%) `8` → Lưu → trạng thái **Nháp chờ duyệt**; NV001 thấy "Bạn đã lập/sửa biểu giá này nên không tự duyệt".
2. MAU-C3: Điện nước → **Biểu giá** → **Duyệt** → nhập PIN → **Đã duyệt**.
3. NV001: Điện nước, kỳ 01/10 – 05/10.

**Đúng khi:** ô Điện có **Chi phí 280 800 VND** (130 × 2 000 × 1,08). Đăng nhập MAU-KT: không có dòng chi phí, không có nút Biểu giá.

### Bước 5 — Nhập chỉ số khi mất mạng (iPhone, MAU-DN)
1. Bật **Chế độ máy bay** → app hiện "Ngoại tuyến".
2. Điện nước → Đồng hồ → DH-0001 → **Nhập chỉ số**: giữ giờ hiện tại, Chỉ số mới `12600`, **Chụp ảnh** đồng hồ (chụp gì cũng được) → **Gửi chỉ số** → báo "Đã lưu chỉ số trên máy, gửi khi có mạng"; dòng chỉ số có nhãn **Đã lưu trên máy**.
3. Tắt Chế độ máy bay, chờ vài giây.

**Đúng khi:** nhãn "Đã lưu trên máy" mất; máy tính (NV001) mở DH-0001 thấy đúng **1** chỉ số 12 600 kèm **1** ảnh; **Tài khoản → Nháp chờ đồng bộ** trống.

### Bước 6 — Sửa, hủy chỉ số
1. iPhone, MAU-DN (có mạng): DH-0001 → tab **Lịch sử chỉ số** → dòng 12 600 → **Sửa chỉ số** → `12610`, Lý do `Gõ nhầm` → Lưu.
2. Máy tính, NV001: DH-0001 → dòng 12 610 → **Hủy chỉ số** → nhập lý do → xác nhận.

**Đúng khi:** dòng bị gạch, trạng thái **Đã hủy**; kỳ 01/10 – 05/10 vẫn 130 kWh. (Thêm nếu muốn: nhập số nhỏ hơn lần trước → app cảnh báo "Chỉ số nhỏ hơn lần trước…"; vẫn gửi thì lưu **Cần kiểm tra**, không dùng để tính — NV001 hủy dòng đó sau.)

### Bước 7 — Thay đồng hồ
1. Máy tính, NV001: DH-0001 → **Thay/reset/đổi hệ số** → Loại sự kiện **Thay đồng hồ**; Thời điểm: bây giờ; Số chốt đồng hồ cũ `12700`; Số mở đồng hồ mới `0` → Lưu → "Đã ghi sự kiện, chờ duyệt".
2. MAU-C3: mở DH-0001 → ô **Có sự kiện chờ duyệt** → **Duyệt** → PIN.
3. iPhone, MAU-DN: đóng hẳn rồi mở lại app (nhận giai đoạn mới) → DH-0001 → Nhập chỉ số (giờ hiện tại): **Chỉ số trước** hiện **0** → nhập `25` → Tiêu thụ **25 kWh** → Gửi.

**Đúng khi:** tab **Giai đoạn đồng hồ** có 2 dòng (giai đoạn 1 **Đã chốt** 12 350 → 12 700; giai đoạn 2 **Đang dùng**, mở 0); tiêu thụ không lấy 25 − 12 700. (Thêm nếu muốn: DH-0002 → **Đổi hệ số**: số chốt `630`, Hệ số mới `10` → MAU-C3 duyệt → các lần đọc sau tính × 10.)

### Bước 8 — Tủ và lộ điện (máy tính, NV001)
Chọn sẵn 2 thiết bị trên THỬ: một thiết bị làm **thiết bị của tủ DB1** (nên lấy thiết bị đã có phiếu sửa từ lúc thử Đợt 2; chưa có thì **Sửa chữa → Báo sự cố** cho nó), và một máy làm **phụ tải**.
1. **Tra cứu lộ điện → Thêm tủ** 4 lần:
   - `Điểm nhận lưới 22 kV` — Loại tủ **Điểm nhận lưới** → TU-0001
   - `MBA 1000 kVA` — **Máy biến áp (MBA)** → TU-0002
   - `Tủ tổng MSB` — **Tủ tổng (MSB)** → TU-0003
   - `Tủ DB1` — **Tủ phân phối**, ô **Thiết bị của tủ** chọn thiết bị đã chọn → TU-0004
2. Mở TU-0001 → **Thêm lộ** (Tủ cha tự là TU-0001) → Tên `Lộ lưới → MBA` → Lưu (LO-0001) → tab **Phụ tải** → **Thêm phụ tải** → **Tủ nhận nguồn** = TU-0002, Vai trò nguồn **Nguồn chính** → Lưu.
3. Tương tự: TU-0002 → lộ `Lộ MBA → MSB`, phụ tải tủ TU-0003; TU-0003 → lộ `Lộ MSB → DB1`, phụ tải tủ TU-0004.
4. TU-0004 → **Thêm lộ** `Lộ máy nén` (LO-0004) → **Thêm phụ tải** → **Thiết bị** = máy phụ tải → Lưu.

**Đúng khi:** có 4 tủ, 4 lộ; đều ghi **Chưa xác minh**.
Trên iPhone: **Tra cứu lộ điện** có hai nút **Lộ điện** (các lộ xếp theo từng tủ) / **Tủ điện** (danh sách 4 tủ, chạm mở hồ sơ tủ). Gõ tìm hoặc chọn bộ lọc → về **Trang chủ** → vào lại: ô tìm và bộ lọc trống; mở một lộ rồi bấm **‹** quay lại thì vẫn giữ.

### Bước 9 — B2: tủ ↔ thiết bị
1. Mở tủ **TU-0004**.

**Đúng khi:** dòng **Thiết bị của tủ** là thiết bị đã chọn; khung **Phiếu của thiết bị nối tủ** có phiếu **SC-** (và phiếu BT nếu có) của thiết bị đó. Bấm **Hồ sơ thiết bị** → trang thiết bị có nút **Lộ điện · TU-0004** và **Xem đường cấp**.

### Bước 10 — Đường cấp, chặn vòng
1. Mở thiết bị phụ tải (hoặc lộ LO-0004) → **Xem đường cấp**.
   **Đúng khi:** chuỗi từ trên xuống: Nguồn TU-0001 → LO-0001 → Nguồn TU-0002 → LO-0002 → Tủ TU-0003 → LO-0003 → Tủ TU-0004 → LO-0004 (→ Phụ tải); nhãn **Tới nguồn**; dòng "Tra cứu không xác nhận đã cô lập điện".
2. Lộ LO-0004 → tab Phụ tải → **Thêm phụ tải** → **Tủ nhận nguồn** = TU-0003 → Lưu.
   **Đúng khi:** báo **Không lưu được: tạo vòng cấp điện**, không lưu.
3. (Tùy chọn, nguồn dự phòng) Thêm tủ `Máy phát` (Loại **Máy phát**) → Thêm lộ → phụ tải tủ TU-0003, Vai trò nguồn **Nguồn dự phòng**. Xem lại đường cấp: có **2 đường**; bấm **Nguồn chính** chỉ còn đường qua lưới; **Nguồn dự phòng** chỉ còn đường qua máy phát (nhãn **Dự phòng**).

### Bước 11 — Xác minh, bản vẽ
1. NV001 mở TU-0004: thấy "Bạn sửa lần cuối nên không tự xác minh".
2. MAU-C3 mở TU-0004 → **Xác minh** → xác nhận → PIN → **Đã xác minh**. Làm thêm với LO-0004.
3. iPhone, MAU-KT: mở LO-0004 → tab **Tài liệu** → **Tải bản vẽ mới** → chọn 1 tệp PDF hoặc ảnh (≤ 5 MB) → tiêu đề → Tải lên → dòng **Chờ duyệt**.
4. MAU-C3 (máy tính): **Công việc** → ô **Chờ bạn xử lý** → dòng **Bản vẽ chờ duyệt** (mã lộ · tên bản vẽ · người tải) → bấm → mở đúng lộ, tab Tài liệu → **Duyệt** → PIN → **Phiên bản đã duyệt**. (Hoặc tự mở đúng lộ MAU-KT vừa tải → tab Tài liệu.) Không có dòng nào thì bản vẽ chưa tải lên xong: trên iPhone MAU-KT mở lộ → tab Tài liệu phải thấy dòng **Chờ duyệt**.
5. MAU-KT tải thêm bản thứ hai → MAU-C3 duyệt.

**Đúng khi:** bản mới **Phiên bản đã duyệt**, bản trước thành **Bản cũ**; MAU-KT không có nút Duyệt.

### Bước 12 — Báo cáo
1. Máy tính, NV001: **Báo cáo** → bảng mẫu → dòng **Điện nước** → **Xem** (khung Xem trước bên phải) → **Tạo báo cáo**.
2. Kỳ **5 ngày**, Ngày `01/10/2026` → **Tạo báo cáo**.
   **Đúng khi:** Tóm tắt Điện **130 kWh**, Chi phí **280 800 VND**, Nước **Chưa đủ số liệu để tính** (không ghi 0); bảng chi tiết DH-0001, DH-0002; **không logo**; cuối trang có ô Người lập / Người duyệt.
3. **Xuất Excel** → mở tệp: đúng số, không logo. **PDF** → mở được, không logo.
4. **Lưu báo cáo** → báo "Đã lưu báo cáo **BC-2610-001**"; mục **Báo cáo đã lưu** có dòng này và biểu tượng QR.
5. Đăng nhập MAU-KT → chạy cùng báo cáo: không có dòng/cột chi phí.
6. Thử thêm các mẫu **Hồ sơ linh kiện thiết bị**, **Sự cố và sửa chữa**, **Lộ điện và phụ tải**: số khớp các màn tương ứng.

### Bước 13 — Sửa mẫu báo cáo (máy tính, NV001)
1. Báo cáo → **Nhập mẫu Excel** (hoặc **Xuất mẫu**) → trang danh sách mẫu → bấm mẫu **Điện nước**.
2. **Cột hiển thị**: bỏ chọn 1 cột, đổi thứ tự bằng **Lên / Xuống** → **Lưu mẫu** → chạy lại báo cáo: cột đã đổi. Mẫu có sẵn chỉ đổi cột, cấp được xem, biểu đồ; muốn mẫu khác hẳn thì **Mẫu mới**.
3. **Xuất mẫu** → được tệp Excel → **Nhập mẫu Excel** chọn lại tệp đó → "Đã đọc mẫu từ tệp — kiểm tra rồi bấm Lưu mẫu".

### Bước 14 — Xuất PDF hồ sơ, phiếu
1. **Thiết bị** → mở một thiết bị → **Xuất PDF** (máy tính tải thẳng; iPhone bấm tiếp **Mở / Lưu**).
2. Mở một phiếu **BT** và một phiếu **SC** → **Xuất PDF**.

**Đúng khi:** PDF mở được, không logo, đủ thông tin; MAU-KT xuất phiếu có chi phí thì không thấy chi phí.

### Bước 15 — Nút Báo cáo ở các module
Thiết bị, Bảo trì, Sửa chữa, Kho vật tư, Kiểm định, Hợp đồng, Điện nước, Tra cứu lộ điện → nút **Báo cáo** mở đúng mẫu của module (Thiết bị, Điện nước, Lộ điện mang theo bộ lọc đang chọn).

### Bước 16 — Excel
1. Điện nước → **Nhập/xuất Excel** → **Đồng hồ và chỉ số** → **Xuất Excel** → tệp có sheet meters (DH-0001, DH-0002), sheet meter_readings trống → **Chọn tệp .xlsx để nhập** chọn lại tệp đó → Kết quả kiểm tra: **Không đổi (bỏ qua)**.
2. **Biểu giá điện nước** (lô nhạy cảm): NV001 **Tải mẫu** → điền 1 dòng từ dòng 3: Loại `WATER`, Hiệu lực từ `01/09/2026`, Đơn giá `15000`, Thuế `5` → chọn tệp → **Gửi duyệt** ("Đã gửi duyệt…"). MAU-C3: cùng trang Excel → **Lô gần đây** → mở lô → **Nhập dữ liệu** + PIN → biểu giá nước **Đã duyệt** (ghi là duyệt). NV001 không tự ghi được lô của mình.
3. Tra cứu lộ điện → **Nhập/xuất Excel** → **Tủ, lộ, phụ tải, bản vẽ** → Xuất Excel → nhập lại nguyên tệp → **Không đổi (bỏ qua)**.

### Bước 17 — Tem QR theo vai trò
1. Đồng hồ, tủ, lộ, báo cáo đã lưu đều có biểu tượng QR → **In QR** (chỉ in thử, không dán tem thật).
2. iPhone, MAU-KT quét QR DH-0001 → mở **trang đồng hồ** (không có Nhập chỉ số); MAU-DN quét → vào thẳng **Nhập chỉ số** (như bước 2).
3. Quét QR tủ/lộ → mở trang tủ/lộ. NV001 quét QR báo cáo đã lưu → mở BC-2610-001.

### Bước 18 — Trang chủ, logo
- Ô **Điện nước**: "N cần đọc"; ô **Tra cứu lộ điện**: "N lộ"; ô **Báo cáo**: "8 mẫu".
- **Lịch tuần này**: ngày có mốc đọc (chu kỳ 5 ngày: 16, 21, 26… hằng tháng) có mục **Chỉ số** kèm số đồng hồ.
- Không có logo ở các màn Điện nước, Lộ điện, Báo cáo, PDF, Excel, tem (logo chỉ ở biểu tượng app, Đăng nhập, Trang chủ).

Báo kết quả theo dạng "Bước 1 đạt, 2 đạt, … 7 lỗi" kèm ảnh chụp chỗ lỗi (có mã đồng hồ/tủ/lộ, giờ). Đổi cửa sổ chốt kỳ (1–24 giờ) hoặc thời gian tự sửa chỉ số: **Tài khoản → Quản trị → Trạng thái hệ thống → Cấu hình** → dòng tương ứng → **Sửa cấu hình**.

## Phần O — Phát hành Đợt 3 lên THẬT — đã xong bước 1–7 ngày 16/10/2026 (bản 1.0.0-d3.10)

THẬT đang dùng Bảo trì, Sửa chữa hằng ngày: giữ đúng thứ tự **cấp quyền → triển khai → `migrateSchema`** (như Phần M) để không lúc nào bị lùi đợt. Nên làm ngoài giờ có người đang ghi phiếu.

1. Claude đưa đúng bản đã thử trên THỬ (nhánh `claude/dot-3`, bản **1.0.0-d3.10** trở lên) lên nhánh `main` của repo `ME` → trang `/ME/` tự cập nhật app (vẫn chạy như Đợt 2 tới khi máy chủ THẬT nâng). Chờ 2–3 phút (tab **Actions** của repo `ME` xanh); gặp màn lỗi thì bấm **Tải lại bản mới**.
2. App THẬT: **Tài khoản → Quản trị → Sao lưu ngay** → PIN → chờ **Đã kiểm chứng**.
3. Mở link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs` → Ctrl+A → Ctrl+C → <https://script.google.com> → dự án **`ME_MayChu_THAT`** → `Code.gs` → Ctrl+A → xóa → dán → **Lưu**.
4. Ô chọn hàm → **`healthCheck`** → **Chạy** → cấp quyền mới như Phần M bước 5 (**Đi tới ME_MayChu_THAT (không an toàn)** → **Cho phép**). Dòng `schema_version: 1.5.2 (1.5.3)` báo CẢNH BÁO — đúng.
5. **Triển khai → Quản lý bản triển khai → bút chì → Phiên bản: Phiên bản mới** → Mô tả `THẬT d3` → **Triển khai** (giữ nguyên link) → cửa sổ ẩn danh mở link `/exec` THẬT thêm `?action=system.health` → thấy `"ok":true`. App THẬT vẫn chạy như Đợt 2.
6. Ô chọn hàm → **`migrateSchema`** → **Chạy** → Nhật ký giống Phần M bước 7, kết thúc bằng `schema_version=1.5.3`. Chạy **`healthCheck`** → các dòng ĐẠT (trừ cảnh báo đã biết).
7. Mở `/ME/` → Ctrl+Shift+R → **Tài khoản**: phiên bản app đúng bản đã thử; **Trạng thái hệ thống**: schema **1.5.3**. Lưới 9 ô sáng hết.
8. Dữ liệu thật — chi tiết ở **Bước 8 chi tiết** ngay dưới. Từ đây mới in và dán tem thật.

### Bước 8 chi tiết — nhập dữ liệu thật Đợt 3 (máy tính, tài khoản quản trị)

**Chuẩn bị trước (giấy hoặc Excel riêng):**
- **Khu vực** và **thiết bị** đã có trên THẬT từ Đợt 1 (mã `KV-…`, `TB-…`). Thiếu thì thêm ở Danh mục / Thiết bị trước.
- Danh sách **đồng hồ**: tên, điện hay nước, khu vực, vị trí, số serial, **hệ số nhân** (công tơ qua biến dòng TI: ghi hệ số, ví dụ 40; không có thì 1), đồng hồ tổng (nếu là đồng hồ nhánh), chu kỳ đọc, người đọc.
- **Chỉ số ban đầu**: đi đọc thật từng đồng hồ, ghi **số trên mặt đồng hồ + ngày giờ đọc**. Kỳ đầu tiên tính tiêu thụ từ số này.
- **Giá điện, giá nước** hiện hành (đơn giá trước thuế, % thuế, ngày bắt đầu áp dụng).
- **Sơ đồ một sợi**: nguồn (điểm nhận lưới, MBA, máy phát), tủ tổng, tủ phân phối, tủ điều khiển; mỗi tủ có những lộ ra nào; mỗi lộ cấp cho thiết bị nào hoặc tủ nào.

**8.1 Người đọc điện nước**
1. **Tài khoản → Quản trị → Người dùng và PIN tạm**.
2. Người **chưa có** tài khoản: **Thêm người dùng** → mã nhân viên, tên, cấp **2 Nhân viên**, tick vai trò **Đọc điện nước** → **Lưu** → PIN của bạn → app hiện **PIN tạm (chỉ một lần)** → đưa người đó; lần đầu đăng nhập họ tự đổi PIN.
3. Người **đã có** tài khoản: bấm tên → **Đổi cấp/vai trò** → tick thêm **Đọc điện nước** → **Lưu** → PIN. Phiên của họ hết hiệu lực → họ đăng nhập lại.

**8.2 Đồng hồ** — ít thì nhập tay, nhiều thì Excel.
- **Tay:** **Điện nước → Đồng hồ → Thêm đồng hồ**: Tên (một thứ tiếng), **Loại** Điện/Nước (không đổi được sau khi lưu), Mã (trống = tự cấp `DH-0001`…), Khu vực, Vị trí đặt, Số serial, **Hệ số nhân**, Đồng hồ tổng (nếu có), **Chu kỳ đọc chỉ số** (1 ngày / 5 ngày / 10 ngày / 1 tháng / Tùy chọn), **Người đọc**, **Chỉ số ban đầu**: *Chỉ số trên đồng hồ* + *Đọc lúc* = số và giờ đã đọc thật → **Lưu**.
- **Excel:** **Điện nước → Nhập/xuất Excel** → chip **Đồng hồ và chỉ số** → **Tải mẫu** → sheet `meters`, từ dòng 3 mỗi đồng hồ một dòng: `utility_type` = `ELECTRICITY` (điện) / `WATER` (nước); `name_vi`; `location_code` (ví dụ `KV-001`); `position_vi`; `serial`; `multiplier`; `parent_meter_code` (nếu là nhánh); `reading_cycle_type` = `DAY_1` / `DAY_5` / `DAY_10` / `MONTH`; `assignee_code` = mã NV người đọc; `opening_value` = chỉ số ban đầu; `opening_at` = `dd/mm/yyyy hh:mm`. Để trống `meter_id`, `meter_code`, `record_version`; sheet `meter_readings` để trống → lưu → **Chọn tệp .xlsx để nhập** → xem **Kết quả kiểm tra** (dòng lỗi sửa trong tệp rồi chọn lại) → **Nhập dữ liệu** (hỏi PIN thì nhập).
- **Kiểm:** **Điện nước → Đồng hồ**: đủ đồng hồ, mỗi cái có mã `DH-…`, đúng hệ số, đúng người đọc.

**8.3 Tem QR đồng hồ**
1. **Điện nước → Đồng hồ → In QR** (in các đồng hồ đang hiện; lọc Điện/Nước/Khu vực trước nếu muốn in từng đợt) → chọn cỡ tem → **In QR**.
2. Dán tem cạnh mặt đồng hồ, chỗ khô, dễ đưa điện thoại vào quét.
3. Thử: iPhone của người đọc → **Quét QR** → mở thẳng **Nhập chỉ số** của đúng đồng hồ.

**8.4 Biểu giá**
1. **Điện nước → Biểu giá → Thêm biểu giá**: Loại (Điện/Nước), Khu vực (trống = toàn nhà máy), **Hiệu lực từ ngày**, **Đơn giá** (mỗi kWh hoặc m³), **Thuế %** → **Lưu** → trạng thái **Nháp chờ duyệt**. (Hoặc Excel mẫu **Biểu giá điện nước** như Phần N bước 16 — lô nhạy cảm, người khác ghi.)
2. **Một người cấp 3–4 khác** người nhập: mở biểu giá → **Duyệt** → PIN → **Đã duyệt**. Từ đây báo cáo điện nước có chi phí.
3. Giá thay đổi: thêm biểu giá mới, **Hiệu lực từ** = ngày giá mới áp dụng, rồi duyệt như trên.

**8.5 Tủ, lộ, phụ tải** — ít thì nhập tay như Phần N bước 8 (**Thêm tủ**, mở tủ → **Thêm lộ**, tab Phụ tải → **Thêm phụ tải**); nhiều thì Excel:
1. **Tra cứu lộ điện → Nhập/xuất Excel** → **Tủ, lộ, phụ tải, bản vẽ** → **Tải mẫu**. Tệp có 4 sheet dữ liệu và sheet **Hướng dẫn** (liệt kê cột bắt buộc và giá trị được chọn).
2. Sheet `panels` (mỗi tủ một dòng): `row_key` = khóa tự đặt (ví dụ `P1`, `P2`…) để sheet khác tham chiếu; `name_vi`; `panel_type` = `SOURCE_GRID` (điểm nhận lưới) / `SOURCE_TRANSFORMER` (MBA) / `SOURCE_GENERATOR` (máy phát) / `MAIN_SWITCHBOARD` (tủ tổng) / `DISTRIBUTION_BOARD` (tủ phân phối) / `CONTROL_PANEL` (tủ điều khiển/MCC); `equipment_code` = mã TB nếu tủ có hồ sơ thiết bị; `location_code`; `supply_voltage`; `rated_current`. Để trống `panel_id`, `panel_code` (tự cấp `TU-…`).
3. Sheet `circuits` (mỗi lộ một dòng): `row_key` (ví dụ `C1`…); `panel_key` = tủ cha (`P1` hoặc mã `TU-…` đã có); `name_vi` (ví dụ `Lộ MSB → DB1`); `phases`; `voltage`; `breaker_model`; `breaker_rating_a`; `cable_type`; `cable_section_mm2`; `cable_length_m`. Để trống `circuit_id`, `circuit_code` (tự cấp `LO-…`).
4. Sheet `circuit_loads` (mỗi phụ tải một dòng): `circuit_key` = lộ (`C1` hoặc `LO-…`); **một trong hai**: `equipment_code` (máy nhận điện, `TB-…`) **hoặc** `downstream_panel_key` (tủ nhận nguồn, `P2` hoặc `TU-…`); `supply_role` = `PRIMARY` (chính) / `BACKUP` (dự phòng); `rated_load_kw`.
5. Sheet `circuit_drawings` để trống (bản vẽ tải ở tab **Tài liệu** trong app).
6. Lưu → **Chọn tệp .xlsx để nhập** → **Kết quả kiểm tra** → **Nhập dữ liệu**. Lỗi hay gặp: tủ nguồn lưới/máy phát làm phụ tải (không nhận nguồn được); nối thành vòng; khóa `P…`/`C…` gõ sai.
7. **Kiểm:** mở một máy ở cuối đường → **Xem đường cấp** → nhãn **Tới nguồn**. Nhãn **Đường cấp chưa tới nguồn** = còn thiếu lộ nối phía trên.
8. **Xác minh:** đối chiếu thực tế xong, một người cấp 3–4 (không phải người sửa cuối) mở từng tủ/lộ → **Xác minh** → PIN → **Đã xác minh**.
9. **Bản vẽ** (nếu có): KT/C3 mở tủ/lộ → tab **Tài liệu** → **Tải bản vẽ mới** → người khác duyệt ở **Công việc → Chờ bạn xử lý**.
10. **Tem QR tủ/lộ:** mở tủ/lộ → **Xem QR** → **In QR** → dán lên cửa tủ.

## Phần J — Đưa Đợt 2 lên THỬ (`ME_MayChu_THU`) — đã xong 15/10/2026

Đợt 2 thêm **10 sheet** (Kế hoạch bảo trì, Mẫu checklist, Phiếu bảo trì, Kết quả checklist, Phiếu sửa chữa, Việc con, Đề nghị vật tư, Dòng đề nghị, Lượng dùng, Giờ chạy). App chỉ bật Bảo trì/Sửa chữa/Công việc **sau khi chạy `migrateSchema`**; trước đó app mới vẫn chạy như Đợt 1 (các ô đó mờ "Sắp có").

1. Trang THỬ đã tự cập nhật app: mở <https://luongquangdao8386-ops.github.io/ME-thu/> → Ctrl+Shift+R → **Tài khoản → Thông tin**: Phiên bản app **1.0.0-d2.1**. Lúc này Bảo trì, Sửa chữa còn mờ "Sắp có" — đúng.
2. **Sao lưu THỬ trước:** Tài khoản → Quản trị → **Sao lưu ngay** → PIN → chờ dòng **Đã kiểm chứng**.
3. Mở link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/claude/upbeat-heisenberg-tdnmpa/apps-script/Code.gs` → Ctrl+A → Ctrl+C.
4. <https://script.google.com> → dự án **ME_MayChu_THU** → `Code.gs` → Ctrl+A → xóa → dán → **Lưu** (Ctrl+S).
5. Ô chọn hàm → **`migrateSchema`** → **Chạy**. Nhật ký: `migrateSchema xong. Thêm: MaintenancePlans; ChecklistTemplates; WorkOrders; … ; EquipmentPartEvents(old_material_id). schema_version=1.5.2` (thêm cả cài đặt `wo_generate_days_ahead` = 7: phiếu bảo trì sinh trước hạn 7 ngày). Chạy lại nhiều lần vẫn an toàn.
6. Chạy **`healthCheck`** → các dòng ĐẠT (trừ cảnh báo đã biết). Không cần cài lại trigger: trigger nhắc hạn hằng ngày và dịch bù 3 giờ/lần tự sinh phiếu bảo trì tới hạn.
7. **Triển khai** → **Quản lý bản triển khai** → bút chì → Phiên bản: **Phiên bản mới** → Mô tả `THỬ d2.1` → **Triển khai** (giữ nguyên link).
8. **Kiểm link:** cửa sổ ẩn danh → dán link `/exec` của THỬ, thêm `?action=system.health` → thấy `"ok":true`, `"app_id":"ME"`.
9. App THỬ: Ctrl+Shift+R (máy tính) / mở lại app (iPhone) → lưới 9 ô: **Bảo trì, Sửa chữa** sáng; nút **Công việc** dùng được. **Trạng thái hệ thống**: schema **1.5.2**, máy chủ **d2.1**.

## Phần K — Thử Đợt 2 trên THỬ — đã xong 15/10/2026

Dùng tài khoản mẫu (MAU-KT kỹ thuật, MAU-C3 trưởng bộ phận, NV001 quản trị). Người lập/làm/báo **không** tự nghiệm thu phiếu của mình — cần người khác cấp 3–4.

| Phần | Cách thử |
| --- | --- |
| Mẫu checklist | Bảo trì → **Mẫu checklist** → Thêm: 3 bước (Đạt/Không đạt; Số đo, đơn vị `bar`, giới hạn 6–8; Ghi nhận). Sửa mẫu → tạo **phiên bản 2**, phiếu cũ giữ bản cũ |
| Kế hoạch | Bảo trì → **Thêm kế hoạch**: theo tháng, ngày mốc hôm nay, checklist vừa tạo, người làm mặc định MAU-KT → phiếu **BT-yymm-001** tự sinh, đã giao việc |
| Làm phiếu (iPhone, MAU-KT) | **Công việc** → phiếu → **Bắt đầu làm** → tắt mạng → ghi checklist, số đo 9 bar (tự Không đạt) → bấm **Còn N mục chưa xong** (cuộn tới mục thiếu) → ghi chú, **Bây giờ** cho giờ kết thúc → **Gửi nghiệm thu** (chọn mức độ) → bật mạng → tự gửi; có phiếu sửa **SC-** cho mục không đạt |
| Nghiệm thu | MAU-C3 (hoặc NV001) mở **phiếu BT** (không phải phiếu SC; từ phiếu SC bấm dòng **Từ phiếu bảo trì**) → cuối khung Thực hiện **Nghiệm thu đạt** + PIN → Hoàn thành; kế hoạch có hạn kế tiếp. MAU-KT không có nút nghiệm thu |
| Báo sự cố | iPhone, tắt mạng → **Sửa chữa → Báo sự cố**: mức độ phải chọn (không chọn sẵn), tick Máy đang dừng, chụp ảnh → Gửi → bật mạng → đúng **1** phiếu SC, 1 ảnh (bấm Đồng bộ lại không tạo trùng) |
| Sửa chữa | Trước đó NV001 thêm 2–3 mã: **Tài khoản → Quản trị → Danh mục chung → Danh mục tra cứu → Nguyên nhân → Thêm**. Mở phiếu **SC-**, làm theo dòng **Bước tiếp** (ô xanh dưới các nút): NV001 **Phân công** cho MAU-KT → MAU-KT **Bắt đầu sửa** (khung Xử lý mới mở) → ghi chẩn đoán, nguyên nhân, việc con (bấm **Xong**), **Kết thúc sửa → Bây giờ**, chạy thử **Đạt**, **Hoạt động lại → Bây giờ** → **Lưu** → **Gửi nghiệm thu** → MAU-C3 mở phiếu → cuối khung Xử lý **Nghiệm thu đạt** + PIN → đủ **6 mốc** |
| Vật tư trên phiếu | Trong phiếu đang làm: **Đề nghị vật tư** (Lưu nháp → Gửi duyệt) → MAU-C3 **Duyệt** + PIN (ghi "Chưa kết nối kho", không trừ tồn); **Ghi thực dùng** → nghiệm thu kèm xác nhận lượng dùng. Kho vật tư → tab **Đề nghị**, **Lượng dùng** |
| Thay linh kiện | Phiếu đang làm → **Thay linh kiện** (cùng mã hoặc mã khác) → Thiết bị → tab Lịch sử có dòng Thay, kèm mã phiếu |
| Giờ chạy | Kế hoạch **theo giờ chạy** → **Ghi giờ chạy** tới mốc → phiếu tự sinh; ghi số nhỏ hơn lần trước bị chặn (trừ khi tick đồng hồ đã thay) |
| Excel | Bảo trì → **Nhập/xuất Excel** (Kế hoạch bảo trì và checklist): **Xuất Excel** → nhập lại nguyên tệp → "Không đổi (bỏ qua)". Sửa chữa → Excel (**Sự cố (lịch sử)**): MAU-KT tải mẫu, điền 2 dòng, **Gửi duyệt** → MAU-C3 **Nhập dữ liệu** + PIN |
| Tem QR | Kế hoạch, phiếu BT, phiếu SC → biểu tượng QR → In (THỬ chỉ in thử, không dán tem thật) |
| Công việc, trang chủ | Công việc: **Của tôi / Trong phạm vi**, nhóm Quá hạn · Hôm nay · Sắp tới · Chờ nghiệm thu; trang chủ web: bảng Công việc hôm nay có phiếu BT/SC, lịch tuần có phiếu BT |

Gặp lỗi: chụp màn hình (có mã phiếu, giờ) gửi Claude. Nháp mất mạng xem ở **Tài khoản → Nháp chờ đồng bộ**.

## Phần L — Phát hành Đợt 2 lên THẬT — đã xong 15/10/2026

1. Claude đưa đúng bản đã thử (nhánh `claude/upbeat-heisenberg-tdnmpa`, bản 1.0.0-d2.13 trở lên) lên nhánh `main` của repo `ME` → trang `/ME/` tự cập nhật app (vẫn chạy như Đợt 1 tới khi máy chủ THẬT chạy `migrateSchema`). Chờ 2–3 phút (tab **Actions** của repo `ME` xanh) rồi mới làm bước 5; ngay sau khi phát hành, trình duyệt có thể còn nhận tệp cũ — gặp màn lỗi thì bấm **Tải lại bản mới**.
2. App THẬT: **Tài khoản → Quản trị → Sao lưu ngay** → PIN → chờ **Đã kiểm chứng**.
3. Mở link raw `https://raw.githubusercontent.com/luongquangdao8386-ops/ME/main/apps-script/Code.gs` → Ctrl+A → Ctrl+C → <https://script.google.com> → dự án **`ME_MayChu_THAT`** → `Code.gs` → Ctrl+A → xóa → dán → **Lưu**.
4. Ô chọn hàm → **`migrateSchema`** → **Chạy** → Nhật ký có `schema_version=1.5.2`. Chạy **`healthCheck`** → các dòng ĐẠT (trừ cảnh báo đã biết).
5. **Triển khai → Quản lý bản triển khai → bút chì → Phiên bản: Phiên bản mới** → Mô tả `THẬT d2` → **Triển khai** (giữ nguyên link) → cửa sổ ẩn danh mở link `/exec` THẬT thêm `?action=system.health` → thấy `"ok":true`.
6. Mở `/ME/` → Ctrl+Shift+R → **Tài khoản**: phiên bản app đúng bản đã thử; **Trạng thái hệ thống**: schema **1.5.2**. Lưới 9 ô: Bảo trì, Sửa chữa sáng; nút Công việc dùng được.
7. Dữ liệu thật: **Danh mục chung → Danh mục tra cứu → Nguyên nhân** (mã nguyên nhân hỏng), **Mẫu checklist**, **Kế hoạch bảo trì** (hoặc nhập Excel "Kế hoạch bảo trì và checklist"), sự cố cũ (Excel "Sự cố (lịch sử)": người nhập gửi duyệt, người khác cấp 3–4 Nhập dữ liệu + PIN). Cấp vai trò **Kỹ thuật** / **Báo sự cố** cho người dùng cấp 2 (Tài khoản → Quản trị → Người dùng).

## Phần F — Dựng máy chủ THẬT (làm một lần)

**Điều kiện đã đủ (6.7 bước 0):** bảng quyền và từ điển nhãn đã duyệt (14/10/2026), nghiệm thu Đợt 1 đạt 65/65, đã diễn tập khôi phục trên THỬ.

**Chuẩn bị trên giấy hoặc tệp riêng trên máy (không gửi lên GitHub, không gửi Claude):**
- Owner: mã nhân viên thật, tên hiển thị, một **PIN tạm 6 số** (không 6 số giống nhau, không 123456/654321, không trùng 6 số cuối mã nhân viên).
- Danh sách người dùng: mã NV, tên, cấp (1 Tra cứu · 2 Nhân viên · 3 Trưởng bộ phận · 4 Quản trị), vai trò cấp 2 (Kỹ thuật, Đọc điện nước, Hợp đồng/Kiểm định, Thủ kho, Báo sự cố), email (chỉ người nhận thư nhắc hạn). Cần **ít nhất 3 người cấp 3–4** (owner + 1 quản trị dự phòng + 1 trưởng bộ phận): người tạo/nhập không tự duyệt, nên lô Excel kiểm định/hợp đồng và các phiếu duyệt cần người thứ hai, thứ ba.

1. Mở <https://script.google.com> → **Dự án mới**. Bấm tên "Dự án không có tiêu đề" → đặt **`ME_MayChu_THAT`** → Đổi tên.
2. **Cài đặt dự án** (bánh răng bên trái) → tick **Hiển thị tệp kê khai "appsscript.json" trong trình chỉnh sửa**.
3. **Trình chỉnh sửa** (`< >`) → mở `appsscript.json` → Ctrl+A → dán toàn bộ tệp `apps-script/appsscript.json` → Lưu (Ctrl+S).
4. Mở `Code.gs` → Ctrl+A → xóa → dán toàn bộ `apps-script/Code.gs` (bản **1.0.0-d1.21** trở lên; d1.22 chỉ khác số phiên bản) → Lưu.
5. **Cài đặt dự án** → **Thuộc tính tập lệnh** → **Thêm thuộc tính tập lệnh**: Thuộc tính `ENV`, Giá trị **`THAT`** (chữ in hoa) → **Lưu thuộc tính tập lệnh**. Thiếu bước này thì `setup` báo lỗi và không tạo gì.
6. Trình chỉnh sửa → ô chọn hàm → **`setup`** → **Chạy**. Lần đầu Google hỏi quyền: **Xem xét quyền** → chọn tài khoản M&E → **Nâng cao** → **Đi tới ME_MayChu_THAT (không an toàn)** → **Cho phép**. Nhật ký: `Xong setup. ENV=THAT. Đã tạo 31 sheet trong thư mục ME_HeThong…`. Drive có thư mục **`ME_HeThong`** (không có đuôi `_THU`).
7. Thuộc tính tập lệnh → thêm 3 thuộc tính: `SETUP_OWNER_CODE` = mã NV của owner, `SETUP_OWNER_NAME` = tên hiển thị, `SETUP_OWNER_TEMP_PIN` = PIN tạm 6 số → Lưu.
8. Chạy **`adminSetupOwner`** → Nhật ký: `Đã tạo owner … Đã xóa 3 khóa SETUP_OWNER_*`. (PIN tạm có hạn 72 giờ — làm Phần H trong 3 ngày; quá hạn thì xem "Owner quên PIN" ở cuối.)
9. Chạy **`installTriggers`** (3 trigger: nhắc hạn hằng ngày, dịch bù 3 giờ/lần, sao lưu hằng tuần).
10. Chạy **`healthCheck`**. Lúc này các dòng **CẢNH BÁO** sau là bình thường: `last_backup` (chưa sao lưu), `app_base_url` (chưa điền). Dòng `env: THAT` và `temp_props:` (trống) phải **ĐẠT**.
11. **Triển khai** → **Bản triển khai mới** → bánh răng **Chọn loại** → **Ứng dụng web** → Mô tả `THẬT d1.21` → Thực thi với: **Tôi** → Ai có quyền truy cập: **Bất kỳ ai** → **Triển khai** → **Sao chép** URL ứng dụng web (kết thúc bằng `/exec`).
12. **Kiểm link:** mở **cửa sổ ẩn danh** (Ctrl+Shift+N), dán link và thêm `?action=system.health` vào cuối → thấy `"ok":true` và `"app_id":"ME"`.
13. **Gửi Claude link `/exec` của THẬT** (chỉ link này; không gửi PIN, mật khẩu, mã SMS).

## Phần G — Tạo trang THỬ riêng (repo `ME-thu`)

Sau khi trang `/ME/` chuyển sang THẬT, THỬ chạy ở trang riêng này (để thử Đợt 2 mà không đụng THẬT).

1. GitHub → dấu **+** góc phải → **New repository** → Repository name **`ME-thu`** → **Public** → không tick README/.gitignore/license → **Create repository**.
2. Cho Claude quyền vào repo mới: mở <https://github.com/apps/claude/installations/select_target> → chọn tài khoản `luongquangdao8386-ops` → mục **Repository access**: nếu đang là **Only select repositories** thì **Select repositories** → thêm **`ME-thu`** → **Save**.
3. Báo Claude "đã tạo ME-thu" → Claude đẩy mã lên nhánh `main` của `ME-thu`.
4. Repo `ME-thu` → **Settings** → **Pages** → Source **Deploy from a branch** → Branch **`main`**, thư mục **/ (root)** → **Save**. Chờ 1–2 phút (tab **Actions** xanh).
5. Mở <https://luongquangdao8386-ops.github.io/ME-thu/> → đăng nhập bằng tài khoản THỬ (NV001) → đầu trang có nhãn **THỬ · 测试**.
6. Trong app THỬ: **Tài khoản → Quản trị → Trạng thái hệ thống** → Cấu hình `app_base_url` → **Sửa** → `https://luongquangdao8386-ops.github.io/ME-thu/` → lý do → PIN.
7. iPhone: Safari mở link `/ME-thu/` → đăng nhập → **Chia sẻ** → **Thêm vào MH chính** → tên **M&E THỬ** → Thêm.

## Phần H — Chuyển trang `/ME/` sang THẬT và cài đặt lần đầu

Làm sau khi Claude báo đã ghi link THẬT vào `config.js` và đưa bản THẬT lên nhánh `main` của repo `ME`.

**Bật trang THẬT**
1. Repo `ME` → **Settings** → **Pages** → Branch: **`main`**, **/ (root)** → **Save**. Chờ tab **Actions** hiện "pages build and deployment" xanh.
2. Máy tính: mở <https://luongquangdao8386-ops.github.io/ME/> → Ctrl+Shift+R. Màn Đăng nhập **không** có nhãn THỬ, **không** có mục "Máy chủ". Máy đã từng mở `/ME/` lúc còn là THỬ sẽ tự về màn Đăng nhập, kèm một trong các dòng "App đã chuyển sang máy chủ khác", "Dữ liệu đã được đặt lại" hoặc "Đăng nhập lại" — đúng; dữ liệu THỬ trên máy đó bị xóa khi đăng nhập tài khoản THẬT.
3. Đăng nhập bằng mã owner + PIN tạm (Phần F bước 7) → app bắt **đổi PIN** → đặt PIN mới, nhớ kỹ.

**Cài đặt trong app (owner, máy tính)** — các mục ở **Tài khoản → Quản trị · 管理** (cuối trang Tài khoản):
4. **Trạng thái hệ thống · 系统状态**: dòng Môi trường = **THAT**. Phần **Cấu hình**: `app_base_url` → **Sửa** → `https://luongquangdao8386-ops.github.io/ME/` (có `/` cuối) → lý do → PIN.
5. **Sao lưu · 备份** → **Sao lưu ngay · 立即备份** → PIN → chờ 1–5 phút có dòng **Đã kiểm chứng · 已校验**.
6. **Phân quyền · 权限**: bảng quyền THẬT là bảng mặc định đã duyệt. Nếu trên THỬ anh/chị đã sửa ô nào thì sửa giống ở đây.
7. **Người dùng · 用户** → **Thêm người dùng** theo danh sách đã chuẩn bị (cấp, vai trò, email). Mỗi người có **PIN tạm hiện một lần** (hạn 72 giờ): đưa trực tiếp cho người đó (không gửi nhóm chat), người đó đăng nhập và đổi PIN. Tạo trước **1 quản trị dự phòng (cấp 4)** và các trưởng bộ phận (cấp 3).
8. Chạy lại **Trạng thái hệ thống**: các dòng **Đạt** (trừ "Thư nhắc hạn gửi gần nhất" khi chưa có thư).

**Nhập dữ liệu thật** (Excel: nút **Nhập/xuất Excel** → **Tải mẫu** (mẫu trống) → điền → **Chọn tệp .xlsx để nhập** → xem trước → **Nhập dữ liệu** + PIN). Đúng thứ tự:
9. Ở **Tài khoản → Quản trị → Danh mục chung**: Thuật ngữ → Khu vực → Danh mục tra cứu (nhóm thiết bị, đơn vị tính…) → Nhà cung cấp. Rồi **Kho vật tư**: Vật tư. Rồi **Thiết bị**: Thiết bị (+ thông số) → Linh kiện theo máy. Rồi **Kiểm định**: Loại kiểm định → Yêu cầu kiểm định → Chứng nhận kiểm định. Cuối cùng **Hợp đồng**.
   - Nhập thử lô nhỏ (5–10 dòng) trước, mở vài hồ sơ kiểm tra, rồi mới nhập cả lô.
   - Lô **chứng nhận kiểm định** và lô **hợp đồng** có ngày/giá trị: người bấm **Nhập dữ liệu** phải **khác** người tải tệp lên (người thứ hai có cấp 3–4), vì bấm Nhập là duyệt.

**Tem QR, Gmail, iPhone**
10. **Tem thật:** chỉ in từ trang `/ME/`. In một tờ, **quét thử 3 tem mỗi loại** bằng nút **Quét QR** trong app, mở đúng hồ sơ rồi mới dán.
11. **Gmail:** **Người nhận Gmail** → thêm email → tick **Xác nhận** → PIN → **Bật gửi Gmail** → **Gửi thử**.
12. **iPhone mỗi người:** Safari mở `https://luongquangdao8386-ops.github.io/ME/` → đăng nhập → **Chia sẻ** → **Thêm vào MH chính** (tên **M&E**). Dùng nút **Quét QR** trong app (không dùng app Camera).

## Phần I — Cập nhật sau khi đã có THẬT

1. Mỗi phiên làm việc, Claude đẩy mã lên nhánh phiên của repo `ME` **và** lên repo `ME-thu` (trang THỬ tự cập nhật). Anh/chị dán `Code.gs` mới vào **`ME_MayChu_THU`** (Phần A) và thử trên `/ME-thu/`.
2. Thử xong, nói với Claude **"phát hành THẬT"** → Claude đưa đúng bản đó lên nhánh `main` của `ME` (trang `/ME/` tự cập nhật trên mọi máy).
3. Cùng lúc, dán **cùng bản** `Code.gs` vào **`ME_MayChu_THAT`** → nếu Claude dặn thì chạy `migrateSchema` → **Triển khai → Quản lý bản triển khai → bút chì → Phiên bản mới → Triển khai** (giữ nguyên link).
4. Không bao giờ dán vào THẬT một bản chưa thử trên THỬ. Pages của repo `ME` luôn để nhánh **`main`**, không đổi sang nhánh phiên nữa.

## Phần A — Cập nhật máy chủ THỬ (`ME_MayChu_THU`)

1. Mở <https://script.google.com> → dự án **ME_MayChu_THU** → **Trình chỉnh sửa** (`< >`).
2. Mở `Code.gs` → Ctrl+A → xóa → dán **toàn bộ** nội dung tệp `apps-script/Code.gs` mới → **Lưu** (Ctrl+S).
3. Ô chọn hàm → **`migrateSchema`** → **Chạy**. Nhật ký báo đã thêm cột/khóa còn thiếu (an toàn khi chạy nhiều lần).
4. Chọn **`installTriggers`** → **Chạy** (cài lại đúng 3 trigger: nhắc hạn hằng ngày, dịch bù 3 giờ/lần, sao lưu hằng tuần).
5. Chọn **`healthCheck`** → **Chạy** → đọc Nhật ký: mỗi dòng "ĐẠT" hoặc "CẢNH BÁO". Lúc này "Sao lưu gần nhất" và "Địa chỉ app trong email" còn cảnh báo — làm ở Phần C.
6. **Triển khai phiên bản mới, giữ nguyên link:** **Triển khai** → **Quản lý bản triển khai** → bút chì **Chỉnh sửa** → Phiên bản: **Phiên bản mới** → Mô tả `THỬ d1.21` → **Triển khai**.
7. **Kiểm link:** mở **cửa sổ ẩn danh**, dán link `/exec` và thêm `?action=system.health` vào cuối → thấy `"ok":true` và `"app_id":"ME"` là đạt.

> Dựng máy chủ mới từ đầu (THẬT hoặc THỬ mới): làm như Phần F; thuộc tính `ENV` (`THAT` hoặc `THU`) phải đặt **trước** khi chạy `setup`.

## Phần B — GitHub Pages

- Repo `ME`: từ Phần H, Pages để nhánh **`main`** (bản THẬT). Trước đó (THỬ ở `/ME/`) Pages để nhánh `claude/intelligent-gauss-y0z9b3`.
- Repo `ME-thu`: Pages để nhánh **`main`** (Phần G).
- Xem phiên bản đang chạy: **Tài khoản → Thông tin** (Phiên bản app, Phiên bản máy chủ). Máy còn bản cũ: kéo xuống làm mới (iPhone) hoặc Ctrl+Shift+R (máy tính).

## Phần C — Cài đặt lần đầu trong app THỬ (owner, trên máy tính)

Các mục quản trị nằm ở trang **Tài khoản**, kéo xuống dưới phần Bảo mật/Phiên đăng nhập và Hướng dẫn, trong thẻ **Quản trị · 管理** (ngay trên thẻ Thông tin).

1. **Tài khoản → Quản trị → Trạng thái hệ thống · 系统状态**, phần **Cấu hình · 系统设置**:
   - `app_base_url` → **Sửa** → địa chỉ trang THỬ (từ Phần G: `https://luongquangdao8386-ops.github.io/ME-thu/`, có dấu `/` cuối) → nhập lý do → PIN.
   - `offline_probe_seconds` (Thời gian chờ máy chủ khi mở app) → **12**.
2. **Tài khoản → Quản trị → Sao lưu · 备份** → **Sao lưu ngay · 立即备份** → PIN. Màn hiện "Đang chờ sao lưu…" rồi "Đang sao lưu…" và tự cập nhật; sau 1–5 phút (Google chạy trigger) có dòng **Đã kiểm chứng · 已校验**. Nếu ra **Thất bại**, chụp cả dòng đó (cột cuối ghi lý do) gửi Claude.
3. **Tài khoản → Quản trị → Phân quyền · 权限**: đọc kỹ bảng quyền (bắt buộc duyệt trước khi nhập dữ liệu thật). Muốn đổi ô nào thì báo Claude hoặc tự bật/tắt rồi **Lưu** kèm lý do.
4. (Khi muốn thử Gmail) **Tài khoản → Quản trị → Người nhận Gmail và nhật ký gửi**: thêm địa chỉ của chính anh/chị → tick **Xác nhận** → PIN → **Bật gửi Gmail** → **Gửi thử**.
5. Chạy lại **Trạng thái hệ thống**: các dòng nên là **Đạt · 正常** (trừ "Thư nhắc hạn gửi gần nhất" khi chưa có thư).

## Phần D — Thử nhanh các phần mới của Đợt 1

| Phần | Cách thử |
| --- | --- |
| Người dùng và PIN tạm | Quản trị → Người dùng → **Thêm người dùng** (cấp 2, vai trò HĐ) → ghi lại **PIN tạm hiện một lần** → đăng nhập bằng tài khoản mới ở cửa sổ ẩn danh → app bắt đổi PIN |
| Thiết bị, vật tư | Thêm thiết bị, thông số, gắn linh kiện; tab Linh kiện không có số tồn |
| Kiểm định | Tạo loại + yêu cầu → người HĐ nộp chứng nhận → C3/C4 duyệt (PIN). Người nộp không tự duyệt |
| Hợp đồng | Tạo hợp đồng có **Hạn báo gia hạn** và **Ngày hết hạn**; dự thảo gia hạn → duyệt có PIN |
| Nhắc hạn | Trang Nhắc hạn có nút **Tiếp nhận · 受理** (HĐ, C3, C4); hồ sơ hết hạn trong 40 ngày hiện ở đây |
| Excel | Danh sách Thiết bị → **Nhập/xuất Excel** → **Xuất Excel** (không phải *Tải mẫu*) → sửa một ô Model trong tệp → **Chọn tệp .xlsx để nhập** → xem trước: **Cập nhật 1**, các dòng còn lại **Không đổi (bỏ qua)** → **Nhập dữ liệu** (PIN). Thử lỗi: xóa trống **cả** `name_vi` **và** `name_zh` của một dòng, hoặc gõ ngày `31/02/2026` → bảng lỗi theo dòng, không có nút Nhập → **Hủy lô**. (Chỉ xóa một tiếng thì hợp lệ: máy dịch lại tiếng còn thiếu.) |
| Danh mục chung | Quản trị → Danh mục chung: khu vực, nhà cung cấp, danh mục tra cứu, **Thuật ngữ** (tick "Duyệt" thì dịch máy dùng thuật ngữ) |
| Tem QR | Danh sách → tick vài dòng → **In QR** → xem trước (THỬ: chỉ in thử, không dán tem thật) |

## Phần E — Diễn tập khôi phục thủ công (bắt buộc trước khi nhập dữ liệu thật)

Làm trên **THỬ**, sau Phần C (đã có ít nhất một bản sao lưu "Đã kiểm chứng" — gọi là **bản B1**).

**Chuẩn bị (trong app, trên máy tính):**
1. **Thiết bị → Thêm** một thiết bị tên `THỬ KHÔI PHỤC` → Lưu. Ghi lại mã (vd `TB-0005`). Thiết bị này tạo **sau** B1 nên sẽ mất khi khôi phục về B1.
2. Mở thiết bị `THỬ KHÔI PHỤC` → **Xem QR** → chụp màn hình mã QR (Windows: Win+Shift+S, dán vào Paint, lưu lại).
3. Mở một thiết bị MẪU có từ trước → **Xem QR** → chụp màn hình tương tự (đây là "tem cũ").

**Khôi phục (trong trình soạn Apps Script `ME_MayChu_THU`):**
4. Chọn hàm **`adminMaintenanceOn`** → **Chạy**. App sẽ báo "Hệ thống đang bảo trì".
5. Chọn **`backupData`** → **Chạy** → Nhật ký: `backupData: <ngày_giờ> → VERIFIED` (bản **B2**, giữ hiện trạng để quay lại).
6. Google Drive → `ME_HeThong_THU` → `ME_Backups_THU` → mở thư mục **B1** (tên ngày-giờ của lần Sao lưu ngay ở Phần C, **không** phải thư mục vừa tạo ở bước 5). Mở `manifest.json`: phải thấy `"status": "VERIFIED"`.
7. Trong thư mục B1, chuột phải tệp **`ME_NghiepVu_<ngày_giờ>`** (không lấy `ME_BaoMat_…`) → **Tạo bản sao**.
8. Chuột phải tệp "Bản sao của ME_NghiepVu_…" → **Đổi tên** → `ME_NghiepVu_khoiphuc_<ngày>` → chuột phải → **Sắp xếp → Di chuyển** → chọn thư mục `ME_HeThong_THU` → **Di chuyển**. **Bắt buộc chuyển ra ngoài** `ME_Backups_THU`, vì sao lưu tự động sẽ dọn các tệp cũ trong thư mục sao lưu.
9. Mở tệp `ME_NghiepVu_khoiphuc_…` → chép **ID** trên thanh địa chỉ: đoạn giữa `/d/` và `/edit`.
10. Apps Script → **Cài đặt dự án** (bánh răng) → **Thuộc tính tập lệnh** → **Chỉnh sửa thuộc tính tập lệnh** → **Thêm thuộc tính tập lệnh**: Thuộc tính `RESTORE_SOURCE_ID`, Giá trị = ID vừa chép → **Lưu thuộc tính tập lệnh**.
11. Về Trình chỉnh sửa → chọn **`adminFinalizeManualRestore`** → **Chạy** → Nhật ký: "Khôi phục xong từ bản … Bảo trì vẫn đang BẬT." Khôi phục bản tự sao lưu trước Xóa sạch mà nhiều ảnh: ảnh được mở lại dần ở việc nền (3 giờ một lần).
12. Chọn **`adminMaintenanceOff`** → **Chạy**.

**Kiểm tra (app):**
13. Mọi máy phải **đăng nhập lại** (phiên cũ bị thu hồi). Nháp chưa gửi trên máy cũ chuyển vào "Nháp thế hệ dữ liệu cũ".
14. Thiết bị `THỬ KHÔI PHỤC` không còn trong danh sách. Mở 5 hồ sơ khác: còn đủ.
15. Trên iPhone bấm **Quét QR · 扫码**: quét ảnh QR thiết bị MẪU → mở đúng hồ sơ; quét ảnh QR `THỬ KHÔI PHỤC` → báo "Không có mã này trong dữ liệu hiện tại…".
16. **Nhắc hạn** hiển thị bình thường; **Tài khoản → Sao lưu** có dòng "Đã khôi phục lúc … từ bản …".

**Quay lại bản trước khôi phục (diễn tập đủ bước):**
17. Chạy **`adminMaintenanceOn`**.
18. Cài đặt dự án → Thuộc tính tập lệnh: chép giá trị của **`PREVIOUS_BUSINESS_SPREADSHEET_ID`** → thêm lại thuộc tính `RESTORE_SOURCE_ID` = giá trị đó → Lưu.
19. Chạy **`adminFinalizeManualRestore`** → rồi **`adminMaintenanceOff`**.
20. Đăng nhập lại: thiết bị `THỬ KHÔI PHỤC` xuất hiện trở lại, QR của nó mở được.

Gặp lỗi đỏ ở bất kỳ bước nào: dừng, chụp Nhật ký thực thi gửi Claude (bảo trì đang bật thì cứ để bật).

## Lưu ý an toàn

- Không đưa lên GitHub: đặc tả, phụ lục, PDF bản vẽ, ảnh nhà máy gốc, link bảng tính, PIN, danh sách nhân viên, tệp Excel dữ liệu thật.
- Không chia sẻ thư mục `ME_HeThong`, `ME_HeThong_THU` hay các bảng tính cho ai. Thư mục sao lưu chỉ tài khoản M&E xem.
- Không gửi Claude PIN, mật khẩu, mã SMS. Chỉ gửi link `/exec` khi dựng máy chủ mới.
- Quên PIN: nhờ quản trị **Cấp PIN tạm** trong **Tài khoản → Quản trị → Người dùng**.
- **Owner quên PIN** (THẬT hoặc THỬ): trong app không ai được đặt lại PIN của owner. Người giữ tài khoản Google M&E mở dự án Apps Script → Thuộc tính tập lệnh → thêm `OWNER_RESET_TEMP_PIN` = PIN tạm 6 số → chạy **`adminResetOwnerPin`** → owner đăng nhập bằng PIN tạm (72 giờ) và đổi PIN. Khóa tự xóa sau khi chạy.
- Sau mọi lần đặt thuộc tính tạm, chạy `healthCheck`: dòng `temp_props` phải trống (ĐẠT). Ở THẬT không được để `TEST_TODAY`, `TEST_SESSION_SECONDS`, `TEST_MT_FAIL`.
