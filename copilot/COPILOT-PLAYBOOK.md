# Halqoh: building the rest with GitHub Copilot

Written 12 Dec 2026. Launch target: 1 Jan 2027. You have 20 days.

## 0. The honest picture

- **Done and tested:** login, sections, lectures, audio parts, publish/unpublish (172 automated checks), a Docker setup, and
  an Android recorder that survives a locked screen and a phone call.
- **Still to build:** storage and uploads, the public API, deployment, the whole app flow (login, pick a section, record,
  save, upload, publish, share), the website, and a real trial with the Ustadh.
- **Copilot speeds up typing. It does not remove the need to check.** Your project uses very new versions (NestJS 12,
  TypeORM 1.x, Expo SDK 58, ESM). A model that guesses from older versions will confidently write code that does not
  run. Most bugs found so far in this project were found by running tests, not by reading code. So the method below is:
  **a written spec, a small task, a plan first, a test, a review, a commit.**
- **Your Copilot plan matters.** As far as I could check, verified students get Copilot Student free, with unlimited
  completions but *limited* chat and agent usage, and Copilot Free is more limited still. Limits and names change, so
  look at the usage indicator in VS Code. Apply for GitHub Education today if you have not, because verification may take time.
  If you run out, do the hard tasks (B1, A5, A6 below) with me instead and use Copilot for the easy ones.

---

## 1. Setup (about 45 minutes, do it once)

1. VS Code with the GitHub Copilot and Copilot Chat extensions, signed in with your GitHub account.
2. You need three repos. `api` exists. Make `app` (your Expo project) and `web` (empty for now) and run `git init` in each.
   Your api repo already has `AGENTS.md` and `CLAUDE.md` from Nest. VS Code reads those too, so leave them.
3. From this kit, copy into each repo:
   - `api/.github/copilot-instructions.md` into the api repo's `.github/` folder (same for `app` and `web`: each has its own).
   - `api/docs/API-CONTRACT.md` into `docs/` in **all three** repos. When the API changes, update all three copies.
   - `api/scripts/smoke.mjs` into the api repo's `scripts/` folder.
4. Commit: `git add . && git commit -m "Add Copilot instructions and API contract"`.
5. Open the repo in VS Code, open Copilot Chat, switch to **Agent** mode, and ask: *"What rules apply in this repo?"*
   The answer should reflect the instructions file. If it does not, check that custom instructions are enabled in settings.
