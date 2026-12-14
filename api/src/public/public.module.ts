import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Lecture, Section, Teacher } from '../entities/index.js';
import { StorageModule } from '../storage/storage.module.js';
import { PublicController } from './public.controller.js';
import { PublicService } from './public.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Lecture, Section, Teacher]),
    StorageModule,
  ],
  controllers: [PublicController],
  providers: [PublicService],
})
export class PublicModule {}