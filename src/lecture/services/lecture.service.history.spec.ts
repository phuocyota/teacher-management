import { LectureService } from './lecture.service';
import { LectureHistoryService } from './lecture_history.service';
import { LectureHistoryAction } from '../enum/lecture-history-action.enum';
import { Source, Type } from '../enum/lecture-resource.enum';
import { UserType } from 'src/common/enum/user-type.enum';
import { JwtPayload } from 'src/common/interface/jwt-payload.interface';

describe('LectureService - ghi lịch sử giáo án', () => {
  const admin = { userId: 'a1', userType: UserType.ADMIN } as JwtPayload;
  let manager: Record<string, jest.Mock>;
  let record: jest.Mock;
  let deleteFileByPath: jest.Mock;
  let service: LectureService;

  const lecture = () => ({
    id: 'l1',
    code: 'GA01',
    title: 'Cũ',
    note: 'n',
    orderColumn: 1,
    avatar: undefined,
    createdBy: 'a1',
    resources: [
      { type: Type.PDF, source: Source.OFFLINE, url: '/uploads/old.pdf' },
      { type: Type.VIDEO, source: Source.ONLINE, url: 'https://v/1' },
    ],
  });

  const calls = () => record.mock.calls as unknown[][];

  beforeEach(() => {
    manager = {
      findOne: jest.fn(),
      save: jest.fn((...args: unknown[]) =>
        Promise.resolve(args[args.length - 1]),
      ),
      remove: jest.fn(),
      delete: jest.fn(),
    };
    const entityManager = {
      connection: {
        createQueryRunner: () => ({
          connect: jest.fn(),
          startTransaction: jest.fn(),
          commitTransaction: jest.fn(),
          rollbackTransaction: jest.fn(),
          release: jest.fn(),
          manager,
        }),
      },
    };
    record = jest.fn();
    deleteFileByPath = jest.fn();
    service = new LectureService(
      {} as never,
      entityManager as never,
      {} as never,
      { deleteFileByPath } as never,
      { record } as unknown as LectureHistoryService,
    );
  });

  it('sửa tên và thay file ghi 2 log UPDATE + UPLOAD, xoá file cũ', async () => {
    manager.findOne.mockResolvedValueOnce(lecture());
    await service.update(
      'l1',
      {
        title: 'Mới',
        resources: [
          { type: Type.PDF, source: Source.OFFLINE, url: '/uploads/new.pdf' },
        ],
      } as never,
      admin,
    );

    expect(record).toHaveBeenCalledTimes(2);
    expect(calls()[0][2]).toBe(LectureHistoryAction.UPDATE);
    expect(calls()[0][4]).toEqual({
      fields: { title: { from: 'Cũ', to: 'Mới' } },
    });
    expect(calls()[1][2]).toBe(LectureHistoryAction.UPLOAD);
    expect(calls()[1][4]).toEqual({
      resources: [
        {
          change: 'REPLACE',
          type: Type.PDF,
          source: Source.OFFLINE,
          from: '/uploads/old.pdf',
          to: '/uploads/new.pdf',
        },
        {
          change: 'REMOVE',
          type: Type.VIDEO,
          source: Source.ONLINE,
          from: 'https://v/1',
        },
      ],
    });
    expect(deleteFileByPath).toHaveBeenCalledWith('/uploads/old.pdf');
  });

  it('không có thay đổi thì không ghi log', async () => {
    const current = lecture();
    manager.findOne.mockResolvedValueOnce(current);
    await service.update(
      'l1',
      {
        title: 'Cũ',
        resources: current.resources.map((r) => ({ ...r })),
      } as never,
      admin,
    );
    expect(record).not.toHaveBeenCalled();
  });

  it('xoá giáo án ghi log DELETE', async () => {
    manager.findOne.mockResolvedValueOnce(lecture());
    await service.remove('l1', admin);
    expect(calls()[0][2]).toBe(LectureHistoryAction.DELETE);
  });
});
