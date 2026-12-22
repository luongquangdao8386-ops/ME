# Lộ trình rà soát lỗi app M&E (lập 22/12/2026, trên bản 1.0.0-d4.55)

Rà lần lượt 7 phiên trong cùng một cuộc trò chuyện, xong phiên này sang ngay phiên kế tiếp. Bị dừng giữa chừng thì mở lại cuộc trò chuyện (hoặc phiên mới, kho `ME`) và nhắn: **Làm tiếp lộ trình rà soát từ chỗ đang dở**.

## Hiện trạng ngày 22/12/2026 (mốc trước khi rà)
- `npm run check`: 268 test máy chủ, lint, quét bí mật đều đạt.
- `npm run test:ui`: 158/159 (một test nhóm kế hoạch hỏng khi máy tải nặng, chạy riêng thì đạt → xem ở phiên 3).
- App Checksheet tách từ cùng mã gốc và đã rà xong 9 phiên (d1.46–d1.54): phần lõi giống nhau nên lỗi lõi tìm được bên đó được dựng lại trên M&E trước khi sửa.

## Bảng theo dõi
| Phiên | Nội dung | Trạng thái | Bản | Kết quả |
| --- | --- | --- | --- | --- |
| Mốc | Chạy toàn bộ test trên d4.55 | Xong | d4.55 | 268/268 máy chủ, 158/159 giao diện |
| 1 | Lưu dữ liệu, đồng bộ, mất mạng, ghi trùng | Xong | d4.56 | 37 test mới, danh sách ở "Lỗi đã sửa" |
| 2 | Thiết bị, khu vực, cửa đọc cho Checksheet và ISO | Xong | d4.57 | 26 test mới, danh sách ở "Lỗi đã sửa" |
| 3 | Bảo trì, lịch bảo dưỡng theo năm, sửa chữa | Xong | d4.58 | 28 test mới, danh sách ở "Lỗi đã sửa" |
| 4 | Kho vật tư, hợp đồng, kiểm định, lộ điện, nhắc hạn, Excel | Xong | d4.59 | 33 test mới, danh sách ở "Lỗi đã sửa" |
| 5 | Báo cáo, hồ sơ tháng, bản in | Xong | d4.60 | 16 test mới, danh sách ở "Lỗi đã sửa" |
| 6 | Đăng nhập, quyền, bảo mật | Xong | d4.61 | 22 test mới, danh sách ở "Lỗi đã sửa" |
| 7 | Sao lưu, thử khôi phục, tốc độ, tổng kết | Xong | d4.62 | 30 test mới, danh sách ở "Lỗi đã sửa" |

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
### Phiên 1 — d4.56 (test: `tests/server/audit1.test.mjs`, `tests/ui/audit1.test.mjs`)
Máy chủ:
- Google cắt giữa lúc ghi (hết giờ, lỗi Sheets): thao tác kẹt hoặc ghi một nửa mà máy khác không thấy → làm nốt hoặc đưa phần đã ghi tới mọi máy, xóa dấu dở.
- Thao tác đã ghi mà gửi lại thì báo xung đột / "đã có" (checklist, người dùng, duyệt…) → trả đúng kết quả lần đầu.
- Lưu trữ/ngừng hồ sơ gửi lại thì không thu hồi chia sẻ ảnh; tệp Drive của lần ghi hỏng còn sót.
- Trang đồng bộ quá chậm bị cắt làm thiếu dữ liệu → tự chia nhỏ trang.

App:
- Bấm Lưu lại sau mất phản hồi thành hai hồ sơ; hợp đồng và báo cáo mở nhầm hồ sơ không có.
- Sóng yếu mà máy vẫn báo có mạng: hộp thoại đóng, mất chữ đã gõ; ảnh mất hoặc thành hai.
- Hàng chờ: một phiếu lỗi chặn cả hàng; lưu thêm đúng lúc đang gửi thì mất; tự xung đột với chính mình; ảnh đi trước phiếu khi đồng hồ bị chỉnh lùi; ảnh chứng nhận gửi lẻ khi chứng nhận bị từ chối; sửa dịch vụ hợp đồng hai lần khi mất mạng thì xung đột; đổi người giữa lúc gửi thì gửi dưới tên người sau.
- Bộ nhớ máy lỗi làm mất danh sách trên máy; tải lại toàn bộ bị đứt thì mất dữ liệu cũ; hai lượt đồng bộ chồng nhau giữ bản cũ mãi.
- Mở bằng PIN lúc máy chủ chậm thì không tự nối lại; mục chờ không tự gửi khi app đang mở; đổi quyền xong màn không vẽ lại; qua nửa đêm app giữ "hôm qua".

