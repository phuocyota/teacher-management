/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-argument, @typescript-eslint/require-await */
import { ContentTypes } from 'src/common/enum/content-type.enum';
import { QuestionType } from 'src/question/enum/question-type.enum';
import { QuestionBankZipImportService } from './question-bank-zip-import.service';

describe('QuestionBankZipImportService', () => {
  it('rolls back DB and removes newly written files when replacement fails', async () => {
    const deps = dependencies();
    const service = createService(deps);
    jest
      .spyOn(service as any, 'replaceResources')
      .mockImplementation(
        async (
          _manager: unknown,
          _bankId: string,
          _document: unknown,
          _sections: unknown,
          _audio: unknown,
          newPaths: string[],
        ) => {
          newPaths.push('/uploads/question-banks/bank/new.mp3');
          throw new Error('persist failed');
        },
      );

    await expect(
      service.importExamFromZip('bank', Buffer.from('zip')),
    ).rejects.toThrow('persist failed');

    expect(deps.queryRunner.rollbackTransaction).toHaveBeenCalledTimes(1);
    expect(deps.queryRunner.commitTransaction).not.toHaveBeenCalled();
    expect(deps.uploadService.deleteFileByPath).toHaveBeenCalledWith(
      '/uploads/question-banks/bank/new.mp3',
    );
  });

  it('rejects a missing listening audio before opening a transaction', async () => {
    const deps = dependencies();
    deps.structuredParser.parsePages.mockResolvedValue({
      document: validDocument(),
      sections: [
        {
          orderNo: 1,
          title: 'NHÓM Câu 1-1',
          meta: {
            questionFormat: 'LISTENING',
            questionRange: { from: 1, to: 1 },
            audio: { label: 'Audio 001' },
          },
        },
      ],
    });
    const service = createService(deps);

    await expect(
      service.importExamFromZip('bank', Buffer.from('zip')),
    ).rejects.toThrow('Không tìm thấy file audio');
    expect(deps.connection.createQueryRunner).not.toHaveBeenCalled();
  });

  it('commits replacement and performs old-file cleanup after commit', async () => {
    const deps = dependencies();
    const service = createService(deps);
    jest
      .spyOn(service as any, 'replaceResources')
      .mockImplementation(
        async (
          _manager: unknown,
          _bankId: string,
          _document: unknown,
          _sections: unknown,
          _audio: unknown,
          _newPaths: string[],
          oldPaths: string[],
        ) => {
          oldPaths.push('/uploads/question-banks/bank/old.mp3');
          return {
            totalQuestions: 1,
            totalAnswers: 4,
            questions: [],
            answerKey: { '1': 'A' },
            sections: [],
            audioFiles: [],
          };
        },
      );

    await service.importExamFromZip('bank', Buffer.from('zip'));

    expect(deps.queryRunner.commitTransaction).toHaveBeenCalledTimes(1);
    expect(deps.queryRunner.rollbackTransaction).not.toHaveBeenCalled();
    expect(deps.uploadService.deleteFileByPath).toHaveBeenCalledWith(
      '/uploads/question-banks/bank/old.mp3',
    );
  });
});

describe('QuestionBankZipImportService answer options', () => {
  const importWith = (labels: string[], answer: string) => {
    const deps = dependencies();
    const document = validDocument() as {
      questions: { answers: unknown }[];
      answerKey: Record<number, string>;
    };
    document.questions[0].answers = labels.map((label) => ({
      label,
      parts: [{ content: label, contentType: ContentTypes.TEXT }],
    }));
    document.answerKey = { 1: answer };
    deps.structuredParser.parsePages.mockResolvedValue({
      document,
      sections: [],
    });
    const service = createService(deps);
    jest.spyOn(service as any, 'replaceResources').mockResolvedValue({});
    return service.importExamFromZip('bank', Buffer.from('zip'));
  };

  it('accepts a question with three options A, B, C', async () => {
    await expect(importWith(['A', 'B', 'C'], 'C')).resolves.toBeDefined();
  });

  it('rejects a question with only two options', async () => {
    await expect(importWith(['A', 'B'], 'A')).rejects.toThrow(
      '3 lựa chọn A, B, C',
    );
  });

  it('rejects an answer key outside the three options', async () => {
    await expect(importWith(['A', 'B', 'C'], 'D')).rejects.toThrow(
      'không có trong các lựa chọn',
    );
  });
});

