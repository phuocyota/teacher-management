import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Workbook } from 'exceljs';
import request from 'supertest';
import type { Server } from 'node:http';
import { UserType } from 'src/common/enum/user-type.enum';
import { ExamSetController } from 'src/exam-set/exam-set.controller';
import { ExamSetService } from 'src/exam-set/exam-set.service';
import { SchoolController } from './school.controller';
import { SchoolService } from './school.service';

const id = '2233abe3-1961-4af5-a482-542f1227d844';

describe('Danh sách học sinh của trường và xuất Excel đề thi', () => {
  let app: INestApplication<Server>;
  let userType: UserType;
  const query = jest.fn();
  const yearService = { findOne: jest.fn() };
  const schoolService = { findStudentsBySchool: jest.fn() };

  beforeAll(async () => {
    const examSetService = Object.assign(
      Object.create(ExamSetService.prototype) as object,
      { examSetRepo: { query }, schoolYearService: yearService },
    );
    const module = await Test.createTestingModule({
      controllers: [SchoolController, ExamSetController],
      providers: [
        { provide: SchoolService, useValue: schoolService },
        { provide: ExamSetService, useValue: examSetService },
      ],
    }).compile();
    app = module.createNestApplication();
    // Giả lập AuthGuard gắn user vào request
    app.useGlobalGuards({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: unknown }>().user = {
          userType,
        };
        return true;
      },
    });
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => {
    userType = UserType.ADMIN;
    jest.clearAllMocks();
    query.mockResolvedValue([]);
    schoolService.findStudentsBySchool.mockResolvedValue({});
    yearService.findOne.mockResolvedValue({ id, code: '2026-2027' });
  });

  const get = (path: string) => request(app.getHttpServer()).get(path);

  it('chỉ admin được xem học sinh và xuất đề thi', async () => {
    userType = UserType.STUDENT;
    await get(`/school/${id}/students`).expect(403);
    await get('/exam-set/export-excel').expect(403);
    expect(schoolService.findStudentsBySchool).not.toHaveBeenCalled();
    expect(query).not.toHaveBeenCalled();
  });

  it('chuẩn hóa phân trang và truyền bộ lọc học sinh', async () => {
    await get(
      `/school/${id}/students?page=2&size=9999&search=%20An%20&studentGroupId=${id}`,
    ).expect(200);
    expect(schoolService.findStudentsBySchool).toHaveBeenCalledWith(
      id,
      2,
      100,
      'An',
      id,
    );
  });

  it.each([
    ['', [null, false], 'danh-sach-de-thi.xlsx'],
    [`?schoolYearId=${id}`, [id, false], 'danh-sach-de-thi-2026-2027.xlsx'],
    [
      '?schoolYearId=none',
      [null, true],
      'danh-sach-de-thi-chua-gan-nien-khoa.xlsx',
    ],
  ])('lọc niên khóa khi xuất Excel: "%s"', async (qs, params, fileName) => {
    const res = await get(`/exam-set/export-excel${qs}`).expect(200);
    expect(query).toHaveBeenCalledWith(expect.any(String), params);
    expect(res.headers['content-disposition']).toContain(fileName);
  });

  it('báo lỗi khi niên khóa sai định dạng', () =>
    get('/exam-set/export-excel?schoolYearId=abc').expect(400));

  it('ghi đúng dữ liệu vào file Excel', async () => {
    query.mockResolvedValue([
      {
        name: 'Đề AI',
        status: 'published',
        grades: 'Khối 1',
        subjects: 'AI',
        classes: 'AI 1',
        schoolYear: null,
        bankCount: 2,
        questionCount: 40,
      },
    ]);
    const res = await get('/exam-set/export-excel')
      .buffer()
      .parse((stream, done) => {
        const chunks: Buffer[] = [];
        stream.on('data', (chunk: Buffer) => chunks.push(chunk));
        stream.on('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    const workbook = new Workbook();
    await workbook.xlsx.load(res.body as never);
    expect(workbook.worksheets[0].getRow(2).values).toEqual([
      undefined,
      1,
      'Đề AI',
      'Khối 1',
      'AI',
      'AI 1',
      'Chưa gán',
      2,
      40,
      'Đã xuất bản',
    ]);
  });
});
