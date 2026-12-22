import {
  Controller,
  Post,
  Body,
  BadRequestException,
  Headers,
  Ip,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { CardLoginDto, LoginDto } from './dto/login.dto';
import { CreateUserDto } from 'src/user/dto/create.dto';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from 'src/common/decorator/public.decorator';
import { LoginLogService } from 'src/login-log/login-log.service';
import { TokenCheckDto } from './dto/token-check.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly loginLogService: LoginLogService,
  ) {}

  @Public()
  @Post('login')
  @ApiOperation({ summary: 'Login bang NFC card ID' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 400, description: 'Missing cardId' })
  @ApiResponse({ status: 401, description: 'Invalid cardId' })
  async login(@Body() dto: CardLoginDto, @Ip() ip: string) {
    const result = await this.authService.loginByCard(dto);
    await this.loginLogService.create(result.userId, ip);
    return result;
  }

  @Public()
  @Post('login/admin')
  @ApiOperation({ summary: 'Admin login' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({
    status: 401,
    description: 'Invalid credentials or not an admin',
  })
  async loginAdmin(@Body() dto: LoginDto, @Ip() ip: string) {
    const result = await this.authService.loginAdmin(dto);
    await this.loginLogService.create(result.userId, ip);
    return result;
  }

  @Public()
  @Post('login/teacher')
  @ApiOperation({ summary: 'Teacher login by username or email' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({
    status: 401,
    description: 'Invalid credentials or not a teacher',
  })
  async loginTeacher(@Body() dto: LoginDto, @Ip() ip: string) {
    const result = await this.authService.loginTeacher(dto);
    await this.loginLogService.create(result.userId, ip);
    return result;
  }

  @Public()
  @Post('login/student')
  @ApiOperation({ summary: 'Student login' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({
    status: 401,
    description: 'Invalid credentials or not a student',
  })
  async loginStudent(@Body() dto: LoginDto, @Ip() ip: string) {
    const result = await this.authService.loginStudent(dto);
    await this.loginLogService.create(result.userId, ip);
    return result;
  }

  @Public()
  @Post('login/business')
  @ApiOperation({ summary: 'Kinh doanh login' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({
    status: 401,
    description: 'Invalid credentials or not a business user',
  })
  async loginBusiness(@Body() dto: LoginDto, @Ip() ip: string) {
    const result = await this.authService.loginBusiness(dto);
    await this.loginLogService.create(result.userId, ip);
    return result;
  }

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'User registration' })
  @ApiResponse({ status: 201, description: 'User registered successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  async register(@Body() dto: CreateUserDto) {
    return this.authService.register(dto);
  }

  @Post('logout')
  @ApiOperation({ summary: 'Đăng xuất, thu hồi token đang dùng' })
  @ApiBearerAuth('access-token')
  @ApiResponse({ status: 201, description: 'Đăng xuất thành công' })
  async logout(@Headers('authorization') authorization: string) {
    await this.authService.logout(authorization.replace('Bearer ', ''));
  }

  @Public()
  @Post('token/check')
  @ApiOperation({ summary: 'Check token alive' })
  @ApiBearerAuth('access-token')
  @ApiResponse({ status: 200, description: 'Token status' })
  @ApiResponse({ status: 400, description: 'Missing token' })
  async checkToken(
    @Body() dto: TokenCheckDto,
    @Headers('authorization') authorization?: string,
  ) {
    const headerToken = authorization?.startsWith('Bearer ')
      ? authorization.replace('Bearer ', '')
      : undefined;
    const token = dto?.token || headerToken;
    if (!token) {
      throw new BadRequestException('Missing token');
    }
    return this.authService.isTokenAlive(token);
  }
}
