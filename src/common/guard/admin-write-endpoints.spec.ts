import { ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { AttemptController } from 'src/attempt/attempt.controller';
import { StudentAnswerController } from 'src/student-answer/student-answer.controller';
import { UserType } from 'src/common/enum/user-type.enum';
import { RolesGuard } from './roles.guard';

// Chỉ admin được tạo, sửa, xóa trực tiếp bài làm và câu trả lời
describe.each([AttemptController, StudentAnswerController])(
  'quyền ghi của %p',
  (controller) => {
    it.each(['create', 'update', 'remove'])('%s chỉ dành cho admin', (name) => {
      const handler = (controller.prototype as any)[name];
      expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toContain(
        RolesGuard,
      );
      const can = (userType: UserType) =>
        new RolesGuard(new Reflector()).canActivate({
          getHandler: () => handler,
          getClass: () => controller,
          switchToHttp: () => ({ getRequest: () => ({ user: { userType } }) }),
        } as any);
      expect(can(UserType.ADMIN)).toBe(true);
      for (const type of [UserType.STUDENT, UserType.TEACHER])
        expect(() => can(type)).toThrow(ForbiddenException);
    });
  },
);
