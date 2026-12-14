import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentTeacherID } from '../auth/current-teacher.decorator.js';
import { CreateLectureDto } from './dto/create-lecture.dto.js';
import { CreateUploadUrlDto } from './dto/create-upload-url.dto.js';
import { ListLecturesQuery } from './dto/list-lectures.query.js';
import { RegisterLecturePartDto } from './dto/register-lecture-part.dto.js';
import { UpdateLectureDto } from './dto/update-lecture.dto.js';
import { LecturesService } from './lectures.service.js';

// Every route here needs a logged-in teacher and only ever touches that teacher's own lectures.
@Controller('lectures')
@UseGuards(AuthGuard)
export class LecturesController {
  constructor(private readonly lectures: LecturesService) {}

  // 201 when the lecture is new, 200 when the same id was already created (a retry).
  @Post()
  async create(
    @CurrentTeacherID() teacherId: string,
    @Body() dto: CreateLectureDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { created, lecture } = await this.lectures.create(teacherId, dto);
    res.status(created ? 201 : 200);
    return lecture;
  }

  @Get()
  list(@CurrentTeacherID() teacherId: string, @Query() query: ListLecturesQuery) {
    return this.lectures.list(teacherId, query);
  }

  @Get(':id')
  findOne(@CurrentTeacherID() teacherId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.lectures.findOne(teacherId, id);
  }  

  @Patch(':id')
  update(
    @CurrentTeacherID() teacherId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLectureDto,
  ) {
    return this.lectures.update(teacherId, id, dto);
  }

  @Put(':lectureId/parts/:partId')
  async registerPart(
    @CurrentTeacherID() teacherId: string,
    @Param('lectureId', ParseUUIDPipe) lectureId: string,
    @Param('partId', ParseUUIDPipe) partId: string,
    @Body() dto: RegisterLecturePartDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.lectures.registerPart(teacherId, lectureId, partId, dto);
    res.status(result.created ? 201 : 200);
    return result.part;
  }

  @Post(':lectureId/parts/:partId/upload-url')
  @HttpCode(200)
  createPartUploadUrl(
    @CurrentTeacherID() teacherId: string,
    @Param('lectureId', ParseUUIDPipe) lectureId: string,
    @Param('partId', ParseUUIDPipe) partId: string,
    @Body() dto: CreateUploadUrlDto,
  ) {
    return this.lectures.createPartUploadUrl(teacherId, lectureId, partId, dto);
  }

  @Post(':lectureId/parts/:partId/complete')
  @HttpCode(200)
  completePartUpload(
    @CurrentTeacherID() teacherId: string,
    @Param('lectureId', ParseUUIDPipe) lectureId: string,
    @Param('partId', ParseUUIDPipe) partId: string,
  ) {
    return this.lectures.completePartUpload(teacherId, lectureId, partId);
  }

  @Post(':lectureId/parts/:partId/fail')
  @HttpCode(200)
  failPartUpload(
    @CurrentTeacherID() teacherId: string,
    @Param('lectureId', ParseUUIDPipe) lectureId: string,
    @Param('partId', ParseUUIDPipe) partId: string,
  ) {
    return this.lectures.failPartUpload(teacherId, lectureId, partId);
  }

  @Post(':id/publish')
  @HttpCode(200)
  publish(@CurrentTeacherID() teacherId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.lectures.publish(teacherId, id);
  }

  @Post(':id/unpublish')
  @HttpCode(200)
  unpublish(@CurrentTeacherID() teacherId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.lectures.unpublish(teacherId, id);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentTeacherID() teacherId: string, @Param('id', ParseUUIDPipe) id: string) {
    await this.lectures.remove(teacherId, id);
  }
}
