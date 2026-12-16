import { BadRequestException } from '@nestjs/common';
import { ContentTypes } from 'src/common/enum/content-type.enum';
import { QuestionType } from 'src/question/enum/question-type.enum';
import {
  ImportedContentPart,
  ParsedQuestionBlock,
} from '../types/question-bank-import.types';
import { normalizeImportSignature } from './question-import-text.utils';
import { appendLineToParts } from './question-parser.utils';

export type SpecialQuestionKind = 'matching' | 'ordering' | 'text_input';

interface SpecialItem {
  key: string;
  text: string;
}

export interface SpecialQuestionDraft {
  kind: SpecialQuestionKind;
  number: number;
  pageNumber: number;
  stemParts: ImportedContentPart[];
  // MATCHING dùng cả hai cột; ORDERING chỉ dùng leftItems.
  leftItems: SpecialItem[];
  rightItems: SpecialItem[];
  activeItems: SpecialItem[] | null;
  keyText: string | null;
}

const SPECIAL_FORMATS: Record<string, SpecialQuestionKind> = {
  MATCHING: 'matching',
  ORDERING: 'ordering',
  TEXT_INPUT: 'text_input',
};

// Chỉ nhận nhãn "CÂU n:" để không nhầm mục "1. ..." là câu hỏi mới.
const QUESTION_PATTERN = /^(?:C\s*[ÂA]\s*U|Question)\s*(\d+)\s*[:.]\s*(.*)$/iu;
const KEY_PATTERN = /^[ĐD]\s*[ÁA]\s*P\s*[ÁA]\s*N\s*:\s*(.*)$/iu;
const ITEM_PATTERN = /^(\d+|[a-z])\s*[.)]\s*(.+)$/iu;

export function getSpecialQuestionKind(
  format?: string,
): SpecialQuestionKind | null {
  return (format && SPECIAL_FORMATS[format.replace(/\s+/g, '')]) || null;
}

export function startSpecialQuestion(
  kind: SpecialQuestionKind,
  line: string,
  pageNumber: number,
): SpecialQuestionDraft | null {
  const match = line.normalize('NFC').match(QUESTION_PATTERN);
  if (!match) {
    return null;
  }

  const draft: SpecialQuestionDraft = {
    kind,
    number: Number.parseInt(match[1], 10),
    pageNumber,
    stemParts: [],
    leftItems: [],
    rightItems: [],
    activeItems: null,
    keyText: null,
  };
  if (match[2]) {
    appendLineToParts(draft.stemParts, match[2]);
  }
  return draft;
}

export function appendSpecialQuestionLine(
  draft: SpecialQuestionDraft,
  line: string,
  pageNumber: number,
): void {
  const text = line.normalize('NFC');
  if (text === String(pageNumber)) {
    return;
  }

  const keyMatch = text.match(KEY_PATTERN);
  if (keyMatch) {
    draft.keyText = keyMatch[1].trim();
    return;
  }
  if (draft.keyText !== null) {
    draft.keyText = `${draft.keyText} ${text}`.trim();
    return;
  }

  if (draft.kind === 'matching') {
    const column = normalizeImportSignature(text).match(
      /^c\s*o\s*t\s*([ab])\s*:?$/,
    );
    if (column) {
      draft.activeItems =
        column[1] === 'a' ? draft.leftItems : draft.rightItems;
      return;
    }
  }

  const items = draft.kind === 'ordering' ? draft.leftItems : draft.activeItems;
  const itemMatch = items && text.match(ITEM_PATTERN);
  if (items && itemMatch) {
    items.push({ key: itemMatch[1].toLowerCase(), text: itemMatch[2].trim() });
    return;
  }
  if (items?.length) {
    // Dòng bị xuống hàng của mục liền trước.
    items[items.length - 1].text += ` ${text}`;
    return;
  }

  appendLineToParts(draft.stemParts, text);
}

