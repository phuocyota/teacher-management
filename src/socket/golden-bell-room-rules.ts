import type { GoldenBellRoom, GoldenBellStudent } from './golden-bell.types';

// Thời gian ân hạn (ms) cho đáp án gửi sát giờ do độ trễ mạng.
export const GOLDEN_BELL_ANSWER_GRACE_MS = 1000;
export const DEFAULT_GOLDEN_BELL_QUESTION_SECONDS = 15;

// Các trường kết quả thi do server quản lý; snapshot của máy giáo viên không được ghi đè.
const STUDENT_RESULT_FIELDS = [
  'status',
  'lastQuestionNo',
  'answerId',
  'answerQuestionNo',
  'correctCount',
  'wrongCount',
  'eliminatedReason',
  'eliminatedAt',
  'eliminatedQuestionNo',
  'resumeFromQuestionNo',
  'revivalCount',
  'revivedAt',
] as const;

// Các trường cấp phòng chỉ server được đặt.
const SERVER_ROOM_FIELDS = [
  'roomId',
  'code',
  'questionBankId',
  'roomMode',
  'status',
  'createdAt',
  'expiresAt',
  'endedAt',
  'revision',
  'serverNow',
  'students',
  'questionStartedAt',
] as const;

export type GoldenBellAnswerErrorMessage =
  | 'Room has ended'
  | 'Question mismatch'
  | 'Question closed'
  | 'Question not started'
  | 'Student not found'
  | 'Student eliminated'
  | 'Waiting after revival'
  | 'Already answered'
  | 'Invalid answer';

export type GoldenBellAnswerInput = {
  studentId: string;
  questionNo: number;
  questionId: string;
  answerId: string;
};

export type GoldenBellAnswerResult =
  | { ok: true; room: GoldenBellRoom; student: GoldenBellStudent }
  | { ok: false; message: GoldenBellAnswerErrorMessage };

export const getGoldenBellQuestionId = (question: unknown): string => {
  if (!question || typeof question !== 'object' || !('id' in question)) {
    return '';
  }
  const id = (question as { id?: unknown }).id;
  return typeof id === 'string' || typeof id === 'number' ? String(id) : '';
};

const omitFields = <T extends object>(
  value: T | undefined,
  fields: readonly string[],
): Partial<T> => {
  if (!value) return {};
  const result = { ...value } as Record<string, unknown>;
  for (const field of fields) delete result[field];
  return result as Partial<T>;
};

// Đóng dấu phiên bản và giờ server cho mỗi lần lưu phòng.
export const stampGoldenBellRoom = (
  previous: GoldenBellRoom | undefined,
  next: GoldenBellRoom,
  now: number,
): GoldenBellRoom => ({
  ...next,
  revision: (previous?.revision || 0) + 1,
  serverNow: new Date(now).toISOString(),
});

// Câu đã phát nhưng giáo viên chưa bấm bắt đầu: chưa tính giờ, chưa nhận đáp án.
export const isGoldenBellQuestionAwaitingStart = (
  room: GoldenBellRoom,
): boolean =>
  Boolean(room.currentQuestion) &&
  !room.questionEndedAt &&
  room.questionAwaitingStart === true;

// Câu hỏi còn nhận đáp án hay không (tính theo giờ server).
export const isGoldenBellAnswerWindowOpen = (
  room: GoldenBellRoom,
  now: number,
): boolean => {
  if (!room.currentQuestion || room.questionEndedAt) return false;
  if (room.answerRevealed === true) return false;
  const startedAt = Date.parse(room.questionStartedAt || '');
  if (!Number.isFinite(startedAt)) return true;
  const durationMs =
    (room.questionDurationSeconds || DEFAULT_GOLDEN_BELL_QUESTION_SECONDS) *
    1000;
  return now <= startedAt + durationMs + GOLDEN_BELL_ANSWER_GRACE_MS;
};

const answeredQuestion = (student: GoldenBellStudent, questionNo: number) =>
  (student.status === 'passed' && student.lastQuestionNo === questionNo) ||
  (student.status === 'eliminated' &&
    student.eliminatedQuestionNo === questionNo);

