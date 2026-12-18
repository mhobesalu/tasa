# TASA app changelog

What changed in each version of the TASA app. The same list (in Estonian, for parents) is shown in the app under
Lapsevanem → „Mis on uut“ and comes from `src/changelog.ts`.

Rules for whoever changes the app (people and coding agents):

- Every change that reaches a build gets a line in `src/changelog.ts` and here, in the newest version.
- When a build goes to TestFlight / Google Play with new changes, raise `version` in `app.json` and start a new entry with the same number (a test checks they match).
- Write for parents, in plain words. Describe security and privacy fixes only in general terms ("Turva- ja privaatsusparandused"), never how a weakness worked.

## 1.1.0 (December 2026)

- TASA is now also in English. A flag button (EE / EN) at the top of every screen switches the language, no PIN needed. At first TASA follows the phone's language.
- The parent view tab now has a gear icon.

## 1.0.0 (December 2026)

- TASA is now free for all families on the App Store and Google Play (no longer test builds only).
- Setup asks the parent to confirm consent (parent or guardian, agrees to the privacy policy) and that the student agrees to use TASA.
- The parent view ("Andmed ja privaatsus") links to the privacy policy.

## 0.4.1 (November 2026)

- The window for adding your own activity is now titled "Soovid midagi veel lisada?".

## 0.4.0 (November 2026)

- New: under the day's title, that day's lessons in short form (e.g. est, mat, keem, füüs), from the timetable or learned from homework due dates.
- New: "Lisa trenn või muu oma asi". The student can add practice, a hobby group, a doctor's visit or anything else to a day, also weekly. A weekly item can be taken off just one day.
- New: if the student has picked "Väga raske" on many days over two weeks, TASA asks the student whether they want the parent to know. Only if they say yes does the parent view show one sentence ("viimased nädalad on olnud rasked"); the student can take it back until the parent has read it. The parent still never sees the daily answers. The note is not put in the backup file.

## 0.3.1 (November 2026)

- Fix: when grades are added from a screenshot, the phone's clock (e.g. "09") is no longer read as a subject, so no wrong retake step appears.

## 0.3.0 (November 2026)

- New: backup file. The parent can save all TASA data to one file and restore it on a new phone ("Andmed ja privaatsus"). The PIN and the student's mood answers are not put in the file.
- Android no longer copies TASA data to the automatic Google backup: the data is only on the phone and in the backup file, if the parent saves one. (iPhone: the phone's own iCloud backup may still include it.)

## 0.2.1 (November 2026)

- Adding from the e-diary now suggests a screenshot first, and the "Ekraanipildilt" button comes first.
- The privacy notes in the parent view say more exactly how tasks get into TASA.

## 0.2.0 (November 2026)

- Student name takes a full name (first and last name).
- Text read from screenshots no longer breaks sentences at the screen's line ends.
- A message or lesson text with "Kodutöö tähtajaga …" is added as homework with that deadline (not automatically for tomorrow).
- After adding a task from a message, its deadline and links can be changed right away.
- Several links can be added to a task at once: paste a text and every address in it is taken.
- Short addresses in pasted text (e.g. opiq.ee/kit/12) also become tappable links.
- New: "Mis on uut" in the parent view, and a note on what happens to the data if the app is deleted.

## 0.1.0 (3–19 November 2026)

- First test version: only today, one step at a time, ~25-minute steps, celebrations.
- Adding homework from the e-diary by copying or from a screenshot (read on the phone).
- Test revision, retakes, reading tasks page by page, timetable from a screenshot.
- Parent view behind a PIN, reward without money, daily reminder.
- Dark mode, student's end-of-day mood check, lighter day after a heavy one.
- Tasks can be changed after adding, links on tasks, students 13+ can add their own homework.
- Security and privacy fixes: the app asks the phone for fewer permissions.
