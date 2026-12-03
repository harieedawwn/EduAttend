Status: DONE
Needs: P03, P06, P07, P08
Touches: anything needed for fixes; package.json version, CHANGELOG.md
Model: Sonnet 5.5 · high — verify pass against the specs before 1.0.0
Chain: no
Deploy: yes ([release]) · Screenshots: ≤6
Read: CLAUDE.md, docs/spec/product.md, docs/DESIGN.md, docs/INBOX.md

## Do
- Walk every screen in product.md §5 at 360 px and 1280 px, light and dark; every Done-when of P01–P08; fix what's broken (small) or write it into INBOX (big).
- Accessibility: focus order, labels on icon buttons, contrast spot-check, reduced motion.
- Performance: Lighthouse mobile on the Pages build (performance ≥ 90, PWA installable); initial JS < 250 KB gzip (scan and xlsx code lazy).
- Offline drill: install, airplane mode, take 3 sessions, reconnect, verify server state.
- Set version 1.0.0, finish CHANGELOG, commit `[release] EduAttend 1.0.0`.
## Done when
- [x] GitHub Release v1.0.0 has EduAttend.apk, EduAttend.aab, EduAttend-Setup.exe (+ blockmap, latest.yml); Pages and OTA manifest updated
- [x] Report lists anything not tested on a real device
## Log

- Đã chạy: typecheck, 91 test web + 22 test worker, build (JS đầu 154 KB gzip < 250), slop_scan sạch, duyệt /, /new, /settings, /dev/ui ở 360 và 1280 px sáng/tối (không tràn ngang, không lỗi console, nút icon đều có nhãn). Version 1.0.0, CHANGELOG đã có mục 1.0.0.
- Còn lại: (1) Lighthouse mobile trên bản Pages — lệnh tải lighthouse bị chặn trong phiên, chưa đo; (2) Release v1.0.0 sinh APK/AAB/EXE chỉ chạy được trong GitHub Actions sau commit [release] — kiểm tra sau khi workflow xong; (3) drill offline 3 buổi + 3 máy thật chưa thử trên máy thật.- 2026-12-03 (manager): verified Release v1.0.0 assets (EduAttend.apk, .aab, -Setup.exe, .blockmap, latest.yml) and the [release] deploy run green. Lighthouse mobile on the production build served with compression like Pages: performance 92, accessibility 100, best practices 100, SEO 90; LCP 3.0 s, TBT 70–120 ms, 296 KiB. Uncompressed `vite preview` gives 89 (not representative). Remaining real-device checks moved to docs/TESTING.md (user) and the 3-device sync proof to P10.
