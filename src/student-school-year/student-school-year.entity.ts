import { BaseEntity } from 'src/common/sql/base.entity';
import { StudentEntity } from 'src/student/student.entity';
import { SchoolYearEntity } from 'src/school-year/school-year.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

@Entity('student_school_year')
@Index('idx_student_school_year_unique', ['studentId', 'schoolYearId'], {
  unique: true,
})
export class StudentSchoolYearEntity extends BaseEntity {
  @Column({
    name: 'student_id',
    type: 'uuid',
    nullable: false,
  })
  studentId!: string; // ID học sinh

  @ManyToOne(() => StudentEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: StudentEntity;

  @Column({
    name: 'school_year_id',
    type: 'uuid',
    nullable: false,
  })
  schoolYearId!: string; // ID niên khóa

  @ManyToOne(() => SchoolYearEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'school_year_id' })
  schoolYear!: SchoolYearEntity;
}
