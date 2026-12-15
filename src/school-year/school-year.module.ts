import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SchoolYearService } from './school-year.service';
import { SchoolYearController } from './school-year.controller';
import { SchoolYearEntity } from './school-year.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SchoolYearEntity])],
  providers: [SchoolYearService],
  controllers: [SchoolYearController],
  exports: [SchoolYearService],
})
export class SchoolYearModule {}
