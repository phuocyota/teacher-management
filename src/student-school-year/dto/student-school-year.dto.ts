import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { SchoolYearResponseDto } from 'src/school-year/dto/school-year.dto';

export class StudentSchoolYearStudentDto {
  @ApiProperty({ description: 'ID học sinh' })
  id!: string;

  @ApiProperty({ description: 'Mã học sinh', example: 'HS001' })
  code!: string;

  @ApiProperty({
    description: 'Họ tên học sinh',
    example: 'Nguyễn Văn A',
    nullable: true,
  })
  fullName!: string | null;
}

export class StudentSchoolYearResponseDto extends BaseDto {
  @ApiProperty({ description: 'ID học sinh' })
  studentId!: string;

  @ApiProperty({ description: 'ID niên khóa' })
  schoolYearId!: string;

  @ApiProperty({
    description: 'Thông tin học sinh',
    type: StudentSchoolYearStudentDto,
    required: false,
  })
  student?: StudentSchoolYearStudentDto;

  @ApiProperty({
    description: 'Thông tin niên khóa',
    type: SchoolYearResponseDto,
    required: false,
  })
  schoolYear?: SchoolYearResponseDto;
}

export class StudentSchoolYearListResponseDto extends PaginationResponseDto<StudentSchoolYearResponseDto> {
  @ApiProperty({
    description: 'Danh sách liên kết học sinh - niên khóa',
    type: [StudentSchoolYearResponseDto],
  })
  declare data: StudentSchoolYearResponseDto[];
}
