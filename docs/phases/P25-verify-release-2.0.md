Status: CLAIMED 08:22Z 2026-12-04
Needs: P24
Touches: any (fixes only), package.json, CHANGELOG.md
Model: Sonnet 5.5 · high — verify pass against the spec before a public release
Chain: no
Deploy: yes ([release] 2.0.0) · Screenshots: ≤6
Read: CLAUDE.md, docs/spec/v2.md (all), docs/TESTING.md
## Do
- Walk every v2.md section and tick it against the running app (web + Electron dev); fix gaps. Messy data: 45 students, long names, a transferred student, a holiday, a 5-day absence, 360 px, dark, Chữ lớn, airplane mode.
- Quota test still within P16 targets after encryption overhead; e2e sync tests green.
- Update docs/TESTING.md with the 2.0 real-device checks; bump 2.0.0, CHANGELOG in plain Vietnamese.
## Done when
- [ ] Every v2.md section ticked in this Log with how it was checked
- [ ] Release workflow green; links in README work
## Log
