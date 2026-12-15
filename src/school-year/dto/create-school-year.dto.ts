import {
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateSchoolYearDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  @ApiProperty({
    description: 'Mã niên khóa',
    example: '2026-2027',
  })
  code!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @ApiProperty({
    description: 'Tên niên khóa',
    example: 'Niên khóa 2026-2027',
  })
  name!: string;

  @IsDateString()
  @IsOptional()
  @ApiProperty({
    description: 'Ngày bắt đầu niên khóa (YYYY-MM-DD)',
    example: '2026-09-01',
    required: false,
  })
  startDate?: string;

  @IsDateString()
  @IsOptional()
  @ApiProperty({
    description: 'Ngày kết thúc niên khóa (YYYY-MM-DD)',
    example: '2027-05-31',
    required: false,
  })
  endDate?: string;

  @IsBoolean()
  @IsOptional()
  @ApiProperty({
    description: 'Đặt làm niên khóa hiện tại',
    example: true,
    required: false,
  })
  isCurrent?: boolean;
}

export class UpdateSchoolYearDto extends PartialType(CreateSchoolYearDto) {}
