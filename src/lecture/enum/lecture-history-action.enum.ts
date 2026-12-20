// Loại thao tác được ghi vào lịch sử giáo án
export enum LectureHistoryAction {
  CREATE = 'CREATE', // Tạo giáo án
  UPDATE = 'UPDATE', // Sửa thông tin giáo án (mã, tên, ghi chú, ...)
  UPLOAD = 'UPLOAD', // Tải lên / thay / gỡ file tài nguyên
  DELETE = 'DELETE', // Xoá giáo án
}
