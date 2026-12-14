import { Module } from '@nestjs/common';
import { SectionsService } from './sections.service.js';
import { SectionsController } from './sections.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Section } from '../entities/section.entity.js';
import { Lecture } from '../entities/lecture.entity.js';

@Module({
  imports:[AuthModule,TypeOrmModule.forFeature([Section,Lecture])],
  controllers: [SectionsController],
  providers: [SectionsService, AuthGuard],
})

export class SectionsModule {}
