# Leafyy — Authentication Contract v1.0

**Task A1 · D01–D08 đã duyệt · 14/12/2026**
B2.4 phản ánh mã M1 trong thư mục làm việc, dựa trên `refactor/auth-contract` tại `8ff0183668f4a8be3947329d56b61621185d8b80`.

Mục tiêu là giữ phiên khi Access Token hết hạn và Refresh Token còn hợp lệ. Mục 1–2 mô tả M1 và phân biệt hành vi đã triển khai với mục tiêu. Mục 3 là thiết kế tương lai.

Mọi đường dẫn rút gọn dưới đây có tiền tố `/api/auth`. Body và phản hồi có nội dung dùng JSON. Các tên token chỉ biểu thị trường dữ liệu kiểu chuỗi.

## 1. Hiện tại — đã đối chiếu mã nguồn

| Endpoint | Đầu vào | Thành công | Lỗi hiện thấy |
| --- | --- | --- | --- |
| POST /register | email hợp lệ, password theo quy tắc ở mục 1.1, displayName tùy chọn từ 2 ký tự | 201, cấu trúc đăng nhập | 400 nếu sai dữ liệu hoặc email trùng |
| POST /login | email hợp lệ và password là chuỗi không rỗng | 200, cấu trúc đăng nhập | 400 nếu sai dữ liệu, 401 nếu sai thông tin đăng nhập |
| POST /refresh-token | Body chứa refreshToken là chuỗi không rỗng | 200, cấu trúc refresh | 401 nếu thiếu, rỗng hoặc bị từ chối, 400 nếu sai kiểu, cấu trúc hoặc cú pháp JSON, 500 nếu lỗi nội bộ |
| GET /me | Bearer, không cần body | 200, hồ sơ ở mục 1.1 | 401, 404 |
| PUT /update-password | Bearer và hai trường mật khẩu | 200, thông báo ở mục 1.1 | 400, 401. Trường hợp thiếu tài khoản hoặc hash có thể đi tới 500 |
| PUT /setup-profile | Bearer và thông tin học tập | 200, thông báo ở mục 1.1 | 401, 404, 500 |
| POST /logout | Chưa có route. Frontend chỉ xóa trạng thái cục bộ | — | — |

Các cấu trúc thành công hiện tại, cũng áp dụng cho Milestone 1:

