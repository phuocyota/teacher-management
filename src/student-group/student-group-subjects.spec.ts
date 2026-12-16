import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { Server } from 'node:http';
import { UserType } from 'src/common/enum/user-type.enum';
import { StudentGroupController } from './student-group.controller';
import { StudentGroupService } from './student-group.service';

const groupId = '3344abe3-1961-4af5-a482-542f1227d855';
const schoolId = '2233abe3-1961-4af5-a482-542f1227d844';
const subjectId = 'a6fd0f8e-b2bf-4fe8-8be1-1062f27822da';

describe('Student group subjects API', () => {
  let app: INestApplication<Server>;
  let userType: UserType;
  const service = {
    findOne: jest.fn(),
    findWithSubjects: jest.fn().mockResolvedValue([]),
    updateSubjects: jest.fn().mockResolvedValue({}),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [StudentGroupController],
      providers: [{ provide: StudentGroupService, useValue: service }],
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
  });

  const put = (body: object) =>
    request(app.getHttpServer())
      .put(`/student-group/${groupId}/subjects`)
      .send(body);

  it('lấy lớp kèm môn theo trường, không nhầm sang route :id', async () => {
    await request(app.getHttpServer())
      .get('/student-group/subjects')
      .query({ schoolId })
      .expect(200);
    expect(service.findWithSubjects).toHaveBeenCalledWith(schoolId);
    expect(service.findOne).not.toHaveBeenCalled();
  });

  it.each([[[subjectId]], [[]]])('lưu danh sách môn %j', async (subjectIds) => {
    await put({ subjectIds }).expect(200);
    expect(service.updateSubjects).toHaveBeenCalledWith(groupId, subjectIds);
  });

  it.each([{}, { subjectIds: null }, { subjectIds: ['abc'] }])(
    'từ chối dữ liệu sai %j',
    async (body) => {
      await put(body).expect(400);
      expect(service.updateSubjects).not.toHaveBeenCalled();
    },
  );

  it.each([UserType.STUDENT, UserType.TEACHER])(
    'chặn %s xem và sửa môn của lớp',
    async (role) => {
      userType = role;
      await put({ subjectIds: [] }).expect(403);
      await request(app.getHttpServer())
        .get('/student-group/subjects')
        .query({ schoolId })
        .expect(403);
      expect(service.updateSubjects).not.toHaveBeenCalled();
      expect(service.findWithSubjects).not.toHaveBeenCalled();
    },
  );
});
