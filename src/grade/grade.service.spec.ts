import { GradeService } from './grade.service';
import { UserType } from 'src/common/enum/user-type.enum';

describe('GradeService - niên khóa mặc định', () => {
  const setup = (currentId: string | null) => {
    const qb: any = {
      getManyAndCount: jest.fn().mockResolvedValue([[{ id: 'g1' }], 1]),
    };
    for (const method of ['andWhere', 'orderBy', 'addOrderBy', 'skip', 'take'])
      qb[method] = jest.fn().mockReturnValue(qb);
    const query = jest.fn().mockResolvedValue([]);
    const service = new GradeService(
      { createQueryBuilder: () => qb, query } as any,
      { getAllowedSubjectIds: jest.fn().mockResolvedValue(null) } as any,
      { findCurrentId: jest.fn().mockResolvedValue(currentId) } as any,
    );
    // Trả về niên khóa thực sự được truyền vào câu SQL
    return async (schoolYearId?: string, userType?: UserType) => {
      await service.findAll(
        1,
        100,
        undefined,
        'true',
        schoolYearId,
        userType ? ({ userId: 'u1', userType } as any) : null,
      );
      return query.mock.calls[0][1][1];
    };
  };

  it('khách và học sinh mặc định xem niên khóa hiện tại', async () => {
    await expect(setup('current')()).resolves.toBe('current');
    await expect(setup('current')(undefined, UserType.STUDENT)).resolves.toBe(
      'current',
    );
  });

  it('ưu tiên niên khóa được truyền lên', async () => {
    await expect(setup('current')('old')).resolves.toBe('old');
  });

  it('admin và trường hợp chưa đặt niên khóa hiện tại thì xem tất cả', async () => {
    await expect(
      setup('current')(undefined, UserType.ADMIN),
    ).resolves.toBeNull();
    await expect(setup(null)()).resolves.toBeNull();
  });
});
