import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { loginThrottlers } from './login-throttlers.js';

@Controller('login-probe')
class LoginThrottleProbeController {
  @Post()
  @UseGuards(ThrottlerGuard)
  login(@Body() _body: unknown) {
    return { ok: true };
  }
}

describe('login throttlers', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot(loginThrottlers)],
      controllers: [LoginThrottleProbeController],
      providers: [ThrottlerGuard],
    }).compile();

    app = module.createNestApplication();
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('limits requests by IP even when email values differ', async () => {
    const statuses: number[] = [];

    for (let attempt = 0; attempt < 11; attempt++) {
      const response = await request(app.getHttpServer())
        .post('/login-probe')
        .send({ email: `ip-test-${attempt}@example.com` });
      statuses.push(response.status);
    }

    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(201));
    expect(statuses[10]).toBe(429);
  });

  it('limits normalized email across different IPs', async () => {
    const statuses: number[] = [];

    for (let attempt = 0; attempt < 11; attempt++) {
      const response = await request(app.getHttpServer())
        .post('/login-probe')
        .set('X-Forwarded-For', `198.51.100.${attempt + 1}`)
        .send({ email: attempt % 2 === 0 ? 'limit@example.com' : ' LIMIT@example.com ' });
      statuses.push(response.status);
    }

    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(201));
    expect(statuses[10]).toBe(429);
  });
});
