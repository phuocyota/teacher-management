import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { LectureDownloadLogService } from '../services/lecture_download_log.service';
import {
  CreateDownloadLogDto,
  GetDownloadLogQueryDto,
} from '../dto/download-log.dto';

@ApiTags('Lecture Download Log')
@ApiBearerAuth('access-token')
@Controller('lecture/download-log')
export class LectureDownloadLogController {
  constructor(private readonly downloadLogService: LectureDownloadLogService) {}

  @Post()
  @ApiOperation({ summary: 'Log user download activity' })
  @ApiResponse({ status: 201, description: 'Download log created' })
  async logDownload(
    @Body() dto: CreateDownloadLogDto,
    @User() user: JwtPayload,
  ): Promise<void> {
    await this.downloadLogService.create(dto, user.userId);
  }

  // Chỉ nginx gọi (mirror của GET /uploads/*.zip); token người tải đi kèm header Authorization
  @Post('nginx')
  @HttpCode(204)
  @ApiOperation({ summary: 'Nginx ghi log khi phục vụ file zip bài giảng' })
  async logServedFile(
    @Headers('x-original-uri') originalUri: string | undefined,
    @Headers('x-original-method') method: string | undefined,
    @Headers('range') range: string | undefined,
    @User() user: JwtPayload,
  ): Promise<void> {
    await this.downloadLogService.trackServedFile(
      originalUri,
      method,
      range,
      user.userId,
    );
  }

  @Get()
  @ApiOperation({ summary: 'Get download logs with pagination and filters' })
  @ApiResponse({ status: 200, description: 'List of download logs' })
  async getDownloadLogs(
    @Query() query: GetDownloadLogQueryDto,
    @User() user: JwtPayload,
  ) {
    return this.downloadLogService.findAll(query, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a download log' })
  @ApiResponse({
    status: 200,
    description: 'Download log deleted successfully',
  })
  @ApiResponse({ status: 404, description: 'Download log not found' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Not allowed to delete this log',
  })
  async deleteDownloadLog(
    @Param('id', ParseUUIDPipe) id: string,
    @User() user: JwtPayload,
  ): Promise<void> {
    await this.downloadLogService.delete(id, user.userId, user.userType);
  }
}
