import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import type { Server } from 'node:http';
import { UserType } from 'src/common/enum/user-type.enum';
import { SchoolService } from 'src/school/school.service';
import { GroupMemberRole } from 'src/user-group/enum/group-member-role.enum';
import { UserEntity } from 'src/user/user.entity';
import { StudentGroupController } from './student-group.controller';
import { StudentGroupEntity } from './student-group.entity';
import { StudentGroupMemberEntity } from './student-group-member.entity';
import { StudentGroupService } from './student-group.service';

const groupId = '3344abe3-1961-4af5-a482-542f1227d855';
const schoolId = '2233abe3-1961-4af5-a482-542f1227d844';
const userId = 'a6fd0f8e-b2bf-4fe8-8be1-1062f27822da';

describe('Homeroom teachers API', () => {
  let app: INestApplication<Server>;
  let userType: UserType;
  const manager = {
    existsBy: jest.fn(),
    upsert: jest.fn(),
    delete: jest.fn(),
  };
  const qb = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
  };
  const repo = {
    manager,
    findOne: jest.fn(),
    createQueryBuilder: jest.fn(() => qb),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [StudentGroupController],
      providers: [
        StudentGroupService,
        { provide: getRepositoryToken(StudentGroupEntity), useValue: repo },
        { provide: SchoolService, useValue: { findOne: jest.fn() } },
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
    repo.findOne.mockResolvedValue({ id: groupId });
    manager.existsBy.mockResolvedValue(true);
  });

  const path = `/student-group/${groupId}/homeroom-teachers`;
  const add = (body: object) =>
    request(app.getHttpServer()).post(path).send(body);
  const remove = () => request(app.getHttpServer()).delete(`${path}/${userId}`);
  const list = () =>
    request(app.getHttpServer())
      .get('/student-group/homeroom-teachers')
      .query({ schoolId });

  it('trả lớp kèm chủ nhiệm, không lộ dữ liệu khác của tài khoản', async () => {
    const group = { id: groupId, code: 1, name: '3A1' };
    const user = { id: userId, userName: 'gv01', fullName: 'Cô An' };
    qb.getMany.mockResolvedValue([
      { ...group, members: [{ user: { ...user, hashPassword: 'secret' } }] },
    ]);
    const response = await list().expect(200);
    expect(response.body).toEqual([{ ...group, teachers: [user] }]);
    expect(qb.leftJoinAndSelect).toHaveBeenCalledWith(
      'sg.members',
      'member',
      'member.role = :role',
      { role: GroupMemberRole.LEADER },
    );
  });

  it('thêm chủ nhiệm, đổi vai trò nếu đã là thành viên', async () => {
    await add({ userId }).expect(201);
    expect(manager.existsBy).toHaveBeenCalledWith(UserEntity, {
      id: userId,
      userType: UserType.TEACHER,
    });
    expect(manager.upsert).toHaveBeenCalledWith(
      StudentGroupMemberEntity,
      { studentGroupId: groupId, userId, role: GroupMemberRole.LEADER },
      ['studentGroupId', 'userId'],
    );
  });

  it('từ chối tài khoản không phải giáo viên, lớp không tồn tại và dữ liệu sai', async () => {
    await add({}).expect(400);
    manager.existsBy.mockResolvedValue(false);
    await add({ userId }).expect(404);
    repo.findOne.mockResolvedValue(null);
    await add({ userId }).expect(404);
    expect(manager.upsert).not.toHaveBeenCalled();
  });

  it('chỉ gỡ đúng vai trò chủ nhiệm', async () => {
    await remove().expect(200);
    expect(manager.delete).toHaveBeenCalledWith(StudentGroupMemberEntity, {
      studentGroupId: groupId,
      userId,
      role: GroupMemberRole.LEADER,
    });
  });

  it.each([UserType.STUDENT, UserType.TEACHER])('chặn %s', async (role) => {
    userType = role;
    await list().expect(403);
    await add({ userId }).expect(403);
    await remove().expect(403);
    expect(manager.upsert).not.toHaveBeenCalled();
    expect(manager.delete).not.toHaveBeenCalled();
  });
});
