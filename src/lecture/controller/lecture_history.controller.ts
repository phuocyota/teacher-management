import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { RolesGuard } from 'src/common/guard/roles.guard';
import { Roles } from 'src/common/decorator/roles.decorator';
import { UserType } from 'src/common/enum/user-type.enum';
import { LectureHistoryService } from '../services/lecture_history.service';
import { GetLectureHistoryQueryDto } from '../dto/lecture-history.dto';

@ApiTags('Lecture History')
@ApiBearerAuth('access-token')
@Controller('lecture/history')
@UseGuards(RolesGuard)
@Roles(UserType.ADMIN)
export class LectureHistoryController {
  constructor(private readonly historyService: LectureHistoryService) {}

  @Get()
  @ApiOperation({ summary: 'Lịch sử tải lên và chỉnh sửa giáo án (admin)' })
  @ApiResponse({ status: 200, description: 'Danh sách lịch sử' })
  findAll(@Query() query: GetLectureHistoryQueryDto) {
    return this.historyService.findAll(query);
  }
}
