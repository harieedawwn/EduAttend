# Hướng dẫn cài đặt một lần

Có 4 việc, làm theo thứ tự nào cũng được. App vẫn chạy khi chưa làm việc nào: chưa có Cloudflare thì app chỉ lưu trên máy; chưa có keystore thì GitHub chỉ tạo bản APK thử.

---

## 1. Môi trường Claude Code (nhanh nhất, 1 phút)

**Không cần setup script.** Repo đã có sẵn hook `.claude/settings.json` → `tools/claude-setup.sh`: mỗi phiên tự cài `npm` khi file package thay đổi, tự thử lại khi npm báo lỗi 429, và dùng Chrome có sẵn trên máy ảo nên không phải tải trình duyệt.

Trong hộp thoại **New environment → Cloud**:
1. **Name**: `EduAttend`
2. **Network access**: để mặc định *Limited, package managers on* (đủ cho npm, GitHub, Google Fonts).
3. **Network secrets**, **Setup script**, **Environment variables**: để trống.
4. Bấm **Add environment**.

> Lỗi 429 trong Claude Code có hai loại. "API Error: 429" là hết lượt dùng của gói, setup script không sửa được, chỉ cần chờ hoặc giảm số phiên chạy song song. Lỗi 429 khi `npm install` thì hook trên đã tự thử lại. Script `find / …` cậu định dùng quét toàn bộ ổ đĩa mỗi lần, chậm và không cần nữa.

Nếu Claude Code báo không đẩy được lên `main`: trong phần cài đặt quyền GitHub của Claude Code, bật cho phép đẩy thẳng lên nhánh (hoặc merge PR nó tạo rồi chạy tiếp).

---

## 2. Cloudflare (để nhiều máy dùng chung một lớp), khoảng 10 phút

1. Vào **dash.cloudflare.com/sign-up**, tạo tài khoản miễn phí, xác nhận email. Không cần thẻ.
2. Ở menu trái chọn **Workers & Pages** (Compute → Workers & Pages). Lần đầu vào, Cloudflare hỏi tên miền phụ `*.workers.dev`: gõ một tên ngắn, ví dụ `eduattend-harie`, bấm lưu. *Bỏ bước này thì lần deploy đầu sẽ lỗi.*
3. Lấy **Account ID**: vẫn ở trang Workers & Pages, cột bên phải có dòng *Account ID* → bấm biểu tượng sao chép. Dán tạm vào Notepad.
4. Tạo **API token**:
   - Bấm ảnh đại diện góc trên phải → **My Profile** → **API Tokens** → **Create Token**.
   - Dòng **Edit Cloudflare Workers** → **Use template**.
   - Ở mục *Permissions* bấm **+ Add more** → chọn `Account` · `D1` · `Edit`.
   - *Account Resources*: Include → tài khoản của cậu. *Zone Resources*: All zones.
   - **Continue to summary** → **Create Token** → **Copy** (token chỉ hiện một lần).
5. Vào GitHub repo **harieedawwn/EduAttend** → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**, tạo 2 secret:
   - `CLOUDFLARE_API_TOKEN` = token vừa copy
   - `CLOUDFLARE_ACCOUNT_ID` = Account ID
6. Chạy thử: tab **Actions** → **Deploy** → **Run workflow** → **Run workflow**. Khi xong (dấu tích xanh), mở bước *worker* trong log, có dòng `https://eduattend-api.<tên>.workers.dev`. Mở `…/api/health` trên trình duyệt, thấy `{"ok":true…}` là xong. Cơ sở dữ liệu D1 được tạo tự động, cậu không phải làm gì thêm.

Gói miễn phí đủ cho vài trăm lớp: 100.000 lượt gọi và 100.000 dòng ghi mỗi ngày.

---

## 3. Keystore Android (để APK cập nhật đè lên bản cũ), khoảng 10 phút

Keystore là "con dấu" ký app. Mọi bản APK sau phải ký cùng con dấu thì điện thoại mới cho cài đè. **Mất file này là không cập nhật đè được nữa**, nên làm một lần và cất kỹ.

Trên Windows, mở **PowerShell** (bấm Start, gõ PowerShell):

