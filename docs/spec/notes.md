# Research notes (checked 2026-12-03)

Findings from fact-checking the original plan (a chat with Gemini + an architecture PDF). Each line: what was checked, the result, what we do. Phases read this instead of searching again.

## Kept from the original plan
- **Stack**: Vite + React + TS + Capacitor (Android) + Electron (Windows), CI on GitHub Actions. Right call for AI-written code and OTA updates.
- **Cloudflare Workers + D1 free**: 5M rows read/day, 100K rows written/day, 10 DBs × 500 MB, 5 GB total; 50 queries per Worker invocation on Free. Since 2026-09-01 D1 queries fail once the daily free limit is hit (no silent overage). Workers Free: 100K requests/day, 10 ms CPU.
- **Wrangler auto-provisioning** (default since wrangler 4.45): a `d1_databases` binding without `database_id` is created on first deploy and stays linked. So the user only sets two GitHub secrets.
- **workers.dev subdomain** must be claimed once in the dashboard (Workers & Pages) or the first CI deploy fails with "You need a workers.dev subdomain".
- **Thông tư 22/2021/TT-BGDĐT, Điều 12**: THCS/THPT students must not miss more than 45 buổi per school year, counted on the 1-buổi/ngày plan, có phép + không phép, continuous or not. → The 45 warning counts only the main session of each day (not per-period sessions) and only for classes set to THCS/THPT. It is a yearly count: the Excel monthly sheet shows a year-to-date number, not a monthly COUNTIF (the original plan mixed these up).
- **Capgo `@capgo/capacitor-updater`** (MPL-2.0) supports Capacitor 8 and a self-hosted **manual mode**: `notifyAppReady()` at boot (auto-rollback if a bundle fails to boot), `download({url, version, checksum})`, `next({id})` applies on next background/kill. No Capgo account needed.
- **Capacitor 8**: JDK 21, AGP 8.13, Gradle 8.14.3, compile/targetSdk 36, minSdk 24, Node 22+.
- **Be Vietnam Pro**: Vietnamese-designed, full diacritics; ship it locally with `@fontsource/be-vietnam-pro` (latin + vietnamese subsets, 400/500/600/700) so it works offline.
- **barcode-detector** (Sec-ant) + **zxing-wasm**: by default the `.wasm` is fetched from jsDelivr at runtime. For offline, import the wasm with Vite `?url` and pass `locateFile` via `prepareZXingModule`. Native `BarcodeDetector` exists on Android (incl. WebView, needs Play Services); use it when present, wasm otherwise.
- **Crockford Base32** invite codes: no I, L, O, U; 6 chars = 32⁶ ≈ 1.07 billion. With 60-minute expiry and one-time use, brute force is pointless under the 100K req/day cap.
- **GitHub repo is public** and GitHub Pages is set to "GitHub Actions" source. Public repo → unlimited Actions minutes and Releases bandwidth; electron-updater and the Android OTA can read releases/Pages without tokens.

