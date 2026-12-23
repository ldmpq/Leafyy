# Leafyy · Đánh giá sản phẩm ngày 14

Mốc phân tích `2312f1d`, cùng cây mã với `10a9c17`. Luồng ôn tập có bằng chứng hồi quy tốt nhất từ cả giao diện lẫn API. Chưa có cơ sở xác nhận phát hành. Xem [rủi ro và điều kiện phát hành](security-and-release-readiness.md) và [thứ tự ưu tiên](post-roadmap-backlog.md).

## Kiến trúc và đường đi dữ liệu

- `frontend/package.json`, `frontend/src/main.tsx` và `App.tsx` xác nhận SPA React 19, TypeScript, Vite 8, Tailwind 4, React Router 7. Có trang công khai và nhóm trang dưới ProtectedRoute, DashboardLayout. Zustand 5 giữ trạng thái đăng nhập, access token được lưu trong localStorage. ProtectedRoute kiểm tra sự hiện diện, API mới quyết định quyền.
- Axios trong `frontend/src/shared/lib/axiosClient.ts` gắn Bearer. `backend/src/server.ts` khởi động Express 5, `backend/src/app.ts` đăng ký JSON, xử lý riêng JSON lỗi ở refresh, URL-encoded, Swagger tại `/api-docs`, các router rồi bộ xử lý lỗi chung. Zod và middleware JWT được gắn theo route. Lỗi controller tự bắt có thể không tới bộ xử lý chung.
- `backend/package.json`, `backend/src/config/database.ts` và `backend/src/shared/schema/index.ts` xác nhận Drizzle và postgres-js. PostgreSQL 16 Alpine trong `docker-compose.yml` là cấu hình cục bộ. Dữ liệu cá nhân gắn UUID, dữ liệu học phân tách tiến độ từ, phiên học, log ôn và lần thi. Không xác minh dữ liệu thật hoặc mức đồng bộ migration.
- Mười nhóm trong `backend/src/modules` dưới `/api`. Đọc vocabularies, topics, hai GET quizzes và POST translate (gồm convert) công khai. Ghi vocabulary và nộp quiz cần JWT. Auth có register, login, refresh-token công khai và me, update-password, setup-profile cần JWT. Decks, library, favorites, srs và dashboard yêu cầu xác thực. Xem từng file route ở bảng dưới. GET study tạo phiên, cần xử lý như thao tác có tác dụng phụ.
- Điểm mạnh là tách hook, router, middleware và schema, có kiểm tra quyền ở lớp dữ liệu. Tuy nhiên `dashboard/dashboard.route.ts:7` gọi controller chứa truy vấn trực tiếp. Không thấy bên gọi `DashboardService.getOverviewAndHeatmap`; hàm này đếm số log thay vì số từ riêng biệt. Profile và Dashboard kiểm tra cấu trúc phản hồi độc lập nên dễ lệch. Dịch dùng Axios với localhost cố định ngoài client chung. Nên kiểm thử hợp đồng trước khi hợp nhất.
- `AGENTS.md` mục 9 và `docs/repository-analysis.md:53,61` đã lỗi thời về test placeholder. `docs/leafyy-report.vi.md:126` phản ánh lỗi Quiz lịch sử. Dùng manifest, `docs/testing-and-quality-gates.md`, `docs/learning-analytics.md` và `docs/authentication-contract.md` khi kiểm tra lại. Hai dự án đã có Vitest, backend Supertest với mock, frontend jsdom. Backend lint vẫn là placeholder. `.github/workflows/ci.yml` chạy hai job trên Ubuntu với Node 24.x, npm ci cho PR vào main và push lên main. CI không thực hiện triển khai.

## Ma trận trưởng thành

A tài khoản và cá nhân hóa, B tra cứu ngôn ngữ, C học tập, D phân tích, E trải nghiệm hỗ trợ. “Có” nghĩa là có luồng trong mã. “Thiếu” gồm trang giữ chỗ. S là phân tích tĩnh, B kèm tên thư mục là bằng chứng mock từ `backend/tests/`, J từ `frontend/tests/`. Độ tin cậy áp dụng cho nhận định, kể cả xác nhận tính năng thiếu. Bằng chứng test chỉ bao phủ kịch bản được viết. Đường dẫn frontend tương đối với `frontend/src/pages/`, riêng shared, App.tsx và main.tsx tính từ `frontend/src/`. Ký hiệu `quiz:9` chỉ `backend/src/modules/quiz/quiz.route.ts:9`; tương tự các module khác.