### Phiên 2 — d4.57 (test: `tests/server/audit2.test.mjs`, `tests/ui/audit2.test.mjs`)
Máy chủ:
- Ghép phiếu với ngày kế hoạch (cửa đọc `feed.maintenance`, Kế hoạch năm, lịch tháng): ngày không có phiếu lấy mất phiếu của ngày khác cùng tháng; phiếu hủy che phiếu làm lại cùng ngày. Dạng dữ liệu gửi Checksheet/ISO không đổi.
- Sửa hồ sơ mà ô mã để trống (app, Excel) thì cấp mã mới → tem đã in thành sai. Nay giữ mã.
- Thiết bị đã lưu trữ vẫn sửa được; đặt "Ngừng sử dụng" mà không lưu trữ thì phiếu vẫn sinh. Nay chặn, báo rõ.
- Thiết bị đã lưu trữ: không ngừng được yêu cầu kiểm định và kế hoạch của nó nên nhắc hạn mãi; tủ, phụ tải, loại kiểm định, người làm, khóa thông số, đơn vị đã ngừng thì sửa phần khác cũng bị báo lỗi.

App:
- Sửa hồ sơ có khu vực / nhà cung cấp / loại / người phụ trách đã ngừng dùng: ô hiện trống, bấm Lưu là mất.
- Bản nháp sửa dở từ trước đưa giá trị cũ đè lên thay đổi của người khác.
- Ô số làm tròn 3 số lẻ rồi lưu luôn số đã tròn (0,0125 thành 0,013).
- Thông số: mất đơn vị ngoài danh sách của app, mất giá trị chữ của thông số riêng.
- "Gồm thiết bị ngừng sử dụng" chỉ đọc 200 dòng đầu; in quá 240 tem thì báo lỗi; tem báo cáo đã lưu mời in mà không in được.
- Mất mạng: quét tem vật tư, hợp đồng, tủ, lộ, báo cáo không mở được dù dữ liệu có trên máy.
- Thêm nhiều thiết bị: mất phản hồi rồi sửa tiếp và Lưu lại thì phần sửa mất, có dòng mới hoặc mã nhập tay thì kẹt; nháp ngày hỏng khi mở trên màn khác bề rộng.

### Phiên 3 — d4.58 (test: `tests/server/audit3.test.mjs`, `tests/ui/audit3.test.mjs`)
Máy chủ:
- Dời hạn một phiếu bảo trì thì cả lịch về sau lệch theo, hoặc làm lại lần cũ; sửa tên / người làm của kế hoạch thì hạn kế tiếp bị tính lại. Nay lịch chỉ đổi khi sửa chính lịch đó.
- Hoàn thành phiếu của máy đã lưu trữ hoặc kế hoạch đã ngừng vẫn sinh phiếu mới.
- Thay / đặt lại đồng hồ giờ chạy: mốc bảo dưỡng theo giờ không dời theo nên rất lâu mới (hoặc không bao giờ) tới hạn. Xóa giờ chạy ghi nhầm trên phiếu không xóa được số đã ghi.
- Phiếu sửa có nguyên nhân, người làm việc con hoặc máy đã ngừng dùng thì sửa phần khác cũng bị báo lỗi.

App:
- Bấm Hoàn thành: phần vừa nhập đã lưu mà bước gửi bị từ chối thì bấm lại báo xung đột phiên bản.
- Có giờ hoạt động lại mà thiếu giờ dừng máy: nút vẫn sáng, gửi khi mất mạng rồi bị từ chối. Nay nhắc ngay.
- Số đo, phút công, giờ chạy gõ sai thì im lặng và gửi số cũ. Nay báo ở ô.
- Mất mạng (hoặc người làm đã nghỉ) mà sửa việc con thì mất người đang được giao.
- Gõ lại nội dung bằng thứ tiếng kia (Việt ↔ Trung) thì màn vẫn hiện chữ cũ: phiếu báo, việc con, ghi chú vật tư, dịch vụ hợp đồng, phụ tải.
- Đơn giá có nhiều số lẻ bị làm tròn khi sửa chi phí khác; dòng vật tư đã ngừng dùng không sửa được số lượng.
- Tạo kế hoạch cho cả loại: mốc giờ "1250,5" thành 12 505; app gửi nháp xong vẽ lại form làm mất chữ đang nhập.
- Máy chủ đã nhận phiếu mà mất phản hồi: phiếu hiện hai lần trong danh sách. Kế hoạch năm đếm thừa một lần theo giờ chạy khi phiếu mở từ năm trước.
- (Sửa sót của phiên 2) Thêm nhiều thiết bị: lưu lại sau mất phản hồi mà một dòng bị từ chối thì app đứng im, không báo.

