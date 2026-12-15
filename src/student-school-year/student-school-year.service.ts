import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { StudentSchoolYearEntity } from './student-school-year.entity';
import { CreateStudentSchoolYearDto } from './dto/create-student-school-year.dto';
import { StudentSchoolYearResponseDto } from './dto/student-school-year.dto';
import { SchoolYearService } from 'src/school-year/school-year.service';
import { StudentService } from 'src/student/student.service';
import {
  ERROR_MESSAGES,
  ENTITY_NAMES,
} from 'src/common/constant/error-messages.constant';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { SchoolYearResponseDto } from 'src/school-year/dto/school-year.dto';
import { autoMapToDto } from 'src/common/utils/auto-map.util';

@Injectable()
export class StudentSchoolYearService {
  constructor(
    @InjectRepository(StudentSchoolYearEntity)
    private readonly studentSchoolYearRepo: Repository<StudentSchoolYearEntity>,
    private readonly schoolYearService: SchoolYearService,
    private readonly studentService: StudentService,
  ) {}

  // Gán nhiều học sinh vào một niên khóa; học sinh đã được gán thì bỏ qua
  async create(
    dto: CreateStudentSchoolYearDto,
  ): Promise<StudentSchoolYearEntity[]> {
    const schoolYear = await this.schoolYearService.findOne(dto.schoolYearId);
    const students = await Promise.all(
      dto.studentIds.map((id) => this.studentService.findOne(id)),
    );

    const existing = await this.studentSchoolYearRepo.find({
      where: { schoolYearId: schoolYear.id, studentId: In(dto.studentIds) },
    });
    const existingStudentIds = new Set(existing.map((item) => item.studentId));

    const records = students
      .filter((student) => !existingStudentIds.has(student.id))
      .map((student) =>
        this.studentSchoolYearRepo.create({
          student,
          studentId: student.id,
          schoolYear,
          schoolYearId: schoolYear.id,
        }),
      );

    const saved = records.length
      ? await this.studentSchoolYearRepo.save(records)
      : [];
    return [...existing, ...saved];
  }

  async findAll(
    page = 1,
    size = 10,
    studentId?: string,
    schoolYearId?: string,
    search?: string,
  ): Promise<PaginationResponseDto<StudentSchoolYearResponseDto>> {
    const skip = (page - 1) * size;
    const qb = this.studentSchoolYearRepo
      .createQueryBuilder('ssy')
      .leftJoinAndSelect('ssy.student', 'student')
      .leftJoinAndSelect('ssy.schoolYear', 'schoolYear');

    if (studentId) {
      qb.andWhere('ssy.studentId = :studentId', { studentId });
    }

    if (schoolYearId) {
      qb.andWhere('ssy.schoolYearId = :schoolYearId', { schoolYearId });
    }

    if (search) {
      qb.andWhere(
        '(student.code ILIKE :search OR student.fullName ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    qb.orderBy('schoolYear.code', 'DESC').addOrderBy('student.code', 'ASC');
    qb.skip(skip).take(size);

    const [data, total] = await qb.getManyAndCount();
    return {
      data: data.map((item) => this.mapToResponse(item)),
      page,
      size,
      total,
    };
  }

  async findOne(id: string): Promise<StudentSchoolYearEntity> {
    const record = await this.studentSchoolYearRepo.findOne({
      where: { id },
      relations: ['student', 'schoolYear'],
    });
    if (!record) {
      throw new NotFoundException(
        ERROR_MESSAGES.NOT_FOUND_WITH_ID(ENTITY_NAMES.STUDENT_SCHOOL_YEAR, id),
      );
    }
    return record;
  }

  async remove(id: string): Promise<void> {
    const record = await this.findOne(id);
    await this.studentSchoolYearRepo.remove(record);
  }

  private mapToResponse(
    item: StudentSchoolYearEntity,
  ): StudentSchoolYearResponseDto {
    return {
      id: item.id,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      createdBy: item.createdBy as string,
      updatedBy: item.updatedBy as string,
      studentId: item.studentId,
      schoolYearId: item.schoolYearId,
      student: item.student
        ? {
            id: item.student.id,
            code: item.student.code,
            fullName: item.student.fullName,
          }
        : undefined,
      schoolYear: item.schoolYear
        ? autoMapToDto(SchoolYearResponseDto, item.schoolYear)
        : undefined,
    };
  }
}