describe('QuestionBankZipImportService persistence', () => {
  it('saves every correct label and the key of matching questions', async () => {
    const deps = dependencies();
    const saved: any[] = [];
    const repo = {
      create: (value: any) => ({ ...value }),
      save: (value: any) => {
        value.id ??= `id-${saved.length}`;
        saved.push(value);
        return Promise.resolve(value);
      },
      find: () => Promise.resolve([]),
      findOne: () => Promise.resolve({ id: 'bank', totalMarks: 10 }),
      delete: () => Promise.resolve({}),
    };
    deps.queryRunner.manager = { getRepository: () => repo };
    const document = validDocument();
    document.questions[0].correctLabels = ['A', 'C'];
    document.questions.push({
      number: 2,
      pageNumber: 1,
      stemParts: [{ content: 'Match', contentType: ContentTypes.TEXT }],
      answers: [],
      kind: 'matching',
      questionType: QuestionType.MATCHING,
      keyAnswers: [
        {
          content: 'dog - chó',
          contentType: ContentTypes.TEXT,
          meta: { leftKey: '1', rightKey: 'b' },
        },
      ],
      answerKeyText: '1-b',
    });
    deps.structuredParser.parsePages.mockResolvedValue({
      document,
      sections: [],
    });

    const result = await createService(deps).importExamFromZip(
      'bank',
      Buffer.from('zip'),
    );

    expect(
      saved.filter((item) => item.isCorrect).map((item) => item.content),
    ).toEqual(['A', 'C', 'dog - chó']);
    expect(result.totalAnswers).toBe(5);
    expect(result.answerKey).toEqual({ '1': 'A', '2': '1-b' });
  });
});

function validDocument() {
  return {
    questions: [
      {
        number: 1,
        pageNumber: 1,
        sectionOrderNo: 1,
        stemParts: [{ content: 'Question', contentType: ContentTypes.TEXT }],
        answers: ['A', 'B', 'C', 'D'].map((label) => ({
          label,
          parts: [{ content: label, contentType: ContentTypes.TEXT }],
        })),
        kind: 'single_choice',
        questionType: QuestionType.SINGLE_CHOICE,
      },
    ],
    answerKey: { 1: 'A' },
  } as any;
}

function dependencies() {
  const queryRunner = {
    manager: {},
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
  };
  const connection = { createQueryRunner: jest.fn(() => queryRunner) };
  return {
    queryRunner,
    connection,
    questionBankRepo: {
      findOne: jest.fn().mockResolvedValue({ id: 'bank', totalMarks: 10 }),
    },
    entityManager: { connection },
    zipReader: {
      inspect: jest.fn().mockResolvedValue({
        pdf: { buffer: Buffer.from('%PDF-test') },
        audioFiles: [],
        warnings: [],
      }),
      normalizeAudioLabel: jest.fn((value: string) => value.toLowerCase()),
    },
    pdfImportService: {
      readRawPdfPages: jest.fn().mockResolvedValue([]),
    },
    structuredParser: {
      parsePages: jest.fn().mockResolvedValue({
        document: validDocument(),
        sections: [
          {
            orderNo: 1,
            title: 'NHÓM Câu 1-1',
            meta: {
              questionFormat: 'READING',
              questionRange: { from: 1, to: 1 },
            },
          },
        ],
      }),
    },
    uploadService: {
      deleteFileByPath: jest.fn().mockResolvedValue(true),
    },
  };
}

function createService(deps: ReturnType<typeof dependencies>) {
  return new QuestionBankZipImportService(
    deps.questionBankRepo as any,
    deps.entityManager as any,
    deps.zipReader as any,
    deps.pdfImportService as any,
    deps.structuredParser as any,
    deps.uploadService as any,
  );
}