### Phiên 4 — d4.59 (test: `tests/server/audit4.test.mjs`, `tests/ui/audit4.test.mjs`)
Máy chủ:
- Thu hồi chứng nhận nhập nhầm rồi nộp bản đúng có ngày sớm hơn: yêu cầu vẫn báo "đã thu hồi" mãi.
- Dịch vụ dự kiến của hợp đồng: đổi ngày / bỏ máy / gia hạn thì dòng cũ còn lại và báo quá hạn; hợp đồng đã kết thúc vẫn nhắc dịch vụ; ghi dịch vụ rơi vào phiên cũ.
- Tem QR hợp đồng hết hiệu lực sau khi gia hạn; hợp đồng có máy đã lưu trữ thì không sửa được dòng khác.
- Excel: đổi cột khóa bị bỏ qua im lặng; ô bắt buộc xóa trống, tham chiếu vòng chỉ lộ lúc ghi; máy chủ bận làm hỏng cả lô; lô còn dòng lỗi không ghi lại được; tham chiếu tới hồ sơ đã ngừng (không đổi) bị từ chối.

App:
- Đơn giá, chu kỳ trong bảng máy của hợp đồng gõ sai thì lưu thành trống mà không báo; xóa trống giá trị / đơn giá / chi phí không có tác dụng; ghi lại dịch vụ làm đổi ngày đã làm thành hôm nay.
- Số mơ hồ "12,350": rời ô là hiện "12,35" và Lưu không hỏi nữa (dòng nhắc còn đẩy nút Lưu đi nên lần bấm đầu mất); ngược lại hồ sơ đang có 12,345 thì bấm Lưu đứng im.
- Nộp chứng nhận: ảnh hỏng thì đứng im; bấm hai lần thành hai lần kiểm định; tệp quá lớn thì lỗi bị "Đã lưu" che mất. Ảnh hỏng ở Tài liệu và phiếu báo sự cố cũng đứng im.
- Hộp phụ tải đóng rồi mới báo lỗi (mất chữ); ô tìm vật tư khi gắn linh kiện không lọc được trên iPhone.
- Trang chủ, lịch nhắc dịch vụ của hợp đồng đã kết thúc.

### Phiên 5 — d4.60 (test: `tests/server/audit5.test.mjs`, `tests/ui/audit5.test.mjs`)
Máy chủ:
- PDF: chữ nghiêng của dòng chú thích, chữ đậm của tiêu đề lan sang bảng và khối ký phía sau (báo cáo, phiếu, lý lịch máy, hồ sơ tháng).
- Số đo, giới hạn nhỏ bị làm tròn khi in (0,00125 thành 0,001).
- Đầu PDF báo cáo in trạng thái bằng mã (COMPLETED) và thiếu bộ lọc mức độ, hạn, tủ điện.
- Tổng dừng máy cộng số đã làm tròn từng lần nên nhiều lần dừng vài phút thành 0 giờ.
- Hồ sơ tháng: hỏng hoặc mất phản hồi ở bước cuối thì phải in lại từ đầu và Drive có hai tệp; tháng nhiều phiếu thì trạng thái việc vượt mức Google cho; sự cố nhập từ Excel chỉ có giờ báo không vào hồ sơ tháng nào.

App:
- Máy tính: đổi kỳ trong lúc xem trước đang tải thì không ăn; kỳ cũ về muộn đè kỳ mới, Excel xuất nhầm kỳ.
- Vào lại báo cáo đã xem thì hiện số liệu lần trước; người sau đăng nhập cùng máy thấy cả cột giá của người trước.
- App để mở qua ngày thì "Đến ngày" vẫn là hôm trước.
- Đang in hồ sơ tháng mà sang màn khác: quay lại không thấy tiến độ, nút In đứng im, iPhone mất nút Mở / Lưu.
- Số nhiều chữ số lẻ bị làm tròn trên màn và trong Excel.

