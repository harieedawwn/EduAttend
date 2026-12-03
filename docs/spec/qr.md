# QR attendance (mode `scan`)

Goal: the scanner (owner, lớp trưởng or tổ trưởng) points a phone at each student's QR; forged or forwarded codes fail; works with no internet on either side. Students without a phone use a printed card or are tapped by name.

## 1. Student activation (once per device)
1. Owner: "Học sinh và thẻ" → "Tạo mã kích hoạt" → codes for all non-activated students (14 days, one use). Copy list "Tên — mã" to send on Zalo, or show one code at a time.
2. Student: onboarding "Học sinh" → enter code. The app:
   - `crypto.subtle.generateKey({name:'ECDSA', namedCurve:'P-256'}, false, ['sign','verify'])` → private key **non-extractable**; store the `CryptoKeyPair` in IndexedDB `meta.studentKey` (CryptoKey is structured-cloneable).
   - export the public key as JWK; `jkt` = base64url(SHA-256 of the canonical JWK `{"crv","kty","x","y"}` JSON, keys sorted).
   - `POST /api/join {code, name, devicePub, jkt}` → server binds `students.device_pub/device_jkt` (UNIQUE per class → 409 `device_taken`), returns a `student` token.
3. Lost or new phone: owner taps "Đổi máy" → old key unbound and member revoked → new activation code.

## 2. Rotating QR on the student's phone
- Window `w = floor(unixSeconds / 15)`. Every 15 s (aligned to the window), sign `EA1|${classId}|${studentId}|${w}` with ECDSA SHA-256 → 64-byte P1363 signature → base64url (86 chars).
- Payload: `EA1.${classId}.${studentId}.${w.toString(36)}.${sig}` (≈ 120 chars; render with `uqr` as SVG, ECC level M, quiet zone 4, black on white even in dark theme, at least 240 px).
- Screen: name, class, QR, thin ring showing time left in the window; screen kept awake via `navigator.wakeLock.request('screen')` while visible.

## 3. Printed card (no phone)
- Payload: `EA1C.${classId}.${studentId}.${cardToken}`; `cardToken` = 12 random base32 chars, created by the owner device when printing, synced like any student field. Reprinting a card rotates the token (old card stops working).
- "In thẻ QR" renders PNG pages with canvas: A4 at 150 dpi (1240×1754), 8 cards (2×4), each card: class, full name, QR 300 px, thin cut border. Uses Be Vietnam Pro (already loaded) so diacritics are right. Save/share each page through `saveFile()` (docs/spec/platforms.md §5).
- A printed card can be lent to a friend; the scanner sees the name pop up large and checks the face. That's the accepted trade-off.

## 4. Scanner
- Camera: `getUserMedia({video:{facingMode:'environment', width:{ideal:1280}}})`, video full-width, square viewfinder overlay. Detection loop with `requestVideoFrameCallback` (fallback rAF), throttled to ~8 detections/s, paused when the tab is hidden.
- Detector: native `BarcodeDetector` when `getSupportedFormats()` includes `qr_code`, else `barcode-detector/ponyfill` with the wasm self-hosted:
  ```ts
  import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
  prepareZXingModule({ overrides: { locateFile: (p, prefix) => (p.endsWith('.wasm') ? wasmUrl : prefix + p) } });
  ```
  Lazy-load all scan code (`import()` on opening the scan screen).
- Verify (all offline, from the synced roster):
  - `EA1`: class matches, student exists with `devicePub`; `|w - now_w| ≤ 2` (±30 s for clock skew); signature verifies with the imported public key (cache imported `CryptoKey`s per student). Fail → `scanErr` sound + "Mã đã hết hạn…" or "Mã không thuộc lớp này".
  - `EA1C`: class matches and `cardToken` equals the student's current token.
  - Same student already present this session → soft message "Tuấn đã quét rồi" (no error sound).
- Success: `mark(status 'present', source 'scan'|'card', time HH:mm)`, `scanOk` sound + short vibrate, name shown large over the video for 1.2 s, list below updates. Ignore the same payload for 3 s (camera sees it many times).
- Below the camera: the unscanned students list (search included) for manual taps.
- Camera permission: Android needs `<uses-permission android:name="android.permission.CAMERA"/>` and Capacitor's WebChromeClient grants `getUserMedia` after the runtime prompt; Electron: `session.setPermissionRequestHandler` allows `media` for `app://eduattend` only.

## 5. Tests
- Unit: sign → verify round trip; window ±2 accepted, ±3 rejected; tampered studentId rejected; jkt stable for the same key; card token mismatch rejected.
- Manual on device: phone A shows card, phone B scans with airplane mode on both.
