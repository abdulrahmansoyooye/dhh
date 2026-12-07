import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateSectionDto {
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsString()
    @MinLength(1)
    @MaxLength(200)
    title: string;

  // The section this one goes inside. Leave it out for a top-level section.
    @IsOptional()
    @IsUUID()
    parentId?: string | null;

  // Position among its siblings. Leave it out to put it last.
    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(100000)
    sortOrder?: number;
}