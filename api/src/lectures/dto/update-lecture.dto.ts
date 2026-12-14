import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

// Every field is optional. Only the fields you send are changed.
// The status is not here on purpose: it changes only through publishing and uploading.
export class UpdateLectureDto {
  @IsOptional()
  @IsUUID()
  sectionId?: string;

  // null removes the lesson number
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  lessonNumber?: number | null;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'recordedOn must be a date like 2026-12-07' })
  recordedOn?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  title?: string;
}
