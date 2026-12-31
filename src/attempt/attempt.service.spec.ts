import { ForbiddenException } from '@nestjs/common';
import { UserType } from 'src/common/enum/user-type.enum';
import { ContentTypes } from 'src/common/enum/content-type.enum';
import { AttemptService } from './attempt.service';
import { QuestionType } from 'src/question/enum/question-type.enum';
import { AttemptStatus } from './enum/attempt-status.enum';
import { AttemptEntity } from './attempt.entity';
import { StudentEntity } from 'src/student/student.entity';
import { UserEntity } from 'src/user/user.entity';
import { StudentGroupEntity } from 'src/student-group/student-group.entity';
import { SchoolEntity } from 'src/school/school.entity';

describe('AttemptService', () => {
  it('groups attempt questions by section and exposes section audio metadata', async () => {
    const deps = createServiceDependencies();
    const service = createService(deps);
    const questions = [
      { id: 'question-1', orderNo: 1 },
      { id: 'question-2', orderNo: 2 },
      { id: 'question-3', orderNo: 3 },
    ];

    deps.questionBankQuestionRepo.find.mockResolvedValue([
      {
        questionId: 'question-1',
        sectionId: 'section-1',
        orderNo: 1,
        section: {
          id: 'section-1',
          title: 'NHOM Cau 1-2',
          instruction: 'Nghe va chon dap an dung',
          orderNo: 1,
          meta: {
            audio: {
              fileId: 'audio-1',
              path: '/uploads/question-banks/bank-1/audio-001.mp3',
            },
          },
        },
      },
      {
        questionId: 'question-2',
        sectionId: 'section-1',
        orderNo: 2,
        section: {
          id: 'section-1',
          title: 'NHOM Cau 1-2',
          instruction: 'Nghe va chon dap an dung',
          orderNo: 1,
          meta: {
            audio: {
              fileId: 'audio-1',
              path: '/uploads/question-banks/bank-1/audio-001.mp3',
            },
          },
        },
      },
      {
        questionId: 'question-3',
        sectionId: null,
        orderNo: 3,
        section: null,
      },
    ]);

    const groups = await (service as any).getExamQuestionGroups(
      'bank-1',
      questions,
    );

    expect(deps.questionBankQuestionRepo.find).toHaveBeenCalledWith({
      where: { questionBankId: 'bank-1' },
      relations: ['section'],
      order: { orderNo: 'ASC' },
    });
    expect(groups).toHaveLength(2);
    expect(groups[0]).toEqual(
      expect.objectContaining({
        sectionId: 'section-1',
        title: 'NHOM Cau 1-2',
        orderNo: 1,
        meta: expect.objectContaining({
          audio: expect.objectContaining({ fileId: 'audio-1' }),
        }),
        questions: [questions[0], questions[1]],
      }),
    );
    expect(groups[1]).toEqual(
      expect.objectContaining({
        sectionId: null,
        meta: null,
        questions: [questions[2]],
      }),
    );
  });

  it('does not send the answer of text input questions to students', async () => {
    const result = await (createService() as any).mapAttemptAnswerOptions(
      { id: 'question-1', type: QuestionType.TEXT_INPUT },
      [{ id: 'answer-1', content: 'went' }],
    );

    expect(result).toEqual([]);
  });

  it('maps nextContent from loaded chain when root entity nextContent is missing', () => {
    const service = createService();

    const questionResult = (service as any).mapQuestionChain([
      {
        id: 'question-1',
        type: QuestionType.SINGLE_CHOICE,
        contentType: ContentTypes.TEXT,
        content: 'Question text',
        meta: null,
        nextContent: null,
      },
      {
        id: 'question-2',
        type: QuestionType.SINGLE_CHOICE,
        contentType: ContentTypes.IMAGE,
        content: '/uploads/question-image.png',
        meta: null,
        nextContent: null,
      },
    ]);
    const answerResult = (service as any).mapAnswerChain([
      {
        id: 'answer-1',
        contentType: ContentTypes.TEXT,
        content: 'Answer text',
        meta: null,
        nextContent: null,
      },
      {
        id: 'answer-2',
        contentType: ContentTypes.IMAGE,
        content: '/uploads/answer-image.png',
        meta: null,
        nextContent: null,
      },
    ]);

    expect(questionResult[0].nextContent).toBe('question-2');
    expect(questionResult[1].nextContent).toBeNull();
    expect(answerResult.nextContent).toBe('answer-2');
    expect(answerResult.chain[0].nextContent).toBe('answer-2');
    expect(answerResult.chain[1].nextContent).toBeNull();
  });

  it('creates a student in the public attempt class and starts their attempt', async () => {
    const deps = createServiceDependencies();
    const service = createService(deps);
    const startedAt = new Date();

    deps.questionBankService.findOne.mockResolvedValue({
      id: 'bank-1',
      name: 'Đề thi thử',
    });
    deps.schoolRepo.findOne.mockResolvedValue({
      id: 'school-1',
      code: 'di-ichi',
      name: 'Di-ichi',
    });
    deps.studentGroupRepo.findOne.mockResolvedValue({
      id: 'group-1',
      name: 'test tiếng anh đầu vào',
      schoolId: 'school-1',
    });
    deps.attemptRepo.create.mockImplementation((value) => value);
    deps.attemptRepo.save.mockImplementation((value) => ({
      ...value,
      id: 'attempt-1',
      startedAt,
    }));
    jest.spyOn(service as any, 'getExamQuestions').mockResolvedValue([]);

    const result = await service.startPublic({
      guestName: '  Nguyễn Văn A  ',
      questionBankId: 'bank-1',
    });

    expect(deps.attemptRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        studentId: expect.any(String),
        guestName: 'Nguyễn Văn A',
        questionBankId: 'bank-1',
        status: AttemptStatus.DOING,
      }),
    );
    expect(deps.userRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        id: expect.any(String),
        fullName: 'Nguyễn Văn A',
        userType: 'STUDENT',
        status: 'INACTIVE',
        isDisabled: true,
      }),
    );
    expect(deps.studentRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        id: expect.any(String),
        studentGroupId: 'group-1',
        schoolId: 'school-1',
        code: expect.stringMatching(/^PUBLIC-/),
      }),
    );
    expect(deps.studentRepo.create.mock.calls[0][0].id).toBe(
      deps.attemptRepo.create.mock.calls[0][0].studentId,
    );
    expect(result).toEqual(
      expect.objectContaining({
        attemptId: 'attempt-1',
        studentId: expect.any(String),
        guestName: 'Nguyễn Văn A',
        questionBankName: 'Đề thi thử',
        questions: [],
      }),
    );
  });

  it('rolls back public student creation when the target class is missing', async () => {
    const deps = createServiceDependencies();
    const service = createService(deps);

    deps.questionBankService.findOne.mockResolvedValue({
      id: 'bank-1',
      name: 'Đề thi thử',
    });
    deps.schoolRepo.findOne.mockResolvedValue({
      id: 'school-1',
      code: 'di-ichi',
      name: 'Di-ichi',
    });
    deps.studentGroupRepo.findOne.mockResolvedValue(null);

    await expect(
      service.startPublic({
        guestName: 'Nguyễn Văn A',
        questionBankId: 'bank-1',
      }),
    ).rejects.toThrow(
      'Không tìm thấy lớp test tiếng anh đầu vào thuộc trường Di-ichi',
    );

    expect(deps.userRepo.save).not.toHaveBeenCalled();
    expect(deps.attemptRepo.save).not.toHaveBeenCalled();
    expect(deps.queryRunner.rollbackTransaction).toHaveBeenCalled();
    expect(deps.queryRunner.commitTransaction).not.toHaveBeenCalled();
  });

  it.each([
    { correct: 9, wrong: 0, fullScore: 10, expectedScore: 10 },
    { correct: 6, wrong: 1, fullScore: 12, expectedScore: 8 },
    { correct: 0, wrong: 1, fullScore: 10, expectedScore: 0 },
  ])(
    'scores $correct correct and $wrong wrong out of 9 on a $fullScore-point scale',
    async ({ correct, wrong, fullScore, expectedScore }) => {
      const deps = createServiceDependencies();
      const service = createService(deps);
      const questions = Array.from({ length: 9 }, (_, index) => ({
        id: `question-${index + 1}`,
        type: QuestionType.SINGLE_CHOICE,
      }));
      const choices = questions.flatMap(({ id }) => [
        { id: `${id}-correct`, questionId: id, isCorrect: true },
        { id: `${id}-wrong`, questionId: id, isCorrect: false },
      ]);
      deps.attemptRepo.findOne.mockResolvedValue({
        id: 'attempt-1',
        questionBankId: 'bank-1',
        questionBank: { totalMarks: fullScore },
        status: AttemptStatus.DOING,
      });
      deps.attemptRepo.save.mockImplementation((attempt) => attempt);
      deps.questionRepo.find.mockResolvedValue(questions);
      deps.answerRepo.find.mockResolvedValue(choices);
      deps.questionBankQuestionRepo.find.mockResolvedValue(
        questions.map(({ id }, index) => ({
          questionId: id,
          points: index + 1,
        })),
      );
      const answers = questions
        .slice(0, correct + wrong)
        .map(({ id }, index) => ({
          questionId: id,
          answerId: `${id}-${index < correct ? 'correct' : 'wrong'}`,
        }));

      await expect(
        service.endPublic('attempt-1', { answers }),
      ).resolves.toMatchObject({
        score: expectedScore,
        fullScore,
        totalQuestions: 9,
        answeredQuestions: correct + wrong,
        correctQuestions: correct,
      });
      expect(deps.attemptRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ score: expectedScore }),
      );
    },
  );

  it.each([
    { type: QuestionType.TEXT_INPUT, textValue: ' Fish ', expected: true },
    { type: QuestionType.TEXT_INPUT, textValue: 'i', expected: true },
    { type: QuestionType.TEXT_INPUT, textValue: 'fsh', expected: false },
    { type: QuestionType.MATCHING, textValue: '2-d,1-b', expected: true },
    { type: QuestionType.MATCHING, textValue: '1-d,2-b', expected: false },
    { type: QuestionType.MATCHING, textValue: '1-b', expected: false },
    { type: QuestionType.ORDERING, textValue: '2,1,3', expected: true },
    { type: QuestionType.ORDERING, textValue: '1,2,3', expected: false },
  ])(
    'chấm tự động câu $type với bài nộp "$textValue"',
    async ({ type, textValue, expected }) => {
      const deps = createServiceDependencies();
      const service = createService(deps);
      const correctAnswers = {
        [QuestionType.TEXT_INPUT]: [
          { content: 'i', contentType: ContentTypes.TEXT },
          { content: 'fish', contentType: ContentTypes.TEXT },
        ],
        [QuestionType.MATCHING]: [
          { content: 'garden - Hình b', meta: { leftKey: '1', rightKey: 'b' } },
          { content: 'horse - Hình d', meta: { leftKey: '2', rightKey: 'd' } },
        ],
        [QuestionType.ORDERING]: [
          { content: 'like', meta: { label: '1', position: 2 } },
          { content: 'I', meta: { label: '2', position: 1 } },
          { content: 'milk.', meta: { label: '3', position: 3 } },
        ],
      }[type].map((answer, index) => ({
        contentType: ContentTypes.TEXT,
        ...answer,
        id: `answer-${index}`,
        questionId: 'question-1',
        isCorrect: true,
      }));
      deps.attemptRepo.findOne.mockResolvedValue({
        id: 'attempt-1',
        questionBankId: 'bank-1',
        questionBank: { totalMarks: 10 },
        status: AttemptStatus.DOING,
      });
      deps.attemptRepo.save.mockImplementation((attempt) => attempt);
      deps.questionRepo.find.mockResolvedValue([{ id: 'question-1', type }]);
      deps.answerRepo.find.mockResolvedValue(correctAnswers);
      deps.questionBankQuestionRepo.find.mockResolvedValue([
        { questionId: 'question-1', points: 1 },
      ]);

      await expect(
        service.endPublic('attempt-1', {
          answers: [{ questionId: 'question-1', textValue }],
        }),
      ).resolves.toMatchObject({
        correctQuestions: expected ? 1 : 0,
        score: expected ? 10 : 0,
      });
    },
  );

  it('để giáo viên chấm câu điền không có đáp án lưu sẵn', async () => {
    const deps = createServiceDependencies();
    const service = createService(deps);
    deps.attemptRepo.findOne.mockResolvedValue({
      id: 'attempt-1',
      questionBankId: 'bank-1',
      status: AttemptStatus.DOING,
    });
    deps.attemptRepo.save.mockImplementation((attempt) => attempt);
    deps.questionRepo.find.mockResolvedValue([
      { id: 'question-1', type: QuestionType.TEXT_INPUT },
    ]);
    deps.answerRepo.find.mockResolvedValue([]);
    deps.questionBankQuestionRepo.find.mockResolvedValue([
      { questionId: 'question-1', points: 1 },
    ]);

    await service.endPublic('attempt-1', {
      answers: [{ questionId: 'question-1', textValue: 'bài tự luận' }],
    });

    expect(deps.studentAnswerRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ isCorrect: undefined, pointsEarned: 0 }),
    );
  });

  it('rejects submitting the same question twice before replacing answers', async () => {
    const deps = createServiceDependencies();
    const service = createService(deps);
    deps.attemptRepo.findOne.mockResolvedValue({
      id: 'attempt-1',
      questionBankId: 'bank-1',
      status: AttemptStatus.DOING,
    });
    deps.questionBankQuestionRepo.find.mockResolvedValue([
      { questionId: 'question-1' },
    ]);
    const answer = { questionId: 'question-1', answerId: 'answer-1' };

    await expect(
      service.endPublic('attempt-1', { answers: [answer, answer] }),
    ).rejects.toMatchObject({ status: 400 });
    expect(deps.studentAnswerRepo.delete).not.toHaveBeenCalled();
    expect(deps.attemptRepo.save).not.toHaveBeenCalled();
  });

  it('ends only an active public attempt', async () => {
    const deps = createServiceDependencies();
    const service = createService(deps);
    const attempt = {
      id: 'attempt-1',
      studentId: 'student-1',
      guestName: 'Nguyễn Văn A',
      questionBankId: 'bank-1',
      status: AttemptStatus.DOING,
      startedAt: new Date(),
    };

    deps.attemptRepo.findOne.mockResolvedValue(attempt);
    deps.questionBankQuestionRepo.find.mockResolvedValue([]);
    deps.attemptRepo.save.mockImplementation((value) => value);

    const result = await service.endPublic('attempt-1', { answers: [] });

    expect(deps.attemptRepo.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'attempt-1',
          guestName: expect.anything(),
          status: AttemptStatus.DOING,
        }),
      }),
    );
    expect(deps.studentAnswerRepo.delete).toHaveBeenCalledWith({
      attemptId: 'attempt-1',
    });
    expect(result).toEqual(
      expect.objectContaining({
        attemptId: 'attempt-1',
        status: AttemptStatus.SUBMITTED,
        totalQuestions: 0,
        answeredQuestions: 0,
        score: 0,
      }),
    );
  });

  it('admin xem được đáp án học sinh đã chọn, học sinh chỉ xem bài của mình', async () => {
    const deps = createServiceDependencies();
    const service = createService({
      ...deps,
      studentAnswerRepo: {
        ...deps.studentAnswerRepo,
        find: jest
          .fn()
          .mockResolvedValue([
            { id: 'sa-1', questionId: 'q-1', answerId: 'b', isCorrect: false },
          ]),
      },
      questionBankQuestionPayloadService: {
        buildQuestionBankQuestionPayload: jest.fn().mockResolvedValue({
          answersByQuestionId: new Map([
            ['q-1', [{ id: 'a', isCorrect: true }, { id: 'b' }]],
          ]),
        }),
      },
    } as any);
    const question = { id: 'q-1', type: QuestionType.SINGLE_CHOICE };
    deps.attemptRepo.findOne.mockResolvedValue({
      id: 'attempt-1',
      studentId: 'student-1',
      questionBankId: 'bank-1',
      status: AttemptStatus.SUBMITTED,
    });
    deps.questionBankQuestionRepo.find.mockResolvedValue([
      { questionId: 'q-1', orderNo: 1, points: 1 },
    ]);
    deps.questionRepo.find.mockResolvedValue([question]);
    jest
      .spyOn(service as any, 'loadQuestionChain')
      .mockResolvedValue([question]);
    jest
      .spyOn(service as any, 'loadAnswerChain')
      .mockImplementation((id) => Promise.resolve([{ id }]));

    const result = await service.review('attempt-1', {
      userId: 'admin-1',
      userType: UserType.ADMIN,
    });

    expect(deps.attemptRepo.findOne).toHaveBeenLastCalledWith({
      where: { id: 'attempt-1' },
    });
    expect(result.questions[0].answers).toEqual([
      expect.objectContaining({ id: 'a', isCorrect: true, isSelected: false }),
      expect.objectContaining({ id: 'b', isCorrect: false, isSelected: true }),
    ]);

    deps.attemptRepo.findOne.mockResolvedValue(null);
    await expect(
      service.review('attempt-1', {
        userId: 'student-2',
        userType: UserType.STUDENT,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(deps.attemptRepo.findOne).toHaveBeenLastCalledWith({
      where: { id: 'attempt-1', studentId: 'student-2' },
    });
  });

  it('không tạo bài làm khi lớp của học sinh không học môn của đề', async () => {
    const deps = createServiceDependencies();
    const service = createService(deps);
    deps.questionBankService.findOne.mockResolvedValue({ id: 'bank-1' });
    deps.subjectService.ensureCanTakeExam.mockRejectedValue(
      new ForbiddenException(),
    );

    await expect(
      service.start(
        { questionBankId: 'bank-1' },
        { userId: 'student-1', userType: UserType.STUDENT },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(deps.attemptRepo.save).not.toHaveBeenCalled();
  });
});

function createServiceDependencies() {
  const deps = {
    attemptRepo: {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      manager: {} as any,
    },
    studentRepo: {
      create: jest.fn((value) => value),
      save: jest.fn((value) => value),
    },
    userRepo: {
      create: jest.fn((value) => value),
      save: jest.fn((value) => value),
    },
    studentGroupRepo: {
      findOne: jest.fn(),
    },
    schoolRepo: {
      findOne: jest.fn(),
    },
    questionBankQuestionRepo: {
      find: jest.fn(),
    },
    questionRepo: { find: jest.fn() },
    answerRepo: { find: jest.fn() },
    studentAnswerRepo: {
      delete: jest.fn(),
      save: jest.fn(),
      create: jest.fn(),
    },
    studentService: {},
    questionBankService: {
      findOne: jest.fn(),
    },
    questionBankQuestionPayloadService: {},
    examSetService: {
      findOne: jest.fn(),
    },
    examSetQuestionBankService: {},
    subjectService: {
      ensureCanTakeExam: jest.fn(),
    },
  };

  const repositories = new Map<unknown, unknown>([
    [AttemptEntity, deps.attemptRepo],
    [StudentEntity, deps.studentRepo],
    [UserEntity, deps.userRepo],
    [StudentGroupEntity, deps.studentGroupRepo],
    [SchoolEntity, deps.schoolRepo],
  ]);
  const queryRunner = {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
    manager: {
      getRepository: jest.fn((entity) => repositories.get(entity)),
    },
  };
  deps.attemptRepo.manager = {
    connection: {
      createQueryRunner: jest.fn(() => queryRunner),
    },
  };

  return { ...deps, queryRunner };
}

function createService(deps = createServiceDependencies()): AttemptService {
  return new AttemptService(
    deps.attemptRepo as any,
    deps.studentRepo as any,
    deps.userRepo as any,
    deps.studentGroupRepo as any,
    deps.schoolRepo as any,
    deps.questionBankQuestionRepo as any,
    deps.questionRepo as any,
    deps.answerRepo as any,
    deps.studentAnswerRepo as any,
    deps.studentService as any,
    deps.questionBankService as any,
    deps.questionBankQuestionPayloadService as any,
    deps.examSetService as any,
    deps.examSetQuestionBankService as any,
    deps.subjectService as any,
  );
}
