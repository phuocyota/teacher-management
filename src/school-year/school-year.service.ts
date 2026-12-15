import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { SchoolYearEntity } from './school-year.entity';
import {
  CreateSchoolYearDto,
  UpdateSchoolYearDto,
} from './dto/create-school-year.dto';
import {
  ERROR_MESSAGES,
  ENTITY_NAMES,
} from 'src/common/constant/error-messages.constant';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { SchoolYearResponseDto } from './dto/school-year.dto';
import { autoMapListToDto } from 'src/common/utils/auto-map.util';

@Injectable()
export class SchoolYearService {
  constructor(
    @InjectRepository(SchoolYearEntity)
    private readonly schoolYearRepo: Repository<SchoolYearEntity>,
  ) {}

  async create(dto: CreateSchoolYearDto): Promise<SchoolYearEntity> {
    await this.ensureCodeUnique(dto.code);
    this.ensureDateRange(dto.startDate, dto.endDate);

    const record = this.schoolYearRepo.create({
      code: dto.code,
      name: dto.name,
      startDate: dto.startDate ?? null,
      endDate: dto.endDate ?? null,
      isCurrent: dto.isCurrent ?? false,
    });
    return this.saveKeepingSingleCurrent(record);
  }

  async findAll(
    page = 1,
    size = 100,
    search?: string,
  ): Promise<PaginationResponseDto<SchoolYearResponseDto>> {
    const skip = (page - 1) * size;
    const qb = this.schoolYearRepo.createQueryBuilder('sy');

    if (search) {
      qb.andWhere('(sy.code ILIKE :search OR sy.name ILIKE :search)', {
        search: `%${search}%`,
      });
    }

    // Niên khóa mới nhất lên đầu
    qb.orderBy('sy.code', 'DESC');
    qb.skip(skip).take(size);

    const [data, total] = await qb.getManyAndCount();
    return {
      data: autoMapListToDto(SchoolYearResponseDto, data),
      page,
      size,
      total,
    };
  }

  async findCurrent(): Promise<SchoolYearEntity> {
    const record = await this.schoolYearRepo.findOne({
      where: { isCurrent: true },
    });
    if (!record) {
      throw new NotFoundException(
        ERROR_MESSAGES.NOT_FOUND(ENTITY_NAMES.SCHOOL_YEAR),
      );
    }
    return record;
  }

  // ID niên khóa hiện tại; null nếu chưa đặt niên khóa nào
  async findCurrentId(): Promise<string | null> {
    const record = await this.schoolYearRepo.findOne({
      where: { isCurrent: true },
    });
    return record?.id ?? null;
  }

  async findOne(id: string): Promise<SchoolYearEntity> {
    const record = await this.schoolYearRepo.findOne({ where: { id } });
    if (!record) {
      throw new NotFoundException(
        ERROR_MESSAGES.NOT_FOUND_WITH_ID(ENTITY_NAMES.SCHOOL_YEAR, id),
      );
    }
    return record;
  }

  async update(
    id: string,
    dto: UpdateSchoolYearDto,
  ): Promise<SchoolYearEntity> {
    const record = await this.findOne(id);

    if (dto.code !== undefined && dto.code !== record.code) {
      await this.ensureCodeUnique(dto.code, id);
      record.code = dto.code;
    }

    if (dto.name !== undefined) {
      record.name = dto.name;
    }

    if (dto.startDate !== undefined) {
      record.startDate = dto.startDate;
    }

    if (dto.endDate !== undefined) {
      record.endDate = dto.endDate;
    }

    if (dto.isCurrent !== undefined) {
      record.isCurrent = dto.isCurrent;
    }

    this.ensureDateRange(record.startDate, record.endDate);
    return this.saveKeepingSingleCurrent(record);
  }

  async remove(id: string): Promise<void> {
    const record = await this.findOne(id);
    await this.schoolYearRepo.remove(record);
  }

  // Lưu niên khóa; nếu được đặt là hiện tại thì bỏ cờ hiện tại của các niên khóa khác
  private async saveKeepingSingleCurrent(
    record: SchoolYearEntity,
  ): Promise<SchoolYearEntity> {
    return this.schoolYearRepo.manager.transaction(async (manager) => {
      const repo = manager.getRepository(SchoolYearEntity);
      const saved = await repo.save(record);
      if (saved.isCurrent) {
        await repo.update(
          { isCurrent: true, id: Not(saved.id) },
          { isCurrent: false },
        );
      }
      return saved;
    });
  }

  private async ensureCodeUnique(code: string, excludeId?: string) {
    const existing = await this.schoolYearRepo.findOne({ where: { code } });
    if (existing && existing.id !== excludeId) {
      throw new ConflictException(ERROR_MESSAGES.SCHOOL_YEAR_CODE_EXISTS);
    }
  }

  private ensureDateRange(startDate?: string | null, endDate?: string | null) {
    if (startDate && endDate && startDate > endDate) {
      throw new BadRequestException(ERROR_MESSAGES.SCHOOL_YEAR_INVALID_DATES);
    }
  }
}
