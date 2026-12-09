import { Test, TestingModule } from '@nestjs/testing';
import { SectionsService } from './sections.service.js';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Section } from '../entities/section.entity.js';
import { Lecture } from '../entities/lecture.entity.js';

describe('SectionsService', () => {
  let service: SectionsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SectionsService,
        { provide: getRepositoryToken(Section), useValue: {} },
        { provide: getRepositoryToken(Lecture), useValue: {} },
      ],
    }).compile();

    service = module.get<SectionsService>(SectionsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
