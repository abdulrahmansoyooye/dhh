import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateLectureDto {
  // Made by the app (a random UUID), so a retried request cannot create a second lecture.
  @IsUUID()
  id: string;

  @IsUUID()
  sectionId: string;

  // Leave it out, or send null, for a lecture that has no lesson number
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  lessonNumber?: number | null;

  // A calendar date like 2026-12-07 (the day it was recorded, on the Ustadh's phone)
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'recordedOn must be a date like 2026-12-07' })
  recordedOn: string;

  // Leave it out to get the standard title built from section, lesson number and date
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  title?: string;
}
