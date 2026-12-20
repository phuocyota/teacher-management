import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { DateRangePaginationRequestDto } from 'src/common/dto/date-range.dto';

export class CreateDownloadLogDto {
  @ApiProperty({
    description: 'ID của bài giảng',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID()
  lectureId: string;

  @ApiProperty({
    description: 'Đường dẫn file đã tải',
    example: '/uploads/lecture/file.pdf',
  })
  @IsString()
  @IsNotEmpty()
  path: string;

  @ApiProperty({
    description: 'Loại file',
    example: 'pdf',
  })
  @IsString()
  @IsNotEmpty()
  type: string;
}

export class GetDownloadLogQueryDto extends DateRangePaginationRequestDto {
  @ApiProperty({
    description: 'ID của bài giảng',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  lectureId?: string;

  @ApiProperty({
    description: 'ID người tải (chỉ admin dùng để lọc)',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiProperty({
    description: 'ID nhóm: chỉ lấy log của người dùng thuộc nhóm (chỉ admin)',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  groupId?: string;
}
