import type { Request } from 'express';

export type AuthenticatedRequest = Request & { teacherId?: string };