import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { Workbook } from 'exceljs';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ExamSetEntity } from './exam-set.entity';
import { CreateExamSetDto, UpdateExamSetDto } from './dto/create-exam-set.dto';
import {
  ERROR_MESSAGES,
  ENTITY_NAMES,
} from 'src/common/constant/error-messages.constant';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import {
  ExamSetClassOptionDto,
  ExamSetDetailClassDto,
  ExamSetDetailResponseDto,
  ExamSetOptionDto,
  ExamSetOptionsResponseDto,
  ExamSetResponseDto,
} from './dto/exam-set.dto';
import { ExamSetStatus } from './enum/exam-set-status.enum';
import { ClassService } from 'src/class/class.service';
import { SubjectService } from 'src/subject/subject.service';
import { SchoolYearService } from 'src/school-year/school-year.service';
import { ExamSetQuestionBankEntity } from 'src/exam-set-question-bank/exam-set-question-bank.entity';
import { QuestionBankQuestionEntity } from 'src/question-bank-question/question-bank-question.entity';
import { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { ExamSetClassEntity } from 'src/exam-set-class/exam-set-class.entity';
import { ClassEntity } from 'src/class/class.entity';
import { QuestionBankSectionEntity } from 'src/question-bank-section/question-bank-section.entity';

interface ExamSetExportRow {
  name: string;
  grades: string | null;
  subjects: string | null;
  classes: string | null;
  schoolYear: string | null;
  status: ExamSetStatus;
  bankCount: number;
  questionCount: number;
}

@Injectable()
export class ExamSetService {
  constructor(
    @InjectRepository(ExamSetEntity)
    private readonly examSetRepo: Repository<ExamSetEntity>,
    @InjectRepository(ExamSetQuestionBankEntity)
    private readonly examSetQuestionBankRepo: Repository<ExamSetQuestionBankEntity>,
    @InjectRepository(ExamSetClassEntity)
    private readonly examSetClassRepo: Repository<ExamSetClassEntity>,
    private readonly classService: ClassService,
    private readonly schoolYearService: SchoolYearService,
    private readonly subjectService: SubjectService,
  ) {}

  async create(dto: CreateExamSetDto): Promise<ExamSetResponseDto> {
    const classIds = await this.resolveValidatedClassIds(dto);
    if (dto.schoolYearId) {
      await this.schoolYearService.findOne(dto.schoolYearId);
    }
    const record = this.examSetRepo.create({
      name: dto.name,
      description: dto.description,
      image: dto.image,
      status: dto.status ?? ExamSetStatus.DRAFT,
      classId: classIds[0],
      schoolYearId: dto.schoolYearId ?? null,
    });

    const savedRecord = await this.examSetRepo.save(record);
    await this.replaceExamSetClasses(savedRecord.id, classIds);

    return this.mapExamSetToResponse(savedRecord, classIds);
  }

  async findAll(
    page = 1,
    size = 10,
    classId?: string,
    gradeId?: string,
    subjectId?: string,
    status?: ExamSetStatus,
    search?: string,
    schoolYearId?: string,
    user?: JwtPayload,
  ): Promise<PaginationResponseDto<ExamSetResponseDto>> {
    const skip = (page - 1) * size;

    const qb = this.examSetRepo
      .createQueryBuilder('es')
      .leftJoin(ExamSetClassEntity, 'esc', 'esc.examSetId = es.id')
      .leftJoin(ClassEntity, 'linkedClass', 'linkedClass.id = esc.classId')
      .leftJoin('es.class', 'legacyClass')
      .distinct(true);

    if (classId) {
      qb.andWhere('(esc.classId = :classId OR es.classId = :classId)', {
        classId,
      });
    }

    if (gradeId) {
      qb.andWhere(
        '(linkedClass.gradeId = :gradeId OR legacyClass.gradeId = :gradeId)',
        { gradeId },
      );
    }

    if (subjectId) {
      qb.andWhere(
        '(linkedClass.subjectId = :subjectId OR legacyClass.subjectId = :subjectId)',
        { subjectId },
      );
    }

    if (schoolYearId) {
      qb.andWhere('es.schoolYearId = :schoolYearId', { schoolYearId });
    }

    // Học sinh chỉ thấy bộ đề khi lớp học đủ các môn trong bộ đề
    const allowedSubjectIds =
      await this.subjectService.getAllowedSubjectIds(user);
    if (allowedSubjectIds) {
      qb.andWhere(
        `NOT EXISTS (
          SELECT 1 FROM class rc
          WHERE rc.subject_id NOT IN (:...allowedSubjectIds) AND (
            rc.id = es.class_id OR EXISTS (
              SELECT 1 FROM exam_set_class resc
              WHERE resc.class_id = rc.id AND resc.exam_set_id = es.id
            )
          )
        )`,
        { allowedSubjectIds },
      );
    }

    if (status) {
      qb.andWhere('es.status = :status', { status });
    }

    if (search) {
      qb.andWhere('(es.name ILIKE :search OR es.description ILIKE :search)', {
        search: `%${search}%`,
      });
    }

    qb.orderBy('es.createdAt', 'DESC');
    qb.skip(skip).take(size);

    const [data, total] = await qb.getManyAndCount();
    const classIdsMap = await this.getClassIdsByExamSetIds(data);

    return {
      data: data.map((item) =>
        this.mapExamSetToResponse(item, classIdsMap.get(item.id) ?? []),
      ),
      page,
      size,
      total,
    };
  }

  async getOptions(user?: JwtPayload): Promise<ExamSetOptionsResponseDto> {
    const classes = await this.classService.findAll(user);
    const classOptions: ExamSetClassOptionDto[] = classes.map((item) => ({
      value: item.id,
      label: item.name,
      code: item.code,
      name: item.name,
    }));

    const classIds = classOptions.map((item) => item.value);
    if (classIds.length === 0) {
      return {
        classes: classOptions,
        examSets: [],
      };
    }

    const examSets = await this.examSetRepo
      .createQueryBuilder('es')
      .leftJoin(ExamSetClassEntity, 'esc', 'esc.examSetId = es.id')
      .where('esc.classId IN (:...classIds) OR es.classId IN (:...classIds)', {
        classIds,
      })
      .orderBy('es.name', 'ASC')
      .distinct(true)
      .getMany();

    const classIdsMap = await this.getClassIdsByExamSetIds(examSets);
    const examSetOptions: ExamSetOptionDto[] = examSets.map((item) => {
      const examSetClassIds = classIdsMap.get(item.id) ?? [];
      return {
        value: item.id,
        label: item.name,
        name: item.name,
        classId: examSetClassIds[0],
        classIds: examSetClassIds,
        status: item.status,
      };
    });

    return {
      classes: classOptions,
      examSets: examSetOptions,
    };
  }

  async exportExcel(
    schoolYearId?: string,
  ): Promise<{ fileName: string; buffer: Buffer }> {
    const withoutYear = schoolYearId === 'none';
    if (schoolYearId && !withoutYear && !isUUID(schoolYearId)) {
      throw new BadRequestException('schoolYearId không hợp lệ');
    }
    const schoolYear =
      schoolYearId && !withoutYear
        ? await this.schoolYearService.findOne(schoolYearId)
        : null;

    const rows = await this.examSetRepo.query<ExamSetExportRow[]>(
      `
        SELECT es.name, es.status, sy.name AS "schoolYear",
          links.grades, links.subjects, links.classes,
          COALESCE(banks.bank_count, 0)::int AS "bankCount",
          COALESCE(banks.question_count, 0)::int AS "questionCount"
        FROM exam_set es
        LEFT JOIN school_year sy ON sy.id = es.school_year_id
        LEFT JOIN LATERAL (
          SELECT string_agg(DISTINCT g.name, ', ') AS grades,
            string_agg(DISTINCT s.name, ', ') AS subjects,
            string_agg(DISTINCT c.name, ', ') AS classes
          FROM class c
          LEFT JOIN grade g ON g.id = c.grade_id
          LEFT JOIN subject s ON s.id = c.subject_id
          WHERE c.id = es.class_id OR EXISTS (
            SELECT 1 FROM exam_set_class esc
            WHERE esc.class_id = c.id AND esc.exam_set_id = es.id
          )
        ) links ON TRUE
        LEFT JOIN LATERAL (
          SELECT COUNT(*) AS bank_count,
            SUM(COALESCE(qb.total_questions, (
              SELECT COUNT(*) FROM question_bank_question qbq
              WHERE qbq.question_bank_id = qb.id
            ))) AS question_count
          FROM exam_set_question_bank link
          JOIN question_bank qb ON qb.id = link.question_bank_id
          WHERE link.exam_set_id = es.id
        ) banks ON TRUE
        WHERE ($1::uuid IS NULL OR es.school_year_id = $1::uuid)
          AND (NOT $2::boolean OR es.school_year_id IS NULL)
        ORDER BY links.grades, links.subjects, es.name
      `,
      [schoolYear?.id ?? null, withoutYear],
    );

    const workbook = new Workbook();
    const worksheet = workbook.addWorksheet('Đề thi');
    worksheet.columns = [
      { header: 'STT', key: 'index', width: 8 },
      { header: 'Tên bộ đề', key: 'name', width: 48 },
      { header: 'Khối', key: 'grades', width: 18 },
      { header: 'Môn', key: 'subjects', width: 24 },
      { header: 'Lớp học', key: 'classes', width: 32 },
      { header: 'Niên khóa', key: 'schoolYear', width: 24 },
      { header: 'Số đề', key: 'bankCount', width: 10 },
      { header: 'Số câu', key: 'questionCount', width: 10 },
      { header: 'Trạng thái', key: 'status', width: 16 },
    ];
    worksheet.getRow(1).font = { bold: true };
    worksheet.views = [{ state: 'frozen', ySplit: 1 }];
    rows.forEach((row, index) =>
      worksheet.addRow({
        ...row,
        index: index + 1,
        schoolYear: row.schoolYear ?? 'Chưa gán',
        status: row.status === ExamSetStatus.PUBLISHED ? 'Đã xuất bản' : 'Nháp',
      }),
    );

    const suffix = schoolYear
      ? `-${schoolYear.code.replace(/[^\w-]+/g, '-')}`
      : withoutYear
        ? '-chua-gan-nien-khoa'
        : '';
    return {
      fileName: `danh-sach-de-thi${suffix}.xlsx`,
      buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
    };
  }

  async findOne(id: string): Promise<ExamSetDetailResponseDto> {
    const record = await this.findOneEntity(id);
    const classLinks = await this.getClassLinks(id, record.classId);
    const classIds = classLinks.map((item) => item.id);

    const { entities: links, raw } = await this.examSetQuestionBankRepo
      .createQueryBuilder('link')
      .innerJoinAndSelect('link.questionBank', 'bank')
      .addSelect(
        (query) =>
          query
            .select('COUNT(*)')
            .from(QuestionBankQuestionEntity, 'questionLink')
            .where('questionLink.questionBankId = bank.id'),
        'questionCount',
      )
      .addSelect(
        (query) =>
          query
            .select('COUNT(*)')
            .from(QuestionBankSectionEntity, 'section')
            .where('section.questionBankId = bank.id'),
        'sectionCount',
      )
      .where('link.examSetId = :id', { id })
      .orderBy('link.order', 'ASC')
      .getRawAndEntities<{
        link_id: string;
        questionCount: string;
        sectionCount: string;
      }>();
    // Không alias lại link.id: TypeORM cần cột "link_id" để dựng entity, nếu đổi alias
    // thì mọi dòng bị gộp thành một và bộ đề chỉ còn trả về đề đầu tiên.
    const countsByLinkId = new Map(raw.map((row) => [row.link_id, row]));

    const questionBanks = links
      .filter((item) => Boolean(item.questionBank))
      .map((item) => {
        const qb = item.questionBank;
        return {
          id: qb.id,
          title: qb.name,
          durationSeconds:
            qb.timeLimit !== null && qb.timeLimit !== undefined
              ? qb.timeLimit * 60
              : null,
          totalQuestions:
            qb.totalQuestions ??
            Number(countsByLinkId.get(item.id)?.questionCount ?? 0),
          sectionCount: Number(countsByLinkId.get(item.id)?.sectionCount ?? 0),
          maxAttempts: qb.maxAttempts ?? null,
          totalPoints: qb.totalMarks ?? null,
          difficulty: null,
          status: null,
          createdAt: qb.createdAt,
        };
      });

    return {
      id: record.id,
      name: record.name,
      description: record.description,
      image: record.image,
      classId: classIds[0],
      classIds,
      schoolYearId: record.schoolYearId ?? null,
      status: record.status,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      createdBy: record.createdBy ?? '',
      updatedBy: record.updatedBy ?? '',
      subjectId: this.getSharedValue(classLinks, 'subjectId'),
      gradeId: this.getSharedValue(classLinks, 'gradeId'),
      classes: classLinks.map((item) => ({
        id: item.id,
        code: item.code,
        name: item.name,
      })),
      questionBanks,
      stats: {
        questionBankCount: questionBanks.length,
      },
    };
  }

  private async findOneEntity(id: string): Promise<ExamSetEntity> {
    const record = await this.examSetRepo.findOne({
      where: { id },
      relations: ['class'],
    });

    if (!record) {
      throw new NotFoundException(
        ERROR_MESSAGES.NOT_FOUND_WITH_ID(
          ENTITY_NAMES.EXAM_SET ?? 'Bo de thi',
          id,
        ),
      );
    }

    return record;
  }

  async update(id: string, dto: UpdateExamSetDto): Promise<ExamSetResponseDto> {
    const record = await this.findOneEntity(id);
    const currentClassIds = await this.getClassIdsByExamSetIds([record]);

    if (dto.name !== undefined) {
      record.name = dto.name;
    }

    if (dto.description !== undefined) {
      record.description = dto.description;
    }

    if (dto.image !== undefined) {
      record.image = dto.image;
    }

    if (dto.status !== undefined) {
      record.status = dto.status;
    }

    if (dto.schoolYearId !== undefined) {
      if (dto.schoolYearId) {
        await this.schoolYearService.findOne(dto.schoolYearId);
      }
      record.schoolYearId = dto.schoolYearId;
    }

    let classIds = currentClassIds.get(record.id) ?? [];
    if (dto.classIds !== undefined || dto.classId !== undefined) {
      classIds = await this.resolveValidatedClassIds(dto);
      record.classId = classIds[0];
    }

    const savedRecord = await this.examSetRepo.save(record);

    if (dto.classIds !== undefined || dto.classId !== undefined) {
      await this.replaceExamSetClasses(savedRecord.id, classIds);
    }

    return this.mapExamSetToResponse(savedRecord, classIds);
  }

  async remove(id: string): Promise<void> {
    const record = await this.findOneEntity(id);
    await this.examSetRepo.remove(record);
  }

  private async resolveValidatedClassIds(
    dto: Pick<CreateExamSetDto, 'classId' | 'classIds'>,
  ): Promise<string[]> {
    const normalizedClassIds = Array.from(
      new Set([...(dto.classIds ?? []), ...(dto.classId ? [dto.classId] : [])]),
    );

    await Promise.all(
      normalizedClassIds.map((classId) => this.classService.findOne(classId)),
    );

    return normalizedClassIds;
  }

  private async replaceExamSetClasses(
    examSetId: string,
    classIds: string[],
  ): Promise<void> {
    await this.examSetClassRepo.delete({ examSetId });

    if (classIds.length === 0) {
      return;
    }

    const entities = classIds.map((classId) =>
      this.examSetClassRepo.create({
        examSetId,
        classId,
      }),
    );

    await this.examSetClassRepo.save(entities);
  }

  private async getClassIdsByExamSetIds(
    examSets: ExamSetEntity[],
  ): Promise<Map<string, string[]>> {
    const examSetIds = examSets.map((item) => item.id);
    const classIdMap = new Map<string, string[]>();

    if (examSetIds.length === 0) {
      return classIdMap;
    }

    const links = await this.examSetClassRepo.find({
      where: { examSetId: In(examSetIds) },
      order: { createdAt: 'ASC' },
    });

    for (const examSet of examSets) {
      classIdMap.set(examSet.id, examSet.classId ? [examSet.classId] : []);
    }

    for (const link of links) {
      const current = classIdMap.get(link.examSetId) ?? [];
      if (!current.includes(link.classId)) {
        current.push(link.classId);
      }
      classIdMap.set(link.examSetId, current);
    }

    return classIdMap;
  }

  private async getClassLinks(
    examSetId: string,
    legacyClassId?: string,
  ): Promise<ClassEntity[]> {
    const links = await this.examSetClassRepo.find({
      where: { examSetId },
      relations: ['class'],
      order: { createdAt: 'ASC' },
    });

    const classMap = new Map<string, ClassEntity>();
    for (const link of links) {
      if (link.class) {
        classMap.set(link.class.id, link.class);
      }
    }

    if (classMap.size === 0 && legacyClassId) {
      const legacyClass = await this.classService.findOne(legacyClassId);
      classMap.set(legacyClass.id, legacyClass as ClassEntity);
    }

    return [...classMap.values()];
  }

  private getSharedValue(
    classes: ClassEntity[],
    key: 'gradeId' | 'subjectId',
  ): string | null {
    const values = Array.from(
      new Set(
        classes
          .map((item) => item[key] ?? null)
          .filter((value): value is string => Boolean(value)),
      ),
    );

    return values.length === 1 ? values[0] : null;
  }

  private mapExamSetToResponse(
    examSet: ExamSetEntity,
    classIds: string[],
  ): ExamSetResponseDto {
    return {
      id: examSet.id,
      name: examSet.name,
      description: examSet.description,
      image: examSet.image,
      classId: classIds[0],
      classIds,
      schoolYearId: examSet.schoolYearId ?? null,
      status: examSet.status,
      createdAt: examSet.createdAt,
      updatedAt: examSet.updatedAt,
      createdBy: examSet.createdBy ?? '',
      updatedBy: examSet.updatedBy ?? '',
    };
  }
}
