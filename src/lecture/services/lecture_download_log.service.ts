import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { LectureDownloadLogEntity } from '../entity/lecture_download_log.entity';
import { LectureResourceEntity } from '../entity/lecture_resource.entity';
import {
  CreateDownloadLogDto,
  GetDownloadLogQueryDto,
} from '../dto/download-log.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { applyDateRange } from 'src/common/dto/date-range.dto';
import { ERROR_MESSAGES } from 'src/common/constant/error-messages.constant';
import { isAdminUserType, UserType } from 'src/common/enum/user-type.enum';
import { JwtPayload } from 'src/common/interface/jwt-payload.interface';

@Injectable()
export class LectureDownloadLogService {
  constructor(
    @InjectRepository(LectureDownloadLogEntity)
    private readonly downloadLogRepository: Repository<LectureDownloadLogEntity>,
    @InjectRepository(LectureResourceEntity)
    private readonly resourceRepository: Repository<LectureResourceEntity>,
  ) {}

  /**
   * Ghi log khi nginx phục vụ file /uploads/*.zip (nginx mirror gọi sang, kèm token người tải).
   * Bỏ qua request tải tiếp (Range không bắt đầu từ 0), file không thuộc bài giảng nào,
   * và lượt tải trùng trong 10 phút (app tải lại, nginx fallback sang thư mục backup).
   */
  async trackServedFile(
    originalUri: string | undefined,
    method: string | undefined,
    range: string | undefined,
    userId: string,
  ): Promise<boolean> {
    if (!originalUri || (method && method.toUpperCase() !== 'GET')) {
      return false;
    }
    if (range && !/^bytes=0-/i.test(range.trim())) return false;

    let path: string;
    try {
      path = decodeURIComponent(originalUri.split(/[?#]/)[0]).replace(
        /^\/+/,
        '',
      );
    } catch {
      return false;
    }
    if (!path.startsWith('uploads/')) return false;

    const resource = await this.resourceRepository
      .createQueryBuilder('resource')
      .innerJoinAndSelect('resource.lecture', 'lecture')
      .where('resource.url = :path', { path })
      .getOne();
    if (!resource?.lecture) return false;

    const duplicated = await this.downloadLogRepository.exists({
      where: {
        lectureId: resource.lecture.id,
        path,
        createdBy: userId,
        createdAt: MoreThan(new Date(Date.now() - 10 * 60 * 1000)),
      },
    });
    if (duplicated) return false;

    await this.create(
      { lectureId: resource.lecture.id, path, type: resource.type },
      userId,
    );
    return true;
  }

  async create(dto: CreateDownloadLogDto, userId: string): Promise<void> {
    const log = new LectureDownloadLogEntity();
    log.lectureId = dto.lectureId;
    log.path = dto.path;
    log.type = dto.type;
    log.createdBy = userId;

    await this.downloadLogRepository.save(log);
  }

  async findAll(
    query: GetDownloadLogQueryDto,
    user: JwtPayload,
  ): Promise<PaginationResponseDto<LectureDownloadLogEntity>> {
    const { page = 1, size = 10, lectureId, userId, groupId, search } = query;

    const qb = this.downloadLogRepository
      .createQueryBuilder('log')
      .leftJoinAndSelect('log.lecture', 'lecture')
      .leftJoinAndSelect('log.user', 'user')
      .orderBy('log.createdAt', 'DESC');

    if (lectureId) {
      qb.andWhere('log.lectureId = :lectureId', { lectureId });
    }

    // Admin xem được log của mọi người (có thể lọc theo userId); người khác chỉ xem log của mình
    if (!isAdminUserType(user.userType)) {
      qb.andWhere('log.createdBy = :ownerId', { ownerId: user.userId });
    } else {
      if (userId) {
        qb.andWhere('log.createdBy = :userId', { userId });
      }
      if (groupId) {
        qb.andWhere(
          'EXISTS (SELECT 1 FROM user_group ug WHERE ug.user_id = log.created_by AND ug.group_id = :groupId)',
          { groupId },
        );
      }
    }

    if (search) {
      qb.andWhere(
        '(lecture.title ILIKE :search OR lecture.code ILIKE :search OR user.fullName ILIKE :search OR user.userName ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    applyDateRange(qb, 'log.createdAt', query);

    qb.skip((page - 1) * size).take(size);

    const [data, total] = await qb.getManyAndCount();

    return {
      data,
      total,
      page,
      size,
    };
  }

  async delete(id: string, userId: string, userType: UserType): Promise<void> {
    const log = await this.downloadLogRepository.findOne({
      where: { id },
    });

    if (!log) {
      throw new NotFoundException(
        ERROR_MESSAGES.NOT_FOUND_WITH_ID('Lịch sử tải xuống', id),
      );
    }

    // Chỉ cho phép chủ sở hữu hoặc admin xóa
    if (!isAdminUserType(userType) && log.createdBy !== userId) {
      throw new ForbiddenException(
        'Bạn không có quyền xóa lịch sử tải xuống này',
      );
    }

    await this.downloadLogRepository.delete(id);
  }
}