6. Make a test account for smoke tests (not the Ustadh's real one) using your `seed:teacher` script.

---

## 2. The working loop (use it for every task)

1. **New chat per task** (keeps Copilot focused and saves usage). Agent mode.
2. Paste the task prompt from section 5. Every prompt ends with **"reply with a plan only and wait for my approval"**.
3. **Read the plan.** Check: files it will touch (only what the task needs?), new dependencies (are they real? see the checklist),
   and the questions it asks. Correct it before it writes code. This is the cheapest place to catch mistakes.
4. Say "approved, go". Let it work in small steps. When it runs commands, read the output; do not just accept "it works".
5. **Verify yourself:** run the build, run `node scripts/smoke.mjs` (api), run `npx tsc --noEmit` (app, web), and do the
   manual test the prompt lists. On the phone, test the failure cases too (airplane mode, force-stop, wrong password).
6. **Review the diff** with the checklist below.
7. **Commit** when green: `git add -A && git commit -m "B1: storage and signed uploads"`. Never start the next task with uncommitted work.
8. **If it fails twice in a row, stop.** Do not let Copilot keep guessing. Copy the exact error and the relevant file,
   and bring it to me (section 8).

### Review checklist (2 to 5 minutes per task)

- `git diff --stat`: did it change files outside the task? Revert those.
- `package.json` diff: is each new package one you approved? Search each name on npmjs.com: real, maintained, many downloads.
  A hallucinated or typo-squatted package name is a real risk. Did it upgrade anything it should not have?
- Secrets: any password, token, key, signed URL or connection string in code, logs, or screenshots? Is `.env` untouched?
- API: is every query on teacher data filtered by `teacherId`? Does a new env variable appear in both `env.validation.ts` and `.env.example`?
  Do responses leak `passwordHash`, `teacherId`, `storageKey` or `email` where they should not?
- App: does it save to disk *before* any network call? Does a 401 send the user to login? Is every network call able to fail with a clear message?
- Did it say "done" without showing build, test and smoke output? Ask for the output.
- Did it change `src/auth/`, entities, old migrations, or the recorder logic without asking? Revert and ask why.

### Keeping within Copilot's limits

- One task per chat. Use the plan step (it also improves results). Do not run several agent sessions at once.
- Do not paste whole folders. Point it to the two or three files that matter.
- Use quick inline completions for small edits; save agent chats for tasks that touch several files.

---

## 3. Tasks at a glance

| ID | Task | Repo | Estimate with Copilot* | Risk |
|---|---|---|---|---|
| B1 | Storage and signed uploads | api | 4-6 h | medium |
| B2 | Public API | api | 2.5-4 h | low |
| B3 | Hardening and deployment | api | 3-5 h | medium |
| A1 | Native packages and development build | app | 1-2 h + build wait | medium |
| A2 | Structure, API client, login | app | 3-4 h | low |
| A3 | Section picker | app | 2.5-4 h | low |
| A4 | Recording flow with lecture details | app | 3-5 h | medium |
| A5 | Local queue that survives everything | app | 3-4 h | medium |
| A6s | Upload spike (find what works on the phone) | app | 1.5-2.5 h | **high** |
| A6 | Upload engine with retry and resume | app | 6-9 h | **high** |
| A7 | Confirm title, publish, share to WhatsApp | app | 2-3 h | low |
| W1 | Website: project and teacher home | web | 2-3 h | low |
| W3 | Website: lecture page with player and WhatsApp preview | web | 3-4 h | low |
| W4 | Website: deploy and test the WhatsApp preview | web | 1-2 h | low |
| W2 | Website: section pages (optional for launch) | web | 2-3 h | low |
| I1 | End-to-end rehearsal on a real phone | all | 3-4 h | medium |
| I2 | Onboard the Ustadh and fix what he hits | all | 2-3 h | medium |

Note: task ids B1, B2 and B3 are *backend task numbers* (B for backend). They have nothing to do with the storage service called Backblaze B2.

\* Includes your testing and review time. Realistic if the instructions file and contract are in place. Not included: A8 (list, edit,
unpublish inside the app) and A9 (automatic call muting). Those come after launch unless you finish early.

**Core total (without W2): about 44 to 68 hours.** Your budget: 20 days at 2 to 3 hours = 40 to 60 hours.
That is a tight fit. Read section 7 now, before you start.

---

## 4. How to read the prompts

Every prompt starts with the same line and ends with the same process. Replace nothing in the first and last lines.
Replace anything in `<angle brackets>`.

---

## 5. Prompts

### B1. Storage and signed uploads (api)

*Before you start:* create a **private** bucket on an S3-compatible storage service. Any such service works, because the code uses the
standard S3 protocol. **Recommended if you cannot pay by card: Backblaze B2.** Its sign-up says no card is required and it includes 10 GB free
(about 340 hours of our audio). Only *public* buckets need a card or payment history, and we use a private one.
Create the bucket, then an application key limited to that bucket (read and write). Put the values in `.env`:
`S3_ENDPOINT` (for example `https://s3.us-west-004.backblazeb2.com`, copy yours from the bucket page), `S3_REGION` (the region in that
endpoint, for example `us-west-004`), `S3_BUCKET`, `S3_ACCESS_KEY_ID` (the key id), `S3_SECRET_ACCESS_KEY` (the application key).
Never paste them into a chat, a file in git, or a screenshot. Check the provider's current free limits, and set a download cap in its
dashboard so nothing surprises you. Worth bringing the plan to me before Copilot codes it.

```
Read .github/copilot-instructions.md and docs/API-CONTRACT.md first.

TASK: Implement the "Uploads (Planned)" section of the contract.

BUILD
1. A storage module using @aws-sdk/client-s3 and @aws-sdk/s3-request-presigner (check the docs for the installed versions;
   tell me the exact versions before installing). It must work with any S3-compatible service: Backblaze B2 (region and endpoint from .env),
   Cloudflare R2 (region "auto"), and a local S3-compatible server (S3_FORCE_PATH_STYLE). Newer AWS SDK versions add checksum
   headers by default that some S3-compatible services reject, so check the installed version's docs for the client options that
   turn this off (for example requestChecksumCalculation set to "WHEN_REQUIRED") and make signed uploads work without them. Methods: presigned PUT bound to the content type (also bind the
   content length to the registered sizeBytes if the SDK can sign it; if not, tell me), HEAD an object, delete one or many objects
   (best effort, log failures without URLs), presigned GET (the public API will use it).
2. The routes upload-url, complete and fail, with the exact status codes and messages in the contract.
3. Delete the audio objects when a part or a lecture is deleted.
4. The environment variables from the contract in src/config/env.validation.ts and .env.example. None set = the upload routes
   return 503 and the rest of the API works. Some set but not all = refuse to start with a clear message.
5. Extend scripts/smoke.mjs: when SMOKE_UPLOADS=1, upload a 2 KB random file through the presigned URL, call complete, publish,
   confirm status "published", then delete everything including the object.

CONSTRAINTS
- Do not change entities or add a migration (none is needed). Do not change src/auth.
- Never log or return storage keys, signed URLs (except the one asked for), or credentials.

ACCEPTANCE (show me the output of each)
- npm run build passes. node scripts/smoke.mjs passes with and without SMOKE_UPLOADS=1.
- Upload with the wrong Content-Type is rejected by storage. An expired URL is rejected.
- complete returns 409 when the object is missing and when its size differs from sizeBytes.
- Another teacher's part gives 404 on all three routes.
- After deleting a lecture, the bucket holds no objects for it (list the bucket to prove it).

PROCESS: Reply with a plan only (files, dependencies, anything unsure) and wait for my approval. Then implement in small steps
and show command output as you go.
```

### B2. Public API (api)

```
Read .github/copilot-instructions.md and docs/API-CONTRACT.md first.

TASK: Implement the "Public API (Planned)" section of the contract in a new module src/public/.

REQUIREMENTS
- No authentication. Only lectures with status "published" are ever visible.
- Build every response with an explicit mapping function that names each field. Never return an entity or spread one,
  so nothing leaks (email, teacherId, storageKey, status).
- Unknown teacher slug, unpublished lecture and missing lecture all return the same 404.
- Query strings use a validated DTO (limits from the contract).
- Section tree counts and the removal of empty branches exactly as the contract says. Breadcrumb on the lecture detail.
- audioUrl: STORAGE_PUBLIC_BASE_URL if set, otherwise a signed GET URL from the storage module. Only parts with status "uploaded".
- Cache-Control header exactly as in the contract.
- Do not add a migration. If a query looks slow, tell me which index you would add, and wait.

ACCEPTANCE (show me the output of each)
- Build passes. Extend scripts/smoke.mjs (with SMOKE_UPLOADS=1): create, upload and publish a lecture, check all four public routes,
  then unpublish and check the lecture now returns 404 on the public routes. The test cleans up.
- A request for a draft lecture's id returns 404, and its text does not differ from a random id's.
- Fetch one audioUrl with the header "Range: bytes=0-99" and show me the 206 response.
- Show me one full JSON response of each route so I can read it for leaks.

PROCESS: Reply with a plan only and wait for my approval. Then implement in small steps and show command output.
```

### B3. Hardening and deployment (api)

*Decide the host first* (ask me to compare current options, they change). Then:

```
Read .github/copilot-instructions.md and docs/API-CONTRACT.md first.

TASK, part 1 (code): implement the "Security and hardening (Planned)" section of the contract.
- CORS from CORS_ORIGINS, helmet, and rate limiting on POST /auth/login (10 per minute per IP and per email, then 429).
  We run behind a host's proxy, so set trust proxy correctly or every user will look like one IP. Tell me what you chose and why.
- Make sure no response includes a stack trace, and no log line includes a token, password or signed URL.
- Extend scripts/smoke.mjs with a rate-limit check that does not lock the real test account for long.

TASK, part 2 (deploy): I will deploy to <HOST NAME>. Write docs/DEPLOY.md with the exact steps for this host using the
existing Dockerfile: environment variables to set (list names only, never values), health check path (/health/live), how to run
migrations against Neon (DATABASE_URL_UNPOOLED), how to roll back, and how to read logs.
Then tell me what I must click or run myself. Do not guess the host's settings: if you are not sure, say so.

ACCEPTANCE
- Build and smoke pass locally.
- After I deploy, node scripts/smoke.mjs passes against the live URL with HTTPS.
- 11 quick wrong logins return 429. A request from a browser origin not in CORS_ORIGINS gets no CORS headers.

PROCESS: Reply with a plan only and wait for my approval.
```

### A1. Native packages and development build (app)

Every new native package needs a new cloud build, which can queue for a long time. So add everything you will need **now**, in one build.

```
Read .github/copilot-instructions.md first.

TASK: Prepare the app for one development build that includes all native packages we will need.

1. Install with `npx expo install` (never npm install): expo-secure-store, expo-keep-awake, expo-file-system, expo-crypto,
   @react-native-community/netinfo. Also install react-native-volume-manager with npm (it is for a later feature).
   For each package, check its documentation for SDK 58 and tell me if it needs a config plugin entry in app.json.
2. Update app.json: any plugin entries needed, the Android permission android.permission.ACCESS_NOTIFICATION_POLICY, a unique
   android.package, and keep the existing expo-audio plugin options (enableBackgroundRecording).
3. Keep eas.json's development and preview profiles producing an installable APK.
4. Do not touch the recording code.

ACCEPTANCE
- npx tsc --noEmit passes.
- Give me the exact commands to run the development build with EAS and to install it on my phone.
- Tell me what to test after install: the existing recorder must still record, pause, stop, play, and keep recording with the screen locked.

PROCESS: Reply with a plan only and wait for my approval.
```

### A2. Structure, API client, login (app)

```
Read .github/copilot-instructions.md and docs/API-CONTRACT.md first.

TASK: Move the existing recorder into its own screen, add a typed API client, and add login.

1. src/config.ts reads EXPO_PUBLIC_API_URL and EXPO_PUBLIC_WEBSITE_URL, and fails loudly with a readable message if missing.
2. src/api/client.ts: a small typed fetch wrapper. It adds the Bearer token, uses a timeout, turns server errors into one error
   type with the status and message from the contract, and calls a handler on 401 so the app returns to login.
   Typed functions for login and me only for now. Types match the contract exactly.
3. src/auth/: store the token with expo-secure-store; on app start restore it and call /auth/me; log out clears it.
4. src/screens/LoginScreen.tsx: email, password, a clear error for wrong password and for no network.
5. Move the current App.tsx recorder into src/screens/RecordScreen.tsx WITHOUT changing its behaviour. App.tsx becomes a small
   switch between Login and Home (Home can just have a "Record" button that opens RecordScreen for now).

ACCEPTANCE
- npx tsc --noEmit passes. List what I must test on the phone and what to expect.
- Wrong password shows a friendly message; airplane mode shows a different friendly message.
- Kill the app, reopen: still logged in. Log out: back at login and the token is gone.
- The recorder works exactly as before.

PROCESS: Reply with a plan only and wait for my approval.
```

### A3. Section picker (app)

```
Read .github/copilot-instructions.md and docs/API-CONTRACT.md first.

TASK: A section picker and "add section".

- Fetch GET /sections/tree and show it as an expandable list with large tap targets. The user picks one section (any level).
- Cache the last tree on disk (expo-file-system) so the picker works offline; show a small "offline copy" note when using it.
- "Add section": title and optional parent (pre-filled with the currently expanded section). Handle 409 (duplicate title) with a plain message.
- Remember the last chosen section.
- A reusable component with typed props, no navigation library.

ACCEPTANCE
- Airplane mode: the picker still opens with the cached tree; adding a section shows a clear "needs internet" message.
- Nested sections show correctly to at least 3 levels. Duplicate title shows the friendly message.
- tsc passes. List what to test on the phone.

PROCESS: Reply with a plan only and wait for my approval.
```

### A4. Recording flow with lecture details (app)

```
Read .github/copilot-instructions.md and docs/API-CONTRACT.md first.

TASK: A "New lecture" flow around the existing recorder.

Flow: Home -> New lecture -> choose section (A3 picker), lesson number (optional, numeric), date (default today, format YYYY-MM-DD)
-> show the title preview in the standard format -> a checkbox "I turned on Do Not Disturb" -> Record screen.
While recording, keep the screen awake (expo-keep-awake). When the Ustadh finishes (or after interruptions, "Finish"),
create the lecture record: lectureId and one partId per part, all random UUIDs from expo-crypto; read each file's size;
pass the result to the local queue (the queue is the next task, so for now keep it in a typed in-memory list and log it).

CONSTRAINTS: Do not change the recorder's behaviour (interruption detection, parts). Keep the title preview in one pure function with tests.

ACCEPTANCE
- Title preview matches the contract for: lesson 5, lesson 123, no lesson.
- A 10-minute recording with one call interruption ends with 2 parts, each with id, number, duration and size.
- Screen stays awake while recording and not afterwards.
- tsc passes. List what to test on the phone.

PROCESS: Reply with a plan only and wait for my approval.
```

### A5. Local queue that survives everything (app) — bring me the plan first

```
Read .github/copilot-instructions.md and docs/API-CONTRACT.md first.

TASK: A persistent local queue for lectures waiting to upload.

Store (JSON file in the app's document directory):
  lecture: lectureId, sectionId, sectionTitle, lessonNumber, recordedOn, title (null = standard), createdAt,
           state: recorded | uploading | uploaded | published | failed,
           parts: [ partId, partNumber, fileUri, durationMs, sizeBytes, uploadState: pending | registered | uploading | uploaded | failed,
                    attempts, lastError ]

Rules
- Write atomically: write a temp file, then rename. A crash while writing must never corrupt the queue.
- Save to the queue BEFORE any network call.
- On every app start: load the queue, and check that each part's file still exists; mark missing ones and tell the user.
- A small Home list shows each lecture, its state in plain words, and a way to open it.
- Never delete a recording file until the lecture is published AND the user taps "Remove from phone".
- Keep this as a small module with an interface (add, update, list, remove) so the upload engine can use it. Write unit tests for the
  state changes and the atomic write.

ACCEPTANCE
- Record, force-stop the app immediately, reopen: the lecture is listed with its parts.
- Corrupt the queue file by hand: the app starts, tells the user, and does not lose the recording files.
- tsc passes and the unit tests pass.

PROCESS: Reply with a plan only and wait for my approval.
```

After A5: build a preview APK and **send it to the Ustadh** so he records real lectures that wait safely on his phone
(`eas build --profile preview --platform android`).
**Always install new builds over the old one. Uninstalling the app deletes the recordings stored in it.**

### A6s. Upload spike (app) — do this before A6

```
Read .github/copilot-instructions.md first.

TASK (a spike, throwaway screen, no polish): find the best way in THIS project (Expo SDK 58, recent React Native) to upload a local
audio file with an HTTP PUT to a signed URL, as a stream with progress.

1. Read the installed type definitions and tell me which options really exist (for example an upload API in expo-file-system, or
   XMLHttpRequest with upload progress). Do not assume. Cite file and line.
2. Implement the best option in a screen where I paste a signed URL and tap Upload for the latest recording, or for a generated 50 MB file.
3. Report, from tests I run on my phone: does it give progress; does it load the whole file into memory (try 100 MB); what error type appears
   if I switch airplane mode on mid-upload; does it keep going if I lock the screen or switch apps; which headers it really sends
   (Content-Type, Content-Length), because they must match what was signed.

ACCEPTANCE: I can upload to my storage bucket with a signed URL from the API, and you have told me honestly what works and what does not.

PROCESS: Reply with a plan only and wait for my approval.
```

### A6. Upload engine (app) — bring me the plan first

```
Read .github/copilot-instructions.md and docs/API-CONTRACT.md first. Use the approach chosen in the upload spike.

TASK: An upload engine that takes lectures from the local queue to "published-ready".

For each lecture, one step at a time, saving the queue after every step so it can resume after a crash:
  1 POST /lectures (idempotent)  2 PUT each part (idempotent)  3 per part: POST upload-url, upload the file, POST complete.
Rules
- One upload at a time. Foreground only for now; keep the screen awake while uploading and show a clear progress screen.
- Exponential backoff with a limit (for example 5 tries per part), then mark the part failed with a plain-language reason and
  a "Try again" button. Never retry forever silently.
- Network awareness with NetInfo: pause when offline, resume when back.
- Signed URL expired or storage answered 403: request a new URL. 401 from the API: go to login, then continue. 409 from complete
  (size mismatch or missing): upload the part again.
- Never load the whole file into memory.
- All progress and states shown in simple words for a non-technical user.
- Unit tests for the state machine (a pure function: state + event -> new state + action).

ACCEPTANCE (I will test each on the phone and send results)
1. A 30 MB lecture uploads on mobile data and shows correct progress.
2. Airplane mode mid-upload: it pauses, and finishes after I turn it off, without a duplicate lecture or part on the server.
3. Force-stop mid-upload: reopening resumes and finishes. Server has one lecture, one set of parts.
4. Expired token mid-upload: login, then it continues.
5. Two parts (an interrupted recording): both upload, in order.
6. Server status afterwards is "draft" and the durations match.

PROCESS: Reply with a plan only (the state machine and its events) and wait for my approval.
```

### A7. Confirm title, publish, share (app)

```
Read .github/copilot-instructions.md and docs/API-CONTRACT.md first.

TASK: After a lecture reaches "draft" (all parts uploaded), show a confirm screen: the title (editable, default standard format),
section, date, length, and a big "Publish" button. Publish calls POST /lectures/:id/publish. Then show "Share on WhatsApp":
use React Native's Share with the text "{title}" and the link {EXPO_PUBLIC_WEBSITE_URL}/{teacher.slug}/l/{lectureId}.
Also a "Copy link" button. If the title was edited, send it first with PATCH /lectures/:id.
Handle: publish returns 409 (explain in plain words and offer to retry upload), no network (keep as draft, try later).
After success, offer "Remove from phone" (the only way recordings are deleted).

ACCEPTANCE: the full flow works on the phone; the link opens the website page on another phone; "Remove from phone" deletes
local files only after a successful publish. tsc passes. List what to test.

PROCESS: Reply with a plan only and wait for my approval.
```

### W1. Website project and teacher home (web)

```
Read .github/copilot-instructions.md and docs/API-CONTRACT.md first.

TASK: Create the Next.js project (App Router, TypeScript, Tailwind) and the teacher home page /[slug].

- src/lib/api.ts: typed fetch for the public routes, reading API_URL on the server, revalidate 60.
- /[slug] shows the teacher name, number of lectures and total time, the section tree (collapsible, links to /{slug}/s/{id}),
  and the 20 newest lectures with title, date and length, each linking to /{slug}/l/{id}. A "Load more" link uses ?offset=.
- Friendly not-found page. Empty state when there are no lectures.
- Mobile first, system fonts, no images, no heavy libraries.

ACCEPTANCE: build and tsc pass; give me the pages to open and what I should see on a 360 px wide window and with "Slow 4G" throttling.

PROCESS: Reply with a plan only and wait for my approval.
```

### W3. Lecture page with player and WhatsApp preview (web)

```
Read .github/copilot-instructions.md and docs/API-CONTRACT.md first.

TASK: /[slug]/l/[lectureId].

- Title, breadcrumb (links to sections), date, duration, teacher.
- A client component audio player for the parts played one after another (automatically moves to the next part), with part
  labels if there is more than one, and a visible position bar. Use the native <audio> element.
- generateMetadata: title, description ("Teacher - Section - 7 December 2026 - 1 h 05 min"), canonical URL, openGraph and twitter summary tags.
- Not-found for unpublished or unknown lectures.
- Audio URLs expire, so the page is revalidated every 30 seconds and the player must not break if a page was left open (on an audio
  error, reload the page data once).

ACCEPTANCE: build passes; a lecture with two parts plays through both; the page source shows the OG tags; seeking works.

PROCESS: Reply with a plan only and wait for my approval.
```

### W4. Deploy and test the preview (web)

Deploy on Vercel (or the host you choose), set `API_URL`, add the website origin to the API's `CORS_ORIGINS` if needed. Then **send a lecture link to yourself on WhatsApp**
and check that the preview shows the title and description. WhatsApp caches previews, so test with a brand new lecture link.

### W2 (optional). Section page /[slug]/s/[sectionId]: breadcrumb, sub-sections, paged lecture list. Skip if behind.

### I1. End-to-end rehearsal (all)

Write this checklist and run it with a test account on the real phone, mobile data only:
record 10 minutes with one call interruption; upload; publish; share to a second phone's WhatsApp; open the link; play both parts.
Then repeat with airplane mode mid-upload and a force-stop. Fix everything that fails before showing the Ustadh.

### I2. Onboard the Ustadh

Install the new APK over the old one (never uninstall). Walk him through one full lecture with you beside him.
Write him a one-page guide with pictures: "Turn on Do Not Disturb, open the app, choose the series, tap Record, tap Finish, wait for the upload bar, tap Publish, tap Share."
Ask me and I will write it in simple English (or help with Arabic wording) when you are ready.

---

## 6. Roadmap (about 3 hours a day, no slack)

| Date | Plan |
|---|---|
| Sat 12 Dec | Setup (section 1). Start B1: create the storage bucket and bring me the B1 plan |
| Sun 13 | B1 finished, with a real upload to the bucket |
| Mon 14 | B2. Choose the API host |
| Tue 15 | B3 part 1 (code), start deployment |
| Wed 16 | B3 deployed and smoke-tested live. A1: install packages and **start the EAS development build** |
| Thu 17 | A2 (login) |
| Fri 18 | A2 finish, then the upload spike A6s |
| Sat 19 | A3 |
| Sun 20 | A4 |
| Mon 21 | A5, then build a preview APK |
| Tue 22 | Send the APK to the Ustadh (recording only). Start A6 |
| Wed 23 | A6 |
| Thu 24 | A6 finish and all six acceptance tests |
| Fri 25 | A7 |
| Sat 26 | W1 and start W3 |
| Sun 27 | W3 finish, W4 deploy and the WhatsApp preview test |
| Mon 28 | I1 rehearsal |
| Tue 29 | I2 with the Ustadh |
| Wed 30 | Fixes. Check backups and that you can log in to every service |
| Thu 31 | Freeze. No new features. Write the announcement for the group |
| Fri 1 Jan | Launch |

Notes: the Ustadh starts recording real lectures on 22 Dec, and the queue keeps them safely until uploads work on 24 Dec.
If one day is skipped, the plan has no room: use section 7.

---

## 7. If you fall behind: cuts and fallbacks

**Estimate vs budget.** The plan needs roughly 44 to 68 hours. Your budget is 40 to 60. Treat Jan 1 as achievable but not guaranteed.

Cut in this order, and decide **before** you are behind:
1. W2 (section pages): already left out of the roadmap. People can reach lectures from the teacher home and WhatsApp links.
2. Website search, in-app lecture list/edit/unpublish (A8), automatic call muting (A9), resumable multipart uploads, AI titles, the second Ustadh.
3. The extra hardening in B3 beyond login rate limiting, CORS and a working deployment.
4. Polish on every screen. Plain and working beats pretty.

**Fallback for A6 (the riskiest task).** If the upload engine is not working by 24 Dec: ship a simple version. One foreground upload at a time,
a visible progress bar, a "Try again" button, and no automatic resume after the app is closed. The queue still protects the recordings.

**Fallback for the launch itself.** If by 29 Dec the full flow is not stable: launch on 1 Jan with the Ustadh only. He records and publishes his own lectures
and you share the first links by hand. Open it to the whole group a few days later. A calm soft launch is better than a broken public one.

---

## 8. When to bring something to me

- **The plan for B1, A5 and A6**, before Copilot writes code. These carry the most risk.
- Any failure that Copilot could not fix in two attempts: paste the exact error text, the relevant file, and what you ran. Never paste secrets,
  passwords, tokens, signed URLs or connection strings.
- The host choice and the deployment checklist.
- A security review before launch: login, the public API, uploads, and what is in your logs.
- The Ustadh's one-page guide and the launch message for the group.
- Anything where Copilot's answer contradicts `docs/API-CONTRACT.md`.