export function finalizeSpecialQuestion(
  draft: SpecialQuestionDraft,
): ParsedQuestionBlock {
  const [stem] = draft.stemParts;
  if (stem?.contentType !== ContentTypes.TEXT) {
    throw new BadRequestException(`Câu ${draft.number} thiếu nội dung câu hỏi`);
  }

  const block = {
    number: draft.number,
    pageNumber: draft.pageNumber,
    stemParts: draft.stemParts,
    answers: [],
    kind: draft.kind,
    answerKeyText: draft.keyText || undefined,
  };

  if (draft.kind === 'matching') {
    stem.meta = { leftItems: draft.leftItems, rightItems: draft.rightItems };
    return {
      ...block,
      questionType: QuestionType.MATCHING,
      keyAnswers: buildMatchingAnswers(draft),
    };
  }

  if (draft.kind === 'ordering') {
    stem.meta = { items: draft.leftItems };
    return {
      ...block,
      questionType: QuestionType.ORDERING,
      keyAnswers: buildOrderingAnswers(draft),
    };
  }

  // Câu tự luận được phép không có đáp án.
  return {
    ...block,
    questionType: QuestionType.TEXT_INPUT,
    keyAnswers: (draft.keyText ?? '')
      .split('|')
      .map((item) => item.trim())
      .filter(Boolean)
      .map((content) => ({ content, contentType: ContentTypes.TEXT })),
  };
}

function buildMatchingAnswers(
  draft: SpecialQuestionDraft,
): ImportedContentPart[] {
  const left = indexItems(draft, draft.leftItems, 'CỘT A');
  const right = indexItems(draft, draft.rightItems, 'CỘT B');
  const pairs = splitKey(draft, /[,;]/).map((pair) => {
    const match = pair.match(/^(\w+)\s*[-–—]\s*(\w+)$/);
    const leftItem = match && left.get(match[1]);
    const rightItem = match && right.get(match[2]);
    if (!leftItem || !rightItem) {
      throw new BadRequestException(
        `Câu ${draft.number} có cặp nối không hợp lệ: ${pair}`,
      );
    }
    return { leftItem, rightItem };
  });

  if (
    pairs.length !== left.size ||
    new Set(pairs.map((pair) => pair.leftItem.key)).size !== left.size
  ) {
    throw new BadRequestException(
      `Câu ${draft.number}: mỗi mục CỘT A phải có đúng một cặp nối trong ĐÁP ÁN`,
    );
  }

  return pairs.map(({ leftItem, rightItem }) => ({
    content: `${leftItem.text} - ${rightItem.text}`,
    contentType: ContentTypes.TEXT,
    meta: {
      leftKey: leftItem.key,
      leftText: leftItem.text,
      rightKey: rightItem.key,
      rightText: rightItem.text,
    },
  }));
}

function buildOrderingAnswers(
  draft: SpecialQuestionDraft,
): ImportedContentPart[] {
  const items = indexItems(draft, draft.leftItems, 'danh sách sắp xếp');
  const keys = splitKey(draft, /[-–—,;]/);

  if (
    keys.length !== items.size ||
    new Set(keys).size !== items.size ||
    keys.some((key) => !items.has(key))
  ) {
    throw new BadRequestException(
      `Câu ${draft.number}: ĐÁP ÁN phải liệt kê mỗi mục cần sắp xếp đúng một lần`,
    );
  }

  return keys.map((key, index) => ({
    content: items.get(key)!.text,
    contentType: ContentTypes.TEXT,
    meta: { position: index + 1, label: key },
  }));
}

function indexItems(
  draft: SpecialQuestionDraft,
  items: SpecialItem[],
  name: string,
): Map<string, SpecialItem> {
  const result = new Map(items.map((item) => [item.key, item]));
  if (items.length < 2) {
    throw new BadRequestException(
      `Câu ${draft.number}: ${name} phải có ít nhất 2 mục`,
    );
  }
  if (result.size !== items.length) {
    throw new BadRequestException(
      `Câu ${draft.number}: ${name} bị trùng ký hiệu mục`,
    );
  }
  return result;
}

function splitKey(draft: SpecialQuestionDraft, separator: RegExp): string[] {
  if (!draft.keyText) {
    throw new BadRequestException(`Câu ${draft.number} thiếu ĐÁP ÁN`);
  }
  return draft.keyText
    .toLowerCase()
    .split(separator)
    .map((item) => item.trim())
    .filter(Boolean);
}
