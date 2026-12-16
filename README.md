# Multition Mobile

Ứng dụng Multition dùng React Native, Expo SDK 57, Expo Router và TypeScript.
Kiến trúc là MVVM theo tính năng.

Xem [AGENTS.md](AGENTS.md) khi bắt đầu issue với agent.

## Chạy local

```bash
cp .env.example .env
npm ci
npm start
```

Các lệnh kiểm tra và chạy theo nền tảng:

```bash
npm run typecheck
npm run lint
npm run test:discovery-contract
npm run test:applications-contract
npm run android
npm run ios
npm run web
```

`EXPO_PUBLIC_API_URL` trỏ đến Multition API. Khi chạy trên điện thoại thật, hãy dùng IP LAN của máy chạy backend thay vì `localhost`. Bản phát hành dùng URL HTTPS của API trên EC2.

## Google OAuth trên Android

1. Trong Google Auth Platform, tạo OAuth client kiểu **Web application**. Thêm `https://<project-ref>.supabase.co/auth/v1/callback` vào **Authorized redirect URIs**. Nếu ứng dụng Google đang ở chế độ Testing, thêm tài khoản dùng để kiểm tra vào danh sách test users.
2. Trong Supabase Auth, bật provider Google và nhập Client ID, Client Secret tại dashboard. Thêm đúng `multition://auth-callback` vào Redirect URLs. Dùng signing key bất đối xứng `ES256` hoặc `RS256` đang hoạt động trong project.
3. Trong `.env` của mobile, điền `EXPO_PUBLIC_SUPABASE_URL` và `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Dùng cùng project cho `SUPABASE_URL` của NestJS. Google Client Secret được lưu trong Supabase.
4. Với Android emulator và API local, đặt `EXPO_PUBLIC_API_URL=http://127.0.0.1:4000` và chạy `adb reverse tcp:4000 tcp:4000`. Dùng JDK 17 để cài bản development bằng `npx expo run:android`. Các lần sau, mở Metro bằng `npx expo start --dev-client`. [Môi trường Android của React Native](https://reactnative.dev/docs/set-up-your-environment)

