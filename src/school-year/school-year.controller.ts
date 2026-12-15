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
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiQuery,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { SchoolYearService } from './school-year.service';
import {
  CreateSchoolYearDto,
  UpdateSchoolYearDto,
} from './dto/create-school-year.dto';
import {
  SchoolYearListResponseDto,
  SchoolYearResponseDto,
} from './dto/school-year.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { RolesGuard } from 'src/common/guard/roles.guard';
import { Roles } from 'src/common/decorator/roles.decorator';
import { UserType } from 'src/common/enum/user-type.enum';

@ApiTags('School Year')
@ApiBearerAuth('access-token')
@Controller('school-year')
export class SchoolYearController {
  constructor(private readonly schoolYearService: SchoolYearService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @ApiOperation({ summary: 'Tạo mới niên khóa' })
  @ApiCreatedResponse({ type: SchoolYearResponseDto })
  create(@Body() dto: CreateSchoolYearDto) {
    return this.schoolYearService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách niên khóa' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'size', required: false, type: Number })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Tìm kiếm theo mã hoặc tên',
  })
  @ApiOkResponse({ type: SchoolYearListResponseDto })
  findAll(
    @Query('page') page?: number,
    @Query('size') size?: number,
    @Query('search') search?: string,
  ): Promise<PaginationResponseDto<SchoolYearResponseDto>> {
    return this.schoolYearService.findAll(page, size, search);
  }

  @Get('current')
  @ApiOperation({ summary: 'Lấy niên khóa hiện tại' })
  @ApiOkResponse({ type: SchoolYearResponseDto })
  findCurrent() {
    return this.schoolYearService.findCurrent();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lấy thông tin niên khóa theo ID' })
  @ApiOkResponse({ type: SchoolYearResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.schoolYearService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @ApiOperation({ summary: 'Cập nhật thông tin niên khóa' })
  @ApiOkResponse({ type: SchoolYearResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSchoolYearDto,
  ) {
    return this.schoolYearService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @ApiOperation({ summary: 'Xóa niên khóa' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.schoolYearService.remove(id);
  }
}
