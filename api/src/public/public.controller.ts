import { Controller, Get, Header, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ListPublicLecturesQuery } from './dto/list-public-lectures.query.js';
import { PublicService } from './public.service.js';

const CACHE_CONTROL = 'public, max-age=30, stale-while-revalidate=60';

@Controller('public')
export class PublicController {
  constructor(private readonly publicApi: PublicService) {}

  @Get('teachers/:slug')
  @Header('Cache-Control', CACHE_CONTROL)
  teacher(@Param('slug') slug: string) {
    return this.publicApi.teacher(slug);
  }

  @Get('teachers/:slug/sections')
  @Header('Cache-Control', CACHE_CONTROL)
  sectionTree(@Param('slug') slug: string) {
    return this.publicApi.sectionTree(slug);
  }

  @Get('teachers/:slug/lectures')
  @Header('Cache-Control', CACHE_CONTROL)
  lecturesForTeacher(@Param('slug') slug: string, @Query() query: ListPublicLecturesQuery) {
    return this.publicApi.lecturesForTeacher(slug, query);
  }

  @Get('lectures/:id')
  @Header('Cache-Control', CACHE_CONTROL)
  lecture(@Param('id', ParseUUIDPipe) id: string) {
    return this.publicApi.lecture(id);
  }
}