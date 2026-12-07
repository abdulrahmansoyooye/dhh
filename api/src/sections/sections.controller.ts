import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, ParseUUIDPipe, HttpCode } from '@nestjs/common';
import { SectionsService } from './sections.service.js';
import { CreateSectionDto } from './dto/create-section.dto.js';
import { UpdateSectionDto } from './dto/update-section.dto.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentTeacherID } from '../auth/current-teacher.decorator.js';

@Controller('sections')
@UseGuards(AuthGuard)
export class SectionsController {
  constructor(private readonly sectionsService: SectionsService) {}

    @Get('tree')
  tree(@CurrentTeacherID() teacherId: string) {
    return this.sectionsService.tree(teacherId);
  }

  @Get()
  findAll(@CurrentTeacherID() teacherId:string) {
    return this.sectionsService.findAll(teacherId);
  }

  @Get(':id')
  findOne(@CurrentTeacherID() teacherId:string, @Param('id',ParseUUIDPipe) id:string) {
    return this.sectionsService.findOne(teacherId,id);
  }

  @Post()
  create(@CurrentTeacherID() teacherId: string, @Body() dto: CreateSectionDto) {
    return this.sectionsService.create(teacherId, dto);
  }

  @Patch(':id')
  update(
    @CurrentTeacherID() teacherId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSectionDto,
  ) {
    return this.sectionsService.update(teacherId, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentTeacherID() teacherId: string, @Param('id', ParseUUIDPipe) id: string) {
    await this.sectionsService.remove(teacherId, id);
  }
}
