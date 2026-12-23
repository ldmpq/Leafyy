# Dữ liệu học tập và cài đặt cá nhân

## Nguồn dữ liệu

Progress, Dashboard và Profile đọc `GET /api/dashboard`. API dùng danh tính do middleware xác thực cung cấp, không nhận danh tính từ query. Các trường bổ sung trong `data` gồm

| Trường | Ý nghĩa |
| --- | --- |
| `analytics.hsk[]` | Theo từng `level`, `learned` đếm từ riêng biệt có trạng thái SRS khác `new`. `mastered` là tập con đã thành thạo. Đây là trạng thái hiện tại, không phải chứng nhận HSK. |
| `analytics.reviews.events` | Tổng số dòng nhật ký ôn đã lưu. |
| `analytics.reviews.uniqueWords` | Số mã từ khác nhau trong toàn bộ nhật ký. Không cộng các tổng theo ngày để tính số này. |
| `analytics.sessions` | Số phiên học có thời điểm kết thúc. Một phiên có thể có nhiều lượt ôn. |
| `analytics.quiz` | `attempts` đếm lượt có điểm. `average` là trung bình các điểm đó, làm tròn hai chữ số thập phân, hoặc null khi chưa có điểm. |
| `reviewDays[]` | Các ngày có nhật ký trong 90 ngày UTC gồm hôm nay. Mỗi mục chứa `date` và số từ riêng biệt `words`. Khoảng ngày tính từ 00:00 UTC đến trước 00:00 ngày kế tiếp. |

`dailyGoal.current` là số từ riêng biệt đã ôn hôm nay theo UTC. `dailyGoal.target` là số phút đặt lúc tạo hồ sơ. Không dùng hai đại lượng này để tính tỷ lệ hoàn thành. Chuỗi ngày lấy từ bản ghi streak hiện có. Hoạt động chưa gửi hoặc chỉ diễn ra trên thiết bị có thể không xuất hiện trong thống kê.

Dashboard hiển thị tối đa bốn bộ thẻ từ `GET /api/library/decks` theo quyền xem hiện có. Profile hiển thị tối đa hai bộ có tiến độ và ba ngày ôn gần nhất trong cửa sổ trên. Chưa có nguồn dữ liệu huy hiệu hoặc thuật toán đề xuất cá nhân.

## Cài đặt và giới hạn

Mục tiêu tài khoản chỉ đọc trong Settings. Chưa hỗ trợ thay đổi lịch SRS. Trình duyệt lưu riêng tự động phát âm và hệ số tốc độ theo mã tài khoản trong localStorage. Các lựa chọn này không đồng bộ giữa thiết bị. Mặc định tắt tự động đọc và dùng tốc độ gốc. Tự động đọc yêu cầu trình duyệt hỗ trợ tổng hợp giọng nói và cho phép phát khi lật thẻ.

Trang quên mật khẩu chưa nhận địa chỉ email. Khôi phục cần luồng xác minh, phát và thu hồi mã dùng một lần, cùng dịch vụ gửi thư được phê duyệt. API đổi mật khẩu hiện tại yêu cầu đăng nhập và mật khẩu cũ.
