import { ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
} from 'class-validator';
import { PaginationRequestDto } from '../../common/dto/pagination.dto';

const calendarDate =
  /^(?!0000)\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-](?:0\d|1[0-5]):?[0-5]\d)?)?$/;

export class RequestLogQueryDto extends OmitType(PaginationRequestDto, [
  'search',
] as const) {
  @Type(() => Number)
  @IsInt()
  declare page?: number;

  @Type(() => Number)
  @IsInt()
  declare size?: number;

  @ApiPropertyOptional({ format: 'uuid', description: 'ID người dùng' })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({
    description: 'Lọc từ thời điểm này, bao gồm mốc bắt đầu',
    example: '2026-12-01T00:00:00+07:00',
  })
  @IsOptional()
  @IsDateString({ strict: true, strictSeparator: true })
  @Matches(calendarDate)
  from?: string;

  @ApiPropertyOptional({
    description: 'Lọc đến thời điểm này, bao gồm mốc kết thúc',
    example: '2026-12-03T23:59:59+07:00',
  })
  @IsOptional()
  @IsDateString({ strict: true, strictSeparator: true })
  @Matches(calendarDate)
  to?: string;
}
