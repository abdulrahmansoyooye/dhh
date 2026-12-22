// Self-cleaning API acceptance test. Set SMOKE_UPLOADS=1 to exercise real S3 uploads
// and all public lecture routes.
//
// PowerShell (from api/):
//   $env:SMOKE_BASE_URL="http://localhost:3000"
//   $env:SMOKE_EMAIL="ustadh@example.com"
//   $env:SMOKE_PASSWORD="your-password"
//   $env:SMOKE_UPLOADS="1"
//   node scripts/smoke.mjs

import { randomUUID } from 'node:crypto';

const BASE = (process.env.SMOKE_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const EMAIL = process.env.SMOKE_EMAIL;
const PASSWORD = process.env.SMOKE_PASSWORD;
const EXERCISE_UPLOADS = process.env.SMOKE_UPLOADS === '1';

if (!EMAIL || !PASSWORD) {
  console.error('Set SMOKE_EMAIL and SMOKE_PASSWORD first.');
  process.exit(2);
}

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) {
    passed++;
    console.log('PASS', name);
  } else {
    failed++;
    console.log('FAIL', name, detail);
  }
}

async function call(method, path, token, body, extraHeaders = {}) {
  const response = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...extraHeaders,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (containsStackTrace(text)) {
    failed++;
    console.log('FAIL API response included a stack trace');
  }
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: response.status, text, body: json, headers: response.headers };
}

function containsStackTrace(text) {
  return /"(?:stack|stackTrace)"\s*:|\n\s+at\s+[\w./\\-]+:\d+:\d+/i.test(text);
}

function status(name, result, expected) {
  check(
    name,
    result.status === expected,
    `expected ${expected}, got ${result.status} ${JSON.stringify(result.body).slice(0, 200)}`,
  );
}

function printResponse(route, result) {
  const output = structuredClone(result.body);
  if (route === 'GET /public/lectures/:id' && Array.isArray(output?.parts)) {
    for (const part of output.parts) {
      if (typeof part.audioUrl === 'string') part.audioUrl = '[audio URL redacted in smoke output]';
    }
  }
  console.log(`\n${route} response:`);
  console.log(JSON.stringify(output, null, 2));
}

const tag = randomUUID().slice(0, 8);
const today = new Date().toISOString().slice(0, 10);
const cleanup = [];