const getQuestionAnswers = (
  question: unknown,
): { id: string; isCorrect?: boolean }[] => {
  if (!question || typeof question !== 'object') return [];
  const answers = (question as { answers?: unknown }).answers;
  if (!Array.isArray(answers)) return [];
  return answers.filter(
    (answer): answer is { id: string; isCorrect?: boolean } =>
      Boolean(answer) &&
      typeof answer === 'object' &&
      typeof (answer as { id?: unknown }).id === 'string',
  );
};

// Chấm đáp án của một học sinh trên server; chỉ cập nhật đúng học sinh đó.
// Quy tắc giống applyGoldenBellAnswer ở FE: được đổi đáp án khi đáp án chưa công bố.
export const applyGoldenBellStudentAnswer = (
  room: GoldenBellRoom,
  input: GoldenBellAnswerInput,
  now: number,
): GoldenBellAnswerResult => {
  if (room.status === 'FINISHED' || room.status === 'EXPIRED') {
    return { ok: false, message: 'Room has ended' };
  }
  const questionNo = room.questionNo || 0;
  if (
    !room.currentQuestion ||
    getGoldenBellQuestionId(room.currentQuestion) !== input.questionId ||
    questionNo !== input.questionNo
  ) {
    return { ok: false, message: 'Question mismatch' };
  }
  if (isGoldenBellQuestionAwaitingStart(room)) {
    return { ok: false, message: 'Question not started' };
  }
  if (!isGoldenBellAnswerWindowOpen(room, now)) {
    return { ok: false, message: 'Question closed' };
  }
  const student = room.students?.find((item) => item.id === input.studentId);
  if (!student) return { ok: false, message: 'Student not found' };
  if ((student.resumeFromQuestionNo || 0) > questionNo) {
    return { ok: false, message: 'Waiting after revival' };
  }
  const hasAnswered = answeredQuestion(student, questionNo);
  if (student.status === 'eliminated' && !hasAnswered) {
    return { ok: false, message: 'Student eliminated' };
  }
  // Phòng cũ không có answerRevealed: không cho đổi đáp án (giữ hành vi cũ).
  if (hasAnswered && room.answerRevealed !== false) {
    return { ok: false, message: 'Already answered' };
  }
  const answer = getQuestionAnswers(room.currentQuestion).find(
    (item) => item.id === input.answerId,
  );
  if (!answer) return { ok: false, message: 'Invalid answer' };
  if (hasAnswered && student.answerId === answer.id) {
    return { ok: true, room, student };
  }

  const previousIsCorrect = hasAnswered ? student.status === 'passed' : null;
  const correctCount = Math.max(
    0,
    (student.correctCount || 0) - (previousIsCorrect === true ? 1 : 0),
  );
  const wrongCount = Math.max(
    0,
    (student.wrongCount || 0) - (previousIsCorrect === false ? 1 : 0),
  );
  const base = {
    ...student,
    answerId: answer.id,
    answerQuestionNo: questionNo,
    lastQuestionNo: questionNo,
  };
  const nextStudent: GoldenBellStudent =
    answer.isCorrect === true
      ? {
          ...base,
          status: 'passed',
          correctCount: correctCount + 1,
          wrongCount,
          eliminatedReason: null,
          eliminatedAt: null,
          eliminatedQuestionNo: null,
        }
      : {
          ...base,
          status: 'eliminated',
          eliminatedReason: 'wrong-answer',
          eliminatedAt: new Date(now).toISOString(),
          eliminatedQuestionNo: questionNo,
          correctCount,
          wrongCount: wrongCount + 1,
        };

  return {
    ok: true,
    student: nextStudent,
    room: {
      ...room,
      students: room.students!.map((item) =>
        item.id === nextStudent.id ? nextStudent : item,
      ),
    },
  };
};

export type GoldenBellSyncMergeResult =
  | { ok: true; room: GoldenBellRoom }
  | { ok: false; message: 'Stale room state' };