Thứ tự điểm **chức năng 25, UX 20, tin cậy 15, bảo mật 15, bảo trì 10, khả năng kiểm thử 10, hiệu năng 5**. Thang 1 thiếu, 2 cơ bản, 3 hoạt động, 4 đáng tin trong phạm vi kiểm tra, 5 trưởng thành. Đây là đánh giá kỹ thuật. UX dựa vào trạng thái và tương tác có trong mã hoặc DOM giả lập. Bảo mật xét kiểm soát trong luồng. Khả năng kiểm thử xét ranh giới mock và test hiện có. Không suy ra UX trình duyệt, hiệu năng hoặc chất lượng vận hành từ việc build thành công.

Điểm trên 5 = tổng điểm nhân trọng số đã xác minh chia tổng trọng số đó. Ngoặc ghi mẫu số trên 100. NV không được tính; quy ước báo cáo để NV cho điểm chung nếu độ phủ dưới 50%. Không xếp hạng các dòng khác mẫu số. Cả 31 dòng đều thiếu phép đo hiệu năng.

|Nhóm và chức năng|Trạng thái|7 chiều|Điểm (phủ)|Căn cứ và giới hạn|Bằng chứng · tin cậy|
|---|---|---|---|---|---|
|A · Đăng ký và đăng nhập|Có|3 3 3 2 3 3 NV|2.84 (95%)|Auth/hooks/useRegister.ts:47, useSignIn.ts:22 ↔ auth:48,78. Chưa thử biểu mẫu thật.|S · thấp|
|A · Phiên, refresh, logout|Một phần|2 2 3 2 3 4 NV|2.47 (95%)|shared/lib/axiosClient.ts:45–84 ↔ auth:106. Thiếu vận chuyển refresh tương thích.|B auth · vừa|
|A · Đổi mật khẩu|Có|3 2 NV NV 3 2 NV|2.54 (65%)|Settings/components/AccountSecuritySection.tsx:82 ↔ auth:150. Chưa thử phiên hết hạn.|S · thấp|
|A · Quên mật khẩu|Thiếu|1 2 NV NV 3 4 NV|2.08 (65%)|Auth/ForgotPassword.tsx. Chỉ thông báo chưa hỗ trợ và quay về đăng nhập.|J auth · cao|
|A · Onboarding|Có|3 2 NV NV 3 2 NV|2.54 (65%)|Onboarding/hooks/useOnboarding.ts:56 ↔ auth:172. Route thiếu validator riêng.|S · thấp|
|A · Hồ sơ|Một phần|3 3 3 3 3 4 NV|3.11 (95%)|Profile/hooks/useProfile.ts:45–46. Tổng hợp dashboard và thư viện, thiếu huy hiệu.|J profile · vừa|
|A · Mục tiêu và nhịp ôn|Một phần|2 2 NV NV 3 2 NV|2.15 (65%)|Settings/components/LearningPreferencesSection.tsx. Chỉ đọc phút, không chỉnh SRS.|J preferences (phút) · vừa|
|A · Tốc độ và tự phát âm|Có|3 3 3 3 3 4 NV|3.11 (95%)|shared/store/audioPreferences.ts, shared/hooks/useTextToSpeech.ts. Lưu riêng theo ID, chưa thử giọng thật.|J preferences · vừa|
|B · Tra từ và lọc|Có|3 2 NV NV 2 2 NV|2.38 (65%)|Dictionary/hooks/useDictionary.ts:53–93 ↔ vocabulary:49. Lịch sử tìm kiếm chưa triển khai.|S · thấp|
|B · Từ vựng chi tiết và tạo mới|Một phần|3 2 NV NV 2 2 NV|2.38 (65%)|WordDetail/hooks/useWordDetail.ts:13 ↔ vocabulary:70,160. Có API ghi cần JWT, chưa xác nhận luồng tạo từ UI.|S · thấp|
|B · Chữ Hán, nét viết|Có|3 2 NV NV 3 2 NV|2.54 (65%)|WordDetail/components/HanziBoard.tsx, shared/hooks/useHanziWriter.ts. Chưa đo độ phủ chữ.|S · thấp|
|B · Chủ đề|Có|3 2 NV NV 3 2 NV|2.54 (65%)|Dictionary/hooks/useDictionary.ts:53 ↔ topic:25. Chỉ xác minh danh sách và bộ lọc.|S · thấp|
|B · Dịch văn bản|Có|3 2 NV NV 2 2 NV|2.38 (65%)|Translate/hooks/useTranslate.ts:42 ↔ translate:7. URL cứng, chưa kiểm tra nhà cung cấp.|S · thấp|
|B · Chuyển giản thể và phồn thể|Có|3 2 NV NV 2 2 NV|2.38 (65%)|Translate/hooks/useTranslate.ts:51–55 ↔ translate:8. Chưa có bộ đối chiếu ngôn ngữ.|S · thấp|
|C · Thư viện, chi tiết bộ thẻ|Có|3 2 3 4 3 4 NV|3.05 (95%)|Library/hooks/useLibrary.ts:53, DeckDetail/hooks/useDeckDetail.ts:39 ↔ library:7–8. Chưa thử quy mô lớn.|B library · vừa|
|C · Tạo, sửa, xóa bộ và quản lý từ|Có|3 2 3 4 3 4 NV|3.05 (95%)|Library/components/DeckFormModal.tsx:81–83, DeckDetail/hooks/useDeckDetail.ts:20 ↔ deck:123–197. Thiếu xác nhận ghi đồng thời.|B deck · vừa|
|C · Khởi tạo phiên học|Có|3 3 3 3 3 4 NV|3.11 (95%)|Review/hooks/useReviewSession.ts:43–59 ↔ srs:73. GET tạo phiên, còn nguy cơ lặp.|B srs + J review · vừa|
|C · Ôn thẻ, bàn phím, đồng hồ|Có|4 4 3 3 3 4 NV|3.58 (95%)|Review/Review.tsx và hooks/useReviewTimer.ts. Chưa kiểm tra trình duyệt di động.|J review · vừa|
|C · Lưu đánh giá, SRS và kết thúc|Có|3 3 3 3 3 4 NV|3.11 (95%)|Review/hooks/useReviewSession.ts:93–114 ↔ srs:50,126. Lưu từng bước, kết quả có thể chưa rõ khi mất mạng.|B srs + J review · vừa|
|C · Quiz và kết quả|Có|3 2 3 4 3 4 NV|3.05 (95%)|Quiz/hooks/useQuiz.ts:20–52 ↔ quiz:7–9. Chưa có E2E và thử nộp trùng.|B quiz · vừa|
|C · Khóa học|Thiếu|1 NV NV NV NV NV NV|NV (25%)|App.tsx → ComingSoon. Chưa đủ dữ liệu chấm ngoài chức năng.|S · cao|
|D · Dashboard và khám phá deck|Có|3 3 3 3 3 4 NV|3.11 (95%)|Dashboard/hooks/useDashboard.ts ↔ dashboard:7, library:7. Dùng thư viện, chưa cá nhân hóa đề xuất.|B dashboard + J analytics · vừa|
|D · Tiến độ và phân nhóm HSK|Có|3 3 3 3 3 4 NV|3.11 (95%)|Progress/Progress.tsx ↔ dashboard.controller.ts:38–85. Không đo chuẩn năng lực, chưa kiểm tra SQL thật.|B dashboard + J analytics · vừa|
|D · Chuỗi ngày|Một phần|2 2 3 3 3 2 NV|2.42 (95%)|srs.service.ts:222–269, auth/auth.service.ts, dashboard.controller.ts:45. Nhiều nơi xử lý streak, cần đối chiếu mốc ngày.|B srs (một phần) · vừa|
|D · Thành tích|Thiếu|1 2 NV NV 3 2 NV|1.77 (65%)|Profile/components/ProfileAchievements.tsx. Thiếu quy tắc và nguồn cấp huy hiệu.|S · cao|
|E · Yêu thích|Có|3 2 3 3 3 4 NV|2.89 (95%)|Dictionary/hooks/useDictionary.ts:131 ↔ favorite:8–11. Có thể phát sinh bộ trùng.|B favorite · vừa|
|E · Trang giới thiệu, điều hướng và 404|Có|3 2 NV NV 3 2 NV|2.54 (65%)|App.tsx, Landing/Landing.tsx, NotFound.tsx. Chưa thử deep link khi triển khai.|S · thấp|
|E · Giao diện sáng và tối|Có|3 2 NV NV 3 2 NV|2.54 (65%)|main.tsx:9, Settings/components/AppearanceSection.tsx. Chưa kiểm tra tương phản.|S · thấp|
|E · Thông báo|Một phần|1 2 NV NV 2 1 NV|1.46 (65%)|Settings/hooks/useSettings.ts:4–9. Nội dung mẫu, đánh dấu đã đọc chỉ trong state.|S · cao|
|E · Responsive và khả năng tiếp cận|Một phần|2 NV NV NV 2 NV NV|NV (35%)|Profile/Profile.tsx, Dashboard/Dashboard.tsx có breakpoint. Chưa đo ở viewport hoặc trình đọc màn hình thật.|S · thấp|
|E · Đang tải, rỗng, lỗi và từ chối|Một phần|3 3 3 3 3 4 NV|3.11 (95%)|Progress/Progress.tsx, Profile/Profile.tsx, Review/Review.tsx. Chưa bao phủ mọi trang, phụ thuộc interceptor.|J analytics/profile/review · vừa|

