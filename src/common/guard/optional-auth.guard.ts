import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { JwtPayload } from '../interface/jwt-payload.interface';
import { AuthService } from 'src/auth/auth.service';

// Dùng cho route @Public(): có token hợp lệ thì gắn user, không có thì coi như khách
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
      user?: JwtPayload;
    }>();
    const token = request.headers['authorization']?.replace('Bearer ', '');
    if (!token) {
      return true;
    }

    try {
      const secret = process.env.JWT_SECRET || 'secretKey';
      const decoded = jwt.verify(token, secret) as JwtPayload;
      if (
        decoded.userId &&
        decoded.userType &&
        (await this.authService.isTokenAlive(token)).alive
      ) {
        request.user = decoded;
      }
    } catch {
      // Token hỏng hoặc hết hạn: vẫn cho xem như khách vì route là công khai
    }
    return true;
  }
}
