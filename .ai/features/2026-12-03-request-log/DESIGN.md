# Solution design

## Decisions and rationale
- Schema tối giản theo yêu cầu user: `request_id` (PK uuid), `user_id` (uuid, nullable), `created_at`. Entity KHÔNG extends `BaseEntity` vì BaseEntity thêm `id`, `updated_at`, `created_by`, `updated_by` — trái yêu cầu 3 cột. Đây là ngoại lệ có chủ đích so với convention.
- Không FK tới `user`: log tồn tại độc lập, không cascade.
- Ghi tại `RequestLoggerMiddleware`: sinh `requestId = randomUUID()` (`crypto`) ngay khi request vào, gắn `req.requestId`, in kèm trong console log; trên `res.on('finish')` (lúc này `AuthGuard` đã gắn `req.user`) gọi fire-and-forget `requestLogService.create({ requestId, userId })`.
- Không cần `sanitizeBody` dùng chung nữa vì không lưu body.
- Token (user quyết định 2026-12-03): với GET, thêm `token: req.headers['authorization'] ?? null` (nguyên chuỗi `Bearer ...`) vào object console.log `➡️ REQUEST IN`. Chỉ console log, không vào DB. Rủi ro đã được user chấp nhận: token sống 1 năm, không thu hồi được nếu lộ log PM2.

## Components and interfaces
- `src/request-log/request-log.entity.ts`:
  ```ts
  @Entity('request_log')
  @Index(['userId', 'createdAt'])
  export class RequestLogEntity {
    @PrimaryColumn({ name: 'request_id', type: 'uuid' }) requestId: string;
    @Column({ name: 'user_id', type: 'uuid', nullable: true }) userId: string | null;
    @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
  }
  ```
- `src/request-log/request-log.service.ts` — `create(requestId, userId)` (dùng `insert` để nhẹ), `findAll(dto)` → `PaginationResponseDto<RequestLogEntity>` (filter userId, from/to, order created_at DESC).
- `src/request-log/dto/request-log-query.dto.ts` — extends `PaginationRequestDto`; `userId?` (IsUUID), `from?`, `to?` (IsDateString).
- `src/request-log/request-log.controller.ts` — `@ApiTags('Request Log')`, `@ApiBearerAuth('access-token')`, `@Controller('request-log')`, `GET /` + `@UseGuards(RolesGuard) @Roles(UserType.ADMIN)`, `@ApiOperation({ summary: 'Lấy danh sách log request' })`, `ValidationPipe({ transform: true })`.
- `src/request-log/request-log.module.ts` — `TypeOrmModule.forFeature([RequestLogEntity])`, export `RequestLogService`.
- `src/common/middleware/request-logger-middleware.ts` — inject `RequestLogService`; giữ console.log cũ, thêm field `requestId`.
- `src/app.module.ts` — thêm `RequestLogEntity` vào `entities: []`, import `RequestLogModule`.

## Schema and migrations (if any)
- `synchronize: true` tự tạo bảng + index; không cần SQL, không thay đổi phá hủy.

## Security and authorization
- Chỉ ADMIN (gồm ADMIN_LONG_AN qua `isAdminUserType`) đọc log. Không lưu dữ liệu nhạy cảm.

## Test strategy and rollback
- `src/common/middleware/request-logger-middleware.spec.ts`: mock service + res EventEmitter; emit 'finish' → `create` gọi với userId từ `req.user`; không user → null; `create` reject không throw; requestId là UUID và trùng giữa console log và DB.
- `src/request-log/request-log.service.spec.ts`: `findAll` áp filter + phân trang (mock repository/QueryBuilder).
- Rollback: revert commit; bảng còn lại vô hại.

## Alternatives and outstanding decisions
- Interceptor toàn cục: loại vì không chạy khi guard throw.
- Trả header `X-Request-Id` cho client: chưa làm (ngoài phạm vi), có thể thêm sau.
- Retention: user làm sau.
