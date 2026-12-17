import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { RequestLogService } from '../../request-log/request-log.service';
import type { JwtPayload } from '../interface/jwt-payload.interface';

const requestLogged = Symbol('requestLogged');

interface LoggedRequest extends Request {
  requestId?: string;
  user?: JwtPayload;
  [requestLogged]?: boolean;
}

@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger(RequestLoggerMiddleware.name);

  constructor(private readonly requestLogService: RequestLogService) {}

  track(req: LoggedRequest, res: Response): string {
    if (req.requestId) return req.requestId;

    const requestId = randomUUID();
    req.requestId = requestId;

    res.once('finish', () => {
      // Ghi cả các request kết thúc trước middleware Nest, như CORS và file tĩnh.
      if (!req[requestLogged]) this.logRequest(req, requestId);

      const userId = res.statusCode === 401 ? null : (req.user?.userId ?? null);
      void this.requestLogService.create(requestId, userId).catch(() => {
        this.logger.warn(`Không thể lưu request log ${requestId}`);
      });
    });

    return requestId;
  }

  use(req: LoggedRequest, res: Response, next: NextFunction) {
    this.logRequest(req, this.track(req, res));
    next();
  }

  private logRequest(req: LoggedRequest, requestId: string): void {
    req[requestLogged] = true;
    console.log('➡️ REQUEST IN', {
      requestId,
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
      body: req.body
        ? JSON.stringify(req.body, (key, value: unknown) =>
            /password/i.test(key) ? '***' : value,
          )
        : null,
      ...(req.method === 'GET'
        ? { token: req.headers.authorization ?? null }
        : {}),
    });
  }
}
