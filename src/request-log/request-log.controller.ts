import {
  Controller,
  Get,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorator/roles.decorator';
import { PaginationResponseDto } from '../common/dto/pagination.dto';
import { UserType } from '../common/enum/user-type.enum';
import { RolesGuard } from '../common/guard/roles.guard';
import { RequestLogQueryDto } from './dto/request-log-query.dto';
import { RequestLogEntity } from './request-log.entity';
import { RequestLogService } from './request-log.service';

@ApiTags('Request Log')
@ApiBearerAuth('access-token')
@Controller('request-log')
export class RequestLogController {
  constructor(private readonly requestLogService: RequestLogService) {}

  @Get()
  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  @ApiOperation({ summary: 'Lấy danh sách log request' })
  findAll(
    @Query() dto: RequestLogQueryDto,
  ): Promise<PaginationResponseDto<RequestLogEntity>> {
    return this.requestLogService.findAll(dto);
  }
}
