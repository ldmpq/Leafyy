# Leafyy · Lộ trình cải thiện sản phẩm 2.0

Mốc tích hợp `163c265938e49a24940a1da60e1b0d070fff4da5`. Đối chiếu [đánh giá ngày 14](final-product-assessment.md), [bảo mật](security-and-release-readiness.md), [backlog gốc](post-roadmap-backlog.md), [analytics](learning-analytics.md), [hợp đồng xác thực](authentication-contract.md) và [D01–D12](product-decisions.md). AUD-01 là báo cáo trong hội thoại, gồm rà soát mã và trình duyệt với dữ liệu giả lập. Chưa xác minh PostgreSQL thật hay hiệu quả học thực tế.

## Cách đọc và nghiệm thu

Mã gốc là tham chiếu đến cùng công việc, không tạo ticket trùng. EXT-01 đến EXT-06 là đề xuất mở rộng, khác EXT-1 đến EXT-3 lịch sử. Dấu — nghĩa là không có liên kết trực tiếp. Mỗi dòng kế thừa trạng thái và yêu cầu duyệt ghi ở đầu nhóm. “Sau” chỉ phụ thuộc ngoài thứ tự mốc. Mọi gói cần duyệt kỹ thuật và phạm vi riêng trước khi sửa. SP là chủ sản phẩm, AT là bảo mật, VH là vận hành. Schema, migration và triển khai luôn cần phép riêng.

Giữ test cũ, bổ sung ca hồi quy, chạy [kiểm tra chất lượng](testing-and-quality-gates.md) trên đúng phiên bản và so sánh trình duyệt trước/sau với thay đổi UI đáng kể. Dùng dữ liệu tổng hợp, xác minh quyền đọc/ghi theo tài khoản. Không lấy CI xanh thay cho kiểm tra sản phẩm. P0 luôn chặn phát hành và được ưu tiên ngay cả khi tài liệu còn chờ duyệt.

## Milestone 0 · Nền tảng

FND-02 COMPLETE · PR #18 đã tích hợp, hai lượt CI thành công. FND-05 và FND-06 là công việc soạn tài liệu và rà soát trong nhánh này. Bản thảo cần chủ repo duyệt riêng trước khi đưa vào Git.

