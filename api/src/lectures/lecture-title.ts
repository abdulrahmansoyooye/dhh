// The standard title format: "Fiqh - Lesson 05 - 2026-12-07".
// The app shows the same format as a preview, so keep the two in step if this ever changes.
export function buildLectureTitle(
  sectionTitle: string,
  lessonNumber: number | null,
  recordedOn: string,
): string {
  const lesson = lessonNumber === null ? '' : ` - Lesson ${String(lessonNumber).padStart(2, '0')}`;
  return `${sectionTitle}${lesson} - ${recordedOn}`;
}
