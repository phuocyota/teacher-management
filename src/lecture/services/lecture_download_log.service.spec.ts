import { LectureDownloadLogService } from './lecture_download_log.service';
import { UserType } from 'src/common/enum/user-type.enum';
import { JwtPayload } from 'src/common/interface/jwt-payload.interface';

describe('LectureDownloadLogService.findAll', () => {
  let qb: Record<string, jest.Mock>;
  let service: LectureDownloadLogService;

  beforeEach(() => {
    qb = {} as Record<string, jest.Mock>;
    for (const m of [
      'leftJoinAndSelect',
      'orderBy',
      'andWhere',
      'skip',
      'take',
    ]) {
      qb[m] = jest.fn().mockReturnValue(qb);
    }
    qb.getManyAndCount = jest.fn().mockResolvedValue([[], 0]);
    const repo = { createQueryBuilder: jest.fn().mockReturnValue(qb) };
    service = new LectureDownloadLogService(repo as never);
  });

  const where = () =>
    (qb.andWhere.mock.calls as unknown[][]).map((c) => c[0] as string);

  it('giáo viên chỉ xem log của chính mình, bỏ qua userId gửi lên', async () => {
    const user = { userId: 't1', userType: UserType.TEACHER } as JwtPayload;
    await service.findAll({ userId: 'other' }, user);
    expect(qb.andWhere).toHaveBeenCalledWith('log.createdBy = :ownerId', {
      ownerId: 't1',
    });
    expect(where()).not.toContain('log.createdBy = :userId');
  });

  it('admin xem toàn bộ log khi không lọc', async () => {
    const user = { userId: 'a1', userType: UserType.ADMIN } as JwtPayload;
    await service.findAll({}, user);
    expect(where().some((w) => w.includes('createdBy'))).toBe(false);
  });

  it('admin lọc theo userId và search', async () => {
    const user = { userId: 'a1', userType: UserType.ADMIN } as JwtPayload;
    await service.findAll({ userId: 'u2', search: 'toán' }, user);
    expect(qb.andWhere).toHaveBeenCalledWith('log.createdBy = :userId', {
      userId: 'u2',
    });
    expect(where().some((w) => w.includes('ILIKE :search'))).toBe(true);
  });

  it('lọc theo khoảng ngày giờ Việt Nam, bao gồm hết ngày toDate', async () => {
    const user = { userId: 'a1', userType: UserType.ADMIN } as JwtPayload;
    await service.findAll(
      { fromDate: '2026-12-01', toDate: '2026-12-02' },
      user,
    );
    expect(qb.andWhere).toHaveBeenCalledWith('log.createdAt >= :fromDate', {
      fromDate: new Date('2026-11-30T17:00:00Z'),
    });
    expect(qb.andWhere).toHaveBeenCalledWith('log.createdAt < :toDate', {
      toDate: new Date('2026-12-02T17:00:00Z'),
    });
  });
});
