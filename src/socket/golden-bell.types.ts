export type GoldenBellStudent = {
  id: string;
  name: string;
  status?: 'active' | 'passed' | 'eliminated';
  joinedAt?: string;
  lastQuestionNo?: number;
  correctCount?: number;
  wrongCount?: number;
  eliminatedReason?: 'wrong-answer' | 'timeout' | null;
  eliminatedAt?: string | null;
  eliminatedQuestionNo?: number | null;
  resumeFromQuestionNo?: number;
  revivedAt?: string;
  revivalCount?: number;
  answerId?: string | null;
  answerQuestionNo?: number | null;
  [key: string]: unknown;
};

// ONLINE: đồng hồ chạy ngay khi phát câu; BOARD: thi bảng đen, chờ giáo viên bấm giờ.
export type GoldenBellRoomMode = 'ONLINE' | 'BOARD';

export type GoldenBellRoom = {
  roomId?: string;
  code?: string;
  questionBankId?: string;
  roomMode?: GoldenBellRoomMode;
  currentQuestion?: unknown;
  questionNo?: number;
  usedQuestionIds?: string[];
  students?: GoldenBellStudent[];
  questionStartedAt?: string;
  // Câu đã phát nhưng chờ giáo viên bấm bắt đầu tính giờ (MC đang đọc câu hỏi).
  questionAwaitingStart?: boolean;
  questionDurationSeconds?: number;
  questionEndedAt?: string | null;
  status?: 'WAITING' | 'RUNNING' | 'FINISHED' | 'EXPIRED';
  createdAt?: string;
  expiresAt?: string;
  endedAt?: string | null;
  podiumSelections?: Record<string, string | null>;
  answerRevealed?: boolean;
  answerRevealedAt?: string | null;
  // Tăng mỗi lần server lưu phòng; client bỏ qua bản có revision nhỏ hơn.
  revision?: number;
  // Giờ server lúc gửi, để client bù lệch đồng hồ.
  serverNow?: string;
  [key: string]: unknown;
};

export type GoldenBellCreateRoomPayload = {
  questionBankId?: string;
  roomMode?: GoldenBellRoomMode;
};

export type GoldenBellJoinPayload = {
  roomId?: string;
  student?: GoldenBellStudent;
  initialRoom?: GoldenBellRoom;
};

export type GoldenBellSyncPayload = {
  roomId?: string;
  room?: GoldenBellRoom;
};

export type GoldenBellEndRoomPayload = {
  roomId?: string;
};

export type GoldenBellAnswerPayload = {
  roomId?: string;
  studentId?: string;
  questionNo?: number;
  questionId?: string;
  answerId?: string;
};

export type GoldenBellReviveStudentPayload = {
  roomId?: string;
  studentId?: string;
};
