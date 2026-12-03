# Codex implementation tasks

## TASK-001 — Module request-log (entity, service, module)
- Goal: Bảng `request_log` 3 cột + service ghi/đọc.
- Dependencies: none
- Files/modules: `src/request-log/request-log.entity.ts`, `request-log.service.ts`, `request-log.module.ts`, `src/app.module.ts`
- Instructions: Đúng schema trong DESIGN.md (KHÔNG extends BaseEntity, đúng 3 cột, index `['userId','createdAt']`, không FK). Đăng ký entity vào `entities: []` và import module trong `AppModule`. Module export `RequestLogService`. Comment tiếng Việt có dấu.
- Acceptance criteria: build pass; bảng có đúng 3 cột khi chạy synchronize.
- Validation commands: `npm run build`
- Definition of Done: build pass.

## TASK-002 — Ghi log trong RequestLoggerMiddleware
- Goal: Mọi request được lưu kèm user.
- Dependencies: TASK-001
- Files/modules: `src/common/middleware/request-logger-middleware.ts` (+ spec mới)
- Instructions: Sinh `requestId` bằng `randomUUID()`, gắn vào req, thêm vào object console.log hiện có (giữ nguyên các field cũ). Trên `res.on('finish')`: `void this.requestLogService.create(requestId, req.user?.userId ?? null).catch(...)` với `Logger.warn`. Không bỏ qua request nào (user chọn log mọi request). Với `req.method === 'GET'`, thêm field `token: req.headers['authorization'] ?? null` vào object console.log (nguyên chuỗi, không hash, không cắt); method khác giữ nguyên các field cũ.
- Acceptance criteria: AC-1..AC-3, AC-6 (spec kiểm tra GET có token trong console log, POST không có).
- Validation commands: `npx jest src/common/middleware --runInBand`
- Definition of Done: spec cover có user / không user / insert lỗi.

## TASK-003 — API admin xem log
- Goal: `GET /request-log` phân trang + filter userId/from/to.
- Dependencies: TASK-001
- Files/modules: `request-log.controller.ts`, `dto/request-log-query.dto.ts`, service `findAll` (+ spec)
- Instructions: Theo convention controller trong CLAUDE.md (không dùng @HttpCode/@ApiParam/@ApiNoContentResponse; tham số DTO tên `dto`). `@UseGuards(RolesGuard) @Roles(UserType.ADMIN)`. Trả `PaginationResponseDto`.
- Acceptance criteria: AC-4.
- Validation commands: `npx jest src/request-log --runInBand`
- Definition of Done: test pass, Swagger hiển thị endpoint.

## TASK-004 — Kiểm tra tổng & báo cáo
- Dependencies: TASK-001..003
- Instructions: Chạy `npm run lint`, `npm run build`, `npm test -- --runInBand`. Viết `.ai/features/2026-12-03-request-log/IMPLEMENTATION_REPORT.md` (file thay đổi, output lệnh, sai lệch so với design). Cập nhật `SESSION_SUMMARY.md` ở root repo. Không commit/push, không deploy.
- Definition of Done: report có bằng chứng build/test.
