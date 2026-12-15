import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GradeService } from './grade.service';
import { GradeController } from './grade.controller';
import { GradeEntity } from './grade.entity';
import { SubjectModule } from 'src/subject/subject.module';
import { SchoolYearModule } from 'src/school-year/school-year.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([GradeEntity]),
    SubjectModule,
    SchoolYearModule,
  ],
  providers: [GradeService],
  controllers: [GradeController],
  exports: [GradeService],
})
export class GradeModule {}