## Đối chiếu ngày 9 và ngày 14

Khôi phục được đề bài đánh giá ngày 9, năm nhóm và trọng số, chưa tìm được bản kết quả gốc có điểm từng chiều. Mốc so sánh mã là `0d03683` trước sửa Review. Ngày 9 dùng nhãn 2 Functional, 3 Usable, 4 Polished khác thang hiện tại. Không tính chênh lệch điểm. Mã trạng thái dưới đây chỉ xét mục tiêu từng lỗi.

|ID|Trạng thái|Bằng chứng và việc còn lại|
|---|---|---|
|D9-01|RESOLVED|Ở mốc cũ quiz.controller.ts:81–86 lấy tài khoản đầu tiên. `07061e0` gắn JWT ở quiz:9, controller lấy userId đã kiểm tra, test quiz.identity đối chiếu ghi dữ liệu.|
|D9-02|RESOLVED|Lỗ hổng quyền cơ bản được xử lý trong `422eae9`. deck/deck.service.ts:12–26 cho đọc bộ của mình, public hoặc system; sửa yêu cầu chủ sở hữu và isSystem=false. library.controller.ts:37,98 dùng visibleDecks, test deck, library, srs, favorite kiểm tra từ chối. Cạnh tranh ghi xét riêng.|
|D9-03|RESOLVED|`6c273f5` và Review/hooks/useReviewSession.ts:43–59 phân biệt mảng rỗng, sai cấu trúc và truy cập bị từ chối. FR14–16, FR20.|
|D9-04|PARTIALLY RESOLVED|`8b5e2b9` chờ xác nhận ghi, timeout 15 giây, FR01–03,07,09,19. Fallback chỉ cục bộ, cần đối soát khi mất phản hồi.|
|D9-05|RESOLVED|`10a9c17` thay số minh họa Progress bằng dữ liệu có phạm vi tài khoản. Test analytics và dashboard kiểm tra phân biệt sự kiện, từ và phiên.|
|D9-06|RESOLVED|useProfile.ts gọi hai API đã đăng ký thay các URL không tồn tại. Test profile bao phủ lỗi từng phần, huy hiệu vẫn thiếu.|
|D9-07|RESOLVED|ForgotPassword không còn nhận email, ghi log hay báo đã gửi. T12 kiểm tra quay lại login. Khôi phục thực tế vẫn thiếu.|
|D9-08|PARTIALLY RESOLVED|audioPreferences.ts và test preferences xác nhận phục hồi âm thanh, chưa hỗ trợ mọi tùy chọn.|
|D9-09|RESOLVED|RecommendedDecks.tsx hiển thị dữ liệu library có quyền xem, test analytics kiểm tra phản hồi cũ sau đổi tài khoản. Chưa có đề xuất theo sở thích.|
|D9-10|RESOLVED|`9a0f497` thay placeholder frontend bằng Vitest và 20 test Review, CI chạy quality. Cần mở rộng ngoài Review.|
|D9-V02|RESOLVED|Review.tsx và useReviewTimer.ts tạo lại trạng thái theo phiên, FR10–11,17 kiểm tra đổi deck và restart.|
|D9-V03|RESOLVED|FR06 đối chiếu thống kê hiển thị và log sau đánh giá bằng bàn phím.|
|D9-V04|PARTIALLY RESOLVED|FR04–05,08 chặn lặp trong một phiên giao diện. Chưa có bảo đảm liên thiết bị.|

