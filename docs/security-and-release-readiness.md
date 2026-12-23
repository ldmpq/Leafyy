# Bảo mật và điều kiện phát hành Leafyy

Đánh giá ngày 14 trên `2312f1d`. **Chặn phát hành production.** Đủ điều kiện tiếp tục phát triển cục bộ và tích hợp qua PR có CI. Chưa duyệt triển khai staging dùng dữ liệu thật. Cần môi trường cách ly, cấu hình và quy trình khôi phục đã kiểm tra trước khi thử staging.

## Xác minh

[PR #16](https://github.com/ldmpq/Leafyy/actions/runs/51368014225) trên `10a9c17` và [push main](https://github.com/ldmpq/Leafyy/actions/runs/51368776211) trên `2312f1d` đều có kết luận success từ GitHub Actions. Hai cây giống nhau. Workflow trong `.github/workflows/ci.yml` dùng Ubuntu, Node 24.x, npm ci và cache theo từng lockfile. Đây là kết quả của Day 13, chưa có run riêng cho tài liệu Day 14.

Đối chiếu danh sách job [PR](https://api.github.com/repos/ldmpq/Leafyy/actions/runs/51368014225/jobs) và [main](https://api.github.com/repos/ldmpq/Leafyy/actions/runs/51368776211/jobs) xác nhận cả hai job frontend và backend trên từng run đều có nhãn ubuntu-latest và bước Run npm ci thành công.

Windows, Node 24.11.1, npm 11.6.2, giữ hai worker backend. Không cài lại. Thời gian tổng theo đồng hồ lệnh, thời gian test theo Vitest.

|Thư mục|Lệnh|Giây|Exit và bằng chứng|
|---|---|---:|---|
|backend|npm test|56,53|0 · 14 file, 219/219, 0 lỗi, 0 bỏ qua, Vitest 48,65 s|
|backend|npm run typecheck:test|8,45|0|
|backend|npx --no-install tsc --noEmit|8,28|0|
|backend|npm run build|6,78|0|
|backend|npm ls --all|9,94|0|
|frontend|npm run quality|282,18|0 · lint 0 lỗi, 61 cảnh báo bằng Day 13, typecheck test, Vitest 5 file 35/35, 0 lỗi, 0 bỏ qua, 54,77 s, build 82 s|
|frontend|npm ls --all|5,87|0|
|frontend|npm ls --all --package-lock-only|5,98|0|

Cùng cây nguồn với Day 13, không ghi nhận tăng cảnh báo. Không suy ra hiệu năng ứng dụng từ thời lượng kiểm thử. Test sử dụng mock và jsdom, không xác minh PostgreSQL, trình duyệt thật hay production.

## Ranh giới bảo mật

Đường dẫn B tính từ backend/src, F từ frontend/src. CONFIRMED là quan sát mã hoặc phiên bản. POTENTIAL cần kiểm tra thêm điều kiện vận hành. NOT AFFECTED chỉ áp dụng cho đường thực thi loại trừ rõ ràng. NOT VERIFIED khi chưa có bằng chứng.

- **CONFIRMED · Phiên**. B/shared/middlewares/auth.middleware.ts:20–41 kiểm chữ ký rồi ép kiểu payload. B/modules/auth/auth.service.ts:147–168 kiểm refresh và tài khoản, phát lại cặp token. B/modules/auth/auth.validation.ts:20–36 đòi token trong body. F/shared/lib/axiosClient.ts:44–79 chờ TOKEN_EXPIRED chưa công bố, không gửi body tương ứng và hàng đợi thiếu xử lý thất bại đầy đủ. F/shared/store/authStore.ts:23–37 lưu access token trong localStorage. POTENTIAL nếu script ngoài ý muốn chạy cùng origin. M2 trong docs/authentication-contract.md chưa hoàn tất. Phải phối hợp cookie HttpOnly, Secure, SameSite, CSRF, rotation, thu hồi, đăng xuất, xử lý đồng thời, kiểm claim khi chạy và retry tối đa một lần. Không kích hoạt riêng phía API.
- **CONFIRMED · Quyền**. B/modules/quiz/quiz.route.ts:9 bảo vệ nộp bài. B/modules/deck/deck.service.ts:12–26 giới hạn đọc theo chủ sở hữu, public hoặc hệ thống và ghi theo chủ sở hữu, loại system. Kiểm thêm library/library.controller.ts, favorite/favorite.service.ts:21–70, srs/srs.route.ts:50–126 và dashboard/dashboard.controller.ts:9–95. Dashboard kiểm UUID, truy vấn theo user và trả 401 nếu không còn tài khoản. Bằng chứng mock không chứng minh tính nguyên tử hoặc mọi điều kiện cạnh tranh.
- **CONFIRMED · Biên dữ liệu**. B/modules/auth/auth.route.ts:172 thiếu validator riêng cho setup-profile. B/app.ts:122 giới hạn log chung, nhưng B/modules/topic/topic.controller.ts:15–19 và vocabulary/vocabulary.controller.ts:43 có đường trả message trực tiếp. auth/auth.controller.ts:112, quiz/quiz.controller.ts:46,75 và F/shared/store/authStore.ts:37 cần loại bỏ ghi đối tượng lỗi thô. POTENTIAL lộ dữ liệu, chưa có chứng cứ sự cố. Kiểm bằng marker tổng hợp trên cả log và response, dùng danh sách trường an toàn.
- **NOT VERIFIED · Vận hành**. B/config/env.ts:6–16 dùng Zod. B/app.ts:28–30 cho phép localhost:5173 với credentials. F/shared/lib/axiosClient.ts có địa chỉ cục bộ. Chưa kiểm cấu hình deploy, TLS, proxy, quản lý và luân chuyển bí mật. CI chỉ đọc contents, checkout không giữ credentials, không deploy. Nên cố định action theo SHA đã kiểm tra. Không đọc .env.

## Audit và điều kiện phơi nhiễm

Cả bốn lệnh trả **1** do có phát hiện. Đếm gói npm gồm cả gói cha bị ảnh hưởng gián tiếp. Số lượng bằng Day 12, không kết luận mọi advisory lịch sử giống hệt. Sau khi gộp trùng giữa hai cây có 66 mã GHSA trong báo cáo đầy đủ.

|Dự án|Lệnh|Critical|High|Moderate|Tổng|
|---|---|---:|---:|---:|---:|
|Frontend|npm audit --json|2|9|12|23|
|Frontend|npm audit --omit=dev --json|1|6|1|8|
|Backend|npm audit --json|2|5|8|15|
|Backend|npm audit --omit=dev --json|2|5|4|11|

Ba advisory critical khác nhau. cross-spawn xuất hiện ở hai dự án. Đính chính Day 12, GHSA-w3gc-668g-rf8f là high, GHSA-ghv9-86vm-4v8m mới là critical. Không cộng các tổng thành số đường tấn công. Gói xuất hiện trong omit-dev chưa chứng minh có trong bundle hoặc được gọi ở runtime.

|Nhóm|Điều kiện liên quan và phạm vi cần kiểm tra|
|---|---|
|Vite|Dev server mở ra mạng, tích hợp editor trên Windows, middleware tùy biến hoặc cách phân giải đường dẫn. POTENTIAL cho máy phát triển. Gói tĩnh được phục vụ riêng không chạy dev server.|
|cross-spawn|Tiến trình Windows gọi batch hoặc nhận lệnh, tham số không đáng tin. CI Ubuntu NOT AFFECTED bởi riêng cơ chế Windows. Đường qua ESLint và Swagger chưa chứng minh có đầu vào như vậy.|
|proxy-addr|Quyết định tin cậy IP dựa trên subnet IPv6 ánh xạ IPv4. Cần kiểm cấu hình reverse proxy thực tế. Không suy ra có thể bỏ qua JWT.|
|body-parser, Zod|API nhận body nén hoặc tập dữ liệu lớn cần validate. Xác minh giới hạn trước và sau giải nén, giới hạn mảng và ngân sách CPU/bộ nhớ. Zod frontend theo cây ESLint, backend dùng trong API.|
|Axios, follow-redirects|Cần xét riêng adapter. Các trường hợp Node liên quan data URI, redirect/proxy, HTTP/2, socket hoặc chuyển tiếp header đặc biệt. Đường browser thuần không chạy adapter Node. Với fetch và FormData cần kiểm redirect, dữ liệu kế thừa từ prototype đã bị ảnh hưởng, hủy request và header.|
|React Router|Ứng dụng dùng BrowserRouter. Các trường hợp đòi SSR, RSC hoặc action phía server không áp dụng cho SPA quan sát được. Đường khớp URL, xử lý redirect và giải mã stream cần xét riêng theo dữ liệu thực sự được nhận.|
|fast-uri, js-yaml|Swagger đọc schema, URI và YAML. Cần tài liệu ngoài kiểm soát hoặc tham chiếu không tin cậy để phát sinh rủi ro chuẩn hóa host, scheme, port, tiêu thụ CPU khi phân tích map và merge. Chưa thấy bằng chứng người dùng gửi schema cho đường này.|
|brace-expansion, minimatch, glob|Glob lồng nhau hoặc khuếch đại, ký tự escape, hủy quét file. Chủ yếu lint, build, Swagger. Kiểm nguồn mẫu glob và giới hạn thời gian khi chạy CI.|
|browserslist, baseline-browser-mapping|Truy vấn đa dạng hoặc file thống kê không tin cậy khi build. Rủi ro tăng bộ nhớ hoặc dừng tiến trình.|
|PostCSS, source-map-js, nanoid|CSS hoặc source map không tin cậy, đường dẫn map, chỉ mục lớn hay generator tùy chỉnh kích thước 0. Kiểm build plugin, chưa chứng minh có luồng nhập từ xa.|
|semver, esbuild|Chuỗi range không tin cậy hoặc dev server esbuild cũ qua tooling Drizzle. Bản esbuild trực tiếp 0.28.2 nằm ngoài khoảng lỗi <=0.24.2. Không khởi động server để kiểm tra.|

## Đề xuất xử lý riêng, chưa thực thi

Ưu tiên phê duyệt từng gói công việc dưới đây. Phiên bản là ứng viên chính xác theo nhánh, không bảo đảm sạch mọi advisory tương lai. Đã kiểm metadata công khai qua `https://registry.npmjs.org/<package>/<version>`. Trường engines.node nếu có chấp nhận Node 24.11.1. Chưa cài, chưa kiểm peer đầy đủ hay chạy code bản mới.

|WP|Phiên bản đề xuất|Tương thích, thay đổi dự kiến và kiểm tra riêng|
|---|---|---|
|S1 · P0 API|proxy-addr 2.0.8, body-parser 2.4.0, zod 4.6.6|Backend lock. Hai gói đầu trong dải Express, Zod trong cùng major. Kiểm IP qua proxy tin cậy, JSON lỗi, URL-encoded, kích thước, cấu trúc lỗi 400/401 và schema startup với fixture.|
|S2 · P0 công cụ|vite 8.1.7, cross-spawn 7.1.1|Frontend lock cho Vite và cả hai lock cho cross-spawn. Vite yêu cầu Node ^20.19 hoặc >=22.12. Kiểm peer Vite/Vitest, build React, WASM tùy chọn, lint trên Windows và Ubuntu, Swagger khởi tạo cách ly. Không phơi dev server ra mạng.|
|S3 · P0 client|axios 1.21.0, follow-redirects 1.16.2, react-router-dom và react-router 7.18.5|Frontend lock. Cập nhật cùng cặp router vì pin chính xác, Node >=20, React >=18. Kiểm lại dải redirect của Axios mới trước khi chấp nhận. Kiểm router, deep link, timeout 15 s, auth queue, header, FormData và chuyển hướng qua mock.|
|S4 · P0 parser và build|fast-uri 3.1.9, js-yaml 4.3.2, brace-expansion 5.0.12, browserslist 4.28.7, source-map-js 1.2.2, nanoid 3.3.18, zod 4.6.6|Hai gói đầu trong backend, brace-expansion cả hai, các gói còn lại frontend. Kiểm OpenAPI, URI, cấu hình ESLint và CSS, sourcemap, tương thích plugin và bootstrap tách biệt.|
|S5 · P1 còn lại|postcss 8.5.23, baseline-browser-mapping 2.11.0, semver 7.8.6 cho nhánh 7|Frontend và semver cả hai. Kiểm CSS, browserslist và semver tooling. Không thay semver 6 bằng 7. Tách điều tra minimatch, glob và esbuild cũ vì ràng buộc của Swagger và esbuild-kit. Chưa đề xuất đổi major hoặc bản cha chưa xác minh.|

Áp dụng cho từng WP sau phê duyệt. Chụp SHA manifest và lock, tạo ứng viên cách ly, frontend dùng npm 11.21.3 để tạo lock. Ưu tiên cập nhật trong dải có sẵn, không thêm gói gián tiếp làm phụ thuộc trực tiếp. Dừng nếu phải sửa manifest ngoài kế hoạch, override hoặc đổi major. So toàn bộ diff, URL, integrity và cây cha. Chạy npm ci sạch, npm ls --all, kiểm lock frontend, toàn bộ gates ở trên, audit cả hai chế độ, kiểm case riêng của WP và CI trên commit chính xác. Chấp nhận khi advisory mục tiêu không còn trong mọi đường liên quan, không phát sinh high/critical, không đổi contract ngoài duyệt. Nếu thất bại, bỏ ứng viên cách ly, khôi phục cặp manifest/lock và cài sạch từ snapshot đã kiểm hoặc quay về artifact trước trong môi trường thử. Không dùng bản cũ còn lỗi để mở cổng production.

## Ma trận phát hành

|Cổng|Kết quả|Bằng chứng còn cần|
|---|---|---|
|G01 Chức năng|PARTIAL|254 test đạt. Cần xác nhận luồng còn thiếu và dữ liệu thật.|
|G02 Phiên|FAIL|Hoàn thành M2 và kiểm hết hạn, thu hồi, logout.|
|G03 Phân quyền|PARTIAL|Có predicate và mock. Cần ma trận hai người dùng trên PostgreSQL.|
|G04 Phụ thuộc|FAIL|Khắc phục hoặc chứng minh loại trừ từng rủi ro, audit lại.|
|G05 Toàn vẹn DB|NOT VERIFIED|Kiểm transaction, ghi đồng thời, uniqueness và idempotency.|
|G06 Trình duyệt|NOT VERIFIED|jsdom chưa chứng minh Chrome, Firefox, Safari, audio và thiết bị thật.|
|G07 Xử lý lỗi|PARTIAL|Kiểm controller tự bắt lỗi, log an toàn và cảnh báo.|
|G08 Bí mật và môi trường|NOT VERIFIED|Kiểm secret store, TLS, origin và rotation khi có quyền.|
|G09 Build và triển khai|PARTIAL|Build đạt. Thiếu bằng chứng cấu hình và diễn tập deploy.|
|G10 CI và cài sạch|PASS|Hai workflow đã thành công cho cây Day 13. Không chứng minh môi trường production.|
|G11 Sao lưu và rollback|NOT VERIFIED|Cần restore drill, xác nhận RPO/RTO và rollback ứng dụng.|
|G12 Giám sát|NOT VERIFIED|Cần số liệu, cảnh báo, người trực và diễn tập xử lý sự cố.|

Xem [backlog](post-roadmap-backlog.md) để lập thứ tự xử lý. Không triển khai trước khi đóng các điều kiện chặn và có phê duyệt vận hành.

## Bằng chứng theo gói

F = frontend, B = backend. T là phụ thuộc trực tiếp, G là gián tiếp. D chỉ xuất hiện khi tính dev, O còn trong audit omit-dev. Đường dẫn đại diện từ manifest qua cạnh dependency hoặc peer, đối chiếu với hai package-lock.json và package.json đã cài. Bảng tiếp theo nối theo tên gói. Mỗi bản ghi ảnh hưởng phiên bản liệt kê nếu thỏa khoảng semver. Cột cuối là ràng buộc từ cạnh cuối của đường dẫn, không phải khoảng lỗi.

|Cây|Đường dẫn|Đã cài|Loại|Ràng buộc|
|---|---|---|---|---|
|F|axios|1.18.1|T · O|`^1.18.1`|
|F|postcss|8.5.20|T · O|`^8.5.20`|
|F|vite|8.1.5|T · O|`^8.1.1`|
|F|axios → follow-redirects|1.16.0|G · O|`^1.16.0`|
|F|react-router-dom → react-router|7.18.1|G · O|`7.18.1`|
|F|autoprefixer → browserslist|4.28.6|G · D|`^4.28.6`|
|F|eslint → cross-spawn|7.0.6|G · D|`^7.0.6`|
|F|eslint → minimatch|10.2.5|G · D|`^10.2.4`|
|F|eslint-plugin-react-hooks → zod|4.4.3|G · D|`^3.25.0 \|\| ^4.0.0`|
|F|postcss → nanoid|3.3.16|G · O|`^3.3.16`|
|F|postcss → source-map-js|1.2.1|G · O|`^1.2.1`|
|F|autoprefixer → browserslist → baseline-browser-mapping|2.10.43|G · D|`^2.10.42`|
|F|eslint → minimatch → brace-expansion|5.0.7|G · D|`^5.0.5`|
|F|typescript-eslint → @typescript-eslint/typescript-estree → semver|7.8.5|G · D|`^7.7.3`|
|B|zod|4.4.3|T · O|`^4.4.3`|
|B|express → body-parser|2.3.0|G · O|`^2.2.1`|
|B|express → proxy-addr|2.0.7|G · O|`^2.0.7`|
|B|jsonwebtoken → semver|7.8.5|G · O|`^7.5.4`|
|B|swagger-jsdoc → glob|11.1.0|G · O|`11.1.0`|
|B|rimraf → glob|13.0.6|G · D|`^13.0.3`|
|B|swagger-jsdoc → glob → minimatch|10.2.5|G · O|`^10.1.1`|
|B|swagger-jsdoc → @apidevtools/swagger-parser → @apidevtools/json-schema-ref-parser → js-yaml|4.3.0|G · O|`^4.1.0`|
|B|swagger-jsdoc → @apidevtools/swagger-parser → ajv → fast-uri|3.1.3|G · O|`^3.0.1`|
|B|swagger-jsdoc → glob → foreground-child → cross-spawn|7.0.6|G · O|`^7.0.6`|
|B|swagger-jsdoc → glob → minimatch → brace-expansion|5.0.7|G · O|`^5.0.5`|
|B|drizzle-kit → @esbuild-kit/esm-loader → @esbuild-kit/core-utils → esbuild|0.18.20|G · D|`~0.18.20`|

## Danh mục advisory

CONFIRMED ở cấp phiên bản. Đã đối chiếu semver với lockfile và phiên bản cài. Với 40 mã high/critical đã kiểm tra thêm severity, khoảng và bản vá từng nhánh qua GitHub Advisory API. Từng liên kết dẫn tới nguồn gốc. Với 26 mã còn lại chỉ đối chiếu bằng npm audit, dấu — nghĩa là chưa xác nhận bản vá riêng. Severity dưới đây là của advisory, có thể khác mức tổng hợp của gói.

|Advisory|Gói|Mức|Khoảng liên quan|Bản vá đầu của nhánh|
|---|---|---|---|---|
|[GHSA-vh66-26gq-q6x8](https://github.com/advisories/GHSA-vh66-26gq-q6x8)|axios|moderate|`>=1.7.0 <1.20.0`|—|
|[GHSA-9fr6-4gfg-395g](https://github.com/advisories/GHSA-9fr6-4gfg-395g)|axios|moderate|`>=1.0.0 <1.20.0`|—|
|[GHSA-c29m-xwm3-cm6r](https://github.com/advisories/GHSA-c29m-xwm3-cm6r)|axios|high|`>=1.16.1 <1.20.0`|1.20.0|
|[GHSA-mghh-pgcx-3jjj](https://github.com/advisories/GHSA-mghh-pgcx-3jjj)|axios|high|`>=1.15.0 <1.20.0`|1.20.0|
|[GHSA-x97p-jq2g-jp4f](https://github.com/advisories/GHSA-x97p-jq2g-jp4f)|axios|high|`>=1.15.1 <1.20.0`|1.20.0|
|[GHSA-3pq3-5fj3-cg6v](https://github.com/advisories/GHSA-3pq3-5fj3-cg6v)|axios|high|`>=1.13.0 <1.20.0`|1.20.0|
|[GHSA-542g-h47m-68v8](https://github.com/advisories/GHSA-542g-h47m-68v8)|axios|high|`>=1.13.0 <1.20.0`|1.20.0|
|[GHSA-j8rh-479h-cp32](https://github.com/advisories/GHSA-j8rh-479h-cp32)|axios|moderate|`>=1.0.0 <1.20.0`|—|
|[GHSA-4hqw-qxg8-jxx2](https://github.com/advisories/GHSA-4hqw-qxg8-jxx2)|axios|moderate|`>=1.12.0 <1.20.0`|—|
|[GHSA-m8m8-qj5v-23w3](https://github.com/advisories/GHSA-m8m8-qj5v-23w3)|axios|high|`>=1.15.2 <1.20.0`|1.20.0|
|[GHSA-44g4-m2mj-wpvx](https://github.com/advisories/GHSA-44g4-m2mj-wpvx)|axios|moderate|`>=1.15.0 <1.20.0`|—|
|[GHSA-r4gj-5m52-g5wh](https://github.com/advisories/GHSA-r4gj-5m52-g5wh)|axios|high|`>=1.17.0 <1.20.0`|1.20.0|
|[GHSA-6746-99mh-37fc](https://github.com/advisories/GHSA-6746-99mh-37fc)|axios|high|`>=1.7.6 <1.21.0`|1.21.0|
|[GHSA-w5vr-8v7q-w6rv](https://github.com/advisories/GHSA-w5vr-8v7q-w6rv)|baseline-browser-mapping|moderate|`>=2.0.0 <2.11.0`|—|
|[GHSA-27r3-jxmh-p828](https://github.com/advisories/GHSA-27r3-jxmh-p828)|body-parser|high|`>=2.0.0 <2.4.0`|2.4.0|
|[GHSA-mh99-v99m-4gvg](https://github.com/advisories/GHSA-mh99-v99m-4gvg)|brace-expansion|high|`>=4.0.0 <5.0.8`|5.0.8|
|[GHSA-rgw5-rvv9-x895](https://github.com/advisories/GHSA-rgw5-rvv9-x895)|brace-expansion|high|`>=4.0.0 <5.0.9`|5.0.9|
|[GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr)|brace-expansion|moderate|`>=4.0.0 <5.0.12`|—|
|[GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7)|brace-expansion|high|`>=4.0.0 <5.0.11`|5.0.11|
|[GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p)|brace-expansion|high|`>=4.0.0 <5.0.10`|5.0.10|
|[GHSA-c83g-rgw3-j3cx](https://github.com/advisories/GHSA-c83g-rgw3-j3cx)|browserslist|high|`<=4.28.6`|4.28.7|
|[GHSA-73wf-gq98-2v4g](https://github.com/advisories/GHSA-73wf-gq98-2v4g)|browserslist|high|`<=4.28.6`|4.28.7|
|[GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m)|cross-spawn|critical|`>=7.0.0 <7.1.0`|7.1.0|
|[GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh)|cross-spawn|high|`>=7.0.4 <7.1.0`|7.1.0|
|[GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f)|cross-spawn|high|`>=7.0.0 <7.1.1`|7.1.1|
|[GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99)|esbuild|moderate|`<=0.24.2`|—|
|[GHSA-v2hh-gcrm-f6hx](https://github.com/advisories/GHSA-v2hh-gcrm-f6hx)|fast-uri|high|`>=3.0.0 <=3.1.3`|3.1.4|
|[GHSA-7p8r-x3mc-p8w7](https://github.com/advisories/GHSA-7p8r-x3mc-p8w7)|fast-uri|high|`>=3.0.0 <3.1.5`|3.1.5|
|[GHSA-5jgf-p345-68v8](https://github.com/advisories/GHSA-5jgf-p345-68v8)|fast-uri|high|`>=3.1.3 <3.1.6`|3.1.6|
|[GHSA-f65p-4m7j-42xc](https://github.com/advisories/GHSA-f65p-4m7j-42xc)|fast-uri|high|`>=3.0.0 <3.1.6`|3.1.6|
|[GHSA-fph4-wmhf-6fwf](https://github.com/advisories/GHSA-fph4-wmhf-6fwf)|fast-uri|high|`>=3.1.2 <3.1.6`|3.1.6|
|[GHSA-jqff-g426-hqxp](https://github.com/advisories/GHSA-jqff-g426-hqxp)|fast-uri|high|`>=3.0.0 <3.1.6`|3.1.6|
|[GHSA-qw65-cvwx-89v3](https://github.com/advisories/GHSA-qw65-cvwx-89v3)|fast-uri|high|`>=3.0.0 <3.1.7`|3.1.7|
|[GHSA-hrr3-gc8f-f4qj](https://github.com/advisories/GHSA-hrr3-gc8f-f4qj)|fast-uri|moderate|`>=3.0.0 <3.1.8`|—|
|[GHSA-w74x-v6f9-j3xg](https://github.com/advisories/GHSA-w74x-v6f9-j3xg)|fast-uri|moderate|`>=3.0.0 <3.1.9`|—|
|[GHSA-xhq7-xmqj-769h](https://github.com/advisories/GHSA-xhq7-xmqj-769h)|fast-uri|low|`>=3.0.0 <3.1.9`|—|
|[GHSA-wjr9-j795-jxcr](https://github.com/advisories/GHSA-wjr9-j795-jxcr)|fast-uri|moderate|`>=3.1.3 <3.1.9`|—|
|[GHSA-333x-w4r6-6crp](https://github.com/advisories/GHSA-333x-w4r6-6crp)|fast-uri|low|`>=3.0.0 <3.1.9`|—|
|[GHSA-q3jh-wrc6-jgq8](https://github.com/advisories/GHSA-q3jh-wrc6-jgq8)|follow-redirects|high|`>=1.16.0 <1.16.1`|1.16.1|
|[GHSA-8r9p-f939-6h3c](https://github.com/advisories/GHSA-8r9p-f939-6h3c)|follow-redirects|high|`>=1.16.0 <1.16.1`|1.16.1|
|[GHSA-mrwp-f3q8-3g9p](https://github.com/advisories/GHSA-mrwp-f3q8-3g9p)|follow-redirects|high|`>=1.16.0 <=1.16.1`|1.16.2|
|[GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4)|glob|moderate|`>=9.0.0 <13.0.7`|—|
|[GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c)|glob|moderate|`>=13.0.5 <=14.0.5`|—|
|[GHSA-5p4m-2wfm-xmqj](https://github.com/advisories/GHSA-5p4m-2wfm-xmqj)|js-yaml|high|`>=4.0.0 <4.3.1`|4.3.1|
|[GHSA-2883-xcg3-v3hh](https://github.com/advisories/GHSA-2883-xcg3-v3hh)|js-yaml|high|`>=4.0.0 <4.3.2`|4.3.2|
|[GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249)|minimatch|moderate|`>=7.0.0 <11.0.1`|—|
|[GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4)|minimatch|moderate|`>=7.4.0 <=11.0.7`|—|
|[GHSA-2v37-7h3g-55p8](https://github.com/advisories/GHSA-2v37-7h3g-55p8)|nanoid|high|`<3.3.18`|3.3.18|
|[GHSA-fxqj-rqcc-2cmp](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp)|postcss|moderate|`<=8.5.22`|—|
|[GHSA-jqcg-44mw-7w3h](https://github.com/advisories/GHSA-jqcg-44mw-7w3h)|proxy-addr|critical|`>=1.1.0 <2.0.8`|2.0.8|
|[GHSA-qwww-vcr4-c8h2](https://github.com/advisories/GHSA-qwww-vcr4-c8h2)|react-router|high|`>=7.12.0 <7.18.2`|7.18.2|
|[GHSA-2rq8-3rm6-2w8f](https://github.com/advisories/GHSA-2rq8-3rm6-2w8f)|react-router|high|`>=7.0.0 <7.18.5`|7.18.5|
|[GHSA-qhgm-jj2j-75wj](https://github.com/advisories/GHSA-qhgm-jj2j-75wj)|react-router|high|`>=7.0.0 <7.18.5`|7.18.5|
|[GHSA-mjj8-rxh9-q8f5](https://github.com/advisories/GHSA-mjj8-rxh9-q8f5)|react-router|moderate|`>=7.11.0 <7.18.4`|—|
|[GHSA-7m2v-44vx-v55w](https://github.com/advisories/GHSA-7m2v-44vx-v55w)|react-router|moderate|`>=6.4.0 <7.18.3`|—|
|[GHSA-x8j4-g9rr-8j87](https://github.com/advisories/GHSA-x8j4-g9rr-8j87)|react-router|high|`>=6.0.0 <7.18.3`|7.18.3|
|[GHSA-8wpx-2pj4-ggvx](https://github.com/advisories/GHSA-8wpx-2pj4-ggvx)|react-router|moderate|`>=7.12.0 <7.18.3`|—|
|[GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6)|semver|moderate|`>=7.0.0 <7.8.6`|—|
|[GHSA-68fv-2mgg-jv7q](https://github.com/advisories/GHSA-68fv-2mgg-jv7q)|source-map-js|high|`>=1.0.0 <1.2.2`|1.2.2|
|[GHSA-698v-4r3x-3vcv](https://github.com/advisories/GHSA-698v-4r3x-3vcv)|vite|moderate|`>=8.0.0 <=8.1.5`|—|
|[GHSA-r825-w8mm-5pxw](https://github.com/advisories/GHSA-r825-w8mm-5pxw)|vite|moderate|`>=8.0.0 <=8.1.5`|—|
|[GHSA-587h-7wmj-h5pm](https://github.com/advisories/GHSA-587h-7wmj-h5pm)|vite|high|`>=8.0.0 <=8.1.5`|8.1.6|
|[GHSA-9jrq-w75r-8gcw](https://github.com/advisories/GHSA-9jrq-w75r-8gcw)|vite|low|`>=8.0.0 <=8.1.5`|—|
|[GHSA-rq7h-c2jc-7f22](https://github.com/advisories/GHSA-rq7h-c2jc-7f22)|vite|moderate|`>=8.0.0 <=8.1.5`|—|
|[GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7)|vite|critical|`>=8.0.0 <8.1.7`|8.1.7|
|[GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)|zod|high|`<4.6.6`|4.6.6|
