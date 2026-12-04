Status: CLAIMED 2026-12-04T17:02Z
Needs: P27, P28
Touches: any (fixes only), docs/**, CLAUDE.md, HANDOFF.md, package.json, CHANGELOG.md
Model: Sonnet 5.5 · high — verify pass: "không để lỗi hay để sót" is the user's explicit bar
Chain: no
Deploy: yes ([release] 2.1.0) · Screenshots: ≤4
Read: CLAUDE.md, docs/spec/v2.1-simplify.md, docs/TESTING.md
## Do
- Walk every line of v2.1-simplify.md and check it in code + running app (web dev, 360 px, dark, Chữ lớn). Repo-wide greps from P26/P28/P27 Done-when again, now also over docs/, e2e/, .github/, android/, electron/.
- Sync e2e: owner + lớp trưởng against the local worker still green; a pre-2.1 backup and a DB with group/student members behave per §Old data.
- Docs: remove scan/group/tổ trưởng/student-card content from docs/spec/*.md (mark old sections "removed in 2.1" in one line instead of rewriting), DESIGN.md, TESTING.md, SETUP.md, CLAUDE.md (code map: no scan/card), HANDOFF.md (capacity line: only tap mode).
- Bump 2.1.0; CHANGELOG in plain Vietnamese: "Bỏ quét mã và tổ trưởng điểm danh để app gọn hơn; lớp trưởng và GVCN dùng như cũ; tài khoản tổ trưởng / thẻ học sinh cũ sẽ hết hiệu lực".
## Done when
- [ ] Every v2.1-simplify.md line ticked in Log with how it was checked
- [ ] Release workflow green (deploy, ci, release); worker migration ran (health check)
## Log
