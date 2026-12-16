import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsUUID } from 'class-validator';

export class UpdateStudentGroupSubjectsDto {
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID(undefined, { each: true })
  @ApiProperty({
    description:
      'Toàn bộ ID môn học của lớp (thay thế danh sách cũ). Mảng rỗng: lớp không giới hạn môn',
    type: [String],
    example: ['a6fd0f8e-b2bf-4fe8-8be1-1062f27822da'],
  })
  subjectIds!: string[];
}

export class StudentGroupSubjectItemDto {
  @ApiProperty({ description: 'ID môn học' })
  id!: string;

  @ApiProperty({ description: 'Mã môn học', example: 'KNS' })
  code!: string;

  @ApiProperty({ description: 'Tên môn học', example: 'Kỹ năng sống' })
  name!: string;
}

export class StudentGroupWithSubjectsDto {
  @ApiProperty({ description: 'ID lớp (nhóm học sinh)' })
  id!: string;

  @ApiProperty({ description: 'Mã lớp', example: 1 })
  code!: number;

  @ApiProperty({ description: 'Tên lớp', example: '3A1' })
  name!: string;

  @ApiProperty({
    description: 'Môn học gắn với lớp. Rỗng: lớp không giới hạn môn',
    type: [StudentGroupSubjectItemDto],
  })
  subjects!: StudentGroupSubjectItemDto[];
}