- Đăng nhập và đăng ký trả `{ success: true, message: string, data: { user: UserResponse, tokens: { accessToken: string, refreshToken: string } } }`.
- Refresh trả `{ success: true, message: string, data: { accessToken: string, refreshToken: string } }`.
- Lỗi thường trả `{ success: false, message: string }`. Lỗi Zod trả thêm `errors: { field: string, message: string }[]`. Các tiền tố lỗi trong service chưa phải trường `code` công khai. Lỗi chưa xử lý có thể tới [global error handler](../backend/src/app.ts#L79).

Nguồn: [route và Swagger](../backend/src/modules/auth/auth.route.ts), [controller](../backend/src/modules/auth/auth.controller.ts), [service](../backend/src/modules/auth/auth.service.ts), [schema Zod](../backend/src/modules/auth/auth.validation.ts) và [middleware validation](../backend/src/shared/middlewares/validate.middleware.ts).

### 1.1. Ba API được bảo vệ — giữ nguyên cấu trúc thành công qua cả hai mốc

Cả ba dùng header Authorization theo cơ chế Bearer. [Middleware JWT](../backend/src/shared/middlewares/auth.middleware.ts) xác minh Access Token trước controller. Backend dùng `req.user.userId` cho thao tác trên tài khoản hiện tại. Client không truyền ID để chọn tài khoản. Không có tham số đường dẫn hay query bắt buộc.

**GET /me** trả `200 { success: true, data: UserResponse & { streak: Streak | null } }`. Hồ sơ nằm trực tiếp trong `data`, không có lớp `user` hoặc trường `message`. [getMe](../backend/src/modules/auth/auth.service.ts#L175) cập nhật chuỗi ngày học trước khi đọc hồ sơ, lấy thêm quan hệ streak và loại bỏ passwordHash. Kiểu [UserResponse](../backend/src/shared/types/user.type.ts) chỉ mô tả bản ghi người dùng. Phần streak bên dưới phản ánh truy vấn thực tế.

Kiểu dữ liệu JSON theo [schema Drizzle](../backend/src/shared/schema/index.ts#L35). Các cột cho phép null vẫn được ghi rõ dù có giá trị mặc định.

| Trường | Kiểu |
| --- | --- |
| id, email | Chuỗi UUID, chuỗi email |
| displayName, timezone | Chuỗi hoặc null |
| avatarMediaId, currentHskLevel, targetHskLevel, dailyGoal | Số hoặc null |
| learningGoals | Mảng chuỗi hoặc null |
| role | user, admin hoặc null |
| emailVerified | Boolean hoặc null |
| status | active, banned, suspended hoặc null |
| createdAt, lastLoginAt | Chuỗi thời gian khi chuyển sang JSON hoặc null |
| streak | Chỉ ở /me. Nếu có bản ghi, gồm userId (UUID), currentStreak và longestStreak (số hoặc null), lastStudyDate (chuỗi ngày hoặc null) |

**PUT /update-password** nhận `{ currentPassword: string, newPassword: string }`. Cả hai bắt buộc. currentPassword không rỗng và phải khớp mật khẩu hiện tại. newPassword và password khi đăng ký phải dài ít nhất 8 ký tự, chứa ít nhất một chữ A–Z, một chữ số 0–9 và một ký tự ngoài a–z, A–Z, 0–9. Xác nhận mật khẩu chỉ diễn ra ở [giao diện](../frontend/src/pages/Settings/components/AccountSecuritySection.tsx#L73). Thành công trả `200 { success: true, message: string }`, không có data hay token.

**PUT /setup-profile** nhận bốn trường sau theo [frontend onboarding](../frontend/src/pages/Onboarding/hooks/useOnboarding.ts#L56), [controller](../backend/src/modules/auth/auth.controller.ts#L92) và [service](../backend/src/modules/auth/auth.service.ts#L223).

| Trường | Dạng gửi theo luồng thông thường |
| --- | --- |
| currentHskLevel | Số. Frontend dùng 1 khi cấp hiện tại chưa có hoặc không dương |
| targetHskLevel | Số sau bước chọn mục tiêu. State có thể là null trước khi chọn |
| learningGoals | Mảng chuỗi |
| dailyGoal | Số lấy từ dailyCommitment |

Thành công trả `200 { success: true, message: string }`, không có data. Swagger chỉ liệt kê currentHskLevel và dailyGoal dưới dạng số nguyên. Route chưa có schema Zod. Controller đổi learningGoals thiếu hoặc không phải mảng thành mảng rỗng và không kiểm tra từng phần tử. Kiểu TypeScript của service không thực thi validation. Chưa có cơ sở để khẳng định cả bốn trường bắt buộc hoặc áp đặt khoảng giá trị mới.

### 1.2. Giới hạn tương thích hiện tại

[Middleware](../backend/src/shared/middlewares/auth.middleware.ts) dùng kết quả xác minh chi tiết. Thiếu header hoặc sai tiền tố Bearer trả 401 TOKEN_MISSING. Token sai hoặc chưa có hiệu lực trả 401 TOKEN_INVALID. Token hết hạn trả 401 `{ success: false, message: "Token không hợp lệ hoặc đã hết hạn" }` không có code. Lỗi xác minh nội bộ trả 500. Xác minh chữ ký chưa kiểm tra đầy đủ kiểu các trường định danh.

[Đăng nhập](../frontend/src/pages/Auth/hooks/useSignIn.ts) và [đăng ký](../frontend/src/pages/Auth/hooks/useRegister.ts) chỉ lưu Access Token qua [Zustand và localStorage](../frontend/src/shared/store/authStore.ts). [Axios](../frontend/src/shared/lib/axiosClient.ts) chờ TOKEN_EXPIRED nhưng gửi refresh thiếu body. Backend chưa cấp cookie. Client cũ có thể đăng xuất khi gặp 401 hoặc khi refresh lỗi và chưa giải phóng hàng đợi đúng cách khi thất bại.

## 2. Milestone 1 — hợp đồng chuyển tiếp

Giữ nguyên đường dẫn, định dạng request và phản hồi thành công hiện tại, bao gồm cả hai trường refreshToken trong JSON. Refresh vẫn nhận token trong body. Chưa yêu cầu cookie, chưa công bố logout phía server và chưa bật tự động refresh trên client cũ.

Bảng dưới là mục tiêu chuẩn hóa lỗi và xử lý phía client. M1 mới áp dụng mapper cho middleware JWT và luồng refresh. Các mã nghiệp vụ khác và hành vi client chưa được bảo đảm.

| HTTP và code công khai | Trường hợp | Hành vi client |
| --- | --- | --- |
| 400 VALIDATION_ERROR | JSON hoặc dữ liệu đầu vào không hợp lệ ngoài lỗi credential refresh | Hiển thị lỗi phù hợp |
| 400 EMAIL_EXISTS | Email đăng ký đã tồn tại (D04) | Giữ màn hình đăng ký |
| 400 INVALID_PASSWORD | Mật khẩu hiện tại không khớp | Cho nhập lại |
| 401 INVALID_CREDENTIALS | Đăng nhập thất bại | Không refresh |
| 401 TOKEN_MISSING hoặc TOKEN_INVALID | Thiếu hoặc sai Access Token | Chặn thao tác được bảo vệ, không tự retry |
| 401 TOKEN_EXPIRED | Access Token hợp lệ về các mặt khác nhưng hết hạn | Chỉ công bố khi đã qua điều kiện phát hành ở mục 4 |
| 401 REFRESH_TOKEN_INVALID | Không xác thực được phiên tại /refresh-token (D03) | Kết thúc phiên cục bộ, yêu cầu đăng nhập khi cần |
| 403 FORBIDDEN | Không đủ quyền | Không refresh |
| 404 USER_NOT_FOUND | Không tìm thấy tài khoản ở /me hoặc /setup-profile | Báo lỗi tài khoản, không refresh |
| 500 INTERNAL_SERVER_ERROR hoặc 503 AUTH_SERVICE_UNAVAILABLE | Lỗi nội bộ hoặc dịch vụ tạm thời không khả dụng | Không tự logout (D06) |

**M1 đã triển khai cho POST /refresh-token (D03 và sửa đổi B2-D08)**

| Đầu vào hoặc lỗi | Phản hồi |
| --- | --- |
| Không có body, thiếu refreshToken hoặc chuỗi rỗng | 401 REFRESH_TOKEN_INVALID |
| Sai kiểu trường (kể cả null), sai cấu trúc body hoặc JSON hỏng cú pháp | 400 VALIDATION_ERROR |
| JWT sai, hết hạn, chưa có hiệu lực hoặc tài khoản không còn tồn tại | 401 REFRESH_TOKEN_INVALID |
| Lỗi cấu hình, ký token, truy vấn hoặc ngoại lệ chưa xác định | 500 INTERNAL_SERVER_ERROR |

[Validator](../backend/src/modules/auth/auth.validation.ts) chặn lỗi đầu vào trước service. [Bộ phân tích JSON](../backend/src/app.ts) xử lý lỗi cú pháp của endpoint này trước logger chung. Các lỗi 401 refresh cùng trả thông báo “Phiên đăng nhập không hợp lệ hoặc đã hết hạn.” Không trả chi tiết lỗi nội bộ.

**R11 hoãn.** [Mapper](../backend/src/modules/auth/auth.error.ts) chỉ trả 503 AUTH_SERVICE_UNAVAILABLE cho lỗi được phân loại rõ là `service_unavailable`. Service chưa có tiêu chí đáng tin cậy để nhận biết sự cố tạm thời. Chưa có trạng thái phiên để xác định thu hồi. Khi M2 hỗ trợ thu hồi, phiên bị thu hồi cũng trả 401 REFRESH_TOKEN_INVALID.

**Ngoại lệ tương thích.** Mốc 1 phân loại Access Token hết hạn ở backend nhưng vẫn trả 401 theo định dạng cũ cho trường hợp này khi client chưa sẵn sàng. Không phát công khai `TOKEN_EXPIRED` trong giai đoạn đó. Nếu chỉ thêm code này, interceptor cũ sẽ lập tức gửi một yêu cầu refresh thiếu credential.

## 3. Milestone 2 — hợp đồng đích chưa triển khai

| Endpoint | Request | Phản hồi thành công |
| --- | --- | --- |
| POST /register | Giữ body mục 1 | 201, cùng cấu trúc login |
| POST /login | Giữ body mục 1 | 200, `{ success: true, message: string, data: { user: UserResponse, tokens: { accessToken: string } } }` |
| POST /refresh-token | Cookie HttpOnly, không yêu cầu body hoặc Access Token còn hạn | 200, `{ success: true, message: string, data: { accessToken: string } }` |
| POST /logout | Cookie của phiên hiện tại, không yêu cầu body hoặc Access Token còn hạn | 204, không có body. Thu hồi phiên và xóa cookie. Gọi lại an toàn (D05) |
| GET /me, PUT /update-password, PUT /setup-profile | Bearer và đầu vào mục 1.1 | Giữ nguyên ba phản hồi 200 ở mục 1.1 |

Giữ đường dẫn Access Token theo D01. Backend thiết lập Refresh Token qua cookie HttpOnly khi đăng nhập, đăng ký và khi cấp lại Refresh Token (D02). Hợp đồng đích không trả Refresh Token trong JSON. Frontend giữ Access Token trong bộ nhớ và khôi phục phiên qua cookie trước khi [ProtectedRoute](../frontend/src/shared/router/ProtectedRoute.tsx) quyết định chuyển hướng. Bootstrap nhận 401 D03 thì coi là khách, không chuyển hướng trang công khai. Khi lỗi mạng hoặc 5xx, cho phép thử lại và không hiển thị dữ liệu riêng tư chưa xác minh.

**Refresh và retry.** Chỉ tự refresh khi API được bảo vệ trả `401 TOKEN_EXPIRED` trước khi xử lý nghiệp vụ. Bootstrap là thao tác riêng. Loại trừ login, register, refresh và logout. Các request cùng tab chờ một lần refresh, mọi request đều phải nhận kết quả hoặc lỗi. Nếu Access Token đã đổi trong cùng phiên, dùng token mới để tránh refresh trùng. Không gửi lại request đã hủy, sau logout hoặc dưới tài khoản khác.

Khi thành công, cập nhật Access Token và gửi lại request ban đầu tối đa một lần (D07), giữ method, URL, query và body. Nếu retry vẫn lỗi, trả lỗi và dừng. Không tự phát lại thao tác ghi nếu chưa chắc middleware đã chặn trước nghiệp vụ. Không logout vì timeout, mất mạng, 5xx hoặc 403. Nếu logout không liên lạc được máy chủ, không thông báo đã thu hồi phiên thành công.

## 4. Thứ tự chuyển đổi và điều kiện phát hành

1. **Mốc 1.** Giữ JSON tương thích. Tách lỗi credential khỏi lỗi hạ tầng, kiểm tra riêng body refresh bị thiếu. Cập nhật Swagger và kiểm thử phản hồi thực tế. Giữ điều kiện chặn phát công khai TOKEN_EXPIRED.
2. **Chuẩn bị backend mốc 2.** Đưa đường cookie vào hoạt động trước khi bỏ JSON. Kiểm tra trình duyệt thực sự nhận và gửi cookie, xác minh phiên, quyền sở hữu, CSRF, lỗi tạm thời và logout. Trong thời gian hỗ trợ cả hai cách, ưu tiên cookie nếu có, không thử lại bằng body khi cookie sai. Chỉ chấp nhận body cũ khi không có cookie và còn trong giai đoạn tương thích.
3. **Phối hợp frontend.** Phát hành client có bootstrap, hàng đợi xử lý cả thất bại, giới hạn retry, loại trừ endpoint xác thực và xử lý D06. Kiểm tra cả tab đang mở và bản frontend còn trong cache. Chỉ chuyển hoàn toàn sang lưu trong bộ nhớ khi bootstrap hoạt động.
4. **Bật có kiểm soát.** Chỉ trả TOKEN_EXPIRED cho client đã xác nhận hỗ trợ luồng mới hoặc sau khi các bản cũ đã được thay thế. Kiểm chứng đăng nhập, đăng ký, reload, refresh và retry trên cùng bản frontend/backend. Nếu chưa kiểm soát được client cũ, giữ chặn.
5. **Kết thúc tương thích.** Sau khi cookie hoạt động xuyên suốt và client hỗ trợ đã chuyển đổi, bỏ Refresh Token khỏi cả ba phản hồi JSON và ngừng nhận body cũ. Với phiên cũ thiếu cookie, cho phép đăng nhập lại một lần (D08). Không lặp chuyển hướng hoặc bắt đăng nhập lại vì lỗi tạm thời.

Nếu phát hành lỗi, tắt tín hiệu tự refresh trước khi hạ phiên bản client. Giữ đường cookie cho phiên đã chuyển đổi, không xóa phiên hàng loạt. Không phát hành nếu chưa có cặp phiên bản tương thích để quay lại.

## 5. Tiêu chí nghiệm thu A1

| Tiêu chí | Trạng thái đặc tả |
| --- | --- |
| AC01–03. Đủ request, status, response và đường dẫn Access Token cho sáu API hiện tại cùng logout đích | Đạt, mục 1–3 |
| AC04. Một kênh refresh ở trạng thái đích, quy tắc tương thích có thời hạn | Đạt, mục 3–4 |
| AC05–06. Phân biệt lỗi Access Token, gộp lỗi credential refresh công khai, tách lỗi hạ tầng | Đạt, mục 2 |
| AC07–08. Quy định đăng nhập lại, logout, retry tối đa một lần và kết thúc mọi request chờ | Đạt, mục 2–3 |
| AC09. Có điều kiện bật, ngừng hỗ trợ client cũ và quay lại khi cần | Đạt, mục 4 |
| AC10. D01–D08 được duyệt và phản ánh trong v1.0 | Đạt ở cấp quyết định thiết kế |

Các tiêu chí trên đánh giá tài liệu. Kiểm thử M1 dùng HTTP cô lập với database giả lập. Chưa kiểm chứng trình duyệt, database thật hoặc luồng M2.

## 6. Quyết định còn lại trước khi triển khai

- Chọn cơ chế nhận biết phiên bản client, thời điểm kết thúc hỗ trợ JSON và cách kiểm soát phát hành.
- Xác nhận môi trường triển khai để chốt thuộc tính cookie, CORS và cơ chế chống CSRF. Chốt thời hạn phiên, thu hồi khi đổi mật khẩu, xử lý nhiều tab và chính sách rotation.
- Chốt validation bắt buộc, null và khoảng giá trị cho setup-profile trước khi siết đầu vào. Chốt cách xử lý tài khoản chưa có mật khẩu ở update-password. Không suy ra quy tắc mới từ kiểu TypeScript.
- Xác minh khả năng lưu phiên trước khi dựa vào trạng thái thu hồi. Mọi thay đổi database hoặc dependency cần được xem xét riêng.

Các điểm này không cản trở việc ghi nhận hợp đồng A1. Chúng cần được giải quyết trước khi phát hành phần liên quan.
