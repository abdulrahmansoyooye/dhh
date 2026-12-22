# Halqoh API contract

Sections marked **Implemented** are built and tested (172 automated checks plus `scripts/smoke.mjs`).
Sections marked **Planned** are the specification for work still to do. If the code and this file ever disagree,
tell the developer. Do not silently change either one.

Copy this file into the `app` and `web` repos (docs/API-CONTRACT.md) and keep the copies in step.

---

## Conventions (Implemented)

- JSON over HTTPS. Base URL comes from configuration, never hard-coded.
- Protected routes need the header `Authorization: Bearer <accessToken>`. A token lasts 30 days.
  **401 means: missing, invalid or expired token, or the teacher no longer exists. The app must send the user to login.**
- All ids are UUIDs. **Lecture ids and audio part ids are created by the client** (a random UUID) at the moment a recording
  is saved, so every request that uses them is safe to repeat.
- Errors look like `{ "statusCode": 409, "message": "...", "error": "Conflict" }`. For validation errors (400) `message` is
  an array of strings. A resource that belongs to another teacher returns **404**, exactly like one that does not exist.
- Unknown fields in a request body or query string are rejected with 400. Strings are trimmed.
- `recordedOn` is a calendar date `YYYY-MM-DD`: the date on the Ustadh's phone when he recorded. It must be a real date,
  not before 2000-01-01 and not more than 2 days in the future. Timestamps are ISO 8601 UTC.
- Idempotent creates: `POST /lectures` and `PUT /lectures/:lectureId/parts/:partId` answer **201** when the record is new and
  **200** with the existing record (unchanged, request body ignored) when that id already exists.

## Typical app flow

1. `POST /auth/login`, keep the token in secure storage.
2. `GET /sections/tree`, cache it on the phone so recording works offline.
3. When a recording is saved on the phone: create `lectureId` and one `partId` per audio file (random UUIDs), and save
   everything to disk first.
4. When online, for each lecture: `POST /lectures`; for each part `PUT /lectures/:id/parts/:partId`;
   then for each part: `POST .../upload-url`, upload the file to the returned URL, `POST .../complete`.
5. `POST /lectures/:id/publish`, then share `{WEBSITE_URL}/{teacher.slug}/l/{lectureId}` on WhatsApp.

---

## Auth (Implemented)

**POST /auth/login** body `{ "email": string, "password": string (1-72 chars) }`
-> 200 `{ "accessToken": string, "teacher": { "id", "name", "slug", "email" } }`
-> 401 `Invalid email or password` (the same message for a wrong email and a wrong password) | 400 validation.

**GET /auth/me** (token) -> 200 `{ "id", "name", "slug", "email" }` | 401.

---

## Sections (Implemented, all need a token)

A section is a series, book or topic. Sections nest (`parentId`), up to **8 levels**. Titles are unique among siblings,
ignoring upper/lower case.

SectionView: `{ "id", "parentId": string|null, "title", "sortOrder": number, "createdAt" }`
SectionNode: SectionView plus `"children": SectionNode[]`.

| Route | Notes |
|---|---|
| `POST /sections` | body `{ title (1-200), parentId? (uuid or null), sortOrder? (0-100000) }`. `sortOrder` omitted = last among siblings. -> 201 SectionView. 400 parent not found or depth > 8. 409 same title in the same place. |
| `GET /sections` | flat SectionView[] ordered by sortOrder then title |
| `GET /sections/tree` | SectionNode[] (top level, children nested), same ordering |
| `GET /sections/:id` | SectionView. 404. 400 if id is not a uuid |
| `PATCH /sections/:id` | body `{ title?, parentId?, sortOrder? }`. `parentId: null` moves it to the top level. 400 if it would move inside itself or its own sub-section, exceed 8 levels, or parent not found. 409 duplicate title at the destination. |
| `DELETE /sections/:id` | 204. Also deletes its sub-sections. **409 if the section or any sub-section still has lectures** (message gives the count). |

---

## Lectures (Implemented, all need a token)

