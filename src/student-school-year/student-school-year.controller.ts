import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { StudentSchoolYearService } from './student-school-year.service';
import { CreateStudentSchoolYearDto } from './dto/create-student-school-year.dto';
import {
  StudentSchoolYearListResponseDto,
  StudentSchoolYearResponseDto,
} from './dto/student-school-year.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { RolesGuard } from 'src/common/guard/roles.guard';
import { Roles } from 'src/common/decorator/roles.decorator';
import { UserType } from 'src/common/enum/user-type.enum';

@ApiTags('Student School Year')
@ApiBearerAuth('access-token')
@Controller('student-school-year')
export class StudentSchoolYearController {
  constructor(
    private readonly studentSchoolYearService: StudentSchoolYearService,
  ) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @ApiOperation({ summary: 'Gán danh sách học sinh vào niên khóa' })
  @ApiCreatedResponse({ type: [StudentSchoolYearResponseDto] })
  create(@Body() dto: CreateStudentSchoolYearDto) {
    return this.studentSchoolYearService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách học sinh theo niên khóa' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'size', required: false, type: Number })
  @ApiQuery({
    name: 'studentId',
    required: false,
    type: String,
    description: 'Lọc theo ID học sinh',
  })
  @ApiQuery({
    name: 'schoolYearId',
    required: false,
    type: String,
    description: 'Lọc theo ID niên khóa',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Tìm kiếm theo mã hoặc tên học sinh',
  })
  @ApiOkResponse({ type: StudentSchoolYearListResponseDto })
  findAll(
    @Query('page') page?: number,
    @Query('size') size?: number,
    @Query('studentId') studentId?: string,
    @Query('schoolYearId') schoolYearId?: string,
    @Query('search') search?: string,
  ): Promise<PaginationResponseDto<StudentSchoolYearResponseDto>> {
    return this.studentSchoolYearService.findAll(
      page,
      size,
      studentId,
      schoolYearId,
      search,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lấy liên kết học sinh - niên khóa theo ID' })
  @ApiOkResponse({ type: StudentSchoolYearResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.studentSchoolYearService.findOne(id);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @ApiOperation({ summary: 'Gỡ học sinh khỏi niên khóa' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.studentSchoolYearService.remove(id);
  }
}
