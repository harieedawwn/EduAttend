Status: CLAIMED 2026-12-03T12:38Z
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
- [ ] All items ticked in a checklist appended to this file's Log, each with its test name
- [ ] `npm run typecheck`, `npm test`, worker tests, `npm run e2e` pass; slop_scan clean
## Log