## Changed (better option found)
| Original | Now | Why |
|---|---|---|
| `vaul` bottom sheet | own `Sheet` component (sample in docs/preview) | vaul's README says it is unmaintained |
| `exceljs` | small OOXML writer on `fflate` (docs/spec/excel.md) | exceljs ≤4.4.0 has unpatched 2026 CVEs (prototype pollution, data amplification, formula injection) and no release in 2+ years; ~1 MB vs ~10 KB |
| Konsta UI + shadcn/ui | Tailwind v4 + our tokens + a handful of own components | two UI kits fight each other; the design needs ~8 components |
| Workers KV cache for rosters | D1 only, incremental pulls by cursor | KV free = 1K writes/day and up to 60 s stale; D1 reads are far under quota |
| 1 JSON row per session, `json_set` + version lock | one row per *non-default* student mark, upsert with `WHERE excluded.hlc > marks.hlc` | atomic in one statement, no lost writes when 6 people mark at once, still tiny write counts |
| HLC time as the pull cursor | server-assigned `seq` counter | a phone offline for a day writes old HLCs; a client-time cursor would never deliver them |
| `capacitor-secure-storage` for the student key | non-extractable WebCrypto `CryptoKey` stored in IndexedDB | same protection (key can't be exported), zero native plugins, works on web too |
| Student QR only on phones | phone QR (rotating, signed) **plus** printed QR cards | Hà Nội, Hải Phòng and TP.HCM restrict or collect phones at school; Nghị quyết 353/NQ-CP (11/2026) asks Bộ GD-ĐT for a phone-management scheme |
| Android + Windows only | + web app on GitHub Pages | iPhone users (many students) can't install an APK |
| Ed25519 | ECDSA P-256 | supported by every WebView we target; Ed25519 in WebCrypto is newer |
| `REQUEST_INSTALL_PACKAGES` in-app APK installer | open the stable release link in the browser | the permission is banned for Play builds and blocked by Android 16 Advanced Protection |
| Sound: none specified | synthesised wooden sounds (src/sound/wood.ts) | no files, offline, ~0 KB |

## Gotchas to remember
- `window.print`, `<a download>` and `prompt()` don't work in Android WebView: save files through `@capacitor/filesystem` + `@capacitor/share`; print cards as PNG pages.
- Android 12+ shows a system splash with the app icon; set its icon to a blank drawable on the brand background so the web splash can draw the mark without a flash.
- Inline SVGs that share gradient ids break when the first copy is in a `display:none` element: make ids unique per copy (see preview `inl()`).
- D1 Free: 50 queries per invocation → the client sends at most 40 ops per sync request and loops.
- Electron without a code-signing certificate: SmartScreen warns on first install ("More info → Run anyway"). Expected, documented in SETUP.md.
- Personal data of minors: store names only (no birthdays, phones, photos, faces); "Xoá lớp" deletes server data too.

## Sources
- developers.cloudflare.com: D1 pricing, D1 limits, changelog 2026-09-01 (free-tier enforcement), changelog 2025-10-24 (auto-provisioning), workers.dev routing
- github.com/emilkowalski/vaul (README: unmaintained)
- osv.dev / Snyk: CVE-2026-78206..78209, CVE-2026-128348 (exceljs ≤ 4.4.0)
- capgo.app docs (manual mode), npm @capgo/capacitor-updater (Capacitor 8 support), capacitorjs.com (8.0 update guide)
- npm zxing-wasm / barcode-detector READMEs; developer.chrome.com shape-detection (Android WebView support)
- luatvietnam.vn, thuvienphapluat.vn: Thông tư 22/2021 Điều 12
- daibieunhandan.vn (Nghị quyết 353/NQ-CP, Hà Nội/Hải Phòng/TP.HCM phone rules), baomoi.com (TP.HCM from 01/2026)
- code.claude.com/docs/en/cloud-environments (setup scripts, caching, SessionStart hooks, pre-installed Chrome/JDK 21)

## 2.0 research (2026-12-04, Claude + Gemini review, Claude re-checked the starred items)
- * Thông tư 15/2026/TT-BGDĐT (ban hành 24/3/2026, hiệu lực 10/5/2026) = Điều lệ chung tiểu học/THCS/THPT, thay TT 32/2020.
- * Thông tư 89/2026/TT-BGDĐT (ban hành 16/10/2026, hiệu lực 01/12/2026) sửa TT 22/2021; học bạ số là thành phần hồ sơ đánh giá. Điều kiện ≤ 45 buổi nghỉ/năm (TT 22 Điều 12) vẫn dùng.
- * Luật BVDLCN 91/2025/QH15 hiệu lực 01/01/2026; Nghị định 356/2025 (hiệu lực 01/01/2026) xếp "tình trạng sức khỏe" vào dữ liệu nhạy cảm; chuyển dữ liệu cá nhân sang hệ thống lưu trữ ở nước ngoài phải đánh giá tác động (Luật Điều 20.1). Cloudflare D1 không có vị trí lưu ở Việt Nam → v2.md §3 mã hóa đầu-cuối.
- * Trẻ em ≥ 7 tuổi: cần đồng ý của trẻ và người đại diện khi xử lý nhằm công bố/tiết lộ đời sống riêng tư (Gemini nói rộng hơn mức này).
- Gemini (not re-checked): SMAS/vnEdu chỉ nhập file mẫu do chính hệ thống xuất; vnEdu ký hiệu P/K, ps/pc/ks/kc; trường THCS trực thuộc UBND cấp xã theo mô hình 2 cấp; khung năm học 2026–2027 khai giảng 05/09, HK1 kết thúc theo tỉnh (trước 18/01/2027).
- Sổ kiểm diện học sinh hằng ngày (mẫu phổ biến): theo khối/lớp, tổng số HS, Thứ 2–7, cộng tuần, ghi chú, cộng khối, cộng buổi → M3 và gộp trường.
- PowerTeacher: danh sách hoặc sơ đồ (sơ đồ phải tự tạo), điểm danh nhiều ngày, đèn báo đã điểm danh, Undo.

## D1 write budget per class per school day (P16, measured by `worker/test/quota.test.ts`)
| Mode | Before | After (no `seen_ops`) | Limit asserted |
|---|---|---|---|
| tap | 74 | 46 | ≤ 50 |
| group | 150 | 94 | ≤ 100 |
| scan | 484 | 300 | ≤ 330 |

`seen_ops` cost 2 rows per op (table + its index) and was redundant: marks, sessions, groupsDone, students and class updates are LWW on hlc, so a replay writes nothing. Scan-session compaction (delete `present` rows on close) was measured and **not shipped**: it adds ~84 row writes per scan day (300 → 384) to save storage (~4–5 MB per class per year). See docs/INBOX.md for the decision.
