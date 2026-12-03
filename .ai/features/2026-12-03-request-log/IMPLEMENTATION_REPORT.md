# Implementation Report

Feature `2026-12-03-request-log` được triển khai ngày 2026-12-03 theo TASK-001 đến TASK-004. Build và 20 test của feature pass. Lint và bộ test toàn repo vẫn lỗi ở cùng các hạng mục như bản đối chứng từ `HEAD`.

## File thay đổi

| File | Thay đổi |
| --- | --- |
| `src/request-log/request-log.entity.ts` | Khai báo bảng có đúng ba cột, khóa chính UUID, index `(user_id, created_at)` và giá trị mặc định cho `created_at`. |
| `src/request-log/request-log.service.ts` | Ghi bằng `insert`, lọc theo user và khoảng thời gian, phân trang và sắp xếp mới nhất trước. |
| `src/request-log/request-log.module.ts` | Đăng ký repository, controller và export service. |
| `src/request-log/request-log.controller.ts` | Cung cấp `GET /request-log` cho `ADMIN` và `ADMIN_LONG_AN` qua `RolesGuard`, kiểm tra query và khai báo Swagger. |
| `src/request-log/dto/request-log-query.dto.ts` | Tái dùng DTO phân trang, chuyển query sang số nguyên và validate UUID cùng các mốc thời gian. |
| `src/app.module.ts` | Đăng ký entity, module và provider middleware trong REST API. |
| `src/main.ts` | Đăng ký listener trước các handler có thể trả response sớm. |
| `src/common/middleware/request-logger-middleware.ts` | Sinh UUID, ghép console log với bản ghi DB, lấy user tại `finish` và xử lý lỗi insert. Field `token` ghi nguyên giá trị `Authorization` cho GET theo FR-5. |
| `src/common/middleware/request-logger-middleware.spec.ts` | Kiểm tra correlation ID, trường token, thời điểm insert, userId, và lỗi insert. |
| `src/request-log/request-log.service.spec.ts` | Kiểm tra TypeORM metadata, dữ liệu insert, bộ lọc, thứ tự và phân trang. |
| `src/request-log/request-log.controller.spec.ts` | Chạy pipeline Nest/Express qua stream trong bộ nhớ để kiểm tra 200/400/401/403, public, response kết thúc sớm và Swagger. |
| `SESSION_SUMMARY.md` | Cập nhật trạng thái, bằng chứng kiểm tra và mục cần xác minh. |
| `.ai/features/2026-12-03-request-log/IMPLEMENTATION_REPORT.md` | Ghi kết quả triển khai. |

## Sai lệch so với design

- Đăng ký `finish` sớm từ `main.ts` để FR-1 bao phủ cả CORS preflight, Swagger, `/uploads` và lỗi body parser. Middleware Nest vẫn in `REQUEST IN` với body đã parse cho luồng bình thường. Nếu request kết thúc trước middleware Nest, callback `finish` in console log tương ứng và dùng cùng UUID để insert. Test kiểm tra hai điểm đăng ký cùng xử lý một request chỉ ghi một dòng.
- DTO dùng `OmitType(PaginationRequestDto, ['search'])` để tái dùng validation và mặc định phân trang, đồng thời Swagger chỉ công bố các bộ lọc endpoint hỗ trợ. Hai cận thời gian bao gồm chính mốc truyền vào và được chuẩn hóa theo múi giờ phiên PostgreSQL để so sánh với `created_at` kiểu `timestamp`. Ngày dạng `YYYY-MM-DD` được hiểu là đầu ngày theo múi giờ phiên. `requestId` làm khóa sắp xếp phụ khi thời điểm trùng nhau.
- Giữ quyết định của DESIGN.md về body console log và FR-5. Bearer token đi vào console log của GET và có thể được đọc bởi người có quyền truy cập log PM2. Bản ghi DB chỉ có ba trường theo schema.

## Output kiểm tra

`npm run lint` chạy trên bản sao source hiện tại vì script dùng `--fix`. Bản đối chứng từ `HEAD` chạy trong một bản sao riêng để kiểm tra lỗi có sẵn.

```text
> teacher-management@0.0.1 lint
> eslint "{src,apps,libs,test}/**/*.ts" --fix

✖ 395 problems (317 errors, 78 warnings)
```

Exit code 1 trên cả hai bản. Kết quả lint theo file, mức độ và rule khớp với bản đối chứng, gồm lỗi parsing của `test/app.e2e-spec.ts` và các lỗi lint có sẵn trong `src/main.ts`. ESLint chạy riêng cho `src/request-log`, hai file middleware và `src/app.module.ts` exit code 0, không có diagnostics.

```text
$ npm run build
> teacher-management@0.0.1 build
> npx nest build
```

Exit code 0.

```text
$ npx jest src/common/middleware src/request-log --runInBand
PASS src/request-log/request-log.controller.spec.ts
PASS src/request-log/request-log.service.spec.ts
PASS src/common/middleware/request-logger-middleware.spec.ts

Test Suites: 3 passed, 3 total
Tests:       20 passed, 20 total
Snapshots:   0 total
```

Exit code 0. Test tạo tài liệu OpenAPI và xác nhận `GET /request-log`, bearer auth cùng năm tham số query. TypeORM metadata xác nhận đúng ba cột, khóa chính, index, kiểu `timestamp`, mặc định của `created_at` và không có foreign key. Kiểm tra offline bằng PostgreSQL driver xác nhận SQL bind ba tham số và áp dụng `ORDER BY`, `LIMIT`, `OFFSET`.

```text
$ npm test -- --runInBand
FAIL src/auth/student-registration.spec.ts
FAIL src/student/student-profile.spec.ts
    listen EPERM: operation not permitted 0.0.0.0

Test Suites: 2 failed, 1 skipped, 19 passed, 21 of 22 total
Tests:       30 failed, 1 skipped, 169 passed, 200 total
Snapshots:   0 total
```

Exit code 1. Bản đối chứng từ `HEAD` có cùng hai suite Supertest lỗi do sandbox chặn mở cổng, với 30 fail, 1 skip và 149 pass. Bản hiện tại thêm 20 test pass.

`git diff --check` exit code 0.

## Phạm vi xác minh

Schema thực tế sau `synchronize`, insert và truy vấn trên PostgreSQL live chưa được kiểm chứng. AC-5 còn vướng lint baseline và quyền mở cổng cho hai suite có sẵn. Không commit, push, deploy, chạy migration hoặc khởi động app với DB thật.
