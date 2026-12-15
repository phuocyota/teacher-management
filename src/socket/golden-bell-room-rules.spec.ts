import {
  applyGoldenBellStudentAnswer,
  mergeGoldenBellTeacherSync,
  stampGoldenBellRoom,
} from './golden-bell-room-rules';
import type { GoldenBellRoom } from './golden-bell.types';

const NOW = Date.parse('2026-12-07T08:00:10.000Z');
const question = {
  id: 'q1',
  answers: [
    { id: 'right', isCorrect: true },
    { id: 'wrong', isCorrect: false },
  ],
};

const baseRoom = (): GoldenBellRoom => ({
  roomId: '123456',
  status: 'RUNNING',
  questionNo: 1,
  currentQuestion: question,
  questionStartedAt: '2026-12-07T08:00:00.000Z',
  questionDurationSeconds: 20,
  questionEndedAt: null,
  answerRevealed: false,
  revision: 5,
  students: [
    {
      id: 'a',
      name: 'A',
      status: 'active',
      lastQuestionNo: 0,
      correctCount: 0,
      wrongCount: 0,
    },
    {
      id: 'b',
      name: 'B',
      status: 'active',
      lastQuestionNo: 0,
      correctCount: 0,
      wrongCount: 0,
    },
  ],
});

const answer = (
  room: GoldenBellRoom,
  studentId: string,
  answerId: string,
  now = NOW,
) =>
  applyGoldenBellStudentAnswer(
    room,
    { studentId, questionNo: 1, questionId: 'q1', answerId },
    now,
  );

describe('applyGoldenBellStudentAnswer', () => {
  it('chấm trên server và chỉ cập nhật đúng học sinh trả lời', () => {
    const room = baseRoom();
    const result = answer(room, 'a', 'right');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.student).toMatchObject({
      status: 'passed',
      lastQuestionNo: 1,
      correctCount: 1,
      answerId: 'right',
    });
    expect(result.room.students![1]).toBe(room.students![1]);
  });

  it('đổi đáp án sai sang đúng trước khi hết giờ thì không bị loại, điểm được bù trừ', () => {
    const first = answer(baseRoom(), 'a', 'wrong');
    if (!first.ok) throw new Error(first.message);
    expect(first.student.status).toBe('eliminated');
    const second = answer(first.room, 'a', 'right');
    if (!second.ok) throw new Error(second.message);
    expect(second.student).toMatchObject({
      status: 'passed',
      correctCount: 1,
      wrongCount: 0,
      eliminatedReason: null,
    });
  });

  it('hai học sinh trả lời liên tiếp không ghi đè nhau', () => {
    const a = answer(baseRoom(), 'a', 'right');
    if (!a.ok) throw new Error(a.message);
    const b = answer(a.room, 'b', 'wrong');
    if (!b.ok) throw new Error(b.message);
    expect(b.room.students!.map((s) => s.status)).toEqual([
      'passed',
      'eliminated',
    ]);
  });

  it('từ chối khi hết giờ, đã công bố đáp án, sai câu hoặc đáp án lạ', () => {
    expect(answer(baseRoom(), 'a', 'right', NOW + 20_000)).toEqual({
      ok: false,
      message: 'Question closed',
    });
    expect(
      answer({ ...baseRoom(), answerRevealed: true }, 'a', 'right'),
    ).toEqual({ ok: false, message: 'Question closed' });
    expect(
      applyGoldenBellStudentAnswer(
        baseRoom(),
        { studentId: 'a', questionNo: 2, questionId: 'q1', answerId: 'right' },
        NOW,
      ),
    ).toEqual({ ok: false, message: 'Question mismatch' });
    expect(answer(baseRoom(), 'a', 'other')).toEqual({
      ok: false,
      message: 'Invalid answer',
    });
    expect(answer(baseRoom(), 'missing', 'right')).toEqual({
      ok: false,
      message: 'Student not found',
    });
  });

  it('nhận đáp án gửi trễ trong thời gian ân hạn 1 giây', () => {
    expect(answer(baseRoom(), 'a', 'right', NOW + 10_500).ok).toBe(true);
  });

  it('từ chối học sinh đã bị loại từ câu trước và học sinh đang chờ sau hồi sinh', () => {
    const room = baseRoom();
    room.students![0] = {
      ...room.students![0],
      status: 'eliminated',
      eliminatedQuestionNo: 0,
    };
    room.students![1] = { ...room.students![1], resumeFromQuestionNo: 2 };
    expect(answer(room, 'a', 'right')).toEqual({
      ok: false,
      message: 'Student eliminated',
    });
    expect(answer(room, 'b', 'right')).toEqual({
      ok: false,
      message: 'Waiting after revival',
    });
  });

  it('phòng cũ không có answerRevealed thì không cho đổi đáp án', () => {
    const room = { ...baseRoom(), answerRevealed: undefined };
    const first = answer(room, 'a', 'wrong');
    if (!first.ok) throw new Error(first.message);
    expect(answer(first.room, 'a', 'right')).toEqual({
      ok: false,
      message: 'Already answered',
    });
  });
});

describe('mergeGoldenBellTeacherSync', () => {
  it('snapshot cũ của giáo viên không ghi đè kết quả đã chấm và không xoá học sinh mới join', () => {
    const teacherSnapshot = baseRoom();
    const answered = answer(baseRoom(), 'b', 'right');
    if (!answered.ok) throw new Error(answered.message);
    const serverRoom = {
      ...answered.room,
      students: [
        ...answered.room.students!,
        { id: 'c', name: 'C', status: 'active' as const },
      ],
    };
    const merged = mergeGoldenBellTeacherSync(
      serverRoom,
      { ...teacherSnapshot, answerRevealed: true },
      NOW,
    );
    if (!merged.ok) throw new Error(merged.message);
    expect(merged.room.students!.map((s) => [s.id, s.status])).toEqual([
      ['a', 'active'],
      ['b', 'passed'],
      ['c', 'active'],
    ]);
    expect(merged.room.answerRevealed).toBe(true);
    expect(merged.room.questionStartedAt).toBe(serverRoom.questionStartedAt);
  });

  it('câu mới: server đóng dấu giờ bắt đầu, người qua câu trở lại active, người bị loại giữ nguyên', () => {
    const a = answer(baseRoom(), 'a', 'right');
    if (!a.ok) throw new Error(a.message);
    const b = answer(a.room, 'b', 'wrong');
    if (!b.ok) throw new Error(b.message);
    const merged = mergeGoldenBellTeacherSync(
      b.room,
      {
        ...baseRoom(),
        questionNo: 2,
        currentQuestion: { id: 'q2' },
        questionStartedAt: '2000-01-01T00:00:00.000Z',
        answerRevealed: false,
      },
      NOW,
    );
    if (!merged.ok) throw new Error(merged.message);
    expect(merged.room.questionStartedAt).toBe(new Date(NOW).toISOString());
    expect(merged.room.questionEndedAt).toBeNull();
    expect(merged.room.students!.map((s) => s.status)).toEqual([
      'active',
      'eliminated',
    ]);
    expect(merged.room.students![0].correctCount).toBe(1);
  });

  it('bỏ qua snapshot của câu trước đến muộn', () => {
    const current = {
      ...baseRoom(),
      questionNo: 3,
      currentQuestion: { id: 'q3' },
    };
    expect(
      mergeGoldenBellTeacherSync(
        current,
        { ...baseRoom(), questionNo: 2, currentQuestion: { id: 'q2' } },
        NOW,
      ),
    ).toEqual({ ok: false, message: 'Stale room state' });
  });

  it('cùng câu: không mở lại câu đã đóng và không huỷ công bố đáp án', () => {
    const closed = {
      ...baseRoom(),
      questionEndedAt: '2026-12-07T08:00:20.000Z',
      answerRevealed: true,
    };
    const merged = mergeGoldenBellTeacherSync(
      closed,
      { ...baseRoom(), questionEndedAt: null, answerRevealed: false },
      NOW,
    );
    if (!merged.ok) throw new Error(merged.message);
    expect(merged.room.questionEndedAt).toBe(closed.questionEndedAt);
    expect(merged.room.answerRevealed).toBe(true);
  });

  it('reset phòng đưa mọi học sinh về trạng thái ban đầu', () => {
    const b = answer(baseRoom(), 'b', 'wrong');
    if (!b.ok) throw new Error(b.message);
    const merged = mergeGoldenBellTeacherSync(
      b.room,
      { ...baseRoom(), currentQuestion: null, questionNo: 0 },
      NOW,
    );
    if (!merged.ok) throw new Error(merged.message);
    expect(merged.room.status).toBe('WAITING');
    expect(
      merged.room.students!.every(
        (s) => s.status === 'active' && s.wrongCount === 0,
      ),
    ).toBe(true);
  });
});

describe('stampGoldenBellRoom', () => {
  it('tăng revision và gắn giờ server', () => {
    const stamped = stampGoldenBellRoom(baseRoom(), baseRoom(), NOW);
    expect(stamped.revision).toBe(6);
    expect(stamped.serverNow).toBe(new Date(NOW).toISOString());
    expect(stampGoldenBellRoom(undefined, {}, NOW).revision).toBe(1);
  });
});

describe('chờ giáo viên bắt đầu tính giờ', () => {
  const dispatch = () => {
    const merged = mergeGoldenBellTeacherSync(
      { ...baseRoom(), currentQuestion: { id: 'q0' }, questionNo: 0 },
      {
        ...baseRoom(),
        questionStartedAt: undefined,
        questionAwaitingStart: true,
      },
      NOW,
    );
    if (!merged.ok) throw new Error(merged.message);
    return merged.room;
  };

  it('phát câu chưa đặt giờ và chưa nhận đáp án', () => {
    const room = dispatch();
    expect(room.questionStartedAt).toBeUndefined();
    expect(room.questionAwaitingStart).toBe(true);
    expect(answer(room, 'a', 'right')).toEqual({
      ok: false,
      message: 'Question not started',
    });
  });

  it('bắt đầu thì đặt giờ server; snapshot cũ không dừng hay đặt lại giờ', () => {
    const waiting = dispatch();
    const started = mergeGoldenBellTeacherSync(
      waiting,
      { ...waiting, questionAwaitingStart: false },
      NOW + 60_000,
    );
    if (!started.ok) throw new Error(started.message);
    const startedAt = new Date(NOW + 60_000).toISOString();
    expect(started.room.questionStartedAt).toBe(startedAt);
    expect(answer(started.room, 'a', 'right', NOW + 61_000).ok).toBe(true);

    const stale = mergeGoldenBellTeacherSync(
      started.room,
      waiting,
      NOW + 65_000,
    );
    if (!stale.ok) throw new Error(stale.message);
    expect(stale.room.questionStartedAt).toBe(startedAt);
    expect(stale.room.questionAwaitingStart).toBe(false);
  });
});