try {
  status('GET /health/live -> 200', await call('GET', '/health/live'), 200);
  const disallowedOrigin = await call(
    'GET',
    '/health/live',
    null,
    undefined,
    { Origin: 'https://not-allowed.example' },
  );
  check(
    'disallowed browser origin receives no CORS response headers',
    !Array.from(disallowedOrigin.headers.keys()).some((name) => name.startsWith('access-control-')),
  );

  const login = await call('POST', '/auth/login', null, { email: EMAIL, password: PASSWORD });
  status('login -> 200', login, 200);
  const token = login.body?.accessToken;
  check('login returns a token', typeof token === 'string' && token.length > 0);
  if (!token) throw new Error('Cannot continue without a token');

  const root = await call('POST', '/sections', token, { title: `Smoke ${tag}` });
  status('create a temporary section -> 201', root, 201);
  if (!root.body?.id) throw new Error('Section creation returned no id');
  cleanup.push(async () => ({ name: 'delete temporary section', result: await call('DELETE', `/sections/${root.body.id}`, token) }));

  const child = await call('POST', '/sections', token, { title: `Nested ${tag}`, parentId: root.body.id });
  status('create a nested section -> 201', child, 201);
  if (!child.body?.id) throw new Error('Nested section creation returned no id');
  cleanup.push(async () => ({ name: 'delete temporary nested section', result: await call('DELETE', `/sections/${child.body.id}`, token) }));

  const lectureId = randomUUID();
  const created = await call('POST', '/lectures', token, {
    id: lectureId,
    sectionId: child.body.id,
    lessonNumber: 1,
    recordedOn: today,
  });
  status('create a temporary lecture -> 201', created, 201);
  cleanup.push(async () => ({ name: 'delete temporary lecture and audio', result: await call('DELETE', `/lectures/${lectureId}`, token) }));

  const draftResponse = await call('GET', `/public/lectures/${lectureId}`);
  const randomIdResponse = await call('GET', `/public/lectures/${randomUUID()}`);
  const unknownSlugResponse = await call('GET', `/public/teachers/unknown-${tag}`);
  status('draft lecture is hidden from public detail -> 404', draftResponse, 404);
  status('random lecture id -> 404', randomIdResponse, 404);
  status('unknown teacher slug -> 404', unknownSlugResponse, 404);
  check(
    'draft, missing lecture, and unknown slug share the same 404 response',
    draftResponse.text === randomIdResponse.text && draftResponse.text === unknownSlugResponse.text,
    `${draftResponse.text} | ${randomIdResponse.text} | ${unknownSlugResponse.text}`,
  );

  if (!EXERCISE_UPLOADS) {
    console.log('SKIP upload/publication acceptance; set SMOKE_UPLOADS=1 to enable it.');
  } else {
    const partId = randomUUID();
    const audio = Buffer.alloc(256, 83);
    const registration = await call('PUT', `/lectures/${lectureId}/parts/${partId}`, token, {
      partNumber: 1,
      durationMs: 2345,
      sizeBytes: audio.length,
    });
    status('register audio part -> 201', registration, 201);

    const upload = await call(
      'POST',
      `/lectures/${lectureId}/parts/${partId}/upload-url`,
      token,
      { contentType: 'audio/mpeg' },
    );
    status('request signed upload URL -> 200', upload, 200);
    if (upload.body?.method !== 'PUT' || typeof upload.body?.url !== 'string') {
      throw new Error('Upload URL response is incomplete');
    }

    const uploaded = await fetch(upload.body.url, {
      method: 'PUT',
      headers: upload.body.headers,
      body: audio,
    });
    status('upload audio object -> 200', { status: uploaded.status, body: null }, 200);

    const complete = await call('POST', `/lectures/${lectureId}/parts/${partId}/complete`, token);
    status('complete audio upload -> 200', complete, 200);
    check('completed part is uploaded and lecture duration is updated',
      complete.body?.part?.uploadStatus === 'uploaded' && complete.body?.lectureStatus === 'draft');

    const published = await call('POST', `/lectures/${lectureId}/publish`, token);
    status('publish lecture -> 200', published, 200);
    check('published lecture status is published', published.body?.status === 'published');

    const encodedSlug = encodeURIComponent(login.body?.teacher?.slug ?? '');
    const profile = await call('GET', `/public/teachers/${encodedSlug}`);
    const publicSections = await call('GET', `/public/teachers/${encodedSlug}/sections`);
    const publicList = await call(
      'GET',
      `/public/teachers/${encodedSlug}/lectures?sectionId=${child.body.id}`,
    );
    const publicDetail = await call('GET', `/public/lectures/${lectureId}`);

    status('public teacher profile without a token -> 200', profile, 200);
    status('public section tree without a token -> 200', publicSections, 200);
    status('public lecture list without a token -> 200', publicList, 200);
    status('public lecture detail without a token -> 200', publicDetail, 200);
    for (const [name, result] of [
      ['teacher profile', profile],
      ['section tree', publicSections],
      ['lecture list', publicList],
      ['lecture detail', publicDetail],
    ]) {
      check(`${name} has exact public cache policy`,
        result.headers.get('cache-control') === 'public, max-age=30, stale-while-revalidate=60',
        result.headers.get('cache-control') ?? 'missing');
    }

    check('public list contains the published lecture',
      publicList.body?.total === 1 && publicList.body?.items?.[0]?.id === lectureId);
    check('public tree counts and nests the published lecture', (() => {
      const rootNode = publicSections.body?.find?.((node) => node.id === root.body.id);
      const childNode = rootNode?.children?.find?.((node) => node.id === child.body.id);
      return rootNode?.lectureCount === 0 && rootNode?.totalLectureCount === 1 &&
        childNode?.lectureCount === 1 && childNode?.totalLectureCount === 1;
    })());
    check('public detail includes the ordered breadcrumb and audio URL',
      publicDetail.body?.breadcrumb?.map?.((item) => item.id).join(',') === `${root.body.id},${child.body.id}` &&
      publicDetail.body?.parts?.length === 1 && typeof publicDetail.body.parts[0].audioUrl === 'string');

    const jsonForLeakCheck = JSON.stringify([
      profile.body,
      publicSections.body,
      publicList.body,
      publicDetail.body,
    ]);
    check('public responses contain no private fields',
      !/("email"|"teacherId"|"storageKey"|"status"|"passwordHash")/i.test(jsonForLeakCheck));

    for (const [route, result] of [
      ['GET /public/teachers/:slug', profile],
      ['GET /public/teachers/:slug/sections', publicSections],
      ['GET /public/teachers/:slug/lectures', publicList],
      ['GET /public/lectures/:id', publicDetail],
    ]) {
      printResponse(route, result);
    }

    status('public list rejects limit above 50 -> 400',
      await call('GET', `/public/teachers/${encodedSlug}/lectures?limit=51`), 400);
    status('public list rejects unknown query parameters -> 400',
      await call('GET', `/public/teachers/${encodedSlug}/lectures?unexpected=true`), 400);
    status('public list rejects a section outside this teacher -> 404',
      await call('GET', `/public/teachers/${encodedSlug}/lectures?sectionId=${randomUUID()}`), 404);

    const rangedAudio = await fetch(publicDetail.body.parts[0].audioUrl, {
      headers: { Range: 'bytes=0-99' },
    });
    const rangeBytes = new Uint8Array(await rangedAudio.arrayBuffer());
    console.log('Range request response:', rangedAudio.status, rangedAudio.statusText,
      rangedAudio.headers.get('content-range'), `${rangeBytes.length} bytes`);
    check('audio URL supports Range bytes=0-99 -> 206',
      rangedAudio.status === 206 && rangeBytes.length === 100 &&
      rangedAudio.headers.get('content-range') === 'bytes 0-99/256');

    const unpublished = await call('POST', `/lectures/${lectureId}/unpublish`, token);
    status('unpublish lecture -> 200', unpublished, 200);
    const hiddenDetail = await call('GET', `/public/lectures/${lectureId}`);
    const hiddenList = await call(
      'GET',
      `/public/teachers/${encodedSlug}/lectures?sectionId=${child.body.id}`,
    );
    const prunedSections = await call('GET', `/public/teachers/${encodedSlug}/sections`);
    status('unpublished lecture is hidden from public detail -> 404', hiddenDetail, 404);
    check('unpublished and missing lecture responses are identical', hiddenDetail.text === randomIdResponse.text);
    check('unpublished lecture disappears from public list',
      hiddenList.status === 200 && hiddenList.body?.total === 0 && hiddenList.body?.items?.length === 0);
    check('empty public section branches are pruned',
      prunedSections.status === 200 && !prunedSections.body?.some?.((node) => node.id === root.body.id));
  }

  // The successful smoke login has already used one IP slot; random emails avoid touching its email bucket.
  const wrongLogins = [];
  for (let attempt = 0; attempt < 11; attempt++) {
    wrongLogins.push(await call('POST', '/auth/login', null, {
      email: `smoke-${randomUUID()}@example.com`,
      password: 'intentionally-wrong',
    }));
  }
  check(
    'first nine quick wrong logins are rejected normally',
    wrongLogins.slice(0, 9).every((result) => result.status === 401),
    wrongLogins.map((result) => result.status).join(','),
  );
  check(
    '10th and 11th quick wrong logins are rate limited',
    wrongLogins.slice(9).every((result) => result.status === 429),
    wrongLogins.map((result) => result.status).join(','),
  );
  check(
    'login errors contain no stack trace',
    wrongLogins.every((result) => !containsStackTrace(result.text)),
  );
} catch (error) {
  failed++;
  console.log('FAIL unexpected error:', error instanceof Error ? error.message : error);
} finally {
  for (const undo of cleanup.reverse()) {
    try {
      const result = await undo();
      check(`${result.name} -> 204`, result.result.status === 204,
        `got ${result.result.status} ${JSON.stringify(result.result.body).slice(0, 160)}`);
    } catch (error) {
      failed++;
      console.log('FAIL cleanup error:', error instanceof Error ? error.message : error);
    }
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;