1. Cài Java (nếu chưa có):
   ```powershell
   winget install EclipseAdoptium.Temurin.21.JDK
   ```
   Cài xong **đóng PowerShell rồi mở lại**.
2. Tạo keystore trong thư mục Tài liệu:
   ```powershell
   cd $HOME\Documents
   keytool -genkeypair -v -keystore eduattend.jks -alias eduattend -keyalg RSA -keysize 2048 -validity 10000
   ```
   - Nó hỏi mật khẩu 2 lần: đặt một mật khẩu dài (gõ không hiện chữ là bình thường). Ghi lại.
   - Các câu hỏi tên, tổ chức, thành phố: gõ tuỳ ý hoặc Enter bỏ qua.
   - Câu cuối `Is CN=… correct? [no]:` gõ `yes` rồi Enter.
3. Chép file sang dạng chữ để dán vào GitHub:
   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\Documents\eduattend.jks")) | Set-Clipboard
   ```
   (Lệnh không in gì ra, nội dung đã nằm trong bộ nhớ tạm.)
4. GitHub repo → **Settings** → **Secrets and variables** → **Actions** → tạo 4 secret:
   | Tên | Giá trị |
   |---|---|
   | `ANDROID_KEYSTORE_BASE64` | dán (Ctrl+V) nội dung vừa chép |
   | `ANDROID_KEYSTORE_PASSWORD` | mật khẩu ở bước 2 |
   | `ANDROID_KEY_ALIAS` | `eduattend` |
   | `ANDROID_KEY_PASSWORD` | cùng mật khẩu ở bước 2 |
5. **Cất file** `eduattend.jks` + mật khẩu vào một chỗ riêng tư (Google Drive thư mục riêng và một bản trên USB). Không gửi qua Zalo, không đưa vào repo.

---

## 4. Bật GitHub Pages (để có bản web và cập nhật ngầm), khoảng 1 phút

GitHub repo **harieedawwn/EduAttend** → **Settings** → **Pages** → mục *Build and deployment* → **Source** chọn **GitHub Actions**. Không cần chọn nhánh hay thư mục. Chưa bật thì bước *web* của Deploy báo lỗi `Get Pages site failed`; các bản APK/EXE vẫn build được.

Sau lần Deploy đầu, `https://harieedawwn.github.io/EduAttend/` mở được và `…/ota/manifest.json` có dữ liệu. App Android dựa vào file này để tự cập nhật phần giao diện.

---

## 5. Phát hành và cài đặt

- Claude Code tự commit với chữ `[deploy]` (cập nhật web + máy chủ) hoặc `[release]` (thêm APK, EXE và bản phát hành trên GitHub; workflow Release tự chạy Deploy trước). Cậu cũng có thể vào **Actions → Deploy** hoặc **Actions → Release → Run workflow**.
- Chưa có keystore: Release vẫn build, nhưng chỉ để file `EduAttend-debug.apk` trong **Artifacts** của lần chạy và **không** tạo bản phát hành (link tải cố định sẽ chưa có file). Thiếu secret Cloudflare thì bước máy chủ được bỏ qua, ghi rõ trong phần *Summary* của lần chạy.
- Link tải cố định, luôn là bản mới nhất:
  - Android: `https://github.com/harieedawwn/EduAttend/releases/latest/download/EduAttend.apk`
  - Windows: `https://github.com/harieedawwn/EduAttend/releases/latest/download/EduAttend-Setup.exe`
  - Web (iPhone, máy bất kỳ): `https://harieedawwn.github.io/EduAttend/` → trên iPhone bấm Chia sẻ → *Thêm vào MH chính*.
- **Android** lần đầu cài APK: máy hỏi cho phép cài từ nguồn này → cho phép. Từ đó app tự cập nhật phần giao diện ngầm, không cần cài lại.
- **Windows** lần đầu: SmartScreen hiện "Windows đã bảo vệ máy tính" vì app chưa mua chứng chỉ ký → bấm **Thông tin thêm** → **Vẫn chạy**. Sau đó app tự tải bản mới và cài khi tắt app.
- **Google Play** (sau này): file `EduAttend.aab` trong bản phát hành đã sẵn sàng, ký bằng cùng keystore.
