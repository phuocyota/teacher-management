import {
  type INestApplication,
  Controller,
  Get,
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { Express, NextFunction, Request, Response } from 'express';
import { sign } from 'jsonwebtoken';
import { IncomingMessage, ServerResponse } from 'node:http';
import type { Socket } from 'node:net';
import { PassThrough } from 'node:stream';
import { AuthService } from '../auth/auth.service';
import { Public } from '../common/decorator/public.decorator';
import { UserType } from '../common/enum/user-type.enum';
import { AuthGuard } from '../common/guard/auth.guard';
import { SuccessResponseInterceptor } from '../common/interceptors/success-response.interceptor';
import { RequestLoggerMiddleware } from '../common/middleware/request-logger-middleware';
import { RequestLogEntity } from './request-log.entity';
import { RequestLogModule } from './request-log.module';
import { RequestLogService } from './request-log.service';

@Controller('public')
class PublicTestController {
  @Get()
  @Public()
  findAll() {
    return [];
  }
}

@Module({
  imports: [RequestLogModule],
  controllers: [PublicTestController],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    {
      provide: AuthService,
      useValue: { isTokenAlive: () => Promise.resolve({ alive: true }) },
    },
    RequestLoggerMiddleware,
  ],
})
class RequestLogTestModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLoggerMiddleware).forRoutes('*');
  }
}

describe('GET /request-log', () => {
  const jwtSecret = 'request-log-test-secret';
  const userId = '6e28d82c-58a5-408d-9dd8-d7105ad6d804';
  const create = jest.fn().mockResolvedValue(undefined);
  const findAll = jest.fn().mockResolvedValue({
    data: [],
    total: 0,
    page: 2,
    size: 5,
  });
  let app: INestApplication;

  async function get(path: string, role?: UserType, token?: string) {
    // Chạy pipeline Nest và Express qua luồng bộ nhớ, không mở cổng.
    const stream = new PassThrough();
    const socket = stream as unknown as Socket;
    const req = new IncomingMessage(socket);
    req.method = 'GET';
    req.url = path;
    const bearer = role ? sign({ userId, userType: role }, jwtSecret) : token;
    if (bearer) req.headers.authorization = `Bearer ${bearer}`;
    req.push(null);

    const res = new ServerResponse(req);
    res.assignSocket(socket);
    res.useChunkedEncodingByDefault = false;
    const chunks: Buffer[] = [];
    stream.on('data', (chunk: Buffer) => chunks.push(chunk));
    const express = app.getHttpAdapter().getInstance() as Express;
    await new Promise<void>((resolve) => {
      res.once('finish', resolve);
      express(req, res);
    });
    stream.destroy();

    const body = Buffer.concat(chunks).toString().split('\r\n\r\n')[1];
    return { status: res.statusCode, body: JSON.parse(body) as unknown };
  }

  beforeAll(async () => {
    jest.replaceProperty(process, 'env', {
      ...process.env,
      JWT_SECRET: jwtSecret,
    });
    jest.spyOn(console, 'log').mockImplementation(() => undefined);

    const module = await Test.createTestingModule({
      imports: [RequestLogTestModule],
    })
      .overrideProvider(getRepositoryToken(RequestLogEntity))
      .useValue({})
      .overrideProvider(RequestLogService)
      .useValue({ create, findAll })
      .compile();

    app = module.createNestApplication();
    const requestLogger = app.get(RequestLoggerMiddleware);
    app.use((req: Request, res: Response, next: NextFunction) => {
      requestLogger.track(req, res);
      next();
    });
    app.use('/early', (_req: Request, res: Response) => res.json([]));
    app.useGlobalInterceptors(new SuccessResponseInterceptor());
    await app.init();
  });

  beforeEach(() => jest.clearAllMocks());

  afterAll(async () => {
    await app?.close();
    jest.restoreAllMocks();
  });

  it.each([UserType.ADMIN, UserType.ADMIN_LONG_AN])(
    'trả phân trang cho %s và chuyển query string sang đúng kiểu',
    async (role) => {
      const from = '2026-12-01T00:00:00+07:00';
      const to = '2026-12-03';
      const params = new URLSearchParams({
        page: '2',
        size: '5',
        userId,
        from,
        to,
      });

      await expect(get(`/request-log?${params}`, role)).resolves.toMatchObject({
        status: 200,
        body: { success: true, data: { data: [], page: 2, size: 5, total: 0 } },
      });
      expect(findAll).toHaveBeenCalledWith({
        page: 2,
        size: 5,
        userId,
        from,
        to,
      });
      expect(create).toHaveBeenCalledWith(expect.any(String), userId);
    },
  );

  it('trả 403 cho user ngoài nhóm admin', async () => {
    await expect(get('/request-log', UserType.TEACHER)).resolves.toMatchObject({
      status: 403,
    });
    expect(findAll).not.toHaveBeenCalled();
    expect(create).toHaveBeenCalledWith(expect.any(String), userId);
  });

  it('trả 401 và ghi userId null cho token sai', async () => {
    await expect(
      get('/request-log', undefined, 'invalid-token'),
    ).resolves.toMatchObject({
      status: 401,
    });
    expect(findAll).not.toHaveBeenCalled();
    expect(create).toHaveBeenCalledWith(expect.any(String), null);
  });

  it.each(['/public', '/early'])(
    'ghi đúng một dòng ẩn danh cho %s dù có Authorization',
    async (path) => {
      await expect(get(path, UserType.ADMIN)).resolves.toMatchObject({
        status: 200,
      });
      expect(create).toHaveBeenCalledTimes(1);
      expect(create).toHaveBeenCalledWith(expect.any(String), null);
      expect(console.log).toHaveBeenCalledTimes(1);
    },
  );

  it.each(['page=1.5', 'userId=invalid', 'from=2026-02-30', 'to=2026'])(
    'trả 400 cho query không hợp lệ %s',
    async (query) => {
      await expect(
        get(`/request-log?${query}`, UserType.ADMIN),
      ).resolves.toMatchObject({
        status: 400,
      });
      expect(findAll).not.toHaveBeenCalled();
    },
  );

  it('công bố endpoint và các filter trong Swagger', () => {
    const config = new DocumentBuilder()
      .addBearerAuth(undefined, 'access-token')
      .build();
    const { paths } = SwaggerModule.createDocument(app, config);
    const endpoint = paths['/request-log'].get;
    expect(endpoint?.security).toEqual([{ 'access-token': [] }]);
    expect(
      endpoint?.parameters
        ?.flatMap((parameter) =>
          'name' in parameter && parameter.in === 'query'
            ? [parameter.name]
            : [],
        )
        .sort(),
    ).toEqual(['from', 'page', 'size', 'to', 'userId']);
  });
});
