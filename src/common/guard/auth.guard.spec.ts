import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { sign } from 'jsonwebtoken';
import { AuthGuard } from './auth.guard';
import { OptionalAuthGuard } from './optional-auth.guard';

describe('Guard đối chiếu bảng token', () => {
  const token = sign(
    { userId: 'user-1', userType: 'TEACHER' },
    process.env.JWT_SECRET || 'secretKey',
  );
  const isTokenAlive = jest.fn();
  const reflector = {
    getAllAndOverride: () => false,
  } as unknown as Reflector;
  const authGuard = new AuthGuard(reflector, { isTokenAlive } as never);
  const optionalGuard = new OptionalAuthGuard({ isTokenAlive } as never);

  function setup(bearer = token) {
    const request: { headers: object; user?: { userId: string } } = {
      headers: { authorization: `Bearer ${bearer}` },
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => undefined,
      getClass: () => undefined,
    } as unknown as ExecutionContext;
    return { request, context };
  }

  beforeEach(() => jest.resetAllMocks());

  it('cho qua và gắn user khi token còn trong bảng', async () => {
    isTokenAlive.mockResolvedValue({ alive: true });
    const { request, context } = setup();

    await expect(authGuard.canActivate(context)).resolves.toBe(true);
    expect(isTokenAlive).toHaveBeenCalledWith(token);
    expect(request.user?.userId).toBe('user-1');
  });

  it('trả 401 khi token đúng chữ ký nhưng không còn trong bảng', async () => {
    isTokenAlive.mockResolvedValue({ alive: false });
    const { request, context } = setup();

    await expect(authGuard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(request.user).toBeUndefined();
  });

  it('không tra DB khi chữ ký sai', async () => {
    await expect(authGuard.canActivate(setup('sai').context)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(isTokenAlive).not.toHaveBeenCalled();
  });

  it('không biến lỗi DB thành 401', async () => {
    isTokenAlive.mockRejectedValue(new Error('db'));

    await expect(authGuard.canActivate(setup().context)).rejects.toThrow('db');
  });

  it('route công khai coi token đã thu hồi như khách', async () => {
    isTokenAlive.mockResolvedValue({ alive: false });
    const { request, context } = setup();

    await expect(optionalGuard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toBeUndefined();
  });
});
