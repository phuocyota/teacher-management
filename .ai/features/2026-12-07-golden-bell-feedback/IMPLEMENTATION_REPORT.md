# Implementation report — BE (teacher-management)

Feature docs: /Users/se140866/code/work/teacher-management-workspace/.ai/features/2026-12-07-golden-bell-feedback/
Nhánh: `feat/golden-bell-feedback` (tách từ `develop`), chưa commit.
Developer: Claude. BE-1 dự kiến giao agy nhưng agy headless bị chặn quyền chạy lệnh ("a tool required the \"command\" permission that headless mode cannot prompt for") → Claude làm thay.

## BE-1 — cột độ khó
- `src/question/enum/question-difficulty.enum.ts` (mới), `question.entity.ts` (cột `difficulty` enum NOT NULL DEFAULT 'EASY'; `synchronize: true` tự thêm cột).
- `dto/create-question.dto.ts` (`difficulty?` @IsEnum, Update kế thừa), `dto/question.dto.ts`, `question.service.ts` (create/update).
- `question-bank.controller.ts`: query `difficulty` cho `GET /question-bank/random/:id`, giá trị sai → 400.
- `services/question-bank.service.ts`: lọc `question.difficulty = :difficulty`; `findQuestions` trả `difficulty`; `dto/question-bank.dto.ts`.
- Spec: `question-bank.service.spec.ts` thêm ca lọc HARD và ca không lọc.

## BE-2 — đồng bộ Golden Bell
- `src/socket/golden-bell-room-rules.ts` (mới, hàm thuần): `applyGoldenBellStudentAnswer`, `mergeGoldenBellTeacherSync`, `stampGoldenBellRoom`, `isGoldenBellAnswerWindowOpen`.
- `socket.gateway.ts`: event mới `golden-bell:answer`; `golden-bell:sync` nhận `client` và **chỉ cho token giáo viên**; mọi lần lưu qua `commitRoom`/`stampGoldenBellRoom` → `revision` + `serverNow`.
- `golden-bell.types.ts`: `revision`, `serverNow`, `answerRevealed`, `answerId`… và `GoldenBellAnswerPayload`.
- Spec: `golden-bell-room-rules.spec.ts` (13 ca: đổi đáp án sai→đúng, 2 HS không ghi đè nhau, snapshot GV cũ không ghi đè/không xoá HS mới join, bỏ snapshot câu cũ, không mở lại câu đã đóng, ân hạn 1s, sau hồi sinh, reset, revision); `socket.gateway.spec.ts` cập nhật (sync truyền client, trả lời qua `golden-bell:answer`) + ca từ chối sync từ học sinh và answer từ socket ngoài phòng.

### Khác với DESIGN
- DESIGN C4 ghi "server vẫn chấp nhận sync từ tablet để tương thích". Đã đổi thành **từ chối sync không phải giáo viên**: an toàn hơn (tablet không thể đóng câu/đổi phòng). Hệ quả: **phải deploy BE và FE cùng lúc** — FE cũ trên tablet sẽ không gửi được đáp án tới BE mới.

## Kiểm chứng (2026-12-07, máy local)
- `npm run build`: pass.
- `npx jest --runInBand` toàn repo: 22 suite pass, 222 test pass, 1 skip.
- ESLint các file sửa: không lỗi mới. Lỗi còn lại trong `socket.gateway.spec.ts` (9) và `question.service.ts` (5) có sẵn từ HEAD (đã đối chiếu bằng `git show HEAD:… | eslint --stdin`).
- Chưa chạy với PostgreSQL thật (chưa kiểm `synchronize` thêm cột trên DB live) và chưa thử nhiều tablet thật.