Google trả về Supabase qua HTTPS. Supabase chuyển mã ngắn hạn về `multition://auth-callback`. Bản development có native scheme để nhận callback. App đổi mã bằng PKCE S256 và lưu phiên bằng SecureStore. [Google provider](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [Expo linking](https://docs.expo.dev/linking/into-your-app/)

App mở Home sau khi đăng nhập. Home và Search dùng access token của phiên hiện tại. Client thử lại một lần khi có token mới sau HTTP 401. API đọc yêu cầu hồ sơ đã hoàn tất.

## Dữ liệu cho Home và Search

Ở bản phát triển, `EXPO_PUBLIC_DISCOVERY_SOURCE=mock` dùng dữ liệu từ kiểu MVP. Dùng `api` để đăng nhập Google và kết nối backend. Khởi động lại Metro sau khi đổi chế độ. Bản phát hành luôn dùng API.

`EXPO_PUBLIC_API_URL` là URL gốc của Multition API, ví dụ `http://10.0.2.2:4000` trên Android Emulator hoặc `http://localhost:4000` trên iOS Simulator và web. Điện thoại thật dùng IP LAN của máy chạy backend. Bản phát hành dùng URL HTTPS do nhóm bàn giao.

| Màn hình | Request |
| --- | --- |
| Home | `GET /v1/competitions?featured=true`, thêm `category` khi chọn lĩnh vực |
| Search → Cuộc thi | `GET /v1/competitions`, thêm `q` khi có từ khóa |
| Search → Đội đang tuyển | `GET /v1/recruitment-posts`, thêm `q` khi có từ khóa |
| Chi tiết cuộc thi | `GET /v1/competitions/{competitionId}` và `GET /v1/recruitment-posts?competitionId={competitionId}` |
| Chi tiết bài tuyển | `GET /v1/recruitment-posts/{postId}` |

Danh sách gửi `nextCursor` của server khi người dùng chọn **Xem thêm**. Mock gắn cursor với endpoint và bộ lọc đã sinh ra nó. Các cuộc thi mẫu có URL HTTPS riêng dưới `example.org`. Đây là địa chỉ dành cho dữ liệu demo.

`npm run test:discovery-contract` kiểm tra DTO danh sách và chi tiết, quy tắc xác minh, cursor và URL của cả bốn request. Dùng `npm run mock:discovery-http` để chạy cùng fixture trên `127.0.0.1:4000`. Biến `MULTITION_FIXTURE_PORT` đổi cổng nếu cần. Fixture phục vụ bốn endpoint GET của luồng khám phá và dùng token thử nghiệm cố định để kiểm tra header Bearer và lỗi xác thực.

```bash
curl -H 'Authorization: Bearer discovery-fixture-token' \
  'http://127.0.0.1:4000/v1/competitions?featured=true'
```

## Cấu trúc

```text
src/
├── app/          # Expo Router entrypoint
├── features/     # Auth và các feature theo MVVM
├── lib/          # API client foundation
└── types/        # Generated OpenAPI types
```

Kiểu nghiệp vụ nằm ở `src/types/generated/mvp-v1.d.ts`, sinh từ `multition-api/openapi/mvp-v1.yaml`. Dùng snapshot này để làm UI theo contract và mock trước khi API sẵn sàng. `core-api.d.ts` phản ánh OpenAPI do NestJS đang xuất. Cập nhật spec ở API repo rồi chạy `npm run contracts:sync` để sinh lại cả hai snapshot.

Hộp thông báo dùng `GET /v1/notifications` và `PATCH /v1/notifications/{notificationId}` với `{ "read": true }`. Dùng `unreadCount` cho badge và `target.kind` cùng `target.id` để mở màn tương ứng. Màn quản trị dùng `GET /v1/admin/competitions` để lấy đề xuất, `GET /v1/admin/competitions/{competitionId}` để xem chi tiết và `PATCH` trên cùng URL để xác minh, chỉnh sửa, từ chối hoặc gộp.

Home và Search có stack riêng trong `src/app/(tabs)/home` và `src/app/(tabs)/search`. Cả hai dùng chung màn chi tiết trong feature khám phá. URL chi tiết dùng tham số truy vấn, ví dụ `/home/competitions?competitionId=<id>` và `/search/recruitment-posts?postId=<id>`.
Link chi tiết cũ dạng `/competitions/<id>` và `/recruitment-posts/<id>` chuyển tới màn tương ứng trong tab Home.

## Ca kiểm thử issue #6

| Ca thao tác | Kết quả cần thấy |
| --- | --- |
| Cuộn danh sách Home | Logo cuộn lên. Tiêu đề **Cuộc thi nổi bật** và các bộ lọc ghim ở đầu. |
| Home → Thiết kế → Campus Design Challenge → Nova | Chi tiết cuộc thi chỉ hiện bài của Nova và Studio 24. Bài Nova hiện vai trò, kỹ năng, số suất và mức cam kết. |
| Search → Cuộc thi → nhập `campus design` → mở cuộc thi → quay lại | Cùng ID với Home. Vẫn ở tab Cuộc thi và giữ nguyên từ khóa. |
| Mở chi tiết cuộc thi và bài tuyển từ Home hoặc Search | Thanh điều hướng vẫn hiện và tab xuất phát vẫn được chọn. Khi chuyển tab rồi quay lại, mỗi tab giữ màn đang xem. |
| Cuộn chi tiết bài tuyển | Thẻ trưởng đội và nút **Trao đổi với trưởng đội** nằm trong nội dung. Nút **Ứng tuyển vào đội** ghim ngay trên thanh điều hướng. Kiểm thử ứng tuyển theo các ca bên dưới. |
| Search → Đội đang tuyển → nhập `doi moi sang tao` | Bài của Spark có nhãn Chưa xác minh và mở được. Cùng từ khóa ở tab Cuộc thi hiện trạng thái rỗng. |
| Home → Kinh doanh hoặc Search → nhập từ khóa không khớp | Hiện trạng thái rỗng. Danh sách có thể cuộn trong khi thanh tìm luôn nằm trên màn hình. |
| Mở Nguồn chính thức → quay lại app | Giữ chi tiết cuộc thi đang xem. |
| Chế độ API → ngắt kết nối hoặc trả lỗi HTTP → khôi phục → Thử lại | Hiện lỗi, rồi hiện trạng thái tải và kết quả khi request thành công. |

[Issue mobile #6](https://github.com/Multition/multition-mobile/issues/6) · [Phân công Assignment 3](https://github.com/Multition/multition-docs/blob/main/development/assignment-3-handoff.md)

## APK Android

Profile `release` trong `eas.json` tạo APK cài trực tiếp. Liên kết repo với dự án EAS của nhóm và thiết lập thông tin ký build Android. Trong môi trường `production` trên EAS, đặt `EXPO_PUBLIC_API_URL` thành URL HTTPS của backend, cùng hai biến `EXPO_PUBLIC_SUPABASE_*` của project phát hành.

```bash
eas build --platform android --profile release
```

Sau build tương tác đầu tiên, lưu `EXPO_TOKEN` trong GitHub Actions Secrets rồi chạy workflow **Build Android APK** từ `main` hoặc tag `v*`.

Tăng `version` và `android.versionCode` khi phát hành. Kiểm tra tải, cài và dùng bằng mạng ngoài trên Android 13 (API 33), rồi ghi APK và commit tương ứng vào GitHub Release.

## Giám sát Sentry

Trong môi trường EAS dùng để build, đặt `EXPO_PUBLIC_SENTRY_DSN` theo project mobile và `EXPO_PUBLIC_SENTRY_ENVIRONMENT` theo đợt thử, ví dụ `pilot`. Đặt `SENTRY_ORG` và `SENTRY_PROJECT` để bật upload source map, cùng `SENTRY_AUTH_TOKEN` ở chế độ secret cho build. Khi DSN để trống, app chạy với giám sát tắt. [Tích hợp Sentry với Expo](https://docs.sentry.io/platforms/react-native/guides/expo/)

Từ một APK thử, tạo một lỗi kiểm chứng, tìm event trong đúng project và lọc theo release. Đối chiếu `request_id` của lỗi HTTP 5xx với `req.id` trong log API. Dữ liệu lỗi mạng và HTTP do API client bổ sung gồm tên thao tác, loại lỗi và request ID. Sentry thu stack trace và metadata phiên bản khi bắt crash. [Kịch bản pilot](https://github.com/Multition/multition-docs/pull/9/files)

[Kiến trúc và kế hoạch Assignment 3](https://github.com/Multition/multition-docs/blob/main/architecture/assignment-3.md)

## Ca kiểm thử issue #11

Chế độ API gửi request theo OpenAPI MVP. Luồng nộp đơn, xét đơn và cập nhật đội hình cần [API ứng tuyển và đội hình](https://github.com/Multition/multition-api/issues/12).
Ở bản phát triển, đặt `EXPO_PUBLIC_DISCOVERY_SOURCE=mock` và mở **Cá nhân**. Mặc định app dùng tài khoản mẫu Nguyễn An. Nút **Đổi sang trưởng đội** chuyển sang Minh Anh, trưởng đội Nova, Byte Builders và Spark. Hai tài khoản dùng chung bộ đơn và đội hình trong phiên chạy. Tải lại app để khởi tạo lại dữ liệu mẫu.

| Ca | Thao tác và kết quả cần thấy |
| --- | --- |
| Nộp và theo dõi | Tìm bài Nova hoặc Studio 24, chọn **Ứng tuyển vào đội** để mở hộp thoại gửi. Dùng **Thêm lời nhắn hoặc CV** trên bài nếu có nội dung bổ sung. Hộp thoại thành công có **Xem ứng tuyển của tôi** và **Về Trang chủ**. |
| Rút đơn | Trên bài tuyển hoặc **Ứng tuyển của tôi**, chọn **Rút ứng tuyển** và xác nhận. Đơn chuyển sang **Đã rút đơn** và vẫn hiện trong lịch sử. |
| Xét đơn | Đổi sang trưởng đội, vào **Đội & bài đăng của tôi → Nova → Xem ứng viên**. Mở một đơn để xem lời nhắn, hồ sơ và quyền xem CV. Xác nhận ứng viên đưa app về màn quản lý với đội hình đã cập nhật. Trong **Đã xử lý**, các đơn còn lại của bài hiện lý do **Bài tuyển đã đủ người**. |
| Cuộc thi chờ xác minh | Ứng viên gửi đơn từ màn của Spark và mở thẻ theo dõi riêng từ hộp thoại xác nhận. Trưởng đội vào bài Spark, thấy lý do chờ xác minh, nút chấp nhận bị khóa và vẫn có thể từ chối. |
| Mất phản hồi | Bật **Mô phỏng mất phản hồi lần gửi hoặc duyệt tới** ở tab **Cá nhân**. Gửi đơn hoặc chấp nhận, rồi bấm thử lại. Chỉ có một đơn hoặc một lượt gia nhập đội. |
| Xem đội và rời đội | Ứng viên được chấp nhận mở **Xem đội hình → Mở chat nhóm**. Khi rời, đội biến mất khỏi danh sách hiện tại, đơn giữ trạng thái **Đã chấp nhận** và đường dẫn đội hoặc chat cũ hết quyền. |

`npm run test:applications-contract` kiểm tra lớp HTTP, Problem Details, làm mới token, retry và các chuyển trạng thái khó tái lập bằng thao tác tuần tự.

Để dùng môi trường tích hợp, đặt `EXPO_PUBLIC_DISCOVERY_SOURCE=api` và `EXPO_PUBLIC_API_URL` rồi khởi động lại Metro. Layout truyền phiên Supabase vào `ApplicationProviders`. HTTP client thử lại một lần khi phiên cấp token mới sau HTTP 401. Bản phát hành dùng HTTP theo OpenAPI. API ứng tuyển, CV và chat cần môi trường có các endpoint MVP và tài khoản kiểm thử có vai trò tương ứng. Màn chat từ đội hình hiện đọc lịch sử và kiểm tra lại membership. Phần gửi tin nhắn thuộc issue chat.

Kết quả kiểm tra nghiệp vụ của bản trước khi chỉnh giao diện theo Figma

- `npm run typecheck` và `npm run lint` đều đạt.
- `npm run test:applications-contract` đạt 5/5. `npm run test:discovery-contract` đạt 5/5.
- Đã mở bài Nova, xác nhận gửi, thử gửi lại sau khi mất phản hồi và mở danh sách từ màn **Đã gửi ứng tuyển**. Danh sách hiển thị đúng một đơn Nova ở trạng thái **Đang chờ duyệt**.
- Đã mở đội hình bằng tài khoản trưởng đội, chấp nhận đơn Nova vào suất cuối và thấy các đơn còn lại đóng với lý do **Bài tuyển đã đủ người**.
- Đã đổi về ứng viêna, mở đội hình 4/4 và lịch sử cht, rời Nova rồi mở lại đơn từ lịch sử. Đơn vẫn là **Đã chấp nhận** và màn chi tiết báo quyền xem đội đã kết thúc.
- Đã gửi và rút đơn Studio 24. Lịch sử vẫn hiển thị đơn với trạng thái **Đã rút đơn**.
- Đã gửi đơn vào Spark khi cuộc thi chờ xác minh. Màn trưởng đội hiển thị lý do chờ, khóa nút chấp nhận và chuyển đơn sang **Đã từ chối** khi xác nhận từ chối.

Kết quả sau khi chỉnh giao diện theo Figma

- `npm run typecheck`, `npm run lint` và `git diff --check` đều đạt. Hai bộ test hợp đồng vẫn đạt 5/5 mỗi bộ.
- Với dữ liệu mẫu, **Ứng tuyển vào đội** mở hộp thoại trên bài Nova. Nút gửi chuyển sang hộp thoại thành công, rồi **Xem ứng tuyển của tôi** mở đúng lịch sử với đơn **Chờ phản hồi**.
- Từ lịch sử, nút **Quay lại** mở **Cá nhân**. Trưởng đội đã đi qua danh sách **Chờ phản hồi / Đã xử lý**, mở hồ sơ, xác nhận ứng viên, trở về màn quản lý có trạng thái **Đã đủ thành viên** rồi thấy đội hình **4/4**.

## Ca kiểm thử issue #9

Chế độ API hỗ trợ chọn đội đang quản lý, mở đội hình và lịch sử bài, đăng thêm cho đội, sửa và đóng bài. App dùng cùng ID đội khi chuyển màn. [PR backend đăng tuyển](https://github.com/Multition/multition-api/pull/21) · [PR backend đọc đội](https://github.com/Multition/multition-api/pull/22)

- **Nguồn dữ liệu.** Expo Go trên Android Emulator 17 dùng mock typed MVP. Bài mới, đội, Search và danh sách đơn dùng cùng dữ liệu trong phiên chạy.
- **Kiểm tra tự động.** `npm run typecheck` và `npm run lint` đạt. `npm run test:discovery-contract` đạt 6/6 và `npm run test:applications-contract` đạt 8/8. Các ca bổ sung kiểm tra giữ ID khi tái sử dụng đề xuất, retry cùng idempotency key, khóa vai trò/số suất sau khi có đơn, đóng đơn đang chờ và lỗi `TEAM_CAPACITY_EXCEEDED` khi tranh suất cuối. HTTP fixture kiểm tra header, payload, method và Problem Details.
- **Kiểm tra HTTP local.** Client mobile đã chọn đội theo vai trò trưởng đội, đọc đội hình và lịch sử, đăng bài kèm đề xuất, sửa, đóng và dùng suất vừa giải phóng để đăng tiếp. Luồng tích hợp chạy với NestJS, PostgreSQL và token test.

| Thao tác trên Android | Kết quả |
| --- | --- |
| Tìm `Green`, chọn Green Campus Challenge, tạo đội Green Mobile, xem trước, quay lại form rồi đăng | Bản nháp được giữ. App hiện màn thành công và mở đúng màn quản lý Green Mobile. |
| Sửa vai trò thành Mobile Designer Lead, mở xác nhận rồi đóng bài | Tên mới hiển thị, bài chuyển sang Đã đóng tuyển, hạn mức tăng từ 1 lên 2 suất. |
| Đăng thêm cho Green Mobile từ màn quản lý | Form chọn đúng đội. Nhập 3 suất bị từ chối, đổi thành 2 suất thì mở được bản xem trước. Bước xác nhận cuối còn chờ vì phiên kiểm thử Android dừng trước khi gửi. |
| Đề xuất mới và kiểm tra xuất hiện trong Tìm kiếm → Đội | Ca Android còn chờ. Ca contract đã xác nhận bài xuất hiện ở luồng tìm đội với cùng ID cuộc thi đang chờ, trong khi danh mục chỉ trả cuộc thi đã xác minh. |
