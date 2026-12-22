import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  Lecture,
  LectureAudioPart,
  LectureStatus,
  Section,
  Teacher,
  UploadStatus,
} from '../entities/index.js';
import { descendantIds, indexSections, sortSections } from '../sections/section-tree.js';
import { StorageService } from '../storage/storage.service.js';
import type { ListPublicLecturesQuery } from './dto/list-public-lectures.query.js';

export type PublicTeacherView = {
  name: string;
  slug: string;
  lectureCount: number;
  totalDurationMs: number;
};

export type PublicSectionNode = {
  id: string;
  title: string;
  lectureCount: number;
  totalLectureCount: number;
  children: PublicSectionNode[];
};

type PublicBreadcrumbItem = {
  id: string;
  title: string;
};

type PublicAudioPartView = {
  partNumber: number;
  durationMs: number;
  audioUrl: string;
};

export type PublicLectureView = {
  id: string;
  title: string;
  sectionId: string;
  sectionTitle: string;
  lessonNumber: number | null;
  recordedOn: string;
  durationMs: number;
  publishedAt: string | null;
};

export type PublicLecturePage = {
  items: PublicLectureView[];
  total: number;
  limit: number;
  offset: number;
};

export type PublicLectureDetail = {
  id: string;
  title: string;
  teacher: { name: string; slug: string };
  section: { id: string; title: string };
  breadcrumb: PublicBreadcrumbItem[];
  lessonNumber: number | null;
  recordedOn: string;
  durationMs: number;
  publishedAt: string | null;
  parts: PublicAudioPartView[];
};

@Injectable()
export class PublicService {
  constructor(
    @InjectRepository(Teacher) private readonly teachers: Repository<Teacher>,
    @InjectRepository(Section) private readonly sections: Repository<Section>,
    @InjectRepository(Lecture) private readonly lectures: Repository<Lecture>,
    private readonly storage: StorageService,
  ) {}

  private notFound(): NotFoundException {
    return new NotFoundException('Not found');
  }

  private async findTeacher(slug: string): Promise<Teacher> {
    const teacher = await this.teachers
      .createQueryBuilder('teacher')
      .where('LOWER(teacher.slug) = :slug', { slug: slug.toLowerCase() })
      .getOne();
    if (!teacher) throw this.notFound();
    return teacher;
  }

  private toTeacherView(
    teacher: Teacher,
    lectureCount: number,
    totalDurationMs: number,
  ): PublicTeacherView {
    return {
      name: teacher.name,
      slug: teacher.slug,
      lectureCount,
      totalDurationMs,
    };
  }

  private toSectionNode(
    section: Section,
    lectureCount: number,
    children: PublicSectionNode[],
  ): PublicSectionNode {
    const totalLectureCount = lectureCount + children.reduce(
      (total, child) => total + child.totalLectureCount,
      0,
    );
    return {
      id: section.id,
      title: section.title,
      lectureCount,
      totalLectureCount,
      children,
    };
  }

  async teacher(slug: string): Promise<PublicTeacherView> {
    const teacher = await this.findTeacher(slug);
    const totals = await this.lectures
      .createQueryBuilder('lecture')
      .select('COUNT(lecture.id)', 'lectureCount')
      .addSelect('COALESCE(SUM(lecture.durationMs), 0)', 'totalDurationMs')
      .where('lecture.teacherId = :teacherId', { teacherId: teacher.id })
      .andWhere('lecture.status = :status', { status: LectureStatus.Published })
      .getRawOne<{ lectureCount: string; totalDurationMs: string }>();

    return this.toTeacherView(
      teacher,
      Number(totals?.lectureCount ?? 0),
      Number(totals?.totalDurationMs ?? 0),
    );
  }

  async sectionTree(slug: string): Promise<PublicSectionNode[]> {
    const teacher = await this.findTeacher(slug);
    const [sections, counts] = await Promise.all([
      this.sections.find({ where: { teacherId: teacher.id } }),
      this.lectures
        .createQueryBuilder('lecture')
        .select('lecture.sectionId', 'sectionId')
        .addSelect('COUNT(lecture.id)', 'lectureCount')
        .where('lecture.teacherId = :teacherId', { teacherId: teacher.id })
        .andWhere('lecture.status = :status', { status: LectureStatus.Published })
        .groupBy('lecture.sectionId')
        .getRawMany<{ sectionId: string; lectureCount: string }>(),
    ]);
    const index = indexSections(sections);
    const ownCount = new Map(counts.map((row) => [row.sectionId, Number(row.lectureCount)]));

    const buildNode = (sectionId: string): PublicSectionNode | null => {
      const section = index.byId.get(sectionId);
      if (!section) return null;
      const children = sortSections(index.childrenOf.get(sectionId) ?? [])
        .map((child) => buildNode(child.id))
        .filter((child): child is PublicSectionNode => child !== null);
      const lectureCount = ownCount.get(sectionId) ?? 0;
      const node = this.toSectionNode(section, lectureCount, children);
      return node.totalLectureCount === 0 ? null : node;
    };

    return sortSections(index.childrenOf.get(null) ?? [])
      .map((section) => buildNode(section.id))
      .filter((section): section is PublicSectionNode => section !== null);
  }

