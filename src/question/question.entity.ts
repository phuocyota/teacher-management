import { Entity, Column, OneToMany } from 'typeorm';
import { BaseEntity } from 'src/common/sql/base.entity';
import { ContentTypes } from 'src/common/enum/content-type.enum';
import { AnswerEntity } from 'src/answer/answer.entity';
import { QuestionType } from './enum/question-type.enum';
import { QuestionDifficulty } from './enum/question-difficulty.enum';

@Entity('question')
export class QuestionEntity extends BaseEntity {
  @Column({
    name: 'question_type',
    type: 'enum',
    enum: QuestionType,
    default: QuestionType.SINGLE_CHOICE,
    nullable: false,
  })
  type!: QuestionType;

  @Column({
    name: 'content_type',
    type: 'enum',
    enum: ContentTypes,
    nullable: false,
  })
  contentType: ContentTypes;

  @Column({ name: 'content', type: 'text', nullable: false })
  content: string;

  @Column({ name: 'meta', type: 'jsonb', nullable: true })
  meta?: Record<string, unknown> | null;

  @Column({ name: 'next_content', type: 'uuid', nullable: true })
  nextContent?: string;

  @Column({ name: 'is_root', type: 'boolean', default: true })
  isRoot!: boolean;

  // Câu chưa gắn nhãn được coi là câu dễ.
  @Column({
    name: 'difficulty',
    type: 'enum',
    enum: QuestionDifficulty,
    default: QuestionDifficulty.EASY,
    nullable: false,
  })
  difficulty!: QuestionDifficulty;

  @OneToMany(() => AnswerEntity, (answer) => answer.question)
  answers: AnswerEntity[];
}
