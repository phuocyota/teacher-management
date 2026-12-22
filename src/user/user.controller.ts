import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
  UseGuards,
  ValidationPipe,
  ForbiddenException,
  Headers,
} from '@nestjs/common';
import { UserService } from './user.service';
import {
  AddNfcIdDto,
  ChangePasswordDto,
  MeResponseDto,
  ResetPasswordDto,
  UserQueryDto,
} from './dto/user.dto';
import { CreateUserDto } from './dto/create.dto.js';
import { UpdateUserDto } from './dto/update.dto.js';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { RolesGuard } from 'src/common/guard/roles.guard';
import { Roles } from 'src/common/decorator/roles.decorator';
import { isAdminUserType, UserType } from 'src/common/enum/user-type.enum';

// Các trường người dùng được tự sửa trên hồ sơ của mình
const SELF_EDITABLE_FIELDS = [
  'fullName',
  'email',
  'phoneNumber',
  'avatar',
  'birthday',
  'gender',
  'citizenId',
  'address',
  'note',
] as const;

@ApiTags('User')
@ApiBearerAuth('access-token')
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @Post()
  @ApiOperation({ summary: 'Tạo người dùng mới' })
  @ApiResponse({ status: 201, description: 'Tạo thành công' })
  @ApiResponse({ status: 400, description: 'Dữ liệu không hợp lệ' })
  @ApiResponse({ status: 409, description: 'Trùng userName hoặc email' })
  create(@Body() dto: CreateUserDto, @User() user: JwtPayload) {
    return this.userService.createUser(dto, user);
  }

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách người dùng có phân trang và filter' })
  @ApiResponse({ status: 200, description: 'Danh sách người dùng' })
  findAll(@Query() query: UserQueryDto) {
    return this.userService.findAllWithQuery(query);
  }

  @Get('me')
  @ApiOperation({ summary: 'Lay thong tin user hien tai thong qua token' })
  @ApiResponse({
    status: 200,
    description: 'Thong tin user',
    type: MeResponseDto,
  })
  getMe(@User() user: JwtPayload) {
    return this.userService.getMe(user.userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lấy thông tin người dùng theo ID' })
  @ApiResponse({ status: 200, description: 'Thông tin người dùng' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.userService.findOne(id);
  }

  @Put(':id')
  @ApiOperation({
    summary:
      'Cập nhật thông tin người dùng (không phải admin chỉ sửa được hồ sơ của mình)',
  })
  @ApiResponse({ status: 200, description: 'Cập nhật thành công' })
  @ApiResponse({ status: 403, description: 'Không có quyền' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy' })
  @ApiResponse({ status: 409, description: 'Email đã tồn tại' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @User() user: JwtPayload,
  ) {
    if (isAdminUserType(user.userType)) {
      return this.userService.updateUser(id, dto, user);
    }
    if (id !== user.userId) {
      throw new ForbiddenException('Bạn không có quyền');
    }
    const profile = Object.fromEntries(
      SELF_EDITABLE_FIELDS.filter((field) => dto[field] !== undefined).map(
        (field) => [field, dto[field]],
      ),
    ) as UpdateUserDto;
    return this.userService.updateUser(id, profile, user);
  }

  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @Patch(':id/nfc-id')
  @ApiOperation({ summary: 'Gan NFC ID cho nguoi dung' })
  @ApiResponse({ status: 200, description: 'Gan NFC ID thanh cong' })
  @ApiResponse({ status: 400, description: 'NFC ID khong hop le' })
  @ApiResponse({ status: 404, description: 'Khong tim thay' })
  @ApiResponse({ status: 409, description: 'NFC ID da duoc gan cho user khac' })
  addNfcId(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddNfcIdDto,
    @User() user: JwtPayload,
  ) {
    return this.userService.addNfcId(id, dto, user);
  }

  @Patch(':id/password')
  @ApiOperation({ summary: 'Đổi mật khẩu' })
  @ApiResponse({ status: 200, description: 'Đổi mật khẩu thành công' })
  @ApiResponse({ status: 400, description: 'Mật khẩu hiện tại không đúng' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy' })
  changePassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangePasswordDto,
    @User() user: JwtPayload,
    @Headers('authorization') authorization?: string,
  ) {
    return this.userService.changePassword(
      id,
      dto,
      user,
      authorization?.replace('Bearer ', ''),
    );
  }

  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @Patch(':id/reset-password')
  @ApiOperation({ summary: 'Admin đặt lại mật khẩu cho người dùng' })
  @ApiResponse({ status: 200, description: 'Đặt lại mật khẩu thành công' })
  @ApiResponse({ status: 403, description: 'Không có quyền' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy' })
  resetPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidationPipe({ whitelist: true })) dto: ResetPasswordDto,
    @User() user: JwtPayload,
    @Headers('authorization') authorization?: string,
  ) {
    return this.userService.resetPassword(
      id,
      dto.newPassword,
      user,
      authorization?.replace('Bearer ', ''),
    );
  }

  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @Patch(':id/toggle-disabled')
  @ApiOperation({ summary: 'Vô hiệu hóa/kích hoạt tài khoản' })
  @ApiResponse({ status: 200, description: 'Thao tác thành công' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy' })
  toggleDisabled(
    @Param('id', ParseUUIDPipe) id: string,
    @User() user: JwtPayload,
  ) {
    return this.userService.toggleDisabled(id, user);
  }

  @UseGuards(RolesGuard)
  @Roles(UserType.ADMIN)
  @Delete(':id')
  @ApiOperation({ summary: 'Xóa người dùng' })
  @ApiResponse({ status: 200, description: 'Xóa thành công' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy' })
  delete(@Param('id', ParseUUIDPipe) id: string) {
    return this.userService.hardDelete(id);
  }
}
