-- Tạo niên khóa và gán bộ đề vào niên khóa.
-- Chạy SAU khi deploy (synchronize phải tạo xong bảng school_year và cột exam_set.school_year_id).
-- Chạy lại nhiều lần được: chỉ gán cho bộ đề chưa có niên khóa.
-- Bộ đề không khớp điều kiện nào (tiếng Anh đầu vào, rung chuông vàng, tập huấn...) giữ NULL
-- và không hiện ở trang chủ học sinh.

-- Xem trước
SELECT name, created_at,
       CASE
         WHEN name ~ '2026-2027' THEN '2026-2027'
         WHEN name ~ '^Bộ đề thi (HK2 )?(KNS|CDS|STEM)'
              AND created_at >= '2026-04-01' AND created_at < '2026-06-01' THEN '2025-2026'
       END AS school_year
FROM exam_set
ORDER BY created_at;

BEGIN;
INSERT INTO school_year (code, name)
VALUES ('2025-2026', 'Niên khóa 2025-2026'),
       ('2026-2027', 'Niên khóa 2026-2027')
ON CONFLICT (code) DO NOTHING;

-- Niên khóa mặc định ở trang chủ
UPDATE school_year SET is_current = (code = '2026-2027');

UPDATE exam_set
SET school_year_id = (SELECT id FROM school_year WHERE code = '2026-2027')
WHERE school_year_id IS NULL AND name ~ '2026-2027';

-- Bộ đề học kỳ 2 tạo tháng 4-5/2026, tên không ghi năm
UPDATE exam_set
SET school_year_id = (SELECT id FROM school_year WHERE code = '2025-2026')
WHERE school_year_id IS NULL
  AND name ~ '^Bộ đề thi (HK2 )?(KNS|CDS|STEM)'
  AND created_at >= '2026-04-01' AND created_at < '2026-06-01';
COMMIT;