**Title format.** If `title` is omitted on create, the server builds it:
`{sectionTitle} - Lesson {NN} - {recordedOn}` where NN is the lesson number padded to 2 digits (123 stays 123),
or `{sectionTitle} - {recordedOn}` when there is no lesson number. Example: `Fiqh - Lesson 05 - 2026-12-07`.
On `PATCH`, if the current title still equals the standard title for the old details, it is rebuilt from the new details;
a title the Ustadh wrote by hand is never overwritten. Apps should show the same format as a preview.

**Status** (read-only, changes only through parts and publish/unpublish):

| status | meaning |
|---|---|
| `uploading` | no parts yet, or at least one part is `pending` or `uploading` |
| `failed` | nothing is still uploading but at least one part is `failed` |
| `draft` | every part is `uploaded`; ready to publish |
| `published` | public. Audio parts are locked until it is unpublished |

LectureView: `{ id, sectionId, sectionTitle, lessonNumber: number|null, recordedOn, title, status, durationMs, publishedAt: string|null, createdAt }`.
`durationMs` is always the sum of the parts' durations.
LectureDetail: LectureView plus `parts: PartView[]` ordered by `partNumber`.
PartView: `{ id, partNumber, durationMs, sizeBytes, uploadStatus }` where uploadStatus is `pending | uploading | uploaded | failed`.

| Route | Notes |
|---|---|
| `POST /lectures` | body `{ id (uuid), sectionId (uuid), recordedOn, lessonNumber? (1-100000 or null), title? (1-300) }`. -> 201 LectureDetail (new) or 200 (same id again). 400 section not found / not yours, bad date. 409 id belongs to another teacher. |
| `GET /lectures` | query `sectionId?`, `status?`, `limit?` (1-100, default 50), `offset?` (default 0). -> `{ items: LectureView[], total, limit, offset }`, newest `recordedOn` first |
| `GET /lectures/:id` | LectureDetail. 404 |
| `PATCH /lectures/:id` | body `{ sectionId?, lessonNumber? (null removes it), recordedOn?, title? }`. Status cannot be set. -> LectureDetail |
| `POST /lectures/:id/publish` | -> 200 LectureDetail with status `published`. **409** if there is no audio, or some parts have not finished uploading (message says how many). Repeating it changes nothing. |
| `POST /lectures/:id/unpublish` | -> 200, back to `draft`, `publishedAt` null. Repeating it changes nothing. |
| `DELETE /lectures/:id` | 204. Deletes its parts too |

### Audio parts (Implemented)

A lecture has one or more parts. A phone call can end a recording early, and the Ustadh then continues with a new part.
Up to 50 parts per lecture.

| Route | Notes |
|---|---|
| `PUT /lectures/:lectureId/parts/:partId` | body `{ partNumber (1-50), durationMs (0-86400000), sizeBytes (1-1073741824) }`. -> 201 PartView (new) or 200 (same part id again). 409 if `partNumber` is used by a different part, the part id belongs to another lecture, or the lecture is published. Status starts as `pending`. |
| `DELETE /lectures/:lectureId/parts/:partId` | 204. 409 if the lecture is published. 404 |

---

## Health (Implemented)

`GET /health/live` -> `{ "status": "ok" }`, does not touch the database (use this for Docker and host checks).
`GET /health` -> `{ "status": "ok", "database": "up" }`, 503 if the database is unreachable.

---

## Uploads (Planned)

Audio goes straight from the phone to storage (any S3-compatible bucket, for example Backblaze B2 or Cloudflare R2) using a short-lived signed URL.
Uploads use HTTP PUT with a presigned URL (not presigned POST, which not every provider supports).
The app never has storage credentials.

**Environment variables** (all optional as a group: if none are set the upload routes answer 503 and everything else works;
if some are set but not all, the app refuses to start): `S3_ENDPOINT`, `S3_REGION` (`auto` for Cloudflare R2; for Backblaze B2 the region inside the endpoint, for example `us-west-004`), `S3_BUCKET`,
`S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_FORCE_PATH_STYLE` (default false).
Also `UPLOAD_URL_EXPIRES_SECONDS` (default 10800, i.e. 3 hours), `DOWNLOAD_URL_EXPIRES_SECONDS` (default 21600),
and optional `STORAGE_PUBLIC_BASE_URL` (if set, public audio links are `{base}/{key}` instead of signed URLs).

