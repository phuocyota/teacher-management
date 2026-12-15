import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsNotEmpty,
  IsUUID,
} from 'class-validator';

export class CreateStudentSchoolYearDto {
  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    description: 'ID niên khóa',
    example: '2233abe3-1961-4af5-a482-542f1227d844',
  })
  schoolYearId!: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  @ApiProperty({
    description: 'Danh sách ID học sinh gán vào niên khóa',
    example: ['3233abe3-1961-4af5-a482-542f1227d844'],
    type: [String],
  })
  studentIds!: string[];
}
