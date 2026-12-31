import { UnauthorizedException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuthController } from 'src/auth/auth.controller';
import { UserType } from 'src/common/enum/user-type.enum';
import { LoginLogQueryDto } from './dto/login-log-query.dto';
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

  it('lọc theo loại tài khoản và nhóm, bỏ trống thì không lọc', async () => {
    const qb = {
      leftJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    };
    const service = new LoginLogService({
      createQueryBuilder: () => qb,
    } as never);

    await service.findAll({});
    expect(qb.andWhere).not.toHaveBeenCalled();

    await service.findAll({ userType: UserType.TEACHER, groupId: 'g1' });
    expect(qb.andWhere).toHaveBeenCalledTimes(2);
    expect(qb.andWhere).toHaveBeenCalledWith('user.userType = :userType', {
      userType: UserType.TEACHER,
    });
    expect(qb.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('ug.group_id = :groupId'),
      { groupId: 'g1' },
    );
  });

  it('từ chối loại tài khoản và ID nhóm không hợp lệ', async () => {
    const errors = await validate(
      plainToInstance(LoginLogQueryDto, {
        page: 1,
        size: 20,
        userType: 'ABC',
        groupId: 'abc',
      }),
    );
    expect(errors.map(({ property }) => property).sort()).toEqual([
      'groupId',
      'userType',
    ]);
  });

  it('không làm hỏng đăng nhập khi ghi log lỗi', async () => {
    const service = new LoginLogService({
      insert: jest.fn().mockRejectedValue(new Error('db')),
    } as never);
    jest.spyOn(service['logger'], 'warn').mockImplementation();

    await expect(service.create('user-1', ip)).resolves.toBeUndefined();
  });
});
