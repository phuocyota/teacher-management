import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaginationResponseDto } from '../common/dto/pagination.dto';
import { RequestLogQueryDto } from './dto/request-log-query.dto';
import { RequestLogEntity } from './request-log.entity';

@Injectable()
export class RequestLogService {
  constructor(
    @InjectRepository(RequestLogEntity)
    private readonly requestLogRepo: Repository<RequestLogEntity>,
  ) {}

  async create(requestId: string, userId: string | null): Promise<void> {
    await this.requestLogRepo.insert({ requestId, userId });
  }

  async findAll(
    dto: RequestLogQueryDto,
  ): Promise<PaginationResponseDto<RequestLogEntity>> {
    const { page = 1, size = 10, userId, from, to } = dto;
    const qb = this.requestLogRepo
      .createQueryBuilder('log')
      .orderBy('log.createdAt', 'DESC')
      .addOrderBy('log.requestId', 'DESC');

    if (userId) {
      qb.andWhere('log.userId = :userId', { userId });
    }

    // Quy đổi mốc lọc về múi giờ phiên PostgreSQL, cùng cách lưu created_at.
    if (from) {
      qb.andWhere(
        'log.createdAt >= CAST(CAST(:from AS timestamptz) AS timestamp)',
        {
          from,
        },
      );
    }

    if (to) {
      qb.andWhere(
        'log.createdAt <= CAST(CAST(:to AS timestamptz) AS timestamp)',
        {
          to,
        },
      );
    }

    const [data, total] = await qb
      .skip((page - 1) * size)
      .take(size)
      .getManyAndCount();

    return { data, total, page, size };
  }
}