### Phần hoãn cần theo dõi

|Hạng mục|Trạng thái|Căn cứ và bước xác minh tiếp|
|---|---|---|
|Favorite duy nhất|OPEN|favorite/favorite.service.ts:21–36 tìm rồi tạo. Kiểm tra hai lần tạo song song và chốt khóa nghiệp vụ.|
|Số hàng ghi|OPEN|deck.service.ts:219,229 ràng buộc quyền nhưng chưa đối chiếu số dòng update/delete. Kiểm tra xóa trước khi cập nhật.|
|Giao dịch và cạnh tranh|PARTIALLY RESOLVED|srs.service.ts:220–237 kiểm tra endedAt trước transaction. Cần cập nhật có điều kiện và thử hai yêu cầu cùng lúc.|
|Cờ system cũ|NOT VERIFIED|shared/schema/index.ts:223 cho phép null. Predicate ghi yêu cầu false, cần thống kê null trước khi chuẩn hóa.|
|UI quyền quản lý|OPEN|library.controller.ts:46–50 và useLibrary.ts:81 chưa chứng minh quyền quản lý trong UI. Cần capability từ API và test nhiều vai trò.|
|StrictMode khởi tạo lặp|NOT VERIFIED|main.tsx:8, useReviewSession.ts:43 và srs.service.ts:112. Đo số phiên tạo khi mount lại, tách bỏ phản hồi cũ khỏi hủy ghi.|
|Idempotency máy chủ|OPEN|srs.route.ts:50–126 chưa có hợp đồng khóa chống lặp. Kiểm tra gửi lại sau timeout.|
|Auth M2|OPEN|axiosClient.ts:45,73 chờ TOKEN_EXPIRED, gửi refresh không body trong khi M1 yêu cầu JSON. Cần chuyển đổi đồng bộ hai phía.|
|Thống kê cũ|PARTIALLY RESOLVED|dashboard.controller.ts:116–145 còn so từ với phút và giá trị ngày quiz, tỷ lệ cố định. UI đã bỏ phần cố định, cần phiên bản hóa hợp đồng.|
|Ngày địa phương|OPEN|dashboard.controller.ts:18–21 nhóm UTC. Chốt chính sách múi giờ, kiểm tra quanh nửa đêm.|
|Huy hiệu|BLOCKED|ProfileAchievements thiếu quy tắc cấp và nguồn sự kiện. Cần quyết định sản phẩm.|
|Sửa mục tiêu|OPEN|Onboarding lưu phút khi setup, Settings chỉ đọc. Cần cập nhật riêng không ghi đè hồ sơ.|
|Nhịp ôn|OPEN|LearningPreferencesSection thông báo chưa hỗ trợ. Định nghĩa tác động lên lịch trước khi bật.|
|Đồng bộ thiết bị|OPEN|audioPreferences dùng localStorage. Cần mô hình đồng bộ, xử lý xung đột.|
|Khôi phục mật khẩu|BLOCKED|auth.route.ts chỉ có đổi mật khẩu khi đăng nhập. Cần phê duyệt gửi thư, xác minh và thu hồi mã.|
|Dependency|BLOCKED|Xem hồ sơ bảo mật, yêu cầu đối chiếu advisory sau cập nhật.|
|PostgreSQL|NOT VERIFIED|Mock không đo rollback, khóa và isolation. Cần DB tạm riêng.|
|E2E trình duyệt|NOT VERIFIED|jsdom không kiểm tra giọng, layout, phiên qua tab. Cần bộ test trình duyệt tái lập trên HEAD.|

