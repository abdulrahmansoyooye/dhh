import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { Lecture, Section } from '../entities/index.js';
import { LectureAudioPart } from '../entities/lecturepart.entity.js';
import { LecturesController } from './lectures.controller.js';
import { LecturesService } from './lectures.service.js';
import { StorageModule } from '../storage/storage.module.js';

@Module({
  imports: [AuthModule, StorageModule, TypeOrmModule.forFeature([Lecture, LectureAudioPart, Section])],
  controllers: [LecturesController],
  providers: [LecturesService, AuthGuard],
})
export class LecturesModule {}
