# Halqoh API (NestJS) - instructions for Copilot

This repo is the backend of a lecture platform. A Ustadh records lectures in a mobile app, the audio is uploaded to
storage, the lecture is published to a public website, and the link is shared on WhatsApp. Launch date: 1 Jan 2027.
Two other repos use this API: `app` (Expo React Native) and `web` (Next.js).

Read `docs/API-CONTRACT.md` before you touch any endpoint. It is the source of truth for routes, shapes and rules.
If the code and the contract disagree, stop and tell me. Do not silently change either one.

## How to work
- One task at a time. Start every task by replying with a plan only: files to create or change, new dependencies, and
  anything you are unsure about. Wait for my approval before writing code.
- Never invent library APIs. This project uses new major versions (NestJS 12, TypeORM 1.x, Node 22, ESM). Before using
  an API from a library, check the installed package's type definitions in `node_modules` or the official docs for
  that version. If you are not sure, say so.
- A task is not done until these pass, and you show me the output:
  `npm run build` and `node scripts/smoke.mjs` (see the header of that file for the environment variables).
- Keep changes inside the task's scope. Do not refactor unrelated code. Do not run `npm audit fix --force` or upgrade
  existing packages.
- Ask before changing: `src/auth/`, `src/entities/`, existing files in `src/migrations/`, `Dockerfile`.
- New dependencies: tell me the package name and why. I will check it exists and is maintained before you install it.

## Project rules
- ESM: relative imports end in `.js` (for example `from './x.service.js'`).
- `isolatedModules` plus `emitDecoratorMetadata`: a type used in a decorated parameter must be imported with
  `import type`, but classes (DTOs, services) used there must be normal imports.
- Entities: use `Relation<T>` for relation properties and give every `@Column` an explicit `type`.
- Never use `synchronize`. Change the schema only with a migration:
  `npm run migration:generate -- src/migrations/Name`, then `npm run migration:run`. Never edit a migration that has run.
- Every query on teacher data must be filtered by `teacherId` taken from the login token
  (`@UseGuards(AuthGuard)` and `@CurrentTeacherId()`). Another teacher's resource returns 404, exactly like a missing one.
- Request bodies and query strings use DTO classes with class-validator. The global ValidationPipe is set to
  whitelist, forbidNonWhitelisted and transform. Trim strings. Ids chosen by the client are UUIDs.
- Create endpoints that take a client-chosen id are idempotent: 201 when new, 200 with the existing record when repeated.
  Handle the race of simultaneous identical requests (catch the Postgres unique violation, code 23505, and re-read).
- Every new environment variable goes in `src/config/env.validation.ts` and `.env.example`. Never log secrets, tokens,
  passwords, or signed URLs. Never commit `.env`.
- Neon database: the running app uses `DATABASE_URL` (pooled), migrations and scripts use `DATABASE_URL_UNPOOLED`.
  Health checks used by Docker or a host must use `/health/live`, which does not touch the database.
- Passwords use bcryptjs. Login tokens are JWT with the HS256 algorithm pinned.
- Do not expose internal fields in responses: no `passwordHash`, no `teacherId`, no `storageKey`, no other teacher's data.

## Testing
- `scripts/smoke.mjs` is the acceptance test. When you add or change an endpoint, extend it to cover the new behaviour
  (success, validation failure, 401 without a token, and 404 for another teacher's resource) and keep it self-cleaning.
- Test the unhappy paths: wrong input, repeated requests, simultaneous requests, expired or missing tokens.
