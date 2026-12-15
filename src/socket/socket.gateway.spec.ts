import { SocketGateway } from './socket.gateway';
import { GoldenBellRoomStateService } from './golden-bell-room-state.service';
import { GoldenBellRoom } from './golden-bell.types';
import { Socket } from 'socket.io';
import * as jwt from 'jsonwebtoken';

describe('Golden Bell revival', () => {
  let gateway: SocketGateway;
  let room: GoldenBellRoom;
  let save: jest.Mock;
  let emit: jest.Mock;
  const client = (userType = 'TEACHER') =>
    ({
      handshake: {
        auth: {
          token: jwt.sign({ userType }, process.env.JWT_SECRET || 'secretKey'),
        },
      },
      rooms: new Set(['golden-bell:123456']),
      join: jest.fn(),
    }) as unknown as Socket;

  beforeEach(() => {
    jest.useFakeTimers();
    room = {
      roomId: '123456',
      status: 'RUNNING',
      questionNo: 2,
      currentQuestion: { id: 'q2' },
      questionStartedAt: new Date().toISOString(),
      questionDurationSeconds: 15,
      students: [
        {
          id: 'out',
          name: 'Out',
          status: 'eliminated',
          lastQuestionNo: 2,
          correctCount: 1,
          wrongCount: 1,
          eliminatedReason: 'wrong-answer',
        },
        { id: 'other', name: 'Other', status: 'active', lastQuestionNo: 0 },
      ],
    };
    save = jest.fn(async (_id, next) => {
      room = next;
    });
    emit = jest.fn();
    gateway = new SocketGateway({
      find: jest.fn(async () => room),
      save,
      runExclusive: async (_id, operation) => operation(),
    } as unknown as GoldenBellRoomStateService);
    gateway.server = { to: jest.fn(() => ({ emit })) } as never;
  });
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });
  const revive = (socket = client(), studentId = 'out') =>
    gateway.handleGoldenBellReviveStudent(socket, {
      roomId: '123456',
      studentId,
    });

  it('persists and broadcasts revival for the next question, retaining scores', async () => {
    const other = room.students![1];
    expect((await revive()).ok).toBe(true);
    expect(room.students![0]).toMatchObject({
      status: 'active',
      lastQuestionNo: 2,
      resumeFromQuestionNo: 3,
      revivalCount: 1,
      correctCount: 1,
      wrongCount: 1,
      eliminatedReason: null,
    });
    expect(room.students![1]).toBe(other);
    expect(save).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith('golden-bell:room-state', room);
    expect((await revive()).ok).toBe(false);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('skips the old timeout and permits answering the next question', async () => {
    await revive();
    await jest.advanceTimersByTimeAsync(15000);
    expect(room.students![0].status).toBe('active');
    expect(room.students![1].status).toBe('eliminated');
    const next = {
      ...room,
      questionNo: 3,
      currentQuestion: { id: 'q3' },
      questionStartedAt: new Date().toISOString(),
      questionEndedAt: null,
      students: room.students!.map((s) =>
        s.id === 'out' ? { ...s, lastQuestionNo: 0 } : s,
      ),
    };
    await gateway.handleGoldenBellSync(client(), {
      roomId: '123456',
      room: {
        ...next,
        currentQuestion: { id: 'q3', answers: [{ id: 'a1', isCorrect: true }] },
      },
    });
    const answer = await gateway.handleGoldenBellAnswer(client('STUDENT'), {
      roomId: '123456',
      studentId: 'out',
      questionNo: 3,
      questionId: 'q3',
      answerId: 'a1',
    });
    expect(answer.ok).toBe(true);
    expect(room.students![0]).toMatchObject({
      status: 'passed',
      lastQuestionNo: 3,
      correctCount: 2,
    });
  });

  it('times a revived student out normally when they do not answer the next question', async () => {
    await revive();
    await gateway.handleGoldenBellSync(client(), {
      roomId: '123456',
      room: {
        ...room,
        questionNo: 3,
        currentQuestion: { id: 'q3' },
        questionStartedAt: new Date().toISOString(),
      },
    });
    await jest.advanceTimersByTimeAsync(15000);
    expect(room.students![0]).toMatchObject({
      status: 'eliminated',
      lastQuestionNo: 3,
      eliminatedReason: 'timeout',
    });
  });

  it('ignores stale sync and reconnect snapshots after revival', async () => {
    const stale = structuredClone(room);
    await revive();
    await gateway.handleGoldenBellSync(client(), {
      roomId: '123456',
      room: stale,
    });
    expect(room.students![0].status).toBe('active');
    await gateway.handleGoldenBellJoin(client(), {
      roomId: '123456',
      student: stale.students![0],
    });
    expect(room.students![0]).toMatchObject({
      status: 'active',
      revivalCount: 1,
      resumeFromQuestionNo: 3,
    });
    const answer = {
      ...room,
      students: room.students!.map((s) => ({
        ...s,
        status: 'passed' as const,
      })),
    };
    await gateway.handleGoldenBellSync(client(), {
      roomId: '123456',
      room: answer,
    });
    expect(room.students![0].status).toBe('active');
  });

  it('chỉ giáo viên được sync phòng; đáp án phải gửi từ socket trong phòng', async () => {
    const stale = structuredClone(room);
    stale.currentQuestion = null;
    expect(
      (
        await gateway.handleGoldenBellSync(client('STUDENT'), {
          roomId: '123456',
          room: stale,
        })
      ).ok,
    ).toBe(false);
    const outsider = client('STUDENT');
    outsider.rooms.clear();
    expect(
      (
        await gateway.handleGoldenBellAnswer(outsider, {
          roomId: '123456',
          studentId: 'other',
          questionNo: 2,
          questionId: 'q2',
          answerId: 'x',
        })
      ).ok,
    ).toBe(false);
    expect(save).not.toHaveBeenCalled();
  });

  it('rejects invalid credentials, students and sockets outside the room', async () => {
    expect((await revive(client('STUDENT'))).ok).toBe(false);
    const invalid = client();
    invalid.handshake.auth.token = 'invalid';
    expect((await revive(invalid)).ok).toBe(false);
    const outsider = client();
    outsider.rooms.clear();
    expect((await revive(outsider)).ok).toBe(false);
    expect((await revive(client(), 'missing')).ok).toBe(false);
    expect(save).not.toHaveBeenCalled();
  });

  it.each(['FINISHED', 'EXPIRED'] as const)(
    'rejects a %s room',
    async (status) => {
      room.status = status;
      expect((await revive()).ok).toBe(false);
      expect(save).not.toHaveBeenCalled();
    },
  );

  it('relays frontend rankings only to the matching room without writing the database', async () => {
    room.status = 'FINISHED';
    room.endedAt = new Date().toISOString();
    const response = await gateway.handleGoldenBellPodiumResult(client(), {
      roomId: '123456',
      endedAt: room.endedAt,
      selections: { 1: 'out', 2: 'other', 3: null },
    });
    expect(response.ok).toBe(true);
    expect(gateway.server.to).toHaveBeenCalledWith('golden-bell:123456');
    expect(emit).toHaveBeenCalledWith(
      'golden-bell:podium-result',
      expect.objectContaining({
        roomId: '123456',
        room: expect.objectContaining({
          podiumSelections: { 1: 'out', 2: 'other', 3: null },
        }),
      }),
    );
    expect(save).not.toHaveBeenCalled();
    const rejoined = await gateway.handleGoldenBellJoin(client(), {
      roomId: '123456',
    });
    expect(rejoined.room?.podiumSelections?.[1]).toBe('out');
  });

  it('does not calculate ranks or impose the frontend edit timer on relayed results', async () => {
    room.status = 'FINISHED';
    room.endedAt = new Date(Date.now() - 120_000).toISOString();
    expect(
      (
        await gateway.handleGoldenBellPodiumResult(client(), {
          roomId: '123456',
          endedAt: room.endedAt,
          selections: { 1: 'out' },
        })
      ).ok,
    ).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });

  it('rejects result messages from students, outside the room or for a different match', async () => {
    room.status = 'FINISHED';
    room.endedAt = new Date().toISOString();
    const payload = {
      roomId: '123456',
      endedAt: room.endedAt,
      selections: { 1: 'out' },
    };
    expect(
      (await gateway.handleGoldenBellPodiumResult(client('STUDENT'), payload))
        .ok,
    ).toBe(false);
    const outsider = client();
    outsider.rooms.clear();
    expect(
      (await gateway.handleGoldenBellPodiumResult(outsider, payload)).ok,
    ).toBe(false);
    expect(
      (
        await gateway.handleGoldenBellPodiumResult(client(), {
          ...payload,
          endedAt: 'old-match',
        })
      ).ok,
    ).toBe(false);
    expect(emit).not.toHaveBeenCalled();
  });

  it('does not broadcast success if persistence fails', async () => {
    save.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(revive()).rejects.toThrow('database unavailable');
    expect(emit).not.toHaveBeenCalled();
  });

  it('chờ MC đọc câu hỏi: chỉ hẹn giờ loại sau khi giáo viên bấm bắt đầu', async () => {
    await gateway.handleGoldenBellSync(client(), {
      roomId: '123456',
      room: {
        ...room,
        questionNo: 3,
        currentQuestion: { id: 'q3' },
        questionAwaitingStart: true,
      },
    });
    await jest.advanceTimersByTimeAsync(120_000);
    expect(room.questionStartedAt).toBeUndefined();
    expect(room.students![1].status).toBe('active');

    await gateway.handleGoldenBellSync(client(), {
      roomId: '123456',
      room: { ...room, questionAwaitingStart: false },
    });
    await jest.advanceTimersByTimeAsync(14_000);
    expect(room.students![1].status).toBe('active');
    await jest.advanceTimersByTimeAsync(1_000);
    expect(room.questionEndedAt).toBeTruthy();
    expect(room.students![1]).toMatchObject({
      status: 'eliminated',
      eliminatedReason: 'timeout',
    });
  });

  it.each([
    ['BOARD', 'BOARD'],
    ['ONLINE', 'ONLINE'],
    [undefined, 'ONLINE'],
    ['khác', 'ONLINE'],
  ])('tạo phòng với loại %s thì lưu %s', async (roomMode, expected) => {
    const create = new SocketGateway({
      find: jest.fn(async () => null),
      save,
      runExclusive: async (_id, operation) => operation(),
    } as unknown as GoldenBellRoomStateService);
    create.server = gateway.server;
    const response = await create.handleGoldenBellCreateRoom(client(), {
      questionBankId: 'bank',
      roomMode: roomMode as GoldenBellRoom['roomMode'],
    });
    expect(response).toMatchObject({ ok: true, room: { roomMode: expected } });
  });

  it('sync của giáo viên không đổi được loại phòng', async () => {
    room = { ...room, roomMode: 'BOARD' };
    await gateway.handleGoldenBellSync(client(), {
      roomId: '123456',
      room: { ...room, roomMode: 'ONLINE', currentQuestion: null },
    });
    expect(room.roomMode).toBe('BOARD');
  });

  it('phòng thi bảng từ chối học sinh nhưng vẫn cho sân thi đấu vào', async () => {
    room = { ...room, roomMode: 'BOARD' };
    const before = room.students;
    await expect(
      gateway.handleGoldenBellJoin(client('STUDENT'), {
        roomId: '123456',
        student: { id: 'new', name: 'New' },
      }),
    ).resolves.toEqual({
      ok: false,
      message: 'Board room does not accept students',
    });
    expect(room.students).toEqual(before);
    await expect(
      gateway.handleGoldenBellJoin(client('STUDENT'), { roomId: '123456' }),
    ).resolves.toMatchObject({ ok: true });
  });
});