## Tổng kết kỹ thuật

- Phân tích repository và `AGENTS.md` ở mốc `8ff0183` làm rõ ranh giới Git, migration, danh tính. Đối chiếu manifest mỗi lần vì hướng dẫn có thể cũ.
- `01fdee6` bổ sung test cách ly; `5248cb3`, `39858b2`, `880088f`, `4bb5613` lần lượt phân loại JWT, ghi hợp đồng, làm sạch lỗi chung và tái sử dụng định nghĩa validation. Nhật ký công việc ghi nhận RED khi thiếu API, GREEN và dọn helper. Chỉ từ commit cuối không thể chứng minh thứ tự TDD.
- Từ báo cáo các phiên, backend tăng 32 → 44 → 49 → 55 → 80 → 97 → 122 → 205 → 215 → 219; frontend từ placeholder đến 20 rồi 35. Tổng mốc ngày 13 là 254. Đây là lịch sử đếm test, không phải tỷ lệ bao phủ. Cần lưu kết quả CI theo SHA cho lần so sánh sau.
- Chia theo lát cắt quyền, vòng đời phiên, tự động hóa và dữ liệu cá nhân giúp review từng thay đổi. Lịch sử PR #11–16 ghi nhận tích hợp theo nhánh. Các phiên có phân công độc lập giữa người phân tích, triển khai, viết test và reviewer. Ví dụ phát hiện thiếu tài khoản dẫn tới bổ sung phản hồi 401. Không thể xác định năng lực cá nhân từ mã do agent tạo.
- Sai sót đáng nhớ gồm nhầm dữ liệu sai với rỗng, nhầm đơn vị phút và từ, test chạy qua Vitest nhưng typecheck NodeNext lỗi. Giữ riêng bước kiểm tra kiểu và chạy test, xác minh thư mục npm trước cài đặt, đối chiếu từng blob sau chuẩn hóa xuống dòng và kiểm thử độ nhạy. Ưu tiên chứng cứ DB, trình duyệt, kiểm soát phát hành thay vì chỉ tăng số test.
