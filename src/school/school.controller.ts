import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  ParseUUIDPipe,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiQuery,
  ApiProduces,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { SchoolService } from './school.service';
import { CreateSchoolDto, UpdateSchoolDto } from './dto/create-school.dto';
import { SchoolResponseDto, SchoolListResponseDto } from './dto/school.dto';
import { SchoolStudentListResponseDto } from './dto/school-student.dto';
import { RolesGuard } from 'src/common/guard/roles.guard';
import { Roles } from 'src/common/decorator/roles.decorator';
import { UserType } from 'src/common/enum/user-type.enum';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { StudentGroupResponseDto } from 'src/student-group/dto/student-group.dto';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';

@ApiTags('School')
@ApiBearerAuth('access-token')
@Controller('school')
export class SchoolController {
  constructor(private readonly schoolService: SchoolService) {}

  @Post()
  @ApiOperation({ summary: 'Tạo mới trường học' })
  @ApiCreatedResponse({ type: SchoolResponseDto })
  create(@Body() dto: CreateSchoolDto) {
    return this.schoolService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách trường học' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'size', required: false, type: Number })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Tìm kiếm theo tên hoặc mã trường',
  })
  @ApiQuery({
    name: 'code',
    required: false,
    type: String,
    description: 'Lọc theo mã trường',
  })
  @ApiQuery({
    name: 'zoneId',
    required: false,
    type: String,
    description: 'Lọc theo khu vực',
  })
  @ApiOkResponse({ type: SchoolListResponseDto })
  findAll(
    @Query('page') page?: number,
    @Query('size') size?: number,
    @Query('search') search?: string,
    @Query('code') code?: string,
    @Query('zoneId') zoneId?: string,
  ): Promise<PaginationResponseDto<SchoolResponseDto>> {
    return this.schoolService.findAll(page, size, search, code, zoneId);
  }

  @Get(':id/student-groups')
  @ApiOperation({ summary: 'Lay danh sach khoi/nhom hoc sinh theo truong' })
  @ApiOkResponse({ type: [StudentGroupResponseDto] })
  findStudentGroupsBySchool(
    @Param('id', ParseUUIDPipe) id: string,
    @User() user: JwtPayload,
  ): Promise<StudentGroupResponseDto[]> {
    return this.schoolService.findStudentGroupsBySchool(id, user.userId);
  }

  @Get(':id/students')
  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @ApiOperation({ summary: 'Lấy danh sách học sinh của trường' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'size', required: false, type: Number })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Tìm theo tên, tài khoản hoặc mã học sinh',
  })
  @ApiQuery({ name: 'studentGroupId', required: false, type: String })
  @ApiOkResponse({ type: SchoolStudentListResponseDto })
  findStudentsBySchool(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('page') page?: string,
    @Query('size') size?: string,
    @Query('search') search?: string,
    @Query('studentGroupId', new ParseUUIDPipe({ optional: true }))
    studentGroupId?: string,
  ): Promise<SchoolStudentListResponseDto> {
    return this.schoolService.findStudentsBySchool(
      id,
      Math.max(1, Number(page) || 1),
      Math.min(100, Math.max(1, Number(size) || 20)),
      search?.trim(),
      studentGroupId,
    );
  }

  @Get(':id/export-student-accounts')
  @ApiOperation({
    summary: 'Xuat file Excel tai khoan hoc sinh theo truong',
  })
  @ApiProduces(
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  async exportStudentAccountsExcel(
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ): Promise<void> {
    const file = await this.schoolService.exportStudentAccountsExcel(id);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.fileName}"`,
    );
    res.send(file.buffer);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lấy thông tin trường học theo ID' })
  @ApiOkResponse({ type: SchoolResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.schoolService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Cập nhật thông tin trường học' })
  @ApiOkResponse({ type: SchoolResponseDto })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateSchoolDto) {
    return this.schoolService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa trường học' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.schoolService.remove(id);
  }
}
