import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Put,
  Param,
  Delete,
  Query,
  ParseUUIDPipe,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiQuery,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { StudentGroupService } from './student-group.service';
import {
  CreateStudentGroupDto,
  UpdateStudentGroupDto,
} from './dto/create-student-group.dto';
import {
  StudentGroupResponseDto,
  StudentGroupListResponseDto,
} from './dto/student-group.dto';
import {
  StudentGroupWithSubjectsDto,
  UpdateStudentGroupSubjectsDto,
} from './dto/student-group-subject.dto';
import {
  AddHomeroomTeacherDto,
  StudentGroupWithHomeroomTeachersDto,
} from './dto/homeroom-teacher.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { RolesGuard } from 'src/common/guard/roles.guard';
import { Roles } from 'src/common/decorator/roles.decorator';
import { UserType } from 'src/common/enum/user-type.enum';

@ApiTags('Student Group')
@ApiBearerAuth('access-token')
@Controller('student-group')
export class StudentGroupController {
  constructor(private readonly studentGroupService: StudentGroupService) {}

  @Post()
  @ApiOperation({ summary: 'Tạo mới nhóm học sinh' })
  @ApiCreatedResponse({ type: StudentGroupResponseDto })
  create(@Body() dto: CreateStudentGroupDto) {
    return this.studentGroupService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách nhóm học sinh' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'size', required: false, type: Number })
  @ApiQuery({
    name: 'schoolId',
    required: false,
    type: String,
    description: 'Lọc theo trường học',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Tìm kiếm theo tên nhóm',
  })
  @ApiOkResponse({ type: StudentGroupListResponseDto })
  findAll(
    @Query('page') page?: number,
    @Query('size') size?: number,
    @Query('schoolId') schoolId?: string,
    @Query('search') search?: string,
  ): Promise<PaginationResponseDto<StudentGroupResponseDto>> {
    return this.studentGroupService.findAll(page, size, schoolId, search);
  }

  // Phải đặt trước @Get(':id') để không bị hiểu là một ID
  @Get('subjects')
  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @ApiOperation({ summary: 'Lấy các lớp của trường kèm môn học đã gắn' })
  @ApiQuery({ name: 'schoolId', required: true, type: String })
  @ApiOkResponse({ type: [StudentGroupWithSubjectsDto] })
  findWithSubjects(
    @Query('schoolId', ParseUUIDPipe) schoolId: string,
  ): Promise<StudentGroupWithSubjectsDto[]> {
    return this.studentGroupService.findWithSubjects(schoolId);
  }

  @Put(':id/subjects')
  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @ApiOperation({ summary: 'Đặt lại danh sách môn học của lớp' })
  @ApiOkResponse({ type: StudentGroupWithSubjectsDto })
  updateSubjects(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidationPipe({ transform: true, whitelist: true }))
    dto: UpdateStudentGroupSubjectsDto,
  ): Promise<StudentGroupWithSubjectsDto> {
    return this.studentGroupService.updateSubjects(id, dto.subjectIds);
  }

  // Phải đặt trước @Get(':id') để không bị hiểu là một ID
  @Get('homeroom-teachers')
  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @ApiOperation({ summary: 'Lấy các lớp của trường kèm giáo viên chủ nhiệm' })
  @ApiQuery({ name: 'schoolId', required: true, type: String })
  @ApiOkResponse({ type: [StudentGroupWithHomeroomTeachersDto] })
  findWithHomeroomTeachers(
    @Query('schoolId', ParseUUIDPipe) schoolId: string,
  ): Promise<StudentGroupWithHomeroomTeachersDto[]> {
    return this.studentGroupService.findWithHomeroomTeachers(schoolId);
  }

  @Post(':id/homeroom-teachers')
  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @ApiOperation({ summary: 'Thêm giáo viên chủ nhiệm cho lớp' })
  @ApiCreatedResponse({ description: 'Thêm thành công' })
  addHomeroomTeacher(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidationPipe({ transform: true, whitelist: true }))
    dto: AddHomeroomTeacherDto,
  ): Promise<void> {
    return this.studentGroupService.addHomeroomTeacher(id, dto.userId);
  }

  @Delete(':id/homeroom-teachers/:userId')
  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @ApiOperation({ summary: 'Gỡ giáo viên chủ nhiệm khỏi lớp' })
  removeHomeroomTeacher(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<void> {
    return this.studentGroupService.removeHomeroomTeacher(id, userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lấy thông tin nhóm học sinh theo ID' })
  @ApiOkResponse({ type: StudentGroupResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.studentGroupService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Cập nhật thông tin nhóm học sinh' })
  @ApiOkResponse({ type: StudentGroupResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentGroupDto,
  ) {
    return this.studentGroupService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa nhóm học sinh' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.studentGroupService.remove(id);
  }
}
