import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import type { Server } from 'node:http';
import { UserType } from 'src/common/enum/user-type.enum';
import { UserController } from './user.controller';
import { UserService } from './user.service';

const selfId = '2233abe3-1961-4af5-a482-542f1227d844';
const otherId = '3344abe3-1961-4af5-a482-542f1227d855';

describe('Quyền ghi tài khoản và đặt lại mật khẩu', () => {
  let app: INestApplication<Server>;
  let userType: UserType;
  const repo = { update: jest.fn() };
  const queryRunner = {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
    manager: {
      update: (_entity: unknown, id: string, values: object): unknown =>
        repo.update(id, values),
      delete: jest.fn(),
    },
  };
  const service = Object.assign(
    Object.create(UserService.prototype) as object,
    {
      repo,
      entityManager: { connection: { createQueryRunner: () => queryRunner } },
      updateUser: jest.fn(),
      addNfcId: jest.fn(),
      toggleDisabled: jest.fn(),
      hardDelete: jest.fn(),
    },
  );

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [UserController],
      providers: [{ provide: UserService, useValue: service }],
    }).compile();
    app = module.createNestApplication();
    // Giả lập AuthGuard gắn user vào request
    app.useGlobalGuards({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: unknown }>().user = {
          userId: selfId,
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
    repo.update.mockResolvedValue({ affected: 1 });
  });

  const http = () => request(app.getHttpServer());
  const reset = (body: object) =>
    http().patch(`/users/${otherId}/reset-password`).send(body);

  it.each([UserType.TEACHER, UserType.STUDENT])(
    'chặn %s đặt lại mật khẩu, xóa, khóa, gán NFC và sửa tài khoản khác',
    async (role) => {
      userType = role;
      await reset({ newPassword: 'secret1' }).expect(403);
      await http().delete(`/users/${selfId}`).expect(403);
      await http().patch(`/users/${selfId}/toggle-disabled`).expect(403);
      await http().patch(`/users/${selfId}/nfc-id`).expect(403);
      await http().put(`/users/${otherId}`).send({ note: 'x' }).expect(403);
      expect(repo.update).not.toHaveBeenCalled();
      expect(service.updateUser).not.toHaveBeenCalled();
      expect(service.hardDelete).not.toHaveBeenCalled();
      expect(service.toggleDisabled).not.toHaveBeenCalled();
      expect(service.addNfcId).not.toHaveBeenCalled();
    },
  );

  it('người dùng chỉ tự sửa được thông tin cá nhân', async () => {
    userType = UserType.STUDENT;
    await http()
      .put(`/users/${selfId}`)
      .send({
        email: 'a@b.vn',
        note: 'Mục tiêu',
        avatar: 'uploads/a.png',
        userType: 'ADMIN',
        canManageAccount: true,
        isDisabled: false,
        groupIds: [otherId],
        hashPassword: 'x',
      })
      .expect(200);
    expect(service.updateUser).toHaveBeenCalledWith(
      selfId,
      { email: 'a@b.vn', note: 'Mục tiêu', avatar: 'uploads/a.png' },
      expect.objectContaining({ userId: selfId }),
    );
  });

  it.each([UserType.ADMIN, UserType.ADMIN_LONG_AN])(
    '%s sửa được tài khoản khác và đặt lại mật khẩu',
    async (role) => {
      userType = role;
      const body = { userType: 'TEACHER', isDisabled: true };
      await http().put(`/users/${otherId}`).send(body).expect(200);
      expect(service.updateUser).toHaveBeenCalledWith(
        otherId,
        body,
        expect.anything(),
      );
      const res = await reset({ newPassword: 'secret1' }).expect(200);
      expect(res.body).toEqual({});
      const [id, values] = repo.update.mock.calls[0] as [
        string,
        { hashPassword: string; updatedBy: string },
      ];
      expect(id).toBe(otherId);
      expect(values.updatedBy).toBe(selfId);
      expect(await bcrypt.compare('secret1', values.hashPassword)).toBe(true);
    },
  );

  it.each([{}, { newPassword: '12345' }, { newPassword: 123456 }])(
    'từ chối mật khẩu không hợp lệ %j',
    async (body) => {
      await reset(body).expect(400);
      expect(repo.update).not.toHaveBeenCalled();
    },
  );

  it('báo 404 khi tài khoản không tồn tại', async () => {
    repo.update.mockResolvedValue({ affected: 0 });
    await reset({ newPassword: 'secret1' }).expect(404);
  });
});
