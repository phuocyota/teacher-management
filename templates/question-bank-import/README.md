# Mẫu import đề đầy đủ các dạng

| File | Dùng để |
|---|---|
| `mau-de-day-du.docx` | Giáo viên sửa nội dung tại đây |
| `mau-de-day-du.zip` | Import thử ngay (PDF + 2 audio) |
| `mau-de-day-du.pdf`, `Audio 001.mp3`, `Audio 002.mp3` | Nội dung bên trong ZIP |

## Cách làm

1. Sửa file Word, giữ nguyên các nhãn in hoa.
2. Lưu thành PDF (PDF phải có chữ, không dùng bản scan).
3. Nén **đúng một PDF** và các file audio thành `.zip`, không đặt trong thư mục con.
4. Gọi `POST /question-bank/:id/import-zip` với field `file`.

> Import ZIP **thay toàn bộ** câu hỏi đang có trong đề.

## Cấu trúc

Mỗi nhóm bắt đầu bằng `NHÓM CÂU x-y`, tiếp theo là `DẠNG: ...`. Nhóm một câu ghi `NHÓM CÂU 12-12`. Số câu không được trùng hoặc thiếu.

| DẠNG | Nội dung | ĐÁP ÁN |
|---|---|---|
| `SINGLE_CHOICE`, `READING` | Đủ A, B, C, D | `B` |
| `MULTIPLE_CHOICE` | Đủ A, B, C, D | `A, C` |
| `LISTENING` | Như trắc nghiệm, bắt buộc có `AUDIO:` | `A` |
| `TEXT_INPUT` | Chỉ có câu hỏi | `went`; nhiều cách viết: `is not \| isn't`; tự luận thì bỏ dòng ĐÁP ÁN |
| `MATCHING` | `CỘT A:` gồm 1, 2, 3 và `CỘT B:` gồm a, b, c | `1-b, 2-c, 3-a` |
| `ORDERING` | Danh sách 1, 2, 3 theo thứ tự xáo trộn | `2-4-1-3` |

- `ĐOẠN VĂN:` là bài đọc dùng chung, `GHI CHÚ:` là hướng dẫn dùng chung của nhóm.
- `AUDIO: Audio 001` phải trùng tên file `Audio 001.mp3`. Dùng được cho mọi dạng, ví dụ nghe rồi nối.
- Với `MATCHING`, viết cột A xong mới đến cột B, không đặt hai cột cạnh nhau. Cột B được có mục thừa.
- Ảnh trong câu nối, sắp xếp, điền được gắn vào đề bài, chưa gắn được vào từng mục.