**Object key:** `teachers/{teacherId}/lectures/{lectureId}/{partId}.{ext}`. `ext` comes from the content type. The key is stored in
the part's `storageKey` and is never returned to clients.

**POST /lectures/:lectureId/parts/:partId/upload-url** (token)
body `{ "contentType": "audio/mp4" | "audio/aac" | "audio/mpeg" | "audio/x-m4a" | "audio/m4a" | "audio/webm" | "audio/ogg" | "audio/wav" }`
-> 200 `{ "url": string, "method": "PUT", "headers": { "Content-Type": string, ... }, "expiresAt": ISO date }`.
The client must send exactly those headers. The URL is signed for that content type, and for the part's registered
`sizeBytes` if the SDK can sign the length (the developer must confirm which and say so). Sets the part to `uploading` and
stores `storageKey`. May be called again (a new URL replaces the old) while the part is `pending`, `uploading` or `failed`.
409 if the part is already `uploaded` or the lecture is published. 404 not found / not yours. 503 storage not configured.

**POST /lectures/:lectureId/parts/:partId/complete** (token), no body
The server asks storage for the object. 409 if it is missing or its size differs from the registered `sizeBytes`
(the part stays `uploading`, and the app may upload again). Otherwise marks the part `uploaded`, updates the lecture's
status and duration, and returns 200 `{ "part": PartView, "lectureStatus": string }`. Repeating it is safe.

**POST /lectures/:lectureId/parts/:partId/fail** (token), no body
The app gave up for now. Marks the part `failed` (200 PartView). The part can be uploaded again later.

**Cleanup.** Deleting a part, or a lecture, also deletes its audio objects from storage. If storage is unreachable the
record is still deleted and the failure is logged (without the URL).

---

## Public API (Planned, no token, only published lectures)

Never include: email, teacher id, storage keys, status, unpublished lectures. Unknown slug, unpublished or missing
lecture all answer 404 with the same message. Responses carry `Cache-Control: public, max-age=30, stale-while-revalidate=60`.
Slugs are matched in lower case.

**GET /public/teachers/:slug** -> `{ "name", "slug", "lectureCount", "totalDurationMs" }` (published lectures only).

**GET /public/teachers/:slug/sections** -> tree of
`{ "id", "title", "lectureCount" (own published lectures), "totalLectureCount" (including sub-sections), "children": [...] }`.
Branches with `totalLectureCount` 0 are left out. Ordered by sortOrder then title.

**GET /public/teachers/:slug/lectures** query `sectionId?` (404 if it is not this teacher's), `includeSubsections?` (default true),
`limit?` (1-50, default 20), `offset?` -> `{ items: [{ id, title, sectionId, sectionTitle, lessonNumber, recordedOn, durationMs, publishedAt }], total, limit, offset }`,
newest `recordedOn` first.

**GET /public/lectures/:id** ->
`{ id, title, teacher: { name, slug }, section: { id, title }, breadcrumb: [{ id, title }] (top level first, ending with the section), lessonNumber, recordedOn, durationMs, publishedAt, parts: [{ partNumber, durationMs, audioUrl }] }`.
Only parts with status `uploaded`, ordered by partNumber. `audioUrl` is `{STORAGE_PUBLIC_BASE_URL}/{key}` if that variable is set,
otherwise a signed GET URL valid for `DOWNLOAD_URL_EXPIRES_SECONDS`. It must work with HTTP Range requests (seeking).

**Website URLs** (used by the app to build the WhatsApp link, and by the site):
`/{slug}` teacher home, `/{slug}/s/{sectionId}` a section, `/{slug}/l/{lectureId}` a lecture.

---

## Security and hardening (Planned)

- `CORS_ORIGINS` (comma-separated) lists the website origins allowed to call the API from a browser. If unset, CORS stays off.
- Login rate limiting: at most 10 attempts per minute per IP and per email, then 429.
- Security headers (helmet). No stack traces in responses. Request logs never contain tokens, passwords or signed URLs.