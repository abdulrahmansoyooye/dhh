import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, Unique } from 'typeorm';
import type { Relation } from 'typeorm';
import { Lecture } from './lecture.entity.js';

export enum UploadStatus {
  Pending = 'pending',
  Uploading = 'uploading',
  Uploaded = 'uploaded',
  Failed = 'failed',
}

// A lecture is one or more audio parts: a phone call can end a recording early,
// and the Ustadh then continues with a new part.
@Entity('lecture_audio_parts')
@Unique(['lectureId', 'partNumber'])
export class LectureAudioPart {
  // Created by the app, for the same reason as Lecture.id
  @PrimaryColumn('uuid')
  id: string;

  @Column({ name: 'lecture_id', type: 'uuid' })
  lectureId: string;

  @ManyToOne(() => Lecture, (lecture) => lecture.audioParts, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lecture_id' })
  lecture: Relation<Lecture>;

  @Column({ name: 'part_number', type: 'int' })
  partNumber: number;

  // Path of the file in the storage bucket, set once the upload has been started
  @Column({ name: 'storage_key', type: 'varchar', length: 500, nullable: true })
  storageKey: string | null;

  @Column({ name: 'duration_ms', type: 'int', default: 0 })
  durationMs: number;

  @Column({ name: 'size_bytes', type: 'int', default: 0 })
  sizeBytes: number;

  @Column({
    name: 'upload_status',
    type: 'enum',
    enum: UploadStatus,
    enumName: 'upload_status',
    default: UploadStatus.Pending,
  })
  uploadStatus: UploadStatus;
}