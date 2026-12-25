# Leafyy · Quyết định sản phẩm

D01–D12 đã được duyệt cho [lộ trình 2.0](product-improvement-roadmap.md). APPROVED xác nhận yêu cầu sản phẩm. Triển khai, thay đổi dữ liệu và phát hành cần được duyệt riêng. Cột cuối ghi các câu hỏi kỹ thuật còn mở.

| ID | Trạng thái | Yêu cầu | Chưa chốt |
|---|---|---|---|
| D01 | APPROVED | Chỉ tính streak cho ngày có hoạt động học thật. Đăng nhập đơn thuần không được tính. | Sự kiện đủ điều kiện và xử lý lịch sử cũ |
| D02 | APPROVED | Khi không còn thẻ SRS đến hạn, để người học chủ động chọn luyện tự do. | Cách biểu diễn chế độ và lưu kết quả |
| D03 | APPROVED | Dự báo trên nút đánh giá phải khớp thuật toán SRS hiện tại. Giữ nguyên thuật toán. | Nơi tính dự báo và định dạng khoảng thời gian |
| D04 | APPROVED | Tách mục tiêu thời gian học và mục tiêu số từ. | Nguồn đo thời gian, cách đếm từ và lưu hai mục tiêu |
| D05 | APPROVED | Thống kê học tập dùng ngày lịch địa phương của từng người dùng. | Nguồn múi giờ, đổi vùng, giờ mùa hè và chuyển lịch sử UTC |
| D06 | APPROVED | API cung cấp quyền thao tác theo chính sách phân quyền hiện hành. | Tên trường và tương thích client cũ |
| D07 | APPROVED | Nối thao tác với nghiệp vụ sẵn có. Nếu chưa có nghiệp vụ, vô hiệu hóa và giải thích. | Danh sách handler và nội dung giải thích |
| D08 | APPROVED | Hoàn thiện Ghi nhớ đăng nhập trong Authentication M2. | Thời hạn và cơ chế lưu phiên |
| D09 | APPROVED | Giữ thông báo trung thực cho Courses và Achievements. Hoãn triển khai đầy đủ. | Điều kiện xem xét lại |
| D10 | APPROVED | Dashboard ưu tiên hành động học mỗi ngày và bảo toàn các widget hiện có. | Nguồn dữ liệu và thứ tự CTA |
| D11 | APPROVED | Giữ yêu cầu xác thực hiện tại của Dictionary và Translation ở cả UI và API. | Cách tái sử dụng client mà vẫn giữ hành vi |
| D12 | APPROVED | Giữ vị trí cuộn hiện có của Heatmap trên mobile. Không tự cuộn đến tuần mới nhất. | Cách kiểm thử cuộn qua các kích thước màn hình |

D12 thay thế đề xuất tự cuộn trong AUD-RESP-001 và QW-07 của AUD-01. D05 là đích cần triển khai. Heatmap tại mốc REG-D13-01 vẫn ghi UTC.
