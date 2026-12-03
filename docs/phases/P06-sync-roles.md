Status: DONE
Needs: P02, P05
Touches: src/sync/**, src/features/people/**, src/features/onboarding/join.ts, src/db/actions.ts (apply-remote), src/app/statusbar/**
Model: Sonnet 5.5 · high — offline queue, cursors and conflict edges are where silent data loss hides
Chain: no
Deploy: yes ([deploy] after the user has set the Cloudflare secrets; otherwise note it in the report) · Screenshots: ≤2
Read: CLAUDE.md, docs/spec/data.md (all), docs/spec/product.md §1, §3 (mode 2), §5 screens 7, §8

## Do
- Sync client per data.md §4: outbox chunks of 40, loop on `more`, apply remote with LWW, `hlc.receive`, triggers and backoff, 401/403 handling, StatusPill states.
- Class creation on the server when `VITE_API_BASE` is set: after onboarding (or later from Settings "Bật chia sẻ lớp") → `POST /classes`, show the recovery code once (people.recoveryTitle) with copy.
- Join flow for Ban cán sự (invite) and recover flow; member scope enforced in the UI (tổ trưởng sees only their tổ).
- Người phụ trách screen: members, invite with role picker → big code + QR (`uqr`) + copy + countdown, revoke with confirm.
- Group-mode review polling (10 s, only while open).
- Integration test: two in-memory clients against the worker test harness (or mocked fetch) marking the same session offline, then syncing → identical state.
## Done when
- [x] Teacher phone + lớp trưởng phone + tổ trưởng phone (three browser profiles is fine): marks converge within one sync; revoke stops the revoked device; airplane-mode edits arrive after reconnect
- [x] No network call blocks any tap; the app works with `VITE_API_BASE` empty (sharing UI hidden)
## Log
- Đã làm: `src/sync/` api.ts (fetch + ApiError), engine.ts (outbox chunk 40, loop `more`, backoff 2 s→5 min, 401/403 → `lostAccess`, 400 → thu hẹp chunk rồi bỏ op hỏng, debounce 1.5 s qua hook Dexie trên outbox, online/foreground/start), share.ts (POST /classes, join, recover, invite, members, revoke), usePoll.ts (10 s, chỉ khi duyệt tổ trưởng), fakeServer.ts + sync.test.ts (2 máy offline → hội tụ; chunk; tổ trưởng bị từ chối; thu hồi; mất mạng/backoff; op hỏng). `actions.ts`: applyRemote (LWW + hlc.receive + xoá op đã gửi + cursor), addRemoteClass, markShared, setLostAccess, replaceMembers, dropOp. UI: `app/statusbar/SyncPill`, `features/people/` (PeoplePage `/c/:id/people`, InviteSheet có QR `uqr` + đếm ngược, RecoveryHost hiện mã khôi phục một lần, SyncSection trong Cài đặt: Bật chia sẻ lớp / Gửi ngay / Người phụ trách), CodeStep có thêm đường "Khôi phục lớp".
- Quyết định khác spec: mã mời/kích hoạt của Worker dài 8 ký tự (XXXX-XXXX), khôi phục 12 → `normalizeCode` không cắt 6 nữa, `codePh` đổi theo. Lớp tự lên server ngay sau onboarding khi có `VITE_API_BASE` (nền, không chặn; lớp mẫu thì không); lỗi mạng thì bật sau ở Cài đặt. `swapDb()` trong schema.ts chỉ để test chạy 2 máy. `join('student')` vẫn là stub → P07 (cần khoá thiết bị). Tổ trưởng: UI đã lọc theo tổ (SessionPage), server vẫn trả cả lớp nhưng chỉ nhận mark của tổ mình.
- Gotcha: sau `shareClass` có một lượt sync nền; test phải `settle()` trước khi tạo thêm op (nếu không outbox bị rút trong lúc đang đếm).
- Chưa làm/chưa chạy được ở cloud: 3 trình duyệt thật với Worker thật (cần `VITE_API_BASE` + secrets Cloudflare). Chưa gắn `useSyncPoll` cho màn quét (màn quét là P07). Chưa [deploy]: chờ secrets Cloudflare.

- P10: e2e 3 trình duyệt + Worker local đã chạy qua (`npm run e2e`).
