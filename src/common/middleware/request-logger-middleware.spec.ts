import { Logger } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import type { Response } from 'express';
import { UserType } from '../enum/user-type.enum';
import { RequestLogService } from '../../request-log/request-log.service';
import { RequestLoggerMiddleware } from './request-logger-middleware';

describe('RequestLoggerMiddleware', () => {
  const userId = '6e28d82c-58a5-408d-9dd8-d7105ad6d804';
  const authorization = 'Bearer synthetic-test-token';
  const create = jest.fn<Promise<void>, [string, string | null]>();
  const middleware = new RequestLoggerMiddleware({
    create,
  } as unknown as RequestLogService);

  function makeRequest(method: string, authorization?: string) {
    const req = {
      method,
      headers: { authorization },
      originalUrl: '/example',
      ip: '127.0.0.1',
      body: null,
    } as unknown as Parameters<RequestLoggerMiddleware['use']>[0];
    const res = Object.assign(new EventEmitter(), {
      statusCode: 200,
    }) as unknown as Response;
    return { req, res, next: jest.fn() };
  }

  beforeEach(() => {
    create.mockReset().mockResolvedValue(undefined);
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('che mật khẩu trong body được ghi log', () => {
    const { req, res, next } = makeRequest('PATCH');
    req.body = { username: 'a', password: 'p1', newPassword: 'p2' };
    middleware.use(req, res, next);

    expect(console.log).toHaveBeenCalledWith(
      '➡️ REQUEST IN',
      expect.objectContaining({
        body: '{"username":"a","password":"***","newPassword":"***"}',
      }),
    );
  });

  it('ghép UUID với console và chỉ ghi sau khi guard đã gắn user', () => {
    const { req, res, next } = makeRequest('GET', authorization);
    middleware.track(req, res);
    middleware.use(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(create).not.toHaveBeenCalled();
    expect(req.requestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(console.log).toHaveBeenCalledWith('➡️ REQUEST IN', {
      requestId: req.requestId,
      method: 'GET',
      url: '/example',
      ip: '127.0.0.1',
      body: null,
      token: authorization,
    });

    req.user = { userId, userType: UserType.ADMIN };
    res.emit('finish');
    res.emit('finish');
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(req.requestId, userId);
    expect(console.log).toHaveBeenCalledTimes(1);
  });

  it('ghi userId null và giữ body của POST mà không thêm token', () => {
    const { req, res, next } = makeRequest('POST', authorization);
    req.body = { test: true };
    middleware.use(req, res, next);
    res.emit('finish');

    expect(create).toHaveBeenCalledWith(req.requestId, null);
    expect(console.log).toHaveBeenCalledWith('➡️ REQUEST IN', {
      requestId: req.requestId,
      method: 'POST',
      url: '/example',
      ip: '127.0.0.1',
      body: '{"test":true}',
    });
  });

  it('ghi request đã kết thúc trước middleware Nest', () => {
    const { req, res } = makeRequest('GET');
    middleware.track(req, res);
    res.emit('finish');

    expect(create).toHaveBeenCalledWith(req.requestId, null);
    expect(console.log).toHaveBeenCalledWith(
      '➡️ REQUEST IN',
      expect.objectContaining({ requestId: req.requestId, token: null }),
    );
  });

  it('ghi userId null cho 401 kể cả khi user đã được gắn trước đó', () => {
    const { req, res, next } = makeRequest('GET');
    middleware.use(req, res, next);
    req.user = { userId, userType: UserType.ADMIN };
    res.statusCode = 401;
    res.emit('finish');

    expect(create).toHaveBeenCalledWith(req.requestId, null);
  });

  it('bắt lỗi insert sau khi gửi response', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    create.mockRejectedValueOnce(new Error('Lỗi kết nối giả lập'));
    const { req, res, next } = makeRequest('GET');
    middleware.use(req, res, next);

    expect(() => res.emit('finish')).not.toThrow();
    await Promise.resolve();
    expect(warn).toHaveBeenCalledWith(
      `Không thể lưu request log ${req.requestId}`,
    );
    expect(res.statusCode).toBe(200);
  });
});
