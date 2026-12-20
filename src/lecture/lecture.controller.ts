import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { LectureService } from './services/lecture.service';
import {
  CreateLectureDto,
  GetAllLectureDto,
  UpdateLectureDto,
} from './dto/lecture.request.dto';
import {
  LectureResponse,
  LectureResponseDto,
} from './dto/lecture.response.dto';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { MaxCodeResponseDto } from 'src/common/dto/base.dto';
import { RolesGuard } from 'src/common/guard/roles.guard';
import { Roles } from 'src/common/decorator/roles.decorator';
import { UserType } from 'src/common/enum/user-type.enum';

@ApiTags('Lecture')
@ApiBearerAuth('access-token')
@Controller('lecture')
export class LectureController {
  constructor(private readonly lectureService: LectureService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new lecture' })
  @ApiResponse({
    status: 201,
    description: 'Lecture created successfully',
    type: LectureResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  create(
    @Body() dto: CreateLectureDto,
    @User() user: JwtPayload,
  ): Promise<LectureResponseDto> {
    return this.lectureService.create(dto, user);
  }

  @Get()
  @ApiOperation({ summary: 'Get all lectures' })
  @ApiResponse({
    status: 200,
    description: 'List of lectures',
    type: PaginationResponseDto<LectureResponse>,
  })
  findAll(
    @Query() dto: GetAllLectureDto,
    @User() user: JwtPayload,
  ): Promise<PaginationResponseDto<LectureResponse>> {
    return this.lectureService.findAll(dto, user);
  }

  @Get('max-code')
  @ApiOperation({ summary: 'Lấy mã bài giảng lớn nhất hiện tại' })
  @ApiResponse({
    status: 200,
    description: 'Lấy mã thành công',
    type: MaxCodeResponseDto,
  })
  async getMaxCode(): Promise<MaxCodeResponseDto> {
    const maxCode = await this.lectureService.getMaxCode();
    return { maxCode };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get lecture by ID' })
  @ApiResponse({
    status: 200,
    description: 'Lecture found',
    type: LectureResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Lecture not found' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @User() user: JwtPayload,
  ): Promise<LectureResponseDto> {
    return this.lectureService.findOne(id, user);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update lecture' })
  @ApiResponse({
    status: 200,
    description: 'Lecture updated successfully',
    type: LectureResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Lecture not found' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLectureDto,
    @User() user: JwtPayload,
  ): Promise<LectureResponseDto> {
    return this.lectureService.update(id, dto, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete lecture and its resources' })
  @ApiResponse({
    status: 200,
    description: 'Lecture and lecture_resource records deleted successfully',
  })
  @ApiResponse({ status: 404, description: 'Lecture not found' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @User() user: JwtPayload,
  ): Promise<void> {
    return this.lectureService.remove(id, user);
  }

  @Delete(':id/resources')
  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @ApiOperation({ summary: 'Delete lecture resources only' })
  @ApiResponse({
    status: 200,
    description: 'Lecture resource records deleted successfully',
  })
  @ApiResponse({ status: 404, description: 'Lecture not found' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  removeResources(
    @Param('id', ParseUUIDPipe) id: string,
    @User() user: JwtPayload,
  ): Promise<{ deletedCount: number }> {
    return this.lectureService.removeResources(id, user);
  }
}
