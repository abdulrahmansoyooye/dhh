import { createHash } from 'node:crypto';
import type { ThrottlerOptions } from '@nestjs/throttler';

const LIMIT = 10;
const WINDOW_MS = 60_000;

function trackEmail(request: Record<string, unknown>): string {
  const body = request.body;
  const email =
    typeof body === 'object' &&
    body !== null &&
    'email' in body &&
    typeof body.email === 'string'
      ? body.email.trim().toLowerCase()
      : '';
  return createHash('sha256').update(email).digest('hex');
}

export const loginThrottlers: ThrottlerOptions[] = [
  {
    name: 'login-ip',
    ttl: WINDOW_MS,
    limit: LIMIT,
    getTracker: (request) =>
      typeof request.ip === 'string' ? request.ip : 'unknown-ip',
  },
  {
    name: 'login-email',
    ttl: WINDOW_MS,
    limit: LIMIT,
    getTracker: trackEmail,
  },
];
