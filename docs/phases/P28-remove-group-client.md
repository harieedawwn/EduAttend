Status: CLAIMED 2026-12-04T16:29:30Z
Needs: P26
Touches: src/**, e2e/**
Model: Sonnet 5.5 · medium — same kind of deletion as P26, spec is exact
Chain: ok
Deploy: no · Screenshots: ≤2
Read: CLAUDE.md, docs/spec/v2.1-simplify.md
## Do
- Client side of §Removed 2 and the rest of §Removed 3: drop `Mode`, `ClassSettings.mode`, `Role 'group'`, `myGroup`, `GroupDone`, `groupsDone` (types, schema with a new Dexie version that deletes the store, actions, backup, sync/outbox/fakeServer, SessionPage/SessionFooter/useCheckin, People invite choice, onboarding mode step, settings row, guide GroupDoneDemo + card, vi.ts strings).
- Keep `Student.group`, Theo tổ view, tổ in students/Excel (§Kept).
- Old data: class with `myRole:'group'` opens without error; backup with `groupsDone` restores (ignored).
## Done when
- [ ] `grep -rnE "groupDone|groupsDone|myGroup|Mode\b|role === 'group'|tổ trưởng|to_truong" src` empty except §Kept and old-data comments
- [ ] Onboarding has one fewer step; People can invite only lớp trưởng; 360 px screenshot of onboarding + session looks right
- [ ] typecheck, unit + e2e tests, build green
## Log
