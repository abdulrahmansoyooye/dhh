import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class RegisterLecturePartDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  partNumber: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(86400000)
  durationMs: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1073741824)
  sizeBytes: number;
}