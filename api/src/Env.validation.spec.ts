import 'reflect-metadata';
import { validate } from './Env.validation.js';

const requiredEnvironment = {
  DATABASE_URL: 'postgresql://localhost/halqoh',
  JWT_SECRET: 'x'.repeat(32),
};

describe('environment validation', () => {
  it('parses comma-separated CORS origins and leaves CORS unset when omitted', () => {
    const withCors = validate({
      ...requiredEnvironment,
      CORS_ORIGINS: ' https://web.example , http://localhost:3000 ',
    });
    const withoutCors = validate(requiredEnvironment);

    expect(withCors.CORS_ORIGINS).toEqual([
      'https://web.example',
      'http://localhost:3000',
    ]);
    expect(withoutCors.CORS_ORIGINS).toBeUndefined();
  });

  it('rejects CORS URLs that are not origins', () => {
    expect(() =>
      validate({
        ...requiredEnvironment,
        CORS_ORIGINS: 'https://web.example/path',
      }),
    ).toThrow('CORS_ORIGINS must contain origins');
  });
});
