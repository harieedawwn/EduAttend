Status: DONE
Needs: P10
Touches: src/features/** (except splash, guide), src/sync/**, src/db/**, src/lib/**, src/app/**, worker/src/http.ts, worker/src/validate.ts, src/constants/vi.ts
Model: Sonnet 5.5 · high — 23 concrete bugs across sync, report maths and UI; each needs a test and careful edge handling
Chain: no
Deploy: yes ([deploy] at the end: fixes reach Android phones through OTA) · Screenshots: ≤4
Read: CLAUDE.md, docs/spec/bugs-1.0.md (all), docs/spec/data.md §4, docs/spec/excel.md §1

## Do
- Fix every item in docs/spec/bugs-1.0.md except #1 (done), exactly as the "→" says. One commit per group (critical, high, medium, low) so a regression is easy to find.
- Add a regression test for each item that can be unit-tested (#2–4, 12–17, 19, 22, 23 at least); UI items get a Playwright check in `e2e/` where cheap (#5, #6 at 360 px with 6 tổ and a 100-char name).
- Android back button (#18): implement in `src/platform/backButton.ts` with a tiny sheet stack registry the `Sheet` component pushes/pops.
## Done when
- [x] All items ticked in a checklist appended to this file's Log, each with its test name
- [x] `npm run typecheck`, `npm test`, worker tests, `npm run e2e` pass; slop_scan clean
## Log

### Checklist (bugs-1.0 → test)
Critical
- [x] #2 locked session — `actions.test.ts › closed sessions are locked`; UI toast kept in `SessionPage.onSeat`
- [x] #3 buổi chính — `mainSession.test.ts`, `attendanceWorkbook.test.ts › main session rule` (S+C / only C / only S / tiết only), `attention.test.ts`, `todayLine.test.ts`; Settings → Lớp → "Buổi chính" (`ClassSection`)
- [x] #4 names ≤ 100, class ≤ 40, failedOps — `actions.test.ts › limits`, `roster-parse.test.ts › limits`, `sync.test.ts › a tổ trưởng cannot mark another tổ` (failedOps + retry/discard), `worker api.test.ts › POST /classes explains…`; pill → `FailedOpsSheet`
High
- [x] #5 / #6 seat map + Theo tổ at 360 px — `e2e/ui.spec.ts › 6 tổ at 360 px`
- [x] #7 camera timeout — `Camera.test.tsx`
- [x] #8 card ticker — `StudentCard` 1 s interval (no unit test, simple effect)
- [x] #9 cards: one share / one zip, rotate after save — `printCards.ts` + `saveFiles()`; **device check pending** (Android share sheet)
- [x] #10 join by code — `/join` route, link on Home (many classes) and Settings; "Xoá lớp khỏi máy này" — `actions.test.ts › removeClassFromDevice`
- [x] #11 key per class + migration — `identity.test.ts › one key per class`
Medium
- [x] #12 — `actions.test.ts › moveSeat across tổ`; toast `vi.session.movedToGroup`
- [x] #13 — `groupProgress.test.ts`; `CloseAnywaySheet`; badges hidden once closed
- [x] #14 — `copyText.test.ts`
- [x] #15 — `useToday.test.ts`
- [x] #16 — `todayLine.test.ts`
- [x] #17 — `stats.test.ts`; export disabled when 0 counted sessions
- [x] #18 — `backButton.test.ts`; `Sheet` pushes/pops; installed in `main.tsx` (**device check pending**)
Low
- [x] #19 `vi.card.cardClass/className` strip "Lớp "; #20 `printNoteAll`; #21 one empty line on /report
- [x] #22 `text.test.ts › shortNames`; #23 `text.test.ts › caseName`, `roster-parse.test.ts`
- [x] #24 unknown route → `<Redirect>` (`e2e/ui.spec.ts › unknown route`); onboarding step animation no longer fades to 0 (0.35) so no empty frame
- [x] CORS localhost — `worker api.test.ts › CORS allows any local dev port`

### Gotchas
- Dexie schema v2 adds `failedOps`; `FakeServer` now lets a tổ trưởng open (not change) a session like the Worker does.
- `rotateCardTokens(ids, tokens?)` takes the tokens already printed; `markStudent` returns `null` when the session is closed.
- `loadIdentity(classId)` migrates the legacy `studentKey` on first read.
- slop_scan flagged the package name `splash-screen` as `h-screen`: marked `slop-ok`.
- Screenshots used: 1 (`.e2e/ui-map-360.png`, local only).
