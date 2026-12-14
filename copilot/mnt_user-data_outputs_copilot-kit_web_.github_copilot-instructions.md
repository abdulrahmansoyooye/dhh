# Halqoh website (Next.js) - instructions for Copilot

This is the public site where people listen to a Ustadh's lectures. Most visitors arrive from a WhatsApp link on a
phone, often on slow mobile data. Launch date: 1 Jan 2027. The backend is the `api` repo. Read `docs/API-CONTRACT.md`
(section "Public API" and "Website URLs") before writing code that calls it. If the API behaves differently from the
contract, stop and tell me.

## How to work
- One task at a time. Start every task by replying with a plan only: files to create or change, new dependencies, and
  anything you are unsure about. Wait for my approval before writing code.
- Never invent library APIs. Check the installed Next.js version's documentation before using a feature. If unsure, say so.
- A task is not done until `npm run build` and `npx tsc --noEmit` pass, and you tell me which pages I should open and what I should see.
- Keep changes inside the task's scope. Do not upgrade packages. Tell me every new dependency and why before installing it.

## Project rules
- Next.js App Router, TypeScript strict, Tailwind CSS. Server components fetch data. Use client components only where needed
  (the audio player). Keep the JavaScript sent to the phone small.
- The API address is the server-side environment variable `API_URL`. Never expose it or any secret to the browser unless required.
- Use `fetch` with `next: { revalidate: 60 }` for lists and `revalidate: 30` for a lecture page, because the audio links
  in the API response expire after a few hours.
- Routes: `/[slug]` (teacher home), `/[slug]/s/[sectionId]` (section), `/[slug]/l/[lectureId]` (lecture).
  A missing or unpublished item shows a friendly not-found page, never an error stack.
- Every lecture page must set Open Graph tags (`generateMetadata`): title, a short description with the teacher, section,
  date and length, the canonical URL, and `og:type`. This is what WhatsApp shows when the link is shared.
- The audio player plays the lecture's parts one after another, shows progress, and works with the keyboard and a phone's lock screen controls.
  Use the plain `<audio>` element unless there is a strong reason not to.
- Mobile first and low data: no large images or fonts, system font stack, no heavy libraries, readable text sizes, big tap targets.
- Text is for non-technical listeners. Dates are readable (for example "7 December 2026"), durations like "1 h 05 min".
- Never show errors from the API to visitors. Never render data that is not in the contract.

## Testing
- Check each page on a narrow phone-sized window and with slow network throttling. Check the not-found cases.
