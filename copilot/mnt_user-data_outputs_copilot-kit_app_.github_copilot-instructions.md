# Halqoh mobile app (Expo React Native) - instructions for Copilot

This app is used by one Ustadh to record lectures, upload them, publish them and share the link on WhatsApp.
Android first. Launch date: 1 Jan 2027. The backend is the `api` repo. Read `docs/API-CONTRACT.md` before writing any
code that calls it. It is the source of truth for routes, shapes and error rules. If the API behaves differently from
the contract, stop and tell me.

## How to work
- One task at a time. Start every task by replying with a plan only: files to create or change, new dependencies, and
  anything you are unsure about. Wait for my approval before writing code.
- Never invent library APIs. This project uses Expo SDK 58 and recent React Native, which are newer than much of what
  you were trained on. Before using an API from a library, read the installed package's type definitions in
  `node_modules` or the docs for that exact version. If you are not sure, say so and propose a small test I can run.
- A task is not done until `npx tsc --noEmit` passes, and you list what I must test on the phone and what result to expect.
- Keep changes inside the task's scope. Do not upgrade packages. Install Expo packages with `npx expo install`, never `npm install`,
  so versions match the SDK. Tell me every new dependency and why, before installing.
- Do not rewrite the recording logic (record, pause, stop, call-interruption detection, part files). It was tested on a
  real phone. Move it into files and call it from the new screens, but keep its behaviour.

## Project rules
- TypeScript strict. No `any` without a comment saying why.
- Development build, not Expo Go (background recording needs native settings). Audio uses `expo-audio`, not `expo-av`.
- No navigation library. Use a small screen state (for example `useState` of the current screen) and keep screens in `src/screens/`.
- The API address comes from `process.env.EXPO_PUBLIC_API_URL`, the website address from `EXPO_PUBLIC_WEBSITE_URL`.
  Release builds on Android block plain `http://`, so anything real uses `https://`.
- The login token is stored with `expo-secure-store`, never in plain storage and never logged.
- Ids for lectures and audio parts are random UUIDs created on the phone with `expo-crypto`, at the moment a recording is saved.
  Sending the same id twice is safe. That is what makes retries after a bad connection safe.
- Audio is uploaded straight to storage using the signed URL the API returns. The app never holds storage keys or secrets.
- Everything the Ustadh records must survive: the app being killed, the phone restarting, no network, an expired token, and
  a phone call ending a recording. Recordings and their details are saved to disk before any network call, and deleted
  only after the lecture is published and the Ustadh confirms.
- Treat every network call as able to fail. Show a clear message in plain language and a way to retry. A 401 means go to login.
- Keep screens simple and large to tap. The user is not technical and may be on a cheap phone and slow mobile data.
- The lecture title format is `{section} - Lesson {NN} - {YYYY-MM-DD}` (NN has two digits). Show the same preview as the server.

## Testing
- Test on a real Android phone, not only the emulator. For each task, give me a short checklist of what to try,
  including failure cases (airplane mode, force-stop the app, wrong password).
