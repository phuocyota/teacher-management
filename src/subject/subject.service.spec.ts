import { ForbiddenException } from '@nestjs/common';
import { UserType } from 'src/common/enum/user-type.enum';
import { SubjectService } from './subject.service';

describe('SubjectService - quyền làm đề theo môn của lớp', () => {
  const student = { userId: 'student-1', userType: UserType.STUDENT };

  function createService(groupSubjects: string[], examSubjects: string[][]) {
    const query = jest
      .fn()
      .mockResolvedValueOnce(groupSubjects.map((subjectId) => ({ subjectId })))
      .mockResolvedValueOnce(
        examSubjects.map((subjectIds) => ({ subjectIds })),
      );
    return { service: new SubjectService({ query } as any), query };
  }

  it('không giới hạn khách, người không phải học sinh và lớp chưa gán môn', async () => {
    const { service, query } = createService([], []);
    await expect(service.getAllowedSubjectIds(null)).resolves.toBeNull();
    await expect(
      service.getAllowedSubjectIds({ userId: 'a', userType: UserType.ADMIN }),
    ).resolves.toBeNull();
    expect(query).not.toHaveBeenCalled();
    await expect(service.getAllowedSubjectIds(student)).resolves.toBeNull();
  });

  it.each([
    ['đúng môn', ['KNS'], [['KNS']], true],
    ['khác môn', ['KNS'], [['STEM']], false],
    ['bộ đề ghép nhưng thiếu một môn', ['KNS'], [['KNS', 'AI']], false],
    ['bộ đề ghép và học đủ môn', ['KNS', 'AI'], [['KNS', 'AI']], true],
    ['đề không gắn môn', ['KNS'], [[]], true],
    ['đề thuộc nhiều bộ, có một bộ đúng môn', ['KNS'], [['AI'], ['KNS']], true],
  ])('%s', async (_name, groupSubjects, examSubjects, allowed) => {
    const { service } = createService(groupSubjects, examSubjects);
    const result = service.ensureCanTakeExam(student, 'bank-1');
    if (allowed) {
      await expect(result).resolves.toBeUndefined();
    } else {
      await expect(result).rejects.toBeInstanceOf(ForbiddenException);
    }
  });
});
