import { IsIn } from 'class-validator';

export const AUDIO_CONTENT_TYPES = [
  'audio/mp4',
  'audio/aac',
  'audio/mpeg',
  'audio/x-m4a',
  'audio/m4a',
  'audio/webm',
  'audio/ogg',
  'audio/wav',
] as const;

export class CreateUploadUrlDto {
  @IsIn(AUDIO_CONTENT_TYPES)
  contentType: (typeof AUDIO_CONTENT_TYPES)[number];
}