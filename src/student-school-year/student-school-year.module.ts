import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StudentSchoolYearEntity } from './student-school-year.entity';
import { StudentSchoolYearService } from './student-school-year.service';
import { StudentSchoolYearController } from './student-school-year.controller';
import { SchoolYearModule } from 'src/school-year/school-year.module';
import { StudentModule } from 'src/student/student.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([StudentSchoolYearEntity]),
    SchoolYearModule,
    StudentModule,
  ],
  providers: [StudentSchoolYearService],
  controllers: [StudentSchoolYearController],
  exports: [StudentSchoolYearService],
})
export class StudentSchoolYearModule {}
