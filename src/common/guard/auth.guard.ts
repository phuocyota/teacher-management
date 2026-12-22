import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as jwt from 'jsonwebtoken';
import { IS_PUBLIC_KEY } from '../decorator/public.decorator';
import { JwtPayload } from '../interface/jwt-payload.interface';
import { ERROR_MESSAGES } from '../constant/error-messages.constant';
import { AuthService } from 'src/auth/auth.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Check if route is marked as public
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers['authorization'];

    if (!authHeader) {
      throw new UnauthorizedException(
        ERROR_MESSAGES.MISSING_AUTHORIZATION_HEADER,
      );
    }

    const token = authHeader.replace('Bearer ', '');

    let decoded: JwtPayload;
    try {
      const secret = process.env.JWT_SECRET || 'secretKey';
      decoded = jwt.verify(token, secret) as JwtPayload;

      // Validate required fields
      if (!decoded.userId || !decoded.userType) {
        throw new UnauthorizedException(ERROR_MESSAGES.INVALID_TOKEN_STRUCTURE);
      }
    } catch (err) {
      throw new UnauthorizedException(ERROR_MESSAGES.INVALID_TOKEN);
    }

    // Token phải còn trong bảng token. Để ngoài try để lỗi DB không bị trả thành 401.
    const { alive } = await this.authService.isTokenAlive(token);
    if (!alive) {
      throw new UnauthorizedException(ERROR_MESSAGES.INVALID_TOKEN);
    }

    // Attach user to request
    request.user = decoded;

    return true;
  }
}
