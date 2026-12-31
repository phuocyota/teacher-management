import { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { LectureGroupService } from './lecture_group.service';

describe('LectureGroupService.bulkCreate', () => {
  it('bỏ qua bài nhóm đã được giao và cặp lặp trong request', async () => {
    const repo = {
      find: jest.fn().mockResolvedValue([{ lectureId: 'l1', groupId: 'g1' }]),
      save: jest.fn(),
    };
    const queryRunner = {
      connect: jest.fn(),
      startTransaction: jest.fn(),
      commitTransaction: jest.fn(),
      rollbackTransaction: jest.fn(),
      release: jest.fn(),
      manager: { getRepository: () => repo },
    };
    const service = new LectureGroupService({
      manager: { connection: { createQueryRunner: () => queryRunner } },
    } as never);

    await service.bulkCreate(
      { lectureIds: ['l1', 'l2', 'l2'], groupIds: ['g1', 'g2'] },
      { userId: 'admin' } as JwtPayload,
    );

    const calls = repo.save.mock.calls as unknown[][];
    expect(calls[0][0]).toEqual([
      { lectureId: 'l1', groupId: 'g2', createdBy: 'admin' },
      { lectureId: 'l2', groupId: 'g1', createdBy: 'admin' },
      { lectureId: 'l2', groupId: 'g2', createdBy: 'admin' },
    ]);
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
  });
});
