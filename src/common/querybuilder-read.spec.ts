import { DataSource } from 'typeorm';
import { join } from 'path';
import { QuestionEntity } from 'src/question/question.entity';
import { QuestionService } from 'src/question/question.service';
import { AnswerEntity } from 'src/answer/answer.entity';
import { AnswerService } from 'src/answer/answer.service';
import { ExamSetService } from 'src/exam-set/exam-set.service';
import { ExamSetEntity } from 'src/exam-set/exam-set.entity';
import { ExamSetQuestionBankEntity } from 'src/exam-set-question-bank/exam-set-question-bank.entity';
import { ExamSetClassEntity } from 'src/exam-set-class/exam-set-class.entity';
import { QuestionBankEntity } from 'src/question-bank/question-bank.entity';
import { QuestionBankService } from 'src/question-bank/services/question-bank.service';
import { NotFoundException } from '@nestjs/common';

// Use real PostgreSQL metadata/query generation without connecting to a database.
describe('joined read queries', () => {
  let db: DataSource;

  beforeAll(async () => {
    db = new DataSource({
      type: 'postgres',
      entities: [join(__dirname, '../**/*.entity.ts').replace(/\\/g, '/')],
    });
    await (db as any).buildMetadatas();
  });

  afterEach(() => jest.restoreAllMocks());

  it('returns zero sections for an existing bank and 404 for a missing bank', async () => {
    const repo = db.getRepository(QuestionBankEntity);
    const query = repo.createQueryBuilder('bank');
    jest.spyOn(repo, 'createQueryBuilder').mockReturnValue(query);
    const read = jest
      .spyOn(query, 'getRawOne')
      .mockResolvedValueOnce({ id: 'bank1', sectionCount: '0' })
      .mockResolvedValueOnce(undefined);
    const getStructure = (id: string) =>
      QuestionBankService.prototype.getStructure.call(
        { questionBankRepo: repo } as any,
        id,
      );
    await expect(getStructure('bank1')).resolves.toEqual({ sectionCount: 0 });
    const [sql, params] = query.getQueryAndParameters();
    expect(sql).toContain('LEFT JOIN "question_bank_section"');
    expect(sql).toContain('COUNT("section"."id")');
    expect(params).toEqual(['bank1']);
    await expect(getStructure('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('joins question content while retaining bank/type filters and pagination', async () => {
    const repo = db.getRepository(QuestionEntity);
    const query = repo.createQueryBuilder('question');
    jest.spyOn(repo, 'createQueryBuilder').mockReturnValue(query);
    jest
      .spyOn(query, 'getManyAndCount')
      .mockResolvedValue([
        [
          {
            id: 'q1',
            nextContentDetails: { id: 'q2', content: 'Extra' },
          } as any,
        ],
        12,
      ]);
    const findOne = jest.spyOn(repo, 'findOne');
    const service = new QuestionService(
      repo,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );
    const result = await service.findAll(2, 5, 'bank-id', 'TEXT');
    const [sql, params] = query.getQueryAndParameters();
    expect(sql).toContain('LEFT JOIN "question" "nextContentDetails"');
    expect(sql).toContain('INNER JOIN "question_bank_question"');
    expect(params).toEqual(expect.arrayContaining(['bank-id', 'TEXT', true]));
    expect(query.expressionMap.skip).toBe(5);
    expect(query.expressionMap.take).toBe(5);
    expect(result.total).toBe(12);
    expect((result.data[0] as any).nextContentDetails.content).toBe('Extra');
    expect(findOne).not.toHaveBeenCalled();
  });

  it('joins answer content and keeps answers with no next content', async () => {
    const repo = db.getRepository(AnswerEntity);
    const query = repo.createQueryBuilder('answer');
    jest.spyOn(repo, 'createQueryBuilder').mockReturnValue(query);
    jest
      .spyOn(query, 'getManyAndCount')
      .mockResolvedValue([[{ id: 'a1', nextContentDetails: null } as any], 1]);
    const findOne = jest.spyOn(repo, 'findOne');
    const result = await new AnswerService(repo, {} as any).findAll(
      1,
      10,
      'q1',
    );
    const [sql, params] = query.getQueryAndParameters();
    expect(sql).toContain('LEFT JOIN "answer" "nextContentDetails"');
    expect(sql).toContain('LEFT JOIN "question" "question"');
    expect(params).toContain('q1');
    expect(result.data).toHaveLength(1);
    expect((result.data[0] as any).nextContentDetails).toBeUndefined();
    expect(findOne).not.toHaveBeenCalled();
  });

  it('counts questions and sections independently and maps counts by link id', async () => {
    const repo = db.getRepository(ExamSetQuestionBankEntity);
    const query = repo.createQueryBuilder('link');
    jest.spyOn(repo, 'createQueryBuilder').mockReturnValue(query);
    jest.spyOn(query, 'getRawAndEntities').mockResolvedValue({
      entities: [
        { id: 'link1', questionBank: { id: 'b1', totalQuestions: null } },
        { id: 'link2', questionBank: { id: 'b2', totalQuestions: 7 } },
      ] as any,
      raw: [
        { link_id: 'link2', questionCount: '0', sectionCount: '0' },
        { link_id: 'link1', questionCount: '10', sectionCount: '2' },
      ],
    });
    const service = new ExamSetService(
      db.getRepository(ExamSetEntity),
      repo,
      db.getRepository(ExamSetClassEntity),
      {} as any,
      {} as any,
      {} as any,
    );
    jest
      .spyOn(service as any, 'findOneEntity')
      .mockResolvedValue({ id: 'exam' });
    jest.spyOn(service as any, 'getClassLinks').mockResolvedValue([]);
    const result = await service.findOne('exam');
    const [sql, params] = query.getQueryAndParameters();
    expect(sql).toContain('INNER JOIN "question_bank" "bank"');
    // Khóa chính phải giữ alias mặc định "link_id", nếu không TypeORM gộp mọi link thành một
    expect(sql).toContain('"link"."id" AS "link_id"');
    expect(sql.match(/SELECT COUNT\(\*\)/g)).toHaveLength(2);
    expect(sql).toContain('"questionLink"."question_bank_id" = "bank"."id"');
    expect(sql).toContain('"section"."question_bank_id" = "bank"."id"');
    expect(params).toEqual(['exam']);
    expect(
      result.questionBanks.map((bank) => [
        bank.totalQuestions,
        bank.sectionCount,
      ]),
    ).toEqual([
      [10, 2],
      [7, 0],
    ]);
  });

  it('lọc bộ đề theo niên khóa và trả về schoolYearId', async () => {
    const repo = db.getRepository(ExamSetEntity);
    const query = repo.createQueryBuilder('es');
    jest.spyOn(repo, 'createQueryBuilder').mockReturnValue(query);
    jest
      .spyOn(query, 'getManyAndCount')
      .mockResolvedValue([[{ id: 'es1', schoolYearId: 'sy1' } as any], 1]);
    const service = new ExamSetService(
      repo,
      {} as any,
      { find: jest.fn().mockResolvedValue([]) } as any,
      {} as any,
      {} as any,
      { getAllowedSubjectIds: jest.fn().mockResolvedValue(['kns']) } as any,
    );
    const result = await service.findAll(
      1,
      10,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      'sy1',
    );
    const [sql, params] = query.getQueryAndParameters();
    expect(sql).toContain('"es"."school_year_id" = $1');
    expect(sql).toContain('rc.subject_id NOT IN ($2)');
    expect(params).toEqual(['sy1', 'kns']);
    expect(result.data[0].schoolYearId).toBe('sy1');
  });

  it('gán và gỡ niên khóa khi cập nhật bộ đề', async () => {
    const record: any = { id: 'es1', schoolYearId: null };
    const schoolYearService = { findOne: jest.fn().mockResolvedValue({}) };
    const service = new ExamSetService(
      {
        findOne: jest.fn().mockResolvedValue(record),
        save: jest.fn((item) => Promise.resolve(item)),
      } as any,
      {} as any,
      { find: jest.fn().mockResolvedValue([]) } as any,
      {} as any,
      schoolYearService as any,
      {} as any,
    );
    const assigned = await service.update('es1', { schoolYearId: 'sy1' });
    expect(schoolYearService.findOne).toHaveBeenCalledWith('sy1');
    expect(assigned.schoolYearId).toBe('sy1');
    const kept = await service.update('es1', { name: 'Tên mới' });
    expect(kept.schoolYearId).toBe('sy1');
    const cleared = await service.update('es1', { schoolYearId: null });
    expect(cleared.schoolYearId).toBeNull();
  });
});
