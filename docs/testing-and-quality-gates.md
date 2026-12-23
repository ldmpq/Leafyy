# Kiểm tra chất lượng Leafyy

Dùng Node.js 24 LTS. CI chọn 24.x để nhận các bản vá trong cùng dòng. Trên Windows đã kiểm tra Node 24.11.1. Mỗi dự án dùng manifest và lockfile riêng. Chạy trong thư mục tương ứng, dừng khi một lệnh thất bại.

## Frontend

```sh
npm ci
npm ls --all
npm ls --all --package-lock-only
npm run quality
```

`quality` chạy lần lượt `npm run lint`, `npm run typecheck:test`, `npm test` và `npm run build`. Build chạy TypeScript trước Vite. Dùng `npm test -- tests/review/Review.test.tsx` để kiểm tra riêng Review.

Khi thay đổi phụ thuộc frontend, dùng npm **11.21.3** đã xác minh, qua `node <đường-dẫn-npm-cli.js> install ...`. Không sửa lockfile bằng tay. npm 11.6.2 và 11.21.3 đều cài sạch được bằng `npm ci` trên Windows với cùng lockfile. Chỉ dùng 11.21.3 để tạo lại lockfile. Kiểm tra cả cây đã cài và cây trong lockfile, đặc biệt các mục @emnapi/runtime của phụ thuộc tùy chọn.

FR01–FR20 chạy React trong jsdom với dữ liệu tổng hợp, API giả lập và thời gian được điều khiển. Chạy trình duyệt thật riêng khi cần xác nhận bố cục, tương tác thiết bị và hành vi mạng.

## Backend

```sh
npm ci
npm ls --all
npm run typecheck:test
npx --no-install tsc --noEmit
npm test
npm run build
```

Vitest giới hạn hai worker. Bộ kiểm thử dùng dữ liệu và cơ sở dữ liệu giả lập. Không cần khởi động dịch vụ, cấp bí mật hoặc chạy migration. Kiểm tra giao dịch và truy cập đồng thời trên PostgreSQL cần môi trường riêng. Script lint backend hiện chỉ in thông báo nên CI bỏ qua bước này.

## CI và phát hành

Pull request vào main và push lên main kích hoạt hai job độc lập trên Ubuntu. CI dùng npm đi kèm Node để cài từ lockfile, chỉ lưu bộ nhớ đệm npm. Xem kết quả từng job trên GitHub trước khi kết luận về Linux.

Chạy `npm audit` và `npm audit --omit=dev` ở cả hai thư mục trước khi phát hành. Đánh giá theo advisory, phiên bản, đường dẫn phụ thuộc và môi trường thực thi. Các cảnh báo bảo mật tồn đọng vẫn chặn phát hành ngay cả khi kiểm thử đạt. Không tự động chạy lệnh sửa phụ thuộc.