// Gộp snapshot do máy giáo viên gửi lên với trạng thái trên server.
// Server giữ kết quả thi của học sinh; giáo viên chỉ điều khiển câu hỏi, công bố đáp án, reset.
export const mergeGoldenBellTeacherSync = (
  currentRoom: GoldenBellRoom,
  requestedRoom: GoldenBellRoom,
  now: number,
): GoldenBellSyncMergeResult => {
  const currentQuestionNo = currentRoom.questionNo || 0;
  const requestedQuestionNo = requestedRoom.questionNo || 0;
  const isRoomReset =
    Boolean(currentRoom.currentQuestion) && !requestedRoom.currentQuestion;
  const isNewQuestion =
    !isRoomReset &&
    Boolean(requestedRoom.currentQuestion) &&
    (getGoldenBellQuestionId(currentRoom.currentQuestion) !==
      getGoldenBellQuestionId(requestedRoom.currentQuestion) ||
      currentQuestionNo !== requestedQuestionNo);

  // Snapshot cũ (câu trước) đến muộn: bỏ qua để không tua ngược phòng.
  // Câu số 1 với câu hỏi khác là "phát lại từ đầu" (reset rồi phát câu đầu).
  if (
    isNewQuestion &&
    requestedQuestionNo <= currentQuestionNo &&
    requestedQuestionNo !== 1
  ) {
    return { ok: false, message: 'Stale room state' };
  }

  const requestedStudents = requestedRoom.students || [];
  const currentStudents = currentRoom.students || [];
  const requestedById = new Map(requestedStudents.map((s) => [s.id, s]));
  const knownIds = new Set(currentStudents.map((s) => s.id));
  // Học sinh join sau snapshot của giáo viên vẫn được giữ lại.
  const merged: GoldenBellStudent[] = [
    ...currentStudents.map((student) => ({
      ...student,
      ...omitFields(requestedById.get(student.id), STUDENT_RESULT_FIELDS),
    })),
    ...requestedStudents.filter((student) => !knownIds.has(student.id)),
  ];

  const students = merged.map((student): GoldenBellStudent => {
    if (isRoomReset) {
      return {
        ...student,
        status: 'active',
        lastQuestionNo: 0,
        correctCount: 0,
        wrongCount: 0,
        eliminatedReason: null,
        eliminatedAt: null,
        eliminatedQuestionNo: null,
        resumeFromQuestionNo: 0,
        revivalCount: 0,
        revivedAt: undefined,
      };
    }
    if (isNewQuestion && student.status !== 'eliminated') {
      return { ...student, status: 'active', lastQuestionNo: 0 };
    }
    return student;
  });

  const roomFields = omitFields(requestedRoom, SERVER_ROOM_FIELDS);
  const isSameQuestion = !isRoomReset && !isNewQuestion;
  const nowIso = new Date(now).toISOString();
  // Đã bắt đầu tính giờ thì snapshot cũ không đưa câu về trạng thái chờ được.
  const questionAwaitingStart =
    Boolean(requestedRoom.currentQuestion) &&
    requestedRoom.questionAwaitingStart === true &&
    (isNewQuestion || currentRoom.questionAwaitingStart === true);
  const room: GoldenBellRoom = {
    ...currentRoom,
    ...roomFields,
    students,
    usedQuestionIds: requestedRoom.usedQuestionIds || [],
    status: requestedRoom.currentQuestion ? 'RUNNING' : 'WAITING',
    endedAt: null,
    questionDurationSeconds:
      requestedRoom.questionDurationSeconds ||
      currentRoom.questionDurationSeconds,
    // Giờ bắt đầu câu do server đóng dấu để mọi máy đếm ngược giống nhau.
    questionAwaitingStart,
    questionStartedAt:
      requestedRoom.currentQuestion && !questionAwaitingStart
        ? isSameQuestion && currentRoom.questionStartedAt
          ? currentRoom.questionStartedAt
          : nowIso
        : undefined,
    questionEndedAt: isSameQuestion
      ? currentRoom.questionEndedAt || requestedRoom.questionEndedAt || null
      : null,
    answerRevealed:
      isSameQuestion && currentRoom.answerRevealed === true
        ? true
        : requestedRoom.answerRevealed,
  };
  return { ok: true, room };
};