### Phiên 6 — d4.61 (test: `tests/server/audit6.test.mjs`, `tests/ui/audit6.test.mjs`, dữ liệu mẫu đủ loại hồ sơ: `tests/world.mjs`)
Máy chủ:
- Nhật ký thao tác: Trưởng bộ phận đã bị tắt quyền xem giá vẫn thấy tiền công, chi phí khác, tiền thuê ngoài, đơn giá trong nội dung trước / sau.
- Nhật ký: việc của Lộ điện, Báo cáo, Kế hoạch năm bị xếp vào "Hệ thống" nên Trưởng bộ phận không thấy, lọc theo Lộ điện, Báo cáo, Sao lưu luôn trống; mục đã tắt quyền xem vẫn hiện trong nhật ký.
- Chữ gửi lên trùng tên có sẵn của JavaScript (`constructor`, `toString`…) được coi là hợp lệ: tạo được người dùng có vai trò không có thật, mẫu Excel / loại hồ sơ lạ làm lỗi máy chủ.

App:
- Cấp PIN tạm hoặc thêm người mà mất phản hồi: chỉ báo "Đã lưu", không ai biết PIN. Nay báo rõ phải cấp lại.
- Lời nhắc PIN tạm luôn ghi 72 giờ dù Cấu hình đặt khác.
- Tài khoản đang bị khóa do nhập sai PIN thì không có nút Khóa (phải mở khóa trước mới khóa hẳn được).
- Đăng xuất lúc máy chủ bận, hoặc nhiều lần đăng xuất khi mất mạng: phiên trên máy chủ không bị thu hồi.
- Đổi PIN mà mất phản hồi: bị đá ra màn Đăng nhập, nhập PIN cũ thì báo sai. Nay app tự gửi lại rồi vào bằng PIN mới.
- Đang đổi PIN thì phiên bị thu hồi: kẹt ở màn đổi PIN.
- Chuyển máy sang "Máy dùng chung": PIN mở khóa ngoại tuyến cũ còn lại trên máy.
- Đổi người trong cùng một trang: người sau thấy lô Excel đang xem trước, tệp vừa tạo của người trước.

### Phiên 7 — d4.62 (test: `tests/server/audit7.test.mjs`, `tests/ui/audit7.test.mjs`)
Máy chủ:
- **Nặng nhất:** khôi phục từ bản tự sao lưu trước Xóa sạch rồi mở trang tiến độ thì dữ liệu vừa lấy lại bị xóa sạch lần nữa, không hỏi PIN. Nay đợt xóa, lô nhập, lưu trữ năm đang dở trong bản cũ được hủy khi khôi phục.
- Khôi phục bản đó: ảnh vẫn riêng tư hoặc nằm trong thùng rác. Nay mở lại (nhiều ảnh thì làm dần).
- Khôi phục: hai bản cùng số dòng thì ghi nhầm tên bản; bảng nhật ký kín đúng dòng cuối thì dừng giữa chừng.
- Sao lưu ngay kẹt "đang chờ" khi đổi lịch hoặc trigger bị xóa; sao lưu lỗi ở bước cuối không ghi lại là lỗi; dọn bản cũ đưa vào thùng rác cả tệp đang dùng làm dữ liệu.
- Phiên bản app tối thiểu bỏ qua phần `-dX.Y` nên đặt vào không có tác dụng; nhận cả số cao hơn máy chủ (tự khóa mọi máy).
- Dọn nhật ký đăng nhập lỗi thì cả ngày không có email nhắc hạn.
- Lưu trữ năm: mã "00123" thành 123, chữ bắt đầu bằng "=" thành công thức; hai lượt bấm gần nhau chạy hai lần.
- Tốc độ: sinh phiếu bảo trì hỏi Sheets từng kế hoạch và đọc từng phiếu cũ trong lúc giữ khóa ghi (80 kế hoạch có phiếu cũ: gần 1 000 lượt gọi mỗi 3 giờ dù không có gì mới, tăng mãi theo thời gian; đủ lâu thì quá 6 phút và không sinh được phiếu). Nay khoảng 70 lượt cho cả việc nền dù bao nhiêu kế hoạch, sinh theo mẻ 30 phiếu.
- Tốc độ: đọc các dòng của một hồ sơ (dòng Excel, kết quả từng bước, nhật ký của tôi) mỗi dòng một lượt gọi; sửa lịch cả nhóm 60 máy có phiếu cũ mất gần 2 000 lượt. Nay đọc và ghi theo khối.

App:
- Máy mở app lần đầu rồi để đó bỏ qua mọi bản mới, chạy lẫn lõi cũ với màn mới.
- Bản mới tới đúng lúc đang gõ thì trang tự tải lại, mất chữ ở mẫu không giữ nháp (hợp đồng, tủ điện, hộp thoại).
- Máy chủ báo "Cần cập nhật app" mà app đang mở không tự lấy bản mới, việc chờ gửi nằm lại.
- Bấm Lưu rồi sang ngay màn khác gõ tiếp (máy chủ thường ghi 2–5 giây): lưu xong thì bị kéo về hồ sơ vừa lưu, mất chữ đang gõ; máy chủ từ chối thì không thấy báo gì, bị xung đột thì hộp so sánh lấy nhầm mẫu đang mở. Có ở mọi mẫu nhập.

