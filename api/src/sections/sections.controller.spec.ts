import { Test, TestingModule } from '@nestjs/testing';
import { SectionsController } from './sections.controller.js';
import { SectionsService } from './sections.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { JwtService } from '@nestjs/jwt';

describe('SectionsController', () => {
  let controller: SectionsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SectionsController],
      providers: [
        { provide: SectionsService, useValue: {} },
        { provide: AuthGuard, useValue: { canActivate: vi.fn(() => true) } },
        { provide: JwtService, useValue: {} },
      ],
    }).compile();

    controller = module.get<SectionsController>(SectionsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
