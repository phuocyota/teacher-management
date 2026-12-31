import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsUUID } from 'class-validator';
import { DateRangePaginationRequestDto } from 'src/common/dto/date-range.dto';
import { UserType } from 'src/common/enum/user-type.enum';

export class LoginLogQueryDto extends DateRangePaginationRequestDto {
  @Type(() => Number)
  @IsInt()
  declare page?: number;

  @Type(() => Number)
  @IsInt()
  declare size?: number;

  @ApiPropertyOptional({ description: 'Loại tài khoản', enum: UserType })
  @IsOptional()
  @IsEnum(UserType)
  userType?: UserType;

  @ApiPropertyOptional({
    description: 'ID nhóm: chỉ lấy lượt đăng nhập của người dùng thuộc nhóm',
  })
  @IsOptional()
  @IsUUID()
  groupId?: string;
}
