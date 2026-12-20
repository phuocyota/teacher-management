import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { DateRangePaginationRequestDto } from 'src/common/dto/date-range.dto';
import { LectureHistoryAction } from '../enum/lecture-history-action.enum';

export class GetLectureHistoryQueryDto extends DateRangePaginationRequestDto {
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
