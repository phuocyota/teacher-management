-- Đổi tên bộ đề: thay "3kns-1stem" thành "3stem-1kns" (không phân biệt hoa thường).
-- Áp dụng cho tên bộ đề thi (exam_set) và tên ngân hàng câu hỏi (question_bank).
-- Chạy phần SELECT trước để xem trước các dòng sẽ bị đổi.

-- Xem trước
SELECT 'exam_set' AS tbl, id, name,
       regexp_replace(name, '3kns-1stem', '3STEM-1KNS', 'gi') AS new_name
FROM exam_set
WHERE name ~* '3kns-1stem'
UNION ALL
SELECT 'question_bank' AS tbl, id, name,
       regexp_replace(name, '3kns-1stem', '3STEM-1KNS', 'gi') AS new_name
FROM question_bank
WHERE name ~* '3kns-1stem';

BEGIN;
UPDATE exam_set
SET name = regexp_replace(name, '3kns-1stem', '3STEM-1KNS', 'gi')
WHERE name ~* '3kns-1stem';

UPDATE question_bank
SET name = regexp_replace(name, '3kns-1stem', '3STEM-1KNS', 'gi')
WHERE name ~* '3kns-1stem';
COMMIT;
