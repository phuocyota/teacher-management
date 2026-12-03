import { DataSource, Repository } from 'typeorm';
import { RequestLogEntity } from './request-log.entity';
import { RequestLogService } from './request-log.service';

class MetadataDataSource extends DataSource {
  async loadMetadata(): Promise<void> {
    await this.buildMetadatas();
  }
}

describe('RequestLogService', () => {
  const userId = '6e28d82c-58a5-408d-9dd8-d7105ad6d804';
  const requestId = '8e636d83-0309-4cff-a01f-b2f4d62f11bd';
  const entry = { requestId, userId, createdAt: new Date() };
  const qb = {
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue([[entry], 26]),
  };
  const repo = {
    insert: jest.fn().mockResolvedValue(undefined),
    createQueryBuilder: jest.fn().mockReturnValue(qb),
  };
  const service = new RequestLogService(
    repo as unknown as Repository<RequestLogEntity>,
  );

  beforeEach(() => jest.clearAllMocks());

  it('khai báo đúng ba cột, khóa chính, giá trị mặc định và index', async () => {
    const dataSource = new MetadataDataSource({
      type: 'postgres',
      entities: [RequestLogEntity],
    });
    await dataSource.loadMetadata();
    const metadata = dataSource.getMetadata(RequestLogEntity);

    expect(metadata.tableName).toBe('request_log');
    expect(metadata.columns.map(({ databaseName }) => databaseName)).toEqual([
      'request_id',
      'user_id',
      'created_at',
    ]);
    expect(
      metadata.primaryColumns.map(({ propertyName }) => propertyName),
    ).toEqual(['requestId']);
    expect(metadata.findColumnWithPropertyName('userId')).toMatchObject({
      type: 'uuid',
      isNullable: true,
    });
    expect(metadata.createDateColumn).toMatchObject({
      propertyName: 'createdAt',
      type: 'timestamp',
    });
    expect(typeof metadata.createDateColumn?.default).toBe('function');
    expect(metadata.foreignKeys).toHaveLength(0);
    expect(
      metadata.indices.map(({ columns }) =>
        columns.map(({ databaseName }) => databaseName),
      ),
    ).toEqual([['user_id', 'created_at']]);
  });

  it('insert đúng requestId và userId, để PostgreSQL tạo createdAt', async () => {
    await service.create(requestId, null);
    expect(repo.insert).toHaveBeenCalledWith({ requestId, userId: null });
  });

  it('áp filter, sắp xếp ổn định và phân trang', async () => {
    const from = '2026-12-01T00:00:00+07:00';
    const to = '2026-12-03T00:00:00Z';

    await expect(
      service.findAll({ page: 3, size: 5, userId, from, to }),
    ).resolves.toEqual({
      data: [entry],
      page: 3,
      size: 5,
      total: 26,
    });
    expect(qb.andWhere.mock.calls).toEqual([
      ['log.userId = :userId', { userId }],
      [
        'log.createdAt >= CAST(CAST(:from AS timestamptz) AS timestamp)',
        { from },
      ],
      ['log.createdAt <= CAST(CAST(:to AS timestamptz) AS timestamp)', { to }],
    ]);
    expect(qb.orderBy).toHaveBeenCalledWith('log.createdAt', 'DESC');
    expect(qb.addOrderBy).toHaveBeenCalledWith('log.requestId', 'DESC');
    expect(qb.skip).toHaveBeenCalledWith(10);
    expect(qb.take).toHaveBeenCalledWith(5);
  });

  it('dùng phân trang mặc định khi không có filter', async () => {
    await expect(service.findAll({})).resolves.toMatchObject({
      page: 1,
      size: 10,
    });
    expect(qb.andWhere).not.toHaveBeenCalled();
    expect(qb.skip).toHaveBeenCalledWith(0);
    expect(qb.take).toHaveBeenCalledWith(10);
  });
});
