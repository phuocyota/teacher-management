import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { LectureHistoryEntity } from '../entity/lecture_history.entity';
import { LectureEntity } from '../entity/lecture.entity';
import { LectureHistoryAction } from '../enum/lecture-history-action.enum';
import { GetLectureHistoryQueryDto } from '../dto/lecture-history.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { applyDateRange } from 'src/common/dto/date-range.dto';

@Injectable()
export class LectureHistoryService {
  constructor(
    @InjectRepository(LectureHistoryEntity)
    private readonly historyRepository: Repository<LectureHistoryEntity>,
  ) {}

  // Ghi log trong cùng transaction với thao tác trên giáo án
  async record(
    manager: EntityManager,
    lecture: Pick<LectureEntity, 'id' | 'code' | 'title'>,
    action: LectureHistoryAction,
    userId: string,
    changes?: Record<string, unknown>,
  ): Promise<void> {
    await manager.save(LectureHistoryEntity, {
      lectureId: lecture.id,
      lectureCode: lecture.code,
      lectureTitle: lecture.title,
      action,
      changes,
      createdBy: userId,
    });
  }

  async findAll(
    query: GetLectureHistoryQueryDto,
  ): Promise<PaginationResponseDto<LectureHistoryEntity>> {
    const { page = 1, size = 10, lectureId, userId, action, search } = query;

    const qb = this.historyRepository
      .createQueryBuilder('log')
      .leftJoinAndSelect('log.user', 'user')
      .orderBy('log.createdAt', 'DESC');

    if (lectureId) {
      qb.andWhere('log.lectureId = :lectureId', { lectureId });
    }

    if (userId) {
      qb.andWhere('log.createdBy = :userId', { userId });
    }

    if (action) {
      qb.andWhere('log.action = :action', { action });
    }

    if (search) {
      qb.andWhere(
        '(log.lectureTitle ILIKE :search OR log.lectureCode ILIKE :search OR user.fullName ILIKE :search OR user.userName ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    applyDateRange(qb, 'log.createdAt', query);

    qb.skip((page - 1) * size).take(size);

    const [data, total] = await qb.getManyAndCount();

    return { data, total, page, size };
  }
}
