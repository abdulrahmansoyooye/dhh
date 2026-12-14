import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Lecture,
  LectureAudioPart,
  LectureStatus,
  Section,
  UploadStatus,
} from '../entities/index.js';
import type { CreateLectureDto } from './dto/create-lecture.dto.js';
import type { CreateUploadUrlDto } from './dto/create-upload-url.dto.js';
import type { ListLecturesQuery } from './dto/list-lectures.query.js';
import type { RegisterLecturePartDto } from './dto/register-lecture-part.dto.js';
import type { UpdateLectureDto } from './dto/update-lecture.dto.js';
import { isPlausibleRecordingDate } from './lecture-dates.js';
import { buildLectureTitle } from './lecture-title.js';
import { StorageService } from '../storage/storage.service.js';

export type LectureView = {
  id: string;
  sectionId: string;
  sectionTitle: string;
  lessonNumber: number | null;
  recordedOn: string;
  title: string;
  status: LectureStatus;
  durationMs: number;
  publishedAt: Date | null;
  createdAt: Date;
};

export type LecturePartView = {
  id: string;
  partNumber: number;
  durationMs: number;
  sizeBytes: number;
  uploadStatus: string;
};

export type LectureDetail = LectureView & { parts: LecturePartView[] };

export type LecturePage = { items: LectureView[]; total: number; limit: number; offset: number };

const UNIQUE_VIOLATION = '23505';

function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; driverError?: { code?: string } };
  return e?.driverError?.code === UNIQUE_VIOLATION || e?.code === UNIQUE_VIOLATION;
}

@Injectable()
export class LecturesService {
  constructor(
    @InjectRepository(Lecture) private readonly lectures: Repository<Lecture>,
    @InjectRepository(Section) private readonly sections: Repository<Section>,
    @InjectRepository(LectureAudioPart) private readonly parts: Repository<LectureAudioPart>,
    private readonly storage: StorageService,
  ) {}

  private toView(lecture: Lecture): LectureView {
    return {
      id: lecture.id,
      sectionId: lecture.sectionId,
      sectionTitle: lecture.section.title,
      lessonNumber: lecture.lessonNumber,
      recordedOn: lecture.recordedOn,
      title: lecture.title,
      status: lecture.status,
      durationMs: lecture.durationMs,
      publishedAt: lecture.publishedAt,
      createdAt: lecture.createdAt,
    };
  }

  private toDetail(lecture: Lecture): LectureDetail {
    return {
      ...this.toView(lecture),
      parts: (lecture.audioParts ?? []).map((part) => this.toPartView(part)),
    };
  }

  private toPartView(part: LectureAudioPart): LecturePartView {
    return {
      id: part.id,
      partNumber: part.partNumber,
      durationMs: part.durationMs,
      sizeBytes: part.sizeBytes,
      uploadStatus: part.uploadStatus,
    };
  }

  // Looks up by id only, for every teacher. Callers must check teacherId themselves.
  private findById(id: string): Promise<Lecture | null> {
    return this.lectures.findOne({
      where: { id },
      relations: { section: true, audioParts: true },
      order: { audioParts: { partNumber: 'ASC' } },
    });
  }

  private async findOwned(teacherId: string, id: string): Promise<Lecture> {
    const lecture = await this.findById(id);
    // The same answer for "does not exist" and "belongs to someone else"
    if (!lecture || lecture.teacherId !== teacherId) {
      throw new NotFoundException('Lecture not found');
    }
    return lecture;
  }

  private async ownedSection(teacherId: string, sectionId: string): Promise<Section> {
    const section = await this.sections.findOne({ where: { id: sectionId, teacherId } });
    if (!section) throw new BadRequestException('Section not found');
    return section;
  }

  private assertDate(recordedOn: string): void {
    if (!isPlausibleRecordingDate(recordedOn)) {
      throw new BadRequestException(
        'recordedOn must be a real date like 2026-12-07, not before 2000 and not in the future',
      );
    }
  }