| Công việc | Mục tiêu và phạm vi | D / nguồn | Ưu tiên và phụ thuộc | Nghiệm thu và kiểm chứng | Duyệt và trạng thái |
|---|---|---|---|---|---|
| Heatmap | Khôi phục widget 365 ngày, phân biệt 90 ngày có phạm vi dữ liệu với ngày chưa biết | D10, D12 · AUD-REG-001 | P1 · Day 13 | [PR 18](https://github.com/ldmpq/Leafyy/pull/18) tích hợp e71d221, [CI PR](https://github.com/ldmpq/Leafyy/actions/runs/51536138480) và [CI main](https://github.com/ldmpq/Leafyy/actions/runs/51536378734) thành công | Người duyệt PR · REG-D13-01 CLOSED |
| Kiểm toán | Kiểm kê chức năng và hồi quy | D01–D12 · AUD-01 | P1 · đánh giá ngày 14 | Đối chiếu nguồn và 70 mẫu viewport, giữ giới hạn dữ liệu giả | Rà soát độc lập đã thực hiện · hoàn tất có giới hạn |
| Quyết định | Chốt yêu cầu, tách thiết kế kỹ thuật | D01–D12 · AUD-01 | P1 · sau audit | So khớp 12 dòng với phê duyệt của người dùng | SP đã duyệt yêu cầu · bản ghi chờ duyệt |
| Bảo toàn | Bổ sung quy tắc AGENTS.md | D01–D12 · REG-D13-01 | P1 · sau quyết định | Kiểm tra đủ 11 quy tắc, giữ mọi bảo vệ cũ | Chủ repo · chờ duyệt |
| Lộ trình | Liên kết gói với backlog và điều kiện phát hành | D01–D12 · backlog ngày 14 | P1 · sau quyết định | Đối chiếu ID, phụ thuộc, P0 và phạm vi diff | SP và chủ repo · chờ duyệt |

## Milestone 1 · Bảo mật và phát hành

Tất cả bảy gói dưới đây là P0, còn mở và cần AT cùng VH duyệt. Không suy diễn tình trạng advisory hiện tại từ số liệu ngày 14.

| ID gốc | Mục tiêu và phạm vi | D / nguồn | Sau | Nghiệm thu và xác minh |
|---|---|---|---|---|
| SEC-1 | Đánh giá lại và xử lý phụ thuộc theo đường dẫn | — · báo cáo bảo mật | — | Đối chiếu advisory trước/sau, cài sạch Windows và Linux, xác minh không còn cảnh báo chặn phát hành |
| SEC-2 | Làm sạch lỗi và log còn lại tại từng module | — · SEC-03 | — | Không lộ marker giả trong log hoặc response, kiểm thử 4xx/5xx và giữ mã hợp lệ |
| OPS-1 | Kiểm soát bí mật và cấu hình môi trường | — · ma trận phát hành | — | Kiểm tra staging thiếu cấu hình phải dừng an toàn, không ghi giá trị nhạy cảm |
| OPS-2 | Backup và khôi phục | — · ma trận phát hành | OPS-1 | Diễn tập restore cô lập, đối chiếu dữ liệu và thời gian với ngưỡng đã duyệt |
| INT-1 | Xác minh quyền và tính toàn vẹn PostgreSQL | D06 · D9-01/02 | OPS-2, CSDL thử nghiệm cô lập | Test hai chủ thể, deck riêng/công khai/hệ thống và ghi đồng thời, kiểm tra bản ghi thực |
| SEC-3 | Hoàn thiện phiên M2 và Ghi nhớ đăng nhập | D08 · AUD-FUNC-005/013 | OPS-1 và hợp đồng M2 | Kiểm thử mở lại trình duyệt, refresh đồng thời, retry tối đa một lần, offline/5xx không tự logout. Giữ cổng TOKEN_EXPIRED đến khi phối hợp đủ hai phía |
| OPS-3 | Giám sát lỗi và quay lui | — · ma trận phát hành | SEC-2, OPS-1 | Mô phỏng timeout và 5xx trên staging, xác nhận cảnh báo và diễn tập rollback |

## Milestone 2 · Độ tin cậy học tập

WP-01 đến WP-21 đều ở trạng thái đề xuất, chưa được phép triển khai. Cần SP duyệt thêm cho từng WP, AT duyệt mọi thay đổi liên quan danh tính, quyền hoặc phiên. Các mục cùng WP giữ nguyên ưu tiên gốc nếu khác ưu tiên chung.

| Gói | Mục tiêu và phạm vi | D / tham chiếu | Ưu tiên · sau | Nghiệm thu và kiểm chứng |
|---|---|---|---|---|
| WP-01 Learning Session | Phân biệt luyện tự do, ôn lịch và quiz rỗng. Sửa dự báo, giữ thuật toán | D02, D03 · INT-2, AUD-UX-001, AUD-LEARN-001, AUD-FUNC-001 | P1 · INT-1 | Khi không còn thẻ SRS đến hạn, kiểm tra người học được chọn luyện tự do, không tự luyện, remount không tạo phiên thừa, bốn mức đúng lịch và đề rỗng có lối thoát |
| WP-02 Deck Management | Cung cấp quyền API, bảo vệ Favorite và phục hồi thao tác xóa | D06 · INT-4, INT-5, INT-6, INT-7, AUD-FUNC-002/003, AUD-UI-003 | P1 · INT-1 | Ma trận quyền UI/API, test cờ null, ghi đồng thời, số hàng thay đổi, xóa lỗi không mất từ trên UI |
| WP-03 Dictionary Experience | Bảo vệ kết quả theo ID và tách trạng thái tìm kiếm | D11 · AUD-FUNC-004/010 | P1 · — | Test A trả sau B, 401, 500 và danh sách rỗng, giữ lọc HSK và quyền hiện tại |
| WP-04 Translation Experience | Đồng nhất cấu hình API và bỏ kết quả cũ | D11 · AUD-PERF-002/005 | P2 · — | Test đảo thứ tự phản hồi, chuyển đổi chữ, sao chép và giữ chính sách truy cập |
| WP-05 Learning Persistence | Bảo vệ ghi đánh giá và kết phiên | D02 · INT-3, D9-04, D9-V04 | P1 · WP-01, INT-1 | Thử timeout, gửi lặp và ghi đồng thời trên DB thử, đúng một tác động và không tự gửi lại khi chưa rõ kết quả |

## Milestone 3 · Analytics và cá nhân hóa

| Gói | Mục tiêu và phạm vi | D / tham chiếu | Ưu tiên · sau | Nghiệm thu và kiểm chứng |
|---|---|---|---|---|
| WP-06 Local Timezone Architecture | Dùng ngày địa phương cho thống kê xuyên trang | D05 · LEARN-2 | P1 · WP-05 | Test hai múi giờ, nửa đêm, DST và lịch sử, giữ khác biệt giữa thiếu và 0 |
| WP-07 Learning Streak | Tính ngày học từ sự kiện được duyệt | D01, D05 · AUD-DATA-002 | P1 · WP-06 | Đăng nhập không tăng, học nhiều lần cùng ngày chỉ tăng một ngày, kiểm tra ngày bị ngắt |
| WP-08 Dual Daily Goals | Tách và chỉnh mục tiêu phút, số từ | D04, D05 · LEARN-3 | P2 · WP-06 | Kiểm thử lưu và tải lại từng mục tiêu độc lập theo tài khoản, không suy phút từ số từ |
| WP-09 Analytics Consistency | Thống nhất đơn vị, trường legacy và dữ liệu thiếu | D04, D05 · LEARN-1, EXT-3, AUD-DATA-001/003/005 | P1 · WP-06, phối hợp WP-07/08 | So API với Dashboard, Profile và Progress khi ôn lặp, quiz null và nguồn lỗi. Đo truy vấn trước tối ưu |
| WP-10 Dashboard Learning Experience | Đặt hành động hôm nay trước widget hiện có | D10, D12 · REG-D13-01, AUD-REG-004 | P2 · WP-09 | So DOM và ảnh trước/sau, CTA đúng đích, đủ widget, không phát sinh phiên khi xem và không tự cuộn |

## Milestone 4 · UI/UX

INT-8 · P1 · E2E trình duyệt thực vẫn mở, áp dụng xuyên các mốc từ Milestone 1. Cần duyệt công cụ và trình duyệt trước khi chạy. Phối hợp SEC-3, INT-2 và INT-3, dùng fixture cô lập để kiểm tra đăng nhập, đổi tài khoản, bàn phím, đổi bộ, tạm dừng, khởi động lại và timeout. Ghi kết quả từng trình duyệt và đối chiếu log phiên với INT-1.

| Gói | Mục tiêu và phạm vi | D / tham chiếu | Ưu tiên · sau | Nghiệm thu và kiểm chứng |
|---|---|---|---|---|
| WP-11 Design System | Chuẩn hóa token và component dùng chung, giữ Mộc Ngữ | D10 · EXT-2 | P2 · kiểm kê UI | So ảnh sáng/tối, giữ thương hiệu, nội dung và tương tác |
| WP-12 Responsive Design | Thích ứng card, lịch và dialog | D12 · AUD-RESP-001, AUD-UI-001 | P2 · WP-11 | Đo 360/390/768/1024/1440 px, giữ vị trí cuộn lịch, xem được chú thích, không tràn trang |
| WP-13 Accessibility | Tên điều khiển, bàn phím, ngôn ngữ và giảm chuyển động | D07 · AUD-A11Y-001–005 | P2 · WP-11 | Test Tab/Enter/Escape, focus, trình đọc màn hình và giảm chuyển động |
| WP-14 Localization | Việt hóa nhãn và lịch | D05 · AUD-UI-002 | P3 · WP-06 | So nhãn ngày thực, giữ nguyên chữ Hán và pinyin |
| WP-15 Global Interaction States | Chuẩn hóa tải, lỗi, rỗng, không khả dụng và vô hiệu hóa | D07 · AUD-UX-002 | P2 · WP-11 | Test từng trạng thái, retry và chỉ báo thành công khi được xác nhận |
| WP-16 Navigation and Landing | Sửa lối vào đăng nhập và liên kết | D07, D11 · AUD-RESP-002, AUD-FUNC-011 | P2 · WP-13 | Kiểm thử mobile, menu bàn phím và đích điều khoản đã duyệt |

## Milestone 5 · Hoàn thiện tính năng

| Gói | Mục tiêu và phạm vi | D / tham chiếu | Ưu tiên · sau | Nghiệm thu và kiểm chứng |
|---|---|---|---|---|
| WP-17 Password Recovery | Hoàn thiện khôi phục thật | D07 · LEARN-5, D9-07 | P2 · SEC-3 | Thử mã hết hạn, dùng lại và lỗi gửi trên hộp thư thử, không tiết lộ tài khoản |
| WP-18 Email Verification | Xác minh trước đổi email | D07 · AUD-FUNC-006 | P2 · SEC-3 | Test sai mã, sai chủ, hết hạn, thành công, vô hiệu hóa có giải thích khi chưa hỗ trợ |
| WP-19 Learning Pace | Làm rõ nhịp học được hỗ trợ | D03 · LEARN-4 | P2 · WP-01 | So lịch trước/sau, không thay thuật toán, kiểm thử tải lại tùy chọn hợp lệ |
| WP-20 Cross-device Preferences | Đồng bộ tùy chọn âm thanh theo tài khoản | — · EXT-1, D9-08 | P3 · SEC-3 | Test hai thiết bị, hai tài khoản và dữ liệu trình duyệt cũ không rò chéo |
| WP-21 Incomplete Interactions | Nối các nút dịch, luyện viết, yêu thích và hỗ trợ còn thiếu | D07 · AUD-FUNC-007–009/012 | P2 · WP-03/04/15 | Test từng handler và trường hợp không hỗ trợ, không báo thành công giả |

## Milestone 6 · Mở rộng sản phẩm

Tất cả EXT-01 đến EXT-06 chỉ là đề xuất P3, chưa được phép triển khai. Mỗi mục cần duyệt riêng về nhu cầu, kỹ thuật và quyền riêng tư. Giữ nguyên ưu tiên lịch sử LEARN-6 khi xem xét lại. D09 tiếp tục áp dụng đến khi có quyết định mới.

| Gói | Mục tiêu và phạm vi | D / tham chiếu | Ưu tiên · sau | Nghiệm thu và kiểm chứng |
|---|---|---|---|---|
| EXT-01 Difficult Words | Xác định từ cần củng cố | D01 · AUD-LEARN-002 | P3 · WP-09 | Kiểm thử lịch sử rỗng, đánh giá lặp và cô lập hai người dùng |
| EXT-02 Personalized Recommendations | Gợi ý nội dung học có căn cứ | D10 · WP-10 | P3 · EXT-01 | Đối chiếu lý do gợi ý với lịch sử giả lập và quyền truy cập deck |
| EXT-03 Achievements | Khảo sát thành tích từ sự kiện thật | D09 · LEARN-6 | P3 · WP-07 | Kiểm tra ngưỡng, chống cấp trùng, giữ placeholder đến khi duyệt |
| EXT-04 Courses | Khảo sát khóa học theo HSK | D09 · AUD-REG-004 | P3 · nội dung được duyệt | Đánh giá lộ trình mẫu, giữ placeholder khi chưa có khóa thật |
| EXT-05 Notifications | Khảo sát nhắc học tự nguyện | D05 · AUD-01, chưa xác minh | P3 · WP-06 | Kiểm tra đồng ý, thu hồi và giờ địa phương bằng kênh giả lập |
| EXT-06 AI Learning Assistant | Đánh giá trợ lý tiếng Trung | — · đề xuất lộ trình | P3 · duyệt dữ liệu và nhà cung cấp | Thẩm định câu trả lời mẫu, lỗi dịch vụ và bảo vệ dữ liệu tổng hợp |
