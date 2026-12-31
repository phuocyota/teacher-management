import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { applyDateRange } from 'src/common/dto/date-range.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { Repository } from 'typeorm';
import { LoginLogQueryDto } from './dto/login-log-query.dto';
import { LoginLogEntity } from './login-log.entity';

@Injectable()
export class LoginLogService {
  private readonly logger = new Logger(LoginLogService.name);

  constructor(
    @InjectRepository(LoginLogEntity)
    private readonly loginLogRepo: Repository<LoginLogEntity>,
  ) {}

  /** Lỗi ghi log không được làm hỏng luồng đăng nhập. */
  async create(userId: string, ip?: string): Promise<void> {
    try {
      await this.loginLogRepo.insert({ userId, ip: ip ?? null });
    } catch (error) {
      this.logger.warn(
        `Không thể lưu lịch sử đăng nhập của user ${userId}: ${error}`,
      );
    }
  }

  async findAll(
    dto: LoginLogQueryDto,
  ): Promise<PaginationResponseDto<LoginLogEntity>> {
    const { page = 1, size = 10, search, userType, groupId } = dto;
    // Chỉ lấy các trường cần hiển thị, không trả toàn bộ thông tin cá nhân.
    const qb = this.loginLogRepo
      .createQueryBuilder('log')
      .leftJoin('log.user', 'user')
      .select([
        'log.id',
        'log.userId',
        'log.ip',
        'log.createdAt',
        'user.id',
        'user.userName',
        'user.fullName',
        'user.userType',
      ])
      .orderBy('log.createdAt', 'DESC')
      .addOrderBy('log.id', 'DESC');

    if (search) {
      qb.andWhere(
        '(user.userName ILIKE :search OR user.fullName ILIKE :search OR log.ip ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    if (userType) {
      qb.andWhere('user.userType = :userType', { userType });
    }

    if (groupId) {
      qb.andWhere(
        'EXISTS (SELECT 1 FROM user_group ug WHERE ug.user_id = log.user_id AND ug.group_id = :groupId)',
        { groupId },
      );
    }

    applyDateRange(qb, 'log.createdAt', dto);

    const [data, total] = await qb
      .skip((page - 1) * size)
      .take(size)
      .getManyAndCount();

    return { data, total, page, size };
  }
}
