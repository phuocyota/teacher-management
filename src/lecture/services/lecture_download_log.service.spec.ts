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
    service = new LectureDownloadLogService(repo as never, {} as never);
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

  it('admin lọc theo nhóm của người tải; giáo viên gửi groupId bị bỏ qua', async () => {
    const admin = { userId: 'a1', userType: UserType.ADMIN } as JwtPayload;
    await service.findAll({ groupId: 'g1' }, admin);
    expect(qb.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('ug.group_id = :groupId'),
      { groupId: 'g1' },
    );
    qb.andWhere.mockClear();
    const teacher = { userId: 't1', userType: UserType.TEACHER } as JwtPayload;
    await service.findAll({ groupId: 'g1' }, teacher);
    expect(where().some((w) => w.includes('group_id'))).toBe(false);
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

describe('LectureDownloadLogService.trackServedFile', () => {
  const resource = { type: 'LESSON', lecture: { id: 'l1' } };
  let getOne: jest.Mock;
  let logRepo: { exists: jest.Mock; save: jest.Mock };
  let service: LectureDownloadLogService;

  beforeEach(() => {
    getOne = jest.fn().mockResolvedValue(resource);
    const qb: Record<string, jest.Mock> = { getOne };
    qb.innerJoinAndSelect = jest.fn().mockReturnValue(qb);
    qb.where = jest.fn().mockReturnValue(qb);
    logRepo = {
      exists: jest.fn().mockResolvedValue(false),
      save: jest.fn().mockResolvedValue(undefined),
    };
    service = new LectureDownloadLogService(
      logRepo as never,
      { createQueryBuilder: jest.fn().mockReturnValue(qb) } as never,
    );
  });

  const uri = '/uploads/1-B%C3%A0i%20A.zip?v=1';

  it('giải mã URI, tìm bài giảng theo url resource và ghi log cho người tải', async () => {
    await expect(
      service.trackServedFile(uri, 'GET', undefined, 'u1'),
    ).resolves.toBe(true);
    expect(logRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        lectureId: 'l1',
        path: 'uploads/1-Bài A.zip',
        type: 'LESSON',
        createdBy: 'u1',
      }),
    );
  });

  it('ghi khi Range bắt đầu từ 0, bỏ qua khi tải tiếp giữa chừng hoặc HEAD', async () => {
    await expect(
      service.trackServedFile(uri, 'GET', 'bytes=0-', 'u1'),
    ).resolves.toBe(true);
    await expect(
      service.trackServedFile(uri, 'GET', 'bytes=1000-', 'u1'),
    ).resolves.toBe(false);
    await expect(
      service.trackServedFile(uri, 'HEAD', undefined, 'u1'),
    ).resolves.toBe(false);
    expect(logRepo.save).toHaveBeenCalledTimes(1);
  });

  it('bỏ qua file không thuộc bài giảng, URI lỗi và lượt tải trùng', async () => {
    getOne.mockResolvedValueOnce(null);
    await expect(
      service.trackServedFile(uri, 'GET', undefined, 'u1'),
    ).resolves.toBe(false);
    await expect(
      service.trackServedFile('/uploads/%E0%A4%A.zip', 'GET', undefined, 'u1'),
    ).resolves.toBe(false);
    await expect(
      service.trackServedFile('/other/a.zip', 'GET', undefined, 'u1'),
    ).resolves.toBe(false);
    logRepo.exists.mockResolvedValueOnce(true);
    await expect(
      service.trackServedFile(uri, 'GET', undefined, 'u1'),
    ).resolves.toBe(false);
    expect(logRepo.save).not.toHaveBeenCalled();
  });
});
