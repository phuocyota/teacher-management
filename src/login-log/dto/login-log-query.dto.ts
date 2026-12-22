import { Type } from 'class-transformer';
import { IsInt } from 'class-validator';
import { DateRangePaginationRequestDto } from 'src/common/dto/date-range.dto';

export class LoginLogQueryDto extends DateRangePaginationRequestDto {
  @Type(() => Number)
  @IsInt()
  declare page?: number;

  @Type(() => Number)
  @IsInt()
  declare size?: number;
}
