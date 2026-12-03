Status: DONE
Needs: P09
Touches: e2e/**, package.json (scripts, devDependencies), playwright.config.ts, docs/phases/P06-sync-roles.md (tick only)
Model: Sonnet 5.5 · medium — the behaviour exists; this phase proves it end to end with a script
Chain: no
Deploy: no · Screenshots: ≤3
Read: CLAUDE.md, docs/spec/data.md §4–6, docs/phases/P06-sync-roles.md (Log), src/sync/share.ts

## Do
- Playwright test (`@playwright/test`, system Chrome via `CHROME_PATH`, never download browsers) against `wrangler dev` (local D1, `cd worker && npx wrangler dev --local --port 8787`) and the app built with `VITE_API_BASE=http://localhost:8787` served by `vite preview`. Add `npm run e2e`.
- Three browser contexts = three phones: teacher creates a 45-student class (paste list) → shares it → creates invites → lớp trưởng and tổ trưởng 2 join with the codes.
- Same session: teacher marks 2 students, lớp trưởng marks 1, tổ trưởng 2 marks 2 in tổ 2 (and is refused for a tổ 3 student in the UI). Each context presses "Gửi ngay" once → all three show identical counts and seat states.
- Offline: `context.setOffline(true)` on lớp trưởng, mark 3 students, back online → teacher sees them after one sync.
- Revoke tổ trưởng → its next sync shows "Mất quyền truy cập lớp này" and its new marks never reach the teacher.
- Fix any bug found (small fixes in place; larger ones into docs/INBOX.md).
## Done when
- [x] `npm run e2e` passes twice in a row; P06's first Done-when ticked [x] with a Log line
## Log
- `npm run e2e` (playwright.config.ts tự build web với VITE_API_BASE=http://localhost:8787, chạy `wrangler dev --local` và `vite preview` cổng 5173 — cổng nằm trong CORS của Worker). 1 test, ~24 s, chạy 2 lần liên tiếp đều qua: 3 "máy" (teacher, lớp trưởng, tổ trưởng tổ 2), lớp 45 bạn, hội tụ 5 mark, tổ trưởng không thấy bạn tổ 3, offline 3 mark rồi đồng bộ, thu hồi tổ trưởng → "Mất quyền truy cập lớp này" và mark không tới teacher. Không tìm thấy lỗi app.
- Gotcha: "Đã gửi hết" hiện ngay khi outbox rỗng, trước khi lượt kéo về xong → helper `sendNow` chờ response POST /sync. Tổ/số tổ là `radio`, ô văn bản dùng getByRole('textbox') vì Sheet cũng có aria-label trùng.
- P06 Done-when đầu đã tick [x].
