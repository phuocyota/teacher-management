import { UnauthorizedException } from '@nestjs/common';
import { AuthController } from 'src/auth/auth.controller';
import { LoginLogService } from './login-log.service';

describe('Lịch sử đăng nhập', () => {
  const ip = '203.0.113.7';
  const methods = [
    ['login', 'loginByCard'],
    ['loginAdmin', 'loginAdmin'],
    ['loginTeacher', 'loginTeacher'],
    ['loginStudent', 'loginStudent'],
    ['loginBusiness', 'loginBusiness'],
  ] as const;

  it.each(methods)(
    '%s ghi user và IP khi đăng nhập thành công',
    async (route, method) => {
      const result = { userId: 'user-1', accessToken: 'token' };
      const create = jest.fn();
      const controller = new AuthController(
        { [method]: jest.fn().mockResolvedValue(result) } as never,
        { create } as never,
      );

      await expect(controller[route]({} as never, ip)).resolves.toBe(result);
      expect(create).toHaveBeenCalledWith('user-1', ip);
    },
  );

  it.each(methods)(
    '%s không ghi khi đăng nhập thất bại',
    async (route, method) => {
      const create = jest.fn();
      const controller = new AuthController(
        {
          [method]: jest.fn().mockRejectedValue(new UnauthorizedException()),
        } as never,
        { create } as never,
      );

      await expect(controller[route]({} as never, ip)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(create).not.toHaveBeenCalled();
    },
  );

  it('không làm hỏng đăng nhập khi ghi log lỗi', async () => {
    const service = new LoginLogService({
      insert: jest.fn().mockRejectedValue(new Error('db')),
    } as never);
    jest.spyOn(service['logger'], 'warn').mockImplementation();

    await expect(service.create('user-1', ip)).resolves.toBeUndefined();
  });
});
