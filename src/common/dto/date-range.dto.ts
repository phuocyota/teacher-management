import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';
import { SelectQueryBuilder, ObjectLiteral } from 'typeorm';
import { PaginationRequestDto } from './pagination.dto';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class DateRangePaginationRequestDto extends PaginationRequestDto {
  @ApiPropertyOptional({
    example: '2026-12-01',
    description: 'Từ ngày (YYYY-MM-DD, giờ Việt Nam)',
  })
  @IsOptional()
  @Matches(DATE, { message: 'fromDate phải có dạng YYYY-MM-DD' })
  fromDate?: string;

  @ApiPropertyOptional({
    example: '2026-12-31',
    description: 'Đến hết ngày (YYYY-MM-DD, giờ Việt Nam)',
  })
  @IsOptional()
  @Matches(DATE, { message: 'toDate phải có dạng YYYY-MM-DD' })
  toDate?: string;
}

const startOfDay = (date: string) => new Date(`${date}T00:00:00+07:00`);

/** Lọc column trong khoảng [fromDate 00:00, toDate + 1 ngày 00:00) theo giờ Việt Nam. */
export function applyDateRange<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  column: string,
  { fromDate, toDate }: { fromDate?: string; toDate?: string },
): void {
  if (fromDate)
    qb.andWhere(`${column} >= :fromDate`, { fromDate: startOfDay(fromDate) });
  if (toDate) {
    const end = startOfDay(toDate);
    end.setUTCDate(end.getUTCDate() + 1);
    qb.andWhere(`${column} < :toDate`, { toDate: end });
  }
}
