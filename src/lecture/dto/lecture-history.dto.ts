import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';
import { LectureHistoryAction } from '../enum/lecture-history-action.enum';

export class GetLectureHistoryQueryDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'ID của bài giảng' })
  @IsOptional()
  @IsUUID()
  lectureId?: string;

  @ApiPropertyOptional({ description: 'ID người thao tác' })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({
    enum: LectureHistoryAction,
    description: 'Loại thao tác',
  })
  @IsOptional()
  @IsEnum(LectureHistoryAction)
  action?: LectureHistoryAction;
}
