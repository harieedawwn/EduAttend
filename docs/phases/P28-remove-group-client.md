Status: DONE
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
- [x] `grep -rnE "groupDone|groupsDone|myGroup|Mode\b|role === 'group'|tổ trưởng|to_truong" src` empty except §Kept and old-data comments
- [x] Onboarding has one fewer step; People can invite only lớp trưởng; 360 px screenshot of onboarding + session looks right
- [x] typecheck, unit + e2e tests, build green
## Log
- Client only. Removed Mode/ClassSettings.mode/Role 'group'/myGroup/GroupDone/groupsDone everywhere, Dexie v4 drops the `groupsDone` store, onboarding "Cách điểm danh" step gone, People invites only lớp trưởng/thiết bị chủ, guide GroupDoneDemo + card gone, vi.ts strings gone, usePoll deleted.
- Kept on purpose: `Student.roleTag 'to_truong'` (a roster label "Tổ trưởng", not a marking mechanism; the done-when grep still lists it) and `Session.mode: 'tap'` (wire field the Worker still validates; old 'scan'/'group' values read as tap).
- Old data: class with myRole 'group'/'student' and settings.mode 'scan'/'group' open without error (oldData.test). Dexie 2→3 upgrade test still passes with the dropped store.
- e2e: helpers no longer click "Chạm nhanh"; sync.spec uses a second lớp trưởng instead of a tổ trưởng. All 5 e2e pass, unit 247 pass, build + slop_scan clean. Gotcha: kill leftover wrangler/vite preview before re-running e2e (port 8787).
