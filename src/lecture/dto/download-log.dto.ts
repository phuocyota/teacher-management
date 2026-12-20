import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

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

export class GetDownloadLogQueryDto extends PaginationRequestDto {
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
}
