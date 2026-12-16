/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { ContentTypes } from 'src/common/enum/content-type.enum';
import { PageContent } from '../types/question-bank-import.types';
import { QuestionParserService } from './question-parser.service';
import { StructuredExamParserService } from './structured-exam-parser.service';

describe('StructuredExamParserService', () => {
  const service = new StructuredExamParserService(new QuestionParserService());

  it('parses groups, shared content, audio labels and inline answer keys', async () => {
    const result = await service.parsePages([
      page([
        'PART 1. READING',
        'Choose A, B, C or D.',
        'NHÓM Câu 1-1',
        'DẠNG READING',
        'ĐOẠN VĂN:',
        'Shared passage',
        'CÂU 1: First question',
        'A. One',
        'B. Two',
        'C. Three',
        'D. Four',
        'ĐÁP ÁN: B',
        'PART 2. LISTENING',
        'NHÓM Câu 2-2',
        'DẠNG LISTENING',
        'AUDIO Audio 001',
        'GHI CHÚ: Play twice',
        'CÂU 2: Second question',
        'A. One',
        'B. Two',
        'C. Three',
        'D. Four',
        'ĐÁP ÁN: C',
      ]),
    ]);

    expect(result.document.questions).toHaveLength(2);
    expect(result.document.answerKey).toEqual({ 1: 'B', 2: 'C' });
    expect(
      result.document.questions.map((item) => item.sectionOrderNo),
    ).toEqual([1, 2]);
    expect(result.sections).toEqual([
      expect.objectContaining({
        orderNo: 1,
        instruction: 'Shared passage',
        meta: expect.objectContaining({
          importSource: 'ZIP',
          questionRange: { from: 1, to: 1 },
          questionFormat: 'READING',
        }),
      }),
      expect.objectContaining({
        orderNo: 2,
        instruction: 'Play twice',
        meta: expect.objectContaining({
          questionFormat: 'LISTENING',
          audio: { label: 'Audio 001' },
        }),
      }),
    ]);
  });

  it('rejects a group with a missing question in its declared range', async () => {
    await expect(
      service.parsePages([
        page([
          'PART 1. READING',
          'NHÓM Câu 1-2',
          'DẠNG READING',
          'CÂU 1: First question',
          'A. One',
          'B. Two',
          'C. Three',
          'D. Four',
          'ĐÁP ÁN: B',
        ]),
      ]),
    ).rejects.toThrow('NHÓM Câu 1-2 thiếu câu 2');
  });

  it('parses multiple correct labels', async () => {
    const { document } = await service.parsePages([
      page([
        'NHÓM Câu 1-1',
        'DẠNG: MULTIPLE_CHOICE',
        'CÂU 1: Pick fruits',
        'A. Apple',
        'B. Desk',
        'C. Banana',
        'D. Pen',
        'ĐÁP ÁN: A, C',
      ]),
    ]);

    expect(document.questions[0]).toEqual(
      expect.objectContaining({
        questionType: 'MULTIPLE_CHOICE',
        correctLabels: ['A', 'C'],
      }),
    );
  });

  it('parses matching, ordering and text input groups', async () => {
    const { document } = await service.parsePages([
      page([
        'NHÓM Câu 1-1',
        'DẠNG: MATCHING',
        'CÂU 1: Nối cột A với cột B',
        'CỘT A:',
        '1. dog',
        '2. cat that is',
        'very small',
        'CỘT B:',
        'a. mèo',
        'b. chó',
        'c. gà',
        'ĐÁP ÁN: 1-b, 2-a',
        'NHÓM Câu 2-2',
        'DẠNG: ORDERING',
        'CÂU 2: Sắp xếp',
        '1. second',
        '2. first',
        '3. third',
        'ĐÁP ÁN: 2-1-3',
        'NHÓM Câu 3-4',
        'DẠNG: TEXT_INPUT',
        'CÂU 3: She ____ a doctor.',
        'ĐÁP ÁN: is | is now',
        'CÂU 4: Write about yourself.',
      ]),
    ]);
    const [matching, ordering, textInput, essay] = document.questions;

    expect(matching.questionType).toBe('MATCHING');
    expect(matching.stemParts[0].meta).toEqual({
      leftItems: [
        { key: '1', text: 'dog' },
        { key: '2', text: 'cat that is very small' },
      ],
      rightItems: [
        { key: 'a', text: 'mèo' },
        { key: 'b', text: 'chó' },
        { key: 'c', text: 'gà' },
      ],
    });
    expect(matching.keyAnswers?.[0].meta).toEqual({
      leftKey: '1',
      leftText: 'dog',
      rightKey: 'b',
      rightText: 'chó',
    });
    expect(ordering.questionType).toBe('ORDERING');
    expect(ordering.keyAnswers?.map((item) => item.content)).toEqual([
      'first',
      'second',
      'third',
    ]);
    expect(ordering.keyAnswers?.[0].meta).toEqual({ position: 1, label: '2' });
    expect(textInput.questionType).toBe('TEXT_INPUT');
    expect(textInput.keyAnswers?.map((item) => item.content)).toEqual([
      'is',
      'is now',
    ]);
    expect(essay.keyAnswers).toEqual([]);
  });

  it.each([
    ['1-b', 'mỗi mục CỘT A phải có đúng một cặp nối'],
    ['1-b, 2-z', 'cặp nối không hợp lệ: 2-z'],
  ])('rejects invalid matching key %s', async (key, message) => {
    await expect(
      service.parsePages([
        page([
          'NHÓM Câu 1-1',
          'DẠNG: MATCHING',
          'CÂU 1: Nối',
          'CỘT A:',
          '1. dog',
          '2. cat',
          'CỘT B:',
          'a. mèo',
          'b. chó',
          `ĐÁP ÁN: ${key}`,
        ]),
      ]),
    ).rejects.toThrow(message);
  });

  it('rejects an ordering key that skips an item', async () => {
    await expect(
      service.parsePages([
        page([
          'NHÓM Câu 1-1',
          'DẠNG: ORDERING',
          'CÂU 1: Sắp xếp',
          '1. a',
          '2. b',
          '3. c',
          'ĐÁP ÁN: 2-1',
        ]),
      ]),
    ).rejects.toThrow('đúng một lần');
  });
});

function page(lines: string[]): PageContent {
  return {
    pageNumber: 1,
    lines: lines.map((content, index) => ({
      x: 10,
      y: index * 10,
      fragments: [
        {
          kind: 'text',
          content,
          contentType: ContentTypes.TEXT,
          x: 10,
          y: index * 10,
          width: 100,
          height: 10,
          pageNumber: 1,
          order: index,
        } as any,
      ],
    })),
  };
}