  private toLectureView(lecture: Lecture): PublicLectureView {
    return {
      id: lecture.id,
      title: lecture.title,
      sectionId: lecture.sectionId,
      sectionTitle: lecture.section.title,
      lessonNumber: lecture.lessonNumber,
      recordedOn: lecture.recordedOn,
      durationMs: lecture.durationMs,
      publishedAt: lecture.publishedAt?.toISOString() ?? null,
    };
  }

  private toLecturePage(
    items: PublicLectureView[],
    total: number,
    limit: number,
    offset: number,
  ): PublicLecturePage {
    return {
      items,
      total,
      limit,
      offset,
    };
  }

  async lecturesForTeacher(
    slug: string,
    query: ListPublicLecturesQuery,
  ): Promise<PublicLecturePage> {
    const teacher = await this.findTeacher(slug);
    let sectionIds: string[] | undefined;

    if (query.sectionId) {
      const sections = await this.sections.find({ where: { teacherId: teacher.id } });
      const index = indexSections(sections);
      if (!index.byId.has(query.sectionId)) throw this.notFound();
      sectionIds = query.includeSubsections
        ? [query.sectionId, ...descendantIds(query.sectionId, index)]
        : [query.sectionId];
    }

    const [rows, total] = await this.lectures.findAndCount({
      where: {
        teacherId: teacher.id,
        status: LectureStatus.Published,
        ...(sectionIds ? { sectionId: In(sectionIds) } : {}),
      },
      relations: { section: true },
      order: { recordedOn: 'DESC', createdAt: 'DESC' },
      take: query.limit,
      skip: query.offset,
    });

    return this.toLecturePage(
      rows.map((lecture) => this.toLectureView(lecture)),
      total,
      query.limit,
      query.offset,
    );
  }

  private toBreadcrumb(sectionId: string, sections: Section[]): PublicBreadcrumbItem[] {
    const index = indexSections(sections);
    const path: Section[] = [];
    let current = index.byId.get(sectionId);
    while (current) {
      path.push(current);
      current = current.parentId ? index.byId.get(current.parentId) : undefined;
    }
    return path.reverse().map((section) => this.toBreadcrumbItem(section));
  }

  private toBreadcrumbItem(section: Section): PublicBreadcrumbItem {
    return {
      id: section.id,
      title: section.title,
    };
  }

  private async toAudioPartView(
    part: LectureAudioPart & { storageKey: string },
  ): Promise<PublicAudioPartView> {
    const audioUrl = this.storage.publicBaseUrl
      ? this.storage.publicUrl(part.storageKey)
      : await this.storage.createDownloadUrl(part.storageKey);
    return {
      partNumber: part.partNumber,
      durationMs: part.durationMs,
      audioUrl,
    };
  }

  private toLectureDetail(
    lecture: Lecture,
    breadcrumb: PublicBreadcrumbItem[],
    parts: PublicAudioPartView[],
  ): PublicLectureDetail {
    return {
      id: lecture.id,
      title: lecture.title,
      teacher: {
        name: lecture.teacher.name,
        slug: lecture.teacher.slug,
      },
      section: {
        id: lecture.section.id,
        title: lecture.section.title,
      },
      breadcrumb,
      lessonNumber: lecture.lessonNumber,
      recordedOn: lecture.recordedOn,
      durationMs: lecture.durationMs,
      publishedAt: lecture.publishedAt?.toISOString() ?? null,
      parts,
    };
  }

  async lecture(id: string): Promise<PublicLectureDetail> {
    const lecture = await this.lectures.findOne({
      where: { id, status: LectureStatus.Published },
      relations: { teacher: true, section: true, audioParts: true },
      order: { audioParts: { partNumber: 'ASC' } },
    });
    if (!lecture) throw this.notFound();

    const uploadedParts = (lecture.audioParts ?? [])
      .filter(
        (part): part is LectureAudioPart & { storageKey: string } =>
          part.uploadStatus === UploadStatus.Uploaded && part.storageKey !== null,
      )
      .sort((left, right) => left.partNumber - right.partNumber);
    const [sections, audioParts] = await Promise.all([
      this.sections.find({ where: { teacherId: lecture.teacherId } }),
      Promise.all(uploadedParts.map((part) => this.toAudioPartView(part))),
    ]);

    return this.toLectureDetail(
      lecture,
      this.toBreadcrumb(lecture.sectionId, sections),
      audioParts,
    );
  }
}