import {
  Controller,
  Get,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/common/decorator/roles.decorator';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { UserType } from 'src/common/enum/user-type.enum';
import { RolesGuard } from 'src/common/guard/roles.guard';
import { LoginLogQueryDto } from './dto/login-log-query.dto';
import { LoginLogEntity } from './login-log.entity';
import { LoginLogService } from './login-log.service';

@ApiTags('Login Log')
@ApiBearerAuth('access-token')
@Controller('login-log')
export class LoginLogController {
  constructor(private readonly loginLogService: LoginLogService) {}

  @Get()
  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  @ApiOperation({ summary: 'Lấy lịch sử đăng nhập' })
  findAll(
    @Query() dto: LoginLogQueryDto,
  ): Promise<PaginationResponseDto<LoginLogEntity>> {
    return this.loginLogService.findAll(dto);
  }
}
