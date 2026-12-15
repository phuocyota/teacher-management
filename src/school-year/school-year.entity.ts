import { BaseEntity } from 'src/common/sql/base.entity';
import { Column, Entity, Index } from 'typeorm';

@Entity('school_year')
export class SchoolYearEntity extends BaseEntity {
  @Index('idx_school_year_code', { unique: true })
  @Column({
    name: 'code',
    type: 'varchar',
    length: 20,
    nullable: false,
  })
  code!: string; // Mã niên khóa, ví dụ: 2026-2027

  @Column({
    name: 'name',
    type: 'varchar',
    length: 255,
    nullable: false,
  })
  name!: string; // Tên niên khóa

  @Column({
    name: 'start_date',
    type: 'date',
    nullable: true,
  })
  startDate?: string | null; // Ngày bắt đầu niên khóa

  @Column({
    name: 'end_date',
    type: 'date',
    nullable: true,
  })
  endDate?: string | null; // Ngày kết thúc niên khóa

  @Column({
    name: 'is_current',
    type: 'boolean',
    nullable: false,
    default: false,
  })
  isCurrent!: boolean; // Niên khóa hiện tại (chỉ một niên khóa được bật)
}
