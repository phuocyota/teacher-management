import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SubjectEntity } from './subject.entity';
import { CreateSubjectDto, UpdateSubjectDto } from './dto/create-subject.dto';
import {
  ERROR_MESSAGES,
  ENTITY_NAMES,
} from 'src/common/constant/error-messages.constant';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { SubjectResponseDto } from './dto/subject.dto';
import { autoMapListToDto } from 'src/common/utils/auto-map.util';
import { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { UserType } from 'src/common/enum/user-type.enum';

@Injectable()
export class SubjectService {
  constructor(
    @InjectRepository(SubjectEntity)
    private readonly subjectRepo: Repository<SubjectEntity>,
  ) {}

  async create(dto: CreateSubjectDto): Promise<SubjectEntity> {
    const record = this.subjectRepo.create({
      code: dto.code,
      name: dto.name,
    });
    return this.subjectRepo.save(record);
  }

  async findAll(
    page = 1,
    size = 10,
    search?: string,
  ): Promise<PaginationResponseDto<SubjectResponseDto>> {
    const skip = (page - 1) * size;

    const qb = this.subjectRepo.createQueryBuilder('s');

    if (search) {
      qb.andWhere('s.name ILIKE :search OR s.code ILIKE :search', {
        search: `%${search}%`,
      });
    }

    qb.orderBy('s.code', 'ASC');
    qb.skip(skip).take(size);

    const [data, total] = await qb.getManyAndCount();

    return {
      data: autoMapListToDto(SubjectResponseDto, data),
      page,
      size,
      total,
    };
  }

  async findOne(id: string): Promise<SubjectEntity> {
    const record = await this.subjectRepo.findOne({ where: { id } });
    if (!record) {
      throw new NotFoundException(
        ERROR_MESSAGES.NOT_FOUND_WITH_ID(ENTITY_NAMES.SUBJECT ?? 'Mon hoc', id),
      );
    }
    return record;
  }

  async update(id: string, dto: UpdateSubjectDto): Promise<SubjectEntity> {
    const record = await this.findOne(id);

    if (dto.code !== undefined) {
      record.code = dto.code;
    }

    if (dto.name !== undefined) {
      record.name = dto.name;
    }

    return this.subjectRepo.save(record);
  }

  async remove(id: string): Promise<void> {
    const record = await this.findOne(id);
    await this.subjectRepo.remove(record);
  }

  // Môn mà lớp của học sinh được học; null = không giới hạn
  // (không phải học sinh, hoặc lớp chưa được gán môn nào)
  async getAllowedSubjectIds(
    user?: JwtPayload | null,
  ): Promise<string[] | null> {
    if (user?.userType !== UserType.STUDENT) {
      return null;
    }

    const rows: Array<{ subjectId: string }> = await this.subjectRepo.query(
      `
      SELECT sgs.subject_id AS "subjectId"
      FROM student st
      INNER JOIN student_group_subject sgs
        ON sgs.student_group_id = st.student_group_id
      WHERE st.id = $1
      `,
      [user.userId],
    );
    return rows.length > 0 ? rows.map((row) => row.subjectId) : null;
  }

  // Chặn làm bài khi lớp không học đủ các môn của bộ đề
  async ensureCanTakeExam(
    user: JwtPayload,
    questionBankId: string,
    examSetId?: string | null,
  ): Promise<void> {
    const allowedSubjectIds = await this.getAllowedSubjectIds(user);
    if (!allowedSubjectIds) {
      return;
    }

    // Không gửi examSetId thì xét mọi bộ đề chứa đề này;
    // đề không thuộc bộ nào thì xét môn của chính đề
    const rows: Array<{ subjectIds: string[] }> = await this.subjectRepo.query(
      `
      WITH target AS (
        SELECT es.id, es.class_id
        FROM exam_set es
        INNER JOIN exam_set_question_bank esqb ON esqb.exam_set_id = es.id
        WHERE esqb.question_bank_id = $1
          AND ($2::uuid IS NULL OR es.id = $2::uuid)
      )
      SELECT ARRAY(
        SELECT c.subject_id::text FROM class c
        WHERE c.subject_id IS NOT NULL AND (
          c.id = target.class_id OR EXISTS (
            SELECT 1 FROM exam_set_class esc
            WHERE esc.class_id = c.id AND esc.exam_set_id = target.id
          )
        )
      ) AS "subjectIds"
      FROM target
      UNION ALL
      SELECT ARRAY(
        SELECT c.subject_id::text FROM class c
        WHERE c.id = qb."classId" AND c.subject_id IS NOT NULL
      )
      FROM question_bank qb
      WHERE qb.id = $1 AND NOT EXISTS (SELECT 1 FROM target)
      `,
      [questionBankId, examSetId ?? null],
    );

    const canTake = rows.some((row) =>
      row.subjectIds.every((id) => allowedSubjectIds.includes(id)),
    );
    if (!canTake) {
      throw new ForbiddenException(ERROR_MESSAGES.SUBJECT_NOT_OPEN_FOR_GROUP);
    }
  }
}
