import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { ContentTypes } from 'src/common/enum/content-type.enum';
import { QuestionType } from 'src/question/enum/question-type.enum';
import { QuestionDifficulty } from 'src/question/enum/question-difficulty.enum';

export class QuestionBankResponseDto extends BaseDto {
  @ApiProperty({
    description: 'Ma ngan hang cau hoi (code)',
    example: 'QB-1001',
  })
  code!: string;

  @ApiProperty({
    description: 'Ten ngan hang cau hoi',
    example: 'De thi hoc ky 1',
  })
  name!: string;

  @ApiProperty({
    description: 'Tong so cau hoi',
    example: 40,
    required: false,
  })
  totalQuestions?: number;

  @ApiProperty({
    description: 'Thoi gian gioi han (phut)',
    example: 60,
    required: false,
  })
  timeLimit?: number;

  @ApiProperty({
    description: 'So lan lam bai toi da',
    example: 3,
    required: false,
  })
  maxAttempts?: number;

  @ApiProperty({
    description: 'Tong diem cua ky thi',
    example: 100,
  })
  totalMarks!: number;

  @ApiProperty({
    description: 'Ngay dien ra ky thi',
    example: '2026-02-15',
  })
  examDate!: string;

  @ApiProperty({
    description: 'ID lop hoc ma ngan hang cau hoi thuoc ve',
    example: '2233abe3-1961-4af5-a482-542f1227d844',
    required: false,
  })
  classId?: string;

  @ApiProperty({
    description: 'ID bo de thi ma ngan hang cau hoi dang duoc gan vao',
    example: '3233abe3-1961-4af5-a482-542f1227d844',
    required: false,
    nullable: true,
  })
  examSetId?: string | null;

  @ApiProperty({
    description: 'Hinh anh lien quan den ngan hang cau hoi',
    example: 'https://example.com/image.jpg',
    required: false,
  })
  image?: string;
}

export class QuestionBankListResponseDto extends PaginationResponseDto<QuestionBankResponseDto> {
  @ApiProperty({
    description: 'Danh sach ngan hang cau hoi',
    type: [QuestionBankResponseDto],
  })
  declare data: QuestionBankResponseDto[];
}

export class QuestionBankDetailAnswerDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  questionId!: string;

  @ApiProperty()
  content!: string;

  @ApiProperty({ enum: ContentTypes })
  contentType!: ContentTypes;

  @ApiProperty({ required: false, nullable: true })
  isCorrect?: boolean | null;

  @ApiProperty({
    required: false,
    nullable: true,
    description: 'ID phần nội dung tiếp theo của đáp án (đáp án nhiều phần)',
  })
  nextContent?: string | null;

  @ApiProperty({ required: false, nullable: true })
  meta?: Record<string, unknown> | null;
}

export class QuestionBankDetailContentPartDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  content!: string;

  @ApiProperty({ enum: ContentTypes })
  contentType!: ContentTypes;
}

export class QuestionBankDetailQuestionDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  questionBankId!: string;

  @ApiProperty({ required: false, nullable: true })
  sectionId?: string | null;

  @ApiProperty()
  content!: string;

  @ApiProperty({ enum: ContentTypes })
  contentType!: ContentTypes;

  @ApiProperty()
  orderNo!: number;

  @ApiProperty()
  point!: number;

  @ApiProperty({ enum: QuestionType })
  type!: QuestionType;

  @ApiProperty({ enum: QuestionDifficulty, description: 'Độ khó câu hỏi' })
  difficulty!: QuestionDifficulty;

  @ApiProperty({ type: [QuestionBankDetailAnswerDto] })
  answers!: QuestionBankDetailAnswerDto[];

  @ApiProperty({
    type: [QuestionBankDetailContentPartDto],
    required: false,
    description:
      'Toàn bộ nội dung câu hỏi theo thứ tự (phần gốc + các phần nối qua next_content, ví dụ hình ảnh)',
  })
  chain?: QuestionBankDetailContentPartDto[];
}

export class QuestionBankDetailSectionDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ required: false, nullable: true })
  instruction?: string | null;

  @ApiProperty()
  orderNo!: number;

  @ApiProperty({ required: false, nullable: true, type: Object })
  meta?: Record<string, unknown> | null;

  @ApiProperty({ type: [QuestionBankDetailQuestionDto] })
  questions!: QuestionBankDetailQuestionDto[];
}

export class QuestionBankDetailResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: [QuestionBankDetailQuestionDto] })
  questions!: QuestionBankDetailQuestionDto[];

  @ApiProperty({ type: [QuestionBankDetailSectionDto] })
  sections!: QuestionBankDetailSectionDto[];
}
