import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class SchoolYearResponseDto extends BaseDto {
  @ApiProperty({
    description: 'Mã niên khóa',
    example: '2026-2027',
  })
  code!: string;

  @ApiProperty({
    description: 'Tên niên khóa',
    example: 'Niên khóa 2026-2027',
  })
  name!: string;

  @ApiProperty({
    description: 'Ngày bắt đầu niên khóa',
    example: '2026-09-01',
    nullable: true,
    required: false,
  })
  startDate?: string | null;

  @ApiProperty({
    description: 'Ngày kết thúc niên khóa',
    example: '2027-05-31',
    nullable: true,
    required: false,
  })
  endDate?: string | null;

  @ApiProperty({
    description: 'Niên khóa hiện tại',
    example: true,
  })
  isCurrent!: boolean;
}

export class SchoolYearListResponseDto extends PaginationResponseDto<SchoolYearResponseDto> {
  @ApiProperty({
    description: 'Danh sách niên khóa',
    type: [SchoolYearResponseDto],
  })
  declare data: SchoolYearResponseDto[];
}
