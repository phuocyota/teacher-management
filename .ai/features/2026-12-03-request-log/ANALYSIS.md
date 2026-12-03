# Existing system analysis

## Verified architecture and evidence (path:symbol)
- `src/app.module.ts:AppModule.configure` — `RequestLoggerMiddleware` áp dụng cho `'*'`; chỉ `console.log` method/url/ip/body, không lưu DB.
- `src/common/middleware/request-logger-middleware.ts:RequestLoggerMiddleware` — middleware chạy TRƯỚC guard nên tại thời điểm `use()` chưa có `req.user`. Tuy nhiên `res.on('finish')` chạy sau khi guard đã gắn `req.user` trên cùng object request → lấy được user.
- `src/common/guard/auth.guard.ts:AuthGuard` — global (APP_GUARD), verify JWT, gắn `request.user = JwtPayload` (`userId`, `userType`, `deviceId`).
- `src/common/interceptors/response-logger.interceptor.ts` — chỉ console.log; không chạy khi guard throw → không phù hợp làm điểm ghi log duy nhất.
- `src/common/filter/all-exceptions.filter.ts:AllExceptionsFilter.sanitizeBody` — logic che field nhạy cảm (private method).
- `src/common/sql/base.entity.ts:BaseEntity` — id uuid, created_at, updated_at, created_by, updated_by.
- `src/lecture/entity/lecture_download_log.entity.ts` — ví dụ entity log hiện có.
- `src/common/guard/roles.guard.ts`, `src/version/version.controller.ts` — mẫu `@UseGuards(RolesGuard) @Roles(UserType.ADMIN)`.
- `src/common/dto/pagination.dto.ts` — `PaginationRequestDto` / `PaginationResponseDto`.
- `src/main.ts` — `app.use('/uploads', ...)` phục vụ file static; PM2 cluster x4 (ghi log đồng thời từ 4 process, insert độc lập nên không xung đột).

## Existing reusable functionality
- `sanitizeBody` trong `AllExceptionsFilter` → cần tách ra `src/common/utils/sanitize-body.utils.ts` để dùng chung (RULE-001: 2 nơi dùng).
- `PaginationRequestDto`/`PaginationResponseDto`, `RolesGuard`, `Roles`.

## Affected modules and integrations
- Mới: `src/request-log/` (entity, service, controller, module, dto).
- Sửa: `src/common/middleware/request-logger-middleware.ts` (inject `RequestLogService`), `src/app.module.ts` (đăng ký entity + import module), `src/common/filter/all-exceptions.filter.ts` (dùng util chung), thêm `src/common/utils/sanitize-body.utils.ts`.
- Không ảnh hưởng `socket-app.module.ts`.

## Backward compatibility and risks
- Không đổi contract API cũ. Bảng mới được tạo tự động (synchronize).
- Rủi ro: bảng phình to nhanh (mọi request, 4 process). Cần index + kế hoạch retention sau.
- Rủi ro: lưu body có thể chứa PII → đã che field nhạy cảm và giới hạn kích thước.
- Rủi ro hiệu năng: 1 insert/request; fire-and-forget nên không chặn response.

## Unknowns
- Lưu lượng request thực tế trên production.
- Chính sách retention.
