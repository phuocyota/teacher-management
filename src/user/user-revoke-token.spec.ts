import * as bcrypt from 'bcryptjs';
import { TokenEntity } from 'src/auth/token.entity';
import { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { Not } from 'typeorm';
import { UserService } from './user.service';

describe('Thu hồi token khi đổi mật khẩu và khóa tài khoản', () => {
  const id = 'user-1';
  const admin = { userId: 'admin' } as JwtPayload;
  const user = { id, isDisabled: false, hashPassword: '' };
  const qb = {
    addSelect: () => qb,
    where: () => qb,
    getOne: () => Promise.resolve(user),
  };
  const manager = {
    delete: jest.fn(),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    getRepository: () => ({
      findOne: () => Promise.resolve(user),
      save: (value: unknown) => Promise.resolve(value),
      createQueryBuilder: () => qb,
    }),
  };
  const queryRunner = {
    manager,
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
  };
  const service = new UserService(
    {} as never,
    {} as never,
    {
      connection: { createQueryRunner: () => queryRunner },
    } as never,
  );

  beforeEach(async () => {
    jest.clearAllMocks();
    user.isDisabled = false;
    user.hashPassword = await bcrypt.hash('cu', 4);
  });

  it('đổi mật khẩu giữ lại phiên đang dùng', async () => {
    const dto = { currentPassword: 'cu', newPassword: 'moi' };
    await service.changePassword(id, dto as never, admin, 'token-a');
    expect(manager.delete).toHaveBeenCalledWith(TokenEntity, {
      userId: id,
      token: Not('token-a'),
    });
  });

  it('sai mật khẩu hiện tại thì không thu hồi', async () => {
    const dto = { currentPassword: 'sai', newPassword: 'moi' };
    await expect(
      service.changePassword(id, dto as never, admin),
    ).rejects.toThrow();
    expect(manager.delete).not.toHaveBeenCalled();
  });

  it('admin đặt lại mật khẩu', async () => {
    await service.resetPassword(id, 'moi', admin, 'token-admin');
    expect(manager.delete).toHaveBeenCalledWith(TokenEntity, {
      userId: id,
      token: Not('token-admin'),
    });
  });

  it('khóa thì thu hồi, mở khóa thì không', async () => {
    await service.toggleDisabled(id, admin);
    expect(manager.delete).toHaveBeenCalledWith(TokenEntity, { userId: id });
    await service.toggleDisabled(id, admin);
    expect(manager.delete).toHaveBeenCalledTimes(1);
  });

  it('khóa qua form cập nhật cũng thu hồi', async () => {
    await service.updateUser(id, { fullName: 'A' } as never, admin);
    expect(manager.delete).not.toHaveBeenCalled();
    await service.updateUser(id, { isDisabled: true } as never, admin);
    expect(manager.delete).toHaveBeenCalledWith(TokenEntity, { userId: id });
  });
});
