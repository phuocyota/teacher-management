# Review — 2026-12-03-request-log (attempt 1, reviewer: Claude)

## Bằng chứng (Claude tự chạy ngoài sandbox, 2026-12-03)
- `npm test -- --runInBand`: 21 suites pass, 1 skipped; 199 pass, 1 skip, 0 fail. (Codex báo 30 fail là do sandbox chặn mở cổng; ngoài sandbox không tái hiện.)
- `npm run build`: pass.
- ESLint các file mới/sửa: `src/request-log/*`, `request-logger-middleware{,.spec}.ts`, `app.module.ts` = 0 lỗi. `src/main.ts` còn lỗi lint có sẵn từ trước (upload handler, import `express` không dùng), không do thay đổi này.
- `RequestLogQueryDto`: `{}` → page 1/size 10, không lỗi validate.

## Đối chiếu acceptance criteria
- AC-1: PASS (unit/integration test; `create(requestId, userId)` sau guard).
- AC-2: PASS — route `@Public()` và token sai → `user_id` null.
- AC-3: PASS — insert lỗi chỉ `Logger.warn`.
- AC-4: PASS — ADMIN/ADMIN_LONG_AN 200, TEACHER 403.
- AC-5: PASS ngoài sandbox (lint toàn repo vẫn fail do lỗi có sẵn).
- AC-6: PASS — GET in nguyên `Authorization`, POST không có.
- NOT VERIFIED: `synchronize` + ghi/đọc trên PostgreSQL thật.

## Ghi chú
- Sai lệch so với design (chấp nhận): thêm `app.use` trong `src/main.ts` gọi `track()` để ghi cả request kết thúc sớm (CORS preflight, Swagger, `/uploads`). Idempotent theo `req.requestId`, test xác nhận chỉ 1 dòng/request.
- Hành vi cần biết: route `@Public()` luôn ghi `user_id` null kể cả khi client có gửi token (AuthGuard không decode token ở route public). Đúng FR-2.
- Status 401 ép `user_id` null.
- Không có blocker.