## Tổng kết 7 phiên (d4.55 → d4.62)
- Đã sửa cả 7 phiên, mỗi lỗi có test dựng lại. Test máy chủ 268 → 367, giao diện 159 → 252.
- Dạng dữ liệu gửi cho Checksheet và ISO không đổi; schema vẫn 1.5.9 (không phải chạy `migrateSchema`).
- Chưa sửa (không làm sai dữ liệu): tài liệu tạm của một lượt in hồ sơ tháng bỏ dở chỉ được dọn khi in lần sau; tạo kế hoạch cho cả nhóm 100 máy vẫn mất chừng 15–25 giây (ước tính) vì cấp mã và tem QR cho từng máy.
- Chưa thử được ở đây, cần xem trên máy thật sau khi cài: tốc độ thật của Google, iPhone thật, in PDF thật bằng Google Docs.

## Chờ anh quyết
1. **Dùng lại thiết bị đã lưu trữ:** ảnh cũ vẫn ở chế độ riêng tư (chỉ tải xuống được, không hiện thẳng). Có muốn tự mở chia sẻ lại khi bấm Dùng lại không?
2. **Lưu trữ thiết bị:** yêu cầu kiểm định của máy đó vẫn nhắc hạn cho tới khi mở yêu cầu và bấm ngừng. Có muốn app tự ngừng nhắc cùng lúc không?

## Ghi chú cho phiên sau
- Phiên 3 đã kiểm và không thấy lỗi: thao tác phụ (`usage.record`, `part.replace`, `doc.upload`) không tăng phiên bản phiếu; dòng vật tư bỏ trước khi gửi; đề nghị vật tư của phiếu đã hủy.
- Phiên 4 đã kiểm và không thấy lỗi: danh mục vật tư, đơn vị, tương đương; nhắc hạn và hàng chờ Gmail; truy đường cấp điện, xác minh, bản vẽ.
- Phiên 5 đã kiểm và không thấy lỗi: hồ sơ tháng với dữ liệu đã lưu trữ năm, phiếu làm từ tháng trước xong tháng này (nằm ở tháng xong), báo cáo đã lưu và quyền xem giá, logo, biểu đồ. Giả lập Google Docs nay có thừa hưởng chữ đậm/nghiêng và không xóa được đoạn cuối.
- Phiên 6 đã kiểm và không thấy lỗi: 150 thao tác × 7 vai trò khi bật và khi tắt duyệt (không phiên, không quyền, hồ sơ của người khác đều bị từ chối, không dòng nào đổi);
  giá và tệp hợp đồng không lọt cho người không có quyền giá qua mọi cửa đọc, báo cáo, PDF, Excel, đồng bộ; phiên PIN tạm chỉ đổi PIN được; khóa, hạ cấp, cấp PIN mới, thu hồi phiên có hiệu lực ngay;
  chữ có mã HTML trên 78 màn (iPhone và web) chỉ hiện thành chữ; ảnh nền.
- Phiên 7 đã kiểm và không thấy lỗi: `setup`, `migrateSchema` chạy lại nhiều lần không đổi dữ liệu; khôi phục khi điện thoại đang mở app (việc chưa gửi nằm ở Nháp thế hệ dữ liệu cũ, không tự gửi);
  máy chủ bị cắt ở từng lượt ghi rồi gửi lại (toàn bộ test máy chủ); giả lập 16 tháng sinh phiếu; dữ liệu 1 000 thiết bị, 5 000 phiếu; trang chủ, menu, màn phụ, gỡ điện nước;
  lúc cài dở dang: app d4.62 với máy chủ d4.55 và app d4.55 với máy chủ d4.62 đều chạy bình thường (159 test giao diện cũ, chỉ lệch ở bài so số bản và bài tạo máy "Ngừng sử dụng" kiểu cũ).
- Mã mới đọc nhiều dòng thì dùng `findAll_` / `readRowsAt_` (đọc theo khối), đừng gọi `findOne_` trong vòng lặp; việc nền chạy lâu phải nhả khóa ghi giữa các mẻ. Mẫu nhập mới: sau khi lưu chuyển màn bằng `navigate(…, { from: view })`.
