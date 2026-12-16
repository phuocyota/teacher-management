import { ApiProperty } from '@nestjs/swagger';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class SchoolStudentDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ description: 'Mã học sinh' })
  code!: string;

  @ApiProperty({ nullable: true, type: String })
  fullName!: string | null;

  @ApiProperty({ description: 'Tên tài khoản đăng nhập' })
  userName!: string;

  @ApiProperty({ nullable: true, type: String })
  studentGroupId!: string | null;

  @ApiProperty({ nullable: true, type: String, description: 'Tên lớp' })
  className!: string | null;
}

export class SchoolStudentListResponseDto extends PaginationResponseDto<SchoolStudentDto> {
  @ApiProperty({ type: [SchoolStudentDto] })
  declare data: SchoolStudentDto[];
}
