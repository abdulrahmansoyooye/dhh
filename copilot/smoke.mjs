// Smoke test for the Halqoh API. It uses only the public HTTP routes, cleans up after itself,
// and works against any environment.
//
// Run (PowerShell):
//   $env:SMOKE_BASE_URL="http://localhost:3000"
//   $env:SMOKE_EMAIL="ustadh@example.com"
//   $env:SMOKE_PASSWORD="your-password"
//   node scripts/smoke.mjs
//
// It creates a temporary section, lecture and audio part, then deletes them. Use a test account
// when you point it at a real database. Exit code 0 means everything passed.

import { randomUUID } from 'node:crypto';

const BASE = (process.env.SMOKE_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const EMAIL = process.env.SMOKE_EMAIL;
const PASSWORD = process.env.SMOKE_PASSWORD;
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

async function call(method, path, token, body) {
  const response = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: response.status, body: json };
}
const status = (name, result, expected) =>
  check(name, result.status === expected, `expected ${expected}, got ${result.status} ${JSON.stringify(result.body).slice(0, 200)}`);

const tag = randomUUID().slice(0, 8);
const today = new Date().toISOString().slice(0, 10);
const cleanup = [];

try {
  // --- the service is up
  status('GET /health/live -> 200', await call('GET', '/health/live'), 200);

  // --- login
  status('login with a wrong password -> 401', await call('POST', '/auth/login', null, { email: EMAIL, password: PASSWORD + 'x' }), 401);
  const login = await call('POST', '/auth/login', null, { email: EMAIL, password: PASSWORD });
  status('login -> 200', login, 200);
  const token = login.body?.accessToken;
  check('login returns a token and the teacher, without a password hash', Boolean(token) && !JSON.stringify(login.body).toLowerCase().includes('passwordhash'));
  if (!token) throw new Error('Cannot continue without a token');

  const me = await call('GET', '/auth/me', token);
  check('GET /auth/me returns the teacher', me.status === 200 && me.body?.email === EMAIL.toLowerCase(), JSON.stringify(me.body));
  status('GET /sections without a token -> 401', await call('GET', '/sections'), 401);

  // --- sections
  const root = await call('POST', '/sections', token, { title: `Smoke ${tag}` });
  status('create a section -> 201', root, 201);
  cleanup.push(() => call('DELETE', `/sections/${root.body.id}`, token));
  status('same title in the same place -> 409', await call('POST', '/sections', token, { title: `smoke ${tag}` }), 409);
  const child = await call('POST', '/sections', token, { title: 'Book 1', parentId: root.body.id });
  status('create a nested section -> 201', child, 201);
  const tree = await call('GET', '/sections/tree', token);
  const node = tree.body?.find?.((n) => n.id === root.body.id);
  check('the tree nests the child under the section', node?.children?.[0]?.id === child.body.id, JSON.stringify(node));

  // --- lectures: the app makes the id, so a retry must not duplicate
  const lectureId = randomUUID();
  const lectureBody = { id: lectureId, sectionId: child.body.id, lessonNumber: 5, recordedOn: today };
  const created = await call('POST', '/lectures', token, lectureBody);
  status('create a lecture -> 201', created, 201);
  cleanup.unshift(() => call('DELETE', `/lectures/${lectureId}`, token));
  check('standard title format', created.body?.title === `Book 1 - Lesson 05 - ${today}`, created.body?.title);
  const retry = await call('POST', '/lectures', token, lectureBody);
  check('repeating the create returns the same lecture (200)', retry.status === 200 && retry.body?.id === lectureId, `${retry.status}`);
  const list = await call('GET', `/lectures?sectionId=${child.body.id}`, token);
  check('the list holds exactly one lecture for that section', list.body?.total === 1, JSON.stringify(list.body).slice(0, 160));
  const edited = await call('PATCH', `/lectures/${lectureId}`, token, { lessonNumber: 6 });
  check('an untouched standard title follows the new lesson number', edited.body?.title === `Book 1 - Lesson 06 - ${today}`, edited.body?.title);

  // --- audio parts
  const partId = randomUUID();
  const partBody = { partNumber: 1, durationMs: 60000, sizeBytes: 1000000 };
  status('register an audio part -> 201', await call('PUT', `/lectures/${lectureId}/parts/${partId}`, token, partBody), 201);
  status('repeating the registration -> 200', await call('PUT', `/lectures/${lectureId}/parts/${partId}`, token, partBody), 200);
  const detail = await call('GET', `/lectures/${lectureId}`, token);
  check('lecture duration equals its parts', detail.body?.durationMs === 60000 && detail.body?.parts?.length === 1, JSON.stringify(detail.body).slice(0, 200));
  status('publishing before the upload has finished -> 409', await call('POST', `/lectures/${lectureId}/publish`, token), 409);
} catch (error) {
  failed++;
  console.log('FAIL unexpected error:', error instanceof Error ? error.message : error);
} finally {
  // --- clean up whatever was created, newest first
  for (const undo of cleanup) {
    try {
      await undo();
    } catch {
      // ignore: nothing more we can do
    }
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