  // Safe to call again with the same id: the second call returns the existing lecture (created: false).
  async create(
    teacherId: string,
    dto: CreateLectureDto,
  ): Promise<{ created: boolean; lecture: LectureDetail }> {
    const existing = await this.findById(dto.id);
    if (existing) return this.existingResult(teacherId, existing);

    const section = await this.ownedSection(teacherId, dto.sectionId);
    this.assertDate(dto.recordedOn);

    const lessonNumber = dto.lessonNumber ?? null;
    const title = dto.title ?? buildLectureTitle(section.title, lessonNumber, dto.recordedOn);

    try {
      await this.lectures.insert({
        id: dto.id,
        teacherId,
        sectionId: section.id,
        lessonNumber,
        recordedOn: dto.recordedOn,
        title,
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // Two identical requests arrived at the same moment. The other one won, so return its lecture.
      const winner = await this.findById(dto.id);
      if (winner) return this.existingResult(teacherId, winner);
      throw error;
    }

    return { created: true, lecture: this.toDetail(await this.findOwned(teacherId, dto.id)) };
  }

  private existingResult(teacherId: string, existing: Lecture) {
    if (existing.teacherId !== teacherId) {
      throw new ConflictException('This id is already in use');
    }
    return { created: false, lecture: this.toDetail(existing) };
  }

  async list(teacherId: string, query: ListLecturesQuery): Promise<LecturePage> {
    const [rows, total] = await this.lectures.findAndCount({
      where: {
        teacherId,
        ...(query.sectionId ? { sectionId: query.sectionId } : {}),
        ...(query.status ? { status: query.status } : {}),
      },
      relations: { section: true },
      order: { recordedOn: 'DESC', createdAt: 'DESC' },
      take: query.limit,
      skip: query.offset,
    });
    return {
      items: rows.map((row) => this.toView(row)),
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  async findOne(teacherId: string, id: string): Promise<LectureDetail> {
    return this.toDetail(await this.findOwned(teacherId, id));
  }

  async update(teacherId: string, id: string, dto: UpdateLectureDto): Promise<LectureDetail> {
    const lecture = await this.findOwned(teacherId, id);

    // If the title still matches the standard format for the old details, the Ustadh never
    // edited it, so it follows the new details. A title he wrote himself is left alone.
    const titleWasStandard =
      lecture.title ===
      buildLectureTitle(lecture.section.title, lecture.lessonNumber, lecture.recordedOn);

    const section =
      dto.sectionId !== undefined && dto.sectionId !== lecture.sectionId
        ? await this.ownedSection(teacherId, dto.sectionId)
        : lecture.section;

    const lessonNumber = dto.lessonNumber === undefined ? lecture.lessonNumber : dto.lessonNumber;
    const recordedOn = dto.recordedOn ?? lecture.recordedOn;
    if (dto.recordedOn !== undefined) this.assertDate(dto.recordedOn);

    let title = lecture.title;
    if (dto.title !== undefined) {
      title = dto.title;
    } else if (titleWasStandard) {
      title = buildLectureTitle(section.title, lessonNumber, recordedOn);
    }

    await this.lectures.update(
      { id, teacherId },
      { sectionId: section.id, lessonNumber, recordedOn, title },
    );
    return this.toDetail(await this.findOwned(teacherId, id));
  }

  async registerPart(
    teacherId: string,
    lectureId: string,
    partId: string,
    dto: RegisterLecturePartDto,
  ): Promise<{ created: boolean; part: LecturePartView }> {
    const lecture = await this.findOwned(teacherId, lectureId);
    if (lecture.status === LectureStatus.Published) {
      throw new ConflictException('Published lecture parts are locked');
    }

    const existing = await this.parts.findOne({ where: { id: partId } });
    if (existing) {
      if (existing.lectureId !== lectureId) throw new ConflictException('Part id is already in use');
      return { created: false, part: this.toPartView(existing) };
    }

    const partCount = await this.parts.count({ where: { lectureId } });
    if (partCount >= 50) throw new BadRequestException('A lecture can have at most 50 parts');
    const sameNumber = await this.parts.findOne({ where: { lectureId, partNumber: dto.partNumber } });
    if (sameNumber) throw new ConflictException('Part number is already in use');

    try {
      await this.parts.insert({
        id: partId,
        lectureId,
        partNumber: dto.partNumber,
        durationMs: dto.durationMs,
        sizeBytes: dto.sizeBytes,
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const winner = await this.parts.findOne({ where: { id: partId } });
      if (winner?.lectureId === lectureId) return { created: false, part: this.toPartView(winner) };
      throw new ConflictException('Part id or part number is already in use');
    }

    const created = await this.parts.findOneByOrFail({ id: partId, lectureId });
    await this.refreshLectureState(lectureId);
    return { created: true, part: this.toPartView(created) };
  }

  async createPartUploadUrl(
    teacherId: string,
    lectureId: string,
    partId: string,
    dto: CreateUploadUrlDto,
  ) {
    const lecture = await this.findOwned(teacherId, lectureId);
    const part = await this.parts.findOne({ where: { id: partId, lectureId } });
    if (!part) throw new NotFoundException('Part not found');
    if (lecture.status === LectureStatus.Published || part.uploadStatus === UploadStatus.Uploaded) {
      throw new ConflictException('This part cannot be uploaded');
    }

    const extension: Record<CreateUploadUrlDto['contentType'], string> = {
      'audio/mp4': 'mp4',
      'audio/aac': 'aac',
      'audio/mpeg': 'mp3',
      'audio/x-m4a': 'm4a',
      'audio/m4a': 'm4a',
      'audio/webm': 'webm',
      'audio/ogg': 'ogg',
      'audio/wav': 'wav',
    };
    const storageKey = `teachers/${lecture.teacherId}/lectures/${lectureId}/${partId}.${extension[dto.contentType]}`;
    const url = await this.storage.createUploadUrl(storageKey, dto.contentType, part.sizeBytes);
    await this.parts.update({ id: partId, lectureId }, { storageKey, uploadStatus: UploadStatus.Uploading });
    await this.refreshLectureState(lectureId);

    return {
      url,
      method: 'PUT' as const,
      headers: {
        'Content-Type': dto.contentType,
        'Content-Length': String(part.sizeBytes),
      },
      expiresAt: new Date(Date.now() + this.storage.uploadExpiresSeconds * 1000).toISOString(),
    };
  }

  async completePartUpload(teacherId: string, lectureId: string, partId: string) {
    const lecture = await this.findOwned(teacherId, lectureId);
    const part = await this.parts.findOne({ where: { id: partId, lectureId } });
    if (!part) throw new NotFoundException('Part not found');
    if (part.uploadStatus === UploadStatus.Uploaded) {
      return { part: this.toPartView(part), lectureStatus: lecture.status };
    }
    if (!part.storageKey) throw new ConflictException('The uploaded object is missing');

    const actualSize = await this.storage.getObjectSize(part.storageKey);
    if (actualSize === null || actualSize !== part.sizeBytes) {
      throw new ConflictException('The uploaded object is missing or has the wrong size');
    }

    await this.parts.update({ id: partId, lectureId }, { uploadStatus: UploadStatus.Uploaded });
    const updatedLecture = await this.refreshLectureState(lectureId);
    const updatedPart = await this.parts.findOneByOrFail({ id: partId, lectureId });
    return { part: this.toPartView(updatedPart), lectureStatus: updatedLecture.status };
  }

  async failPartUpload(teacherId: string, lectureId: string, partId: string): Promise<LecturePartView> {
    const lecture = await this.findOwned(teacherId, lectureId);
    const part = await this.parts.findOne({ where: { id: partId, lectureId } });
    if (!part) throw new NotFoundException('Part not found');
    if (lecture.status === LectureStatus.Published || part.uploadStatus === UploadStatus.Uploaded) {
      throw new ConflictException('This part cannot be marked as failed');
    }

    await this.parts.update({ id: partId, lectureId }, { uploadStatus: UploadStatus.Failed });
    await this.refreshLectureState(lectureId);
    return this.toPartView(await this.parts.findOneByOrFail({ id: partId, lectureId }));
  }

  async publish(teacherId: string, id: string): Promise<LectureDetail> {
    const lecture = await this.findOwned(teacherId, id);
    if (lecture.status === LectureStatus.Published) return this.toDetail(lecture);
    const parts = lecture.audioParts ?? [];
    if (parts.length === 0) throw new ConflictException('Lecture has no audio parts');
    const notUploaded = parts.filter((part) => part.uploadStatus !== UploadStatus.Uploaded).length;
    if (notUploaded > 0) {
      throw new ConflictException(`${notUploaded} audio part(s) have not finished uploading`);
    }

    await this.lectures.update({ id, teacherId }, { status: LectureStatus.Published, publishedAt: new Date() });
    return this.toDetail(await this.findOwned(teacherId, id));
  }

  async unpublish(teacherId: string, id: string): Promise<LectureDetail> {
    const lecture = await this.findOwned(teacherId, id);
    if (lecture.status !== LectureStatus.Published) return this.toDetail(lecture);
    await this.lectures.update({ id, teacherId }, { status: LectureStatus.Draft, publishedAt: null });
    return this.toDetail(await this.findOwned(teacherId, id));
  }

  private async refreshLectureState(id: string): Promise<Lecture> {
    const lecture = await this.findById(id);
    if (!lecture) throw new NotFoundException('Lecture not found');
    const parts = lecture.audioParts ?? [];
    const hasPending = parts.some(
      (part) => part.uploadStatus === UploadStatus.Pending || part.uploadStatus === UploadStatus.Uploading,
    );
    const hasFailed = parts.some((part) => part.uploadStatus === UploadStatus.Failed);
    const status = hasPending
      ? LectureStatus.Uploading
      : hasFailed
        ? LectureStatus.Failed
        : LectureStatus.Draft;
    const durationMs = parts.reduce((total, part) => total + part.durationMs, 0);
    await this.lectures.update({ id }, { status, durationMs });
    return this.findById(id) as Promise<Lecture>;
  }

  async remove(teacherId: string, id: string): Promise<void> {
    const lecture = await this.findOwned(teacherId, id);
    await this.lectures.delete({ id, teacherId });
    await Promise.all(
      (lecture.audioParts ?? [])
        .filter((part) => part.storageKey)
        .map((part) => this.storage.deleteObject(part.storageKey as string)),
    );
  }
}
