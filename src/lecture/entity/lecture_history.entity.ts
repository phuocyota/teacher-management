import { BaseEntity } from 'src/common/sql/base.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { UserEntity } from 'src/user/user.entity';
import { LectureHistoryAction } from '../enum/lecture-history-action.enum';

// Lịch sử tải lên và chỉnh sửa giáo án.
// Không tạo khoá ngoại để lịch sử vẫn còn khi giáo án hoặc người dùng bị xoá.
@Entity('lecture_history')
@Index(['lectureId', 'createdAt'])
export class LectureHistoryEntity extends BaseEntity {
  @Column({ name: 'lecture_id', type: 'uuid' })
  lectureId: string;

  @Column({ name: 'lecture_code', type: 'text', nullable: true })
  lectureCode?: string; // Mã giáo án tại thời điểm ghi log

  @Column({ name: 'lecture_title', type: 'text', nullable: true })
  lectureTitle?: string; // Tên giáo án tại thời điểm ghi log

  @Column({ type: 'varchar', length: 20 })
  action: LectureHistoryAction;

  // Chi tiết thay đổi: { fields: { title: { from, to } }, resources: [{ change, type, source, from, to }] }
  @Column({ type: 'jsonb', nullable: true })
  changes?: Record<string, unknown>;

  @ManyToOne(() => UserEntity, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'created_by' })
  user?: UserEntity;
}
