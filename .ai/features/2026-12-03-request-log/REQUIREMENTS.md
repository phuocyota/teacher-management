# Requirements — Request log theo user

## Business goal
Lưu vào database mọi HTTP request đi vào API và user nào gửi request đó. Bảng tối giản (chỉ `request_id`, `user_id`, `created_at`) để tốn ít dung lượng; chi tiết request (method, url, body...) tra trong console log của PM2 bằng `request_id`.

## Actors and user stories
- Admin: xem danh sách request của một user (theo userId, khoảng thời gian), lấy `request_id` để đối chiếu console log.
- Hệ thống: tự động ghi log cho mọi request, không ảnh hưởng tới response.

## In scope / out of scope
- In scope:
  - Bảng `request_log` gồm đúng 3 cột: `request_id`, `user_id`, `created_at`.
  - Ghi log cho MỌI request của process API (`AppModule`).
  - Thêm `requestId` vào các dòng `console.log` hiện có của `RequestLoggerMiddleware` để tra cứu chi tiết.
  - API admin `GET /request-log` có phân trang + filter (userId, from, to).
- Out of scope (quyết định của user 2026-12-03):
  - Xóa/rotation log cũ — user tự làm sau.
  - Lưu method/url/status/body vào DB.
  - Socket.IO process, frontend.

## Functional requirements
- FR-1: Mỗi request tạo 1 dòng `request_log` khi response kết thúc.
- FR-2: `request_id` là UUID sinh mới cho mỗi request; `user_id` lấy từ `req.user.userId` (do `AuthGuard` gắn); route `@Public()` hoặc request bị 401 → `user_id` = null.
- FR-3: `RequestLoggerMiddleware` in kèm `requestId` trong console log để ghép với dòng DB.
- FR-5: Với request method GET, console log của `RequestLoggerMiddleware` ghi thêm field `token` = nguyên giá trị header `Authorization` (bearer token), null nếu không có. Quyết định của user 2026-12-03: ghi nguyên token (không hash) để tiện kiểm tra; user chấp nhận rủi ro (token sống 1 năm, AuthGuard không thu hồi được). Token KHÔNG lưu vào bảng `request_log`.
- FR-4: `GET /request-log` chỉ ADMIN, trả `PaginationResponseDto`, mới nhất trước.

## Nonfunctional requirements
- Ghi log không chặn response; insert lỗi không làm request lỗi (catch + `Logger.warn`).
- Index `(user_id, created_at)`.
- Không đổi contract API hiện có.

## Acceptance criteria
- AC-1: Gọi API có token → có dòng `request_log` với đúng `user_id`, và `request_id` trùng với `requestId` trong console log.
- AC-2: Gọi API `@Public()` hoặc token sai → vẫn có dòng log với `user_id` null.
- AC-3: Khi insert DB lỗi, response của request gốc vẫn bình thường.
- AC-4: `GET /request-log?userId=...&from=...&to=...` với ADMIN trả danh sách phân trang; non-admin nhận 403.
- AC-6: Request GET có header `Authorization` → dòng console `➡️ REQUEST IN` có field `token` đúng nguyên giá trị header; method khác không có field `token`.
- AC-5: `npm run build`, `npm run lint`, unit test đều pass.

## Assumptions and questions
- `request_id` hiểu là ID duy nhất của từng request (correlation id), không phải FK tới bảng khác.
