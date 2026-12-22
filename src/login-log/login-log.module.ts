import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoginLogController } from './login-log.controller';
import { LoginLogEntity } from './login-log.entity';
import { LoginLogService } from './login-log.service';

@Module({
  imports: [TypeOrmModule.forFeature([LoginLogEntity])],
  controllers: [LoginLogController],
  providers: [LoginLogService],
  exports: [LoginLogService],
})
export class LoginLogModule {}
