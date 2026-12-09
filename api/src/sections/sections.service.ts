import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateSectionDto } from './dto/create-section.dto.js';
import { UpdateSectionDto } from './dto/update-section.dto.js';
import { Section } from '../entities/section.entity.js';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Lecture } from '../entities/lecture.entity.js';
import { descendantIds, heightOf, indexSections, levelOf, MAX_SECTION_LEVELS, sortSections } from './section-tree.js';
type SectionView = {
  id:string;
  parentId:string | null;
  title:string;
  sortOrder: number;
  createdAt:Date;
}
export type SectionNode = SectionView & { children: SectionNode[] };

@Injectable()
export class SectionsService {
  constructor(
    @InjectRepository(Section) private readonly sections:Repository<Section>,
    @InjectRepository(Lecture) private readonly lecture:Repository<Lecture>
  ){}

  private loadAll(teacherId:string):Promise<Section[]>{
    return this.sections.find({where:{teacherId}})
  }
  private toView(section:Section):SectionView{
    return {
      id:section.id,
      parentId:section.parentId,
      title:section.title,
      sortOrder:section.sortOrder,
      createdAt:section.createdAt
    }
  }
  async tree(teacherId: string): Promise<SectionNode[]> {
    const index = indexSections(await this.loadAll(teacherId));
    const build = (parentId: string | null): SectionNode[] =>
      sortSections(index.childrenOf.get(parentId) ?? []).map((section) => ({
        ...this.toView(section),
        children: build(section.id),
      }));
    return build(null);
  }

  async findAll(teacherId:string):Promise<SectionView[]> {
      return sortSections(await this.loadAll(teacherId)).map((s) => this.toView(s));
  }

  async findOne(teacherId:string,id:string):Promise<SectionView> {
    const section  = await this.sections.findOne({where:{id,teacherId}})
    if(!section) throw new NotFoundException("Section not found")
    return this.toView(section);
  }

  async create(teacherId: string, dto: CreateSectionDto): Promise<SectionView> {
    const index = indexSections(await this.loadAll(teacherId));
    const parentId = dto.parentId ?? null;

    if (parentId) {
      if (!index.byId.has(parentId)) {
        throw new BadRequestException('Parent section not found');
      }
      if (levelOf(parentId, index) + 1 > MAX_SECTION_LEVELS) {
        throw new BadRequestException(`Sections can only be nested ${MAX_SECTION_LEVELS} levels deep`);
      }
    }

    const siblings = index.childrenOf.get(parentId) ?? [];
    this.assertTitleFree(siblings, dto.title);

    const sortOrder =
      dto.sortOrder ?? (siblings.length ? Math.max(...siblings.map((s) => s.sortOrder)) + 1 : 0);

    const saved = await this.sections.save(
      this.sections.create({ teacherId, parentId, title: dto.title, sortOrder }),
    );
    return this.toView(saved);
  }

  async update(teacherId: string, id: string, dto: UpdateSectionDto): Promise<SectionView> {
    const index = indexSections(await this.loadAll(teacherId));
    const section = index.byId.get(id);
    if (!section) throw new NotFoundException('Section not found');

    const newParentId = dto.parentId === undefined ? section.parentId : dto.parentId;
    const newTitle = dto.title ?? section.title;

    if (newParentId !== section.parentId) {
      if (newParentId !== null) {
        if (!index.byId.has(newParentId)) {
          throw new BadRequestException('Parent section not found');
        }
        if (newParentId === id || descendantIds(id, index).has(newParentId)) {
          throw new BadRequestException('A section cannot be moved inside itself or one of its own sub-sections');
        }
      }
      const parentLevel = newParentId === null ? 0 : levelOf(newParentId, index);
      if (parentLevel + heightOf(id, index) > MAX_SECTION_LEVELS) {
        throw new BadRequestException(`Sections can only be nested ${MAX_SECTION_LEVELS} levels deep`);
      }
    }

    // The title must be free in the place the section will be, ignoring the section itself
    if (newParentId !== section.parentId || newTitle !== section.title) {
      const siblings = (index.childrenOf.get(newParentId) ?? []).filter((s) => s.id !== id);
      this.assertTitleFree(siblings, newTitle);
    }

    section.parentId = newParentId;
    section.title = newTitle;
    if (dto.sortOrder !== undefined) section.sortOrder = dto.sortOrder;

    return this.toView(await this.sections.save(section));
  }

  async remove(teacherId: string, id: string): Promise<void> {
    const index = indexSections(await this.loadAll(teacherId));
    if (!index.byId.has(id)) throw new NotFoundException('Section not found');

    const affected = [id, ...descendantIds(id, index)];
    const lectureCount = await this.lecture.count({
      where: { teacherId, sectionId: In(affected) },
    });
    if (lectureCount > 0) {
      throw new ConflictException(
        `This section or one of its sub-sections still has ${lectureCount} lecture(s). Move or delete them first.`,
      );
    }

    // The database removes the sub-sections too (ON DELETE CASCADE)
    await this.sections.delete({ id, teacherId });
  }

  private assertTitleFree(siblings: Section[], title: string): void {
    const wanted = title.toLowerCase();
    if (siblings.some((s) => s.title.toLowerCase() === wanted)) {
      throw new ConflictException('A section with this title already exists in this place');
    }
  }
}
