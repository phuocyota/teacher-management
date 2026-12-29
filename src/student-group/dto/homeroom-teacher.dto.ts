import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class AddHomeroomTeacherDto {
  @IsUUID()
  @ApiProperty({
    description: 'ID tài khoản giáo viên',
    example: 'a6fd0f8e-b2bf-4fe8-8be1-1062f27822da',
  })
  userId!: string;
}

export class HomeroomTeacherDto {
  @ApiProperty({ description: 'ID tài khoản giáo viên' })
  id!: string;

  @ApiProperty({ description: 'Tên đăng nhập', example: 'giaovien01' })
  userName!: string;

  @ApiProperty({
    description: 'Họ tên',
    example: 'Nguyễn Văn A',
    type: String,
    nullable: true,
  })
  fullName!: string | null;
}

export class StudentGroupWithHomeroomTeachersDto {
  @ApiProperty({ description: 'ID lớp (nhóm học sinh)' })
  id!: string;

  @ApiProperty({ description: 'Mã lớp', example: 1 })
  code!: number;

  @ApiProperty({ description: 'Tên lớp', example: '3A1' })
  name!: string;

  @ApiProperty({
    description: 'Giáo viên chủ nhiệm của lớp',
    type: [HomeroomTeacherDto],
  })
  teachers!: HomeroomTeacherDto[];
}
