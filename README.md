# Multition Mobile

Ứng dụng Multition dùng React Native, Expo SDK 57, Expo Router và TypeScript.
Kiến trúc là MVVM theo tính năng.

Xem [AGENTS.md](AGENTS.md) khi bắt đầu issue với agent. Tài liệu [khai báo AI của mobile](AI_ASSISTANCE.md) ghi phạm vi mã nguồn, kiểm thử và tích hợp theo từng hạng mục Assignment 3.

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
npm run test:admin-contract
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

Sau khi đăng nhập, app gọi `GET /v1/me`. Tài khoản đã có hồ sơ vào Trang chủ. Tài khoản mới hoàn tất onboarding trước khi vào các tab chính. Client dùng access token của phiên hiện tại và thử lại một lần khi có token mới sau HTTP 401.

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

## Kiểm tra các thay đổi sau pilot

Chạy `EXPO_PUBLIC_DISCOVERY_SOURCE=mock npx expo start --go` để thử dữ liệu mẫu. Chạy `node --test tests/*.test.mjs` để kiểm tra hợp đồng và các trường hợp biên.

| Luồng | Kết quả cần đạt |
| --- | --- |
| Trang chủ → Đăng tuyển → Trang chủ → Back hai lần | Android trở về form theo lịch sử tab, sau đó thoát ứng dụng. Back trong màn chọn cuộc thi hoặc xem trước quay về form. |
| Chọn cuộc thi và đặt hạn tuyển | Lịch khóa các ngày sau hạn. Ngày cuối dùng đúng giờ đóng đăng ký tại Việt Nam. Đề xuất chưa có hạn vẫn cho chọn ngày tương lai. |
| Thay đổi lĩnh vực quan tâm rồi mở Trang chủ | Ưu tiên cuộc thi phù hợp trong nhóm cùng trạng thái đăng ký. Lọc thủ công và Tìm kiếm vẫn hoạt động độc lập. |
| Tìm hội thoại ở trang sau | Tiếp tục tìm qua các trang chưa có kết quả. Khi đã có kết quả, dùng nút tải thêm để xem các trang sau. |
| Đọc lịch sử chat khi có tin mới | Chỉ xác nhận đã đọc khi tin mới nhất hiện trên màn hình hội thoại đang mở và app ở tiền cảnh. |
| Ứng tuyển khi chưa có CV | Gõ lời nhắn, chọn PDF và tải lên ngay tại biểu mẫu. Lời nhắn được giữ lại. Chia sẻ chỉ khi người dùng chọn ô xác nhận cho đơn này. |
| Sửa bài khi hạn đăng ký thay đổi | Sau HTTP 422, tải lại thông tin và giữ phần đang sửa. Nếu không tải được, thử lại trước khi lưu. |
| Đăng tuyển mất phản hồi và không ghi được nháp | Back mở xác nhận để xem lại đội hoặc bài tuyển. Thử đăng lại vẫn dùng cùng khóa trong thời hạn 24 giờ. |
| iOS | Vuốt từ mép trái trên màn có nút Quay lại phải cho cùng kết quả như nhấn nút. |

> Các mục theo issue bên dưới ghi lại các đợt kiểm tra trước đây. Khi kiểm tra phiên bản hiện tại, chạy tất cả các ca kiểm thử bằng lệnh ở trên.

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

Dùng `operation:messaging` cho hội thoại và yêu cầu chat, `operation:notifications` cho hộp thông báo. Các thẻ này áp dụng cho bản sau pilot. Không gắn ID người dùng hay nội dung tin nhắn vào thẻ.

Từ một APK thử, tạo một lỗi kiểm chứng, tìm event trong đúng project và lọc theo release. Đối chiếu `request_id` của lỗi HTTP 5xx với `req.id` trong log API. Dữ liệu lỗi mạng và HTTP do API client bổ sung gồm tên thao tác, loại lỗi và request ID. Sentry thu stack trace và metadata phiên bản khi bắt crash. [Hồ sơ pilot và kiểm chứng lại](https://github.com/Multition/multition-docs/blob/main/development/assignment-3-pilot.md)

[Kiến trúc và kế hoạch Assignment 3](https://github.com/Multition/multition-docs/blob/main/architecture/assignment-3.md)

## Ca kiểm thử issue #11

Chế độ API gửi request theo OpenAPI MVP. Luồng nộp đơn, xét đơn và cập nhật đội hình cần [API ứng tuyển và đội hình](https://github.com/Multition/multition-api/issues/12).
Ở bản phát triển, đặt `EXPO_PUBLIC_DISCOVERY_SOURCE=mock` và mở **Cá nhân**. Mặc định app dùng tài khoản mẫu Nguyễn An. Nút **Đổi sang trưởng đội** chuyển sang Minh Anh, trưởng đội Nova, Byte Builders và Spark. Hai tài khoản dùng chung bộ đơn và đội hình trong phiên chạy. Tải lại app để khởi tạo lại dữ liệu mẫu.

| Ca | Thao tác và kết quả cần thấy |
| --- | --- |
| Nộp và theo dõi | Tìm bài Nova hoặc Studio 24, chọn **Ứng tuyển** để viết lời nhắn và chọn chia sẻ CV nếu muốn. Hộp thoại thành công có **Xem ứng tuyển của tôi** và **Về Trang chủ**. |
| Rút đơn | Trên bài tuyển hoặc **Ứng tuyển của tôi**, chọn **Rút ứng tuyển** và xác nhận. Đơn cũ vẫn hiện trong lịch sử. Mở lại bài còn nhận đơn và chọn **Ứng tuyển lại** nếu chưa có đội trong cuộc thi. Đơn mới cần chọn lại CV nếu muốn chia sẻ. Đơn đã bị từ chối vẫn chặn nộp lại. |
| Xét đơn | Đổi sang trưởng đội, vào **Đội & bài đăng của tôi → Nova → Xem ứng viên**. Mở một đơn để xem lời nhắn, hồ sơ và quyền xem CV. Xác nhận ứng viên đưa app về màn quản lý với đội hình đã cập nhật. Trong **Đã xử lý**, các đơn còn lại của bài hiện lý do **Bài tuyển đã đủ người**. |
| Cuộc thi chờ xác minh | Ứng viên gửi đơn từ màn của Spark và mở thẻ theo dõi riêng từ hộp thoại xác nhận. Trưởng đội vào bài Spark, thấy lý do chờ xác minh, nút chấp nhận bị khóa và vẫn có thể từ chối. |
| Mất phản hồi | Bật **Mô phỏng mất phản hồi thao tác ghi tiếp theo** ở tab **Cá nhân**. Gửi đơn hoặc chấp nhận, rồi bấm thử lại. Chỉ có một đơn hoặc một lượt gia nhập đội. |
| Xem đội và rời đội | Ứng viên được chấp nhận mở **Xem đội hình → Mở chat nhóm**. Khi rời, đội biến mất khỏi danh sách hiện tại, đơn giữ trạng thái **Đã chấp nhận** và đường dẫn đội hoặc chat cũ hết quyền. |

`npm run test:applications-contract` kiểm tra lớp HTTP, Problem Details, làm mới token, retry và các chuyển trạng thái khó tái lập bằng thao tác tuần tự.

Để dùng môi trường tích hợp, đặt `EXPO_PUBLIC_DISCOVERY_SOURCE=api` và `EXPO_PUBLIC_API_URL` rồi khởi động lại Metro. Layout truyền phiên Supabase vào `ApplicationProviders`. HTTP client thử lại một lần khi phiên cấp token mới sau HTTP 401. Bản phát hành dùng HTTP theo OpenAPI. Chat từ đội hình mở cùng màn hội thoại với hộp Tin nhắn. Hồ sơ đầy đủ và các thao tác tải hoặc đổi chia sẻ CV cần API của issue hồ sơ/CV.

Kết quả kiểm tra nghiệp vụ của bản trước khi chỉnh giao diện theo Figma

- `npm run typecheck` và `npm run lint` đều đạt.
- Đã mở bài Nova, xác nhận gửi, thử gửi lại sau khi mất phản hồi và mở danh sách từ màn **Đã gửi ứng tuyển**. Danh sách hiển thị đúng một đơn Nova ở trạng thái **Đang chờ duyệt**.
- Đã mở đội hình bằng tài khoản trưởng đội, chấp nhận đơn Nova vào suất cuối và thấy các đơn còn lại đóng với lý do **Bài tuyển đã đủ người**.
- Đã đổi về ứng viên, mở đội hình 4/4 và lịch sử chat, rời Nova rồi mở lại đơn từ lịch sử. Đơn vẫn là **Đã chấp nhận** và màn chi tiết báo quyền xem đội đã kết thúc.
- Đã gửi và rút đơn Studio 24. Lịch sử vẫn hiển thị đơn với trạng thái **Đã rút đơn**.
- Đã gửi đơn vào Spark khi cuộc thi chờ xác minh. Màn trưởng đội hiển thị lý do chờ, khóa nút chấp nhận và chuyển đơn sang **Đã từ chối** khi xác nhận từ chối.

Kết quả sau khi chỉnh giao diện theo Figma

- `npm run typecheck`, `npm run lint` và `git diff --check` đều đạt.
- Với dữ liệu mẫu, **Ứng tuyển** mở biểu mẫu trên bài Nova. Nút gửi chuyển sang hộp thoại thành công, rồi **Xem ứng tuyển của tôi** mở đúng lịch sử với đơn **Chờ phản hồi**.
- Từ lịch sử, nút **Quay lại** mở **Cá nhân**. Trưởng đội đã đi qua danh sách **Chờ phản hồi / Đã xử lý**, mở hồ sơ, xác nhận ứng viên, trở về màn quản lý có trạng thái **Đã đủ thành viên** rồi thấy đội hình **4/4**.

## Ca kiểm thử issue #9

Chế độ API hỗ trợ chọn đội đang quản lý, mở đội hình và lịch sử bài, đăng thêm cho đội, sửa và đóng bài. App dùng cùng ID đội khi chuyển màn. [PR backend đăng tuyển](https://github.com/Multition/multition-api/pull/21) · [PR backend đọc đội](https://github.com/Multition/multition-api/pull/22)

- **Nguồn dữ liệu.** Expo Go trên Android Emulator 17 dùng mock typed MVP. Bài mới, đội, Search và danh sách đơn dùng cùng dữ liệu trong phiên chạy.
- **Kiểm tra tự động.** `npm run typecheck` và `npm run lint` đạt. Các ca bổ sung kiểm tra giữ ID khi tái sử dụng đề xuất, retry cùng idempotency key, khóa vai trò/số suất sau khi có đơn, đóng đơn đang chờ và lỗi `TEAM_CAPACITY_EXCEEDED` khi tranh suất cuối. HTTP fixture kiểm tra header, payload, method và Problem Details.
- **Kiểm tra HTTP local.** Client mobile đã chọn đội theo vai trò trưởng đội, đọc đội hình và lịch sử, đăng bài kèm đề xuất, sửa, đóng và dùng suất vừa giải phóng để đăng tiếp. Luồng tích hợp chạy với NestJS, PostgreSQL và token test.

| Thao tác trên Android | Kết quả |
| --- | --- |
| Tìm `Green`, chọn Green Campus Challenge, tạo đội Green Mobile, xem trước, quay lại form rồi đăng | Bản nháp được giữ. App hiện màn thành công và mở đúng màn quản lý Green Mobile. |
| Sửa vai trò thành Mobile Designer Lead, mở xác nhận rồi đóng bài | Tên mới hiển thị, bài chuyển sang Đã đóng tuyển, hạn mức tăng từ 1 lên 2 suất. |
| Đăng thêm cho Green Mobile từ màn quản lý | Form chọn đúng đội. Nhập 3 suất bị từ chối, đổi thành 2 suất thì mở được bản xem trước. Bước xác nhận cuối còn chờ vì phiên kiểm thử Android dừng trước khi gửi. |
| Đề xuất mới và kiểm tra xuất hiện trong Tìm kiếm → Đội | Ca Android còn chờ. Ca contract đã xác nhận bài xuất hiện ở luồng tìm đội với cùng ID cuộc thi đang chờ, trong khi danh mục chỉ trả cuộc thi đã xác minh. |

## Ca kiểm thử issue #12

Expo Router chuyển ID từ bài tuyển, hồ sơ, đội hình và thông báo sang feature messaging. Ở bản dev với `EXPO_PUBLIC_DISCOVERY_SOURCE=mock`, mock dùng DTO sinh từ MVP và chia sẻ dữ liệu đội hình, đơn ứng tuyển và hai vai trò demo. Mở **Trang chủ → Tin nhắn** để xem hội thoại và yêu cầu đã nhận hoặc đã gửi. Bản dev với `EXPO_PUBLIC_DISCOVERY_SOURCE=api` và bản phát hành gọi REST theo `EXPO_PUBLIC_API_URL`.

Ứng dụng tải tin khi mở hội thoại, mỗi 5 giây khi màn hình có focus và app ở foreground, và khi app trở lại foreground. Khi có khoảng trống giữa hai lần đồng bộ, ViewModel duyệt cursor đến mốc đã tải và gộp theo ID. Thử gửi lại sau lỗi kết nối dùng cùng key và payload trong cửa sổ 24 giờ. Khi API thu hồi quyền, màn chat bỏ lịch sử trong bộ nhớ. Thao tác đánh dấu thông báo đã đọc chạy độc lập với việc mở đích.

| Kiểm tra | Kết quả |
| --- | --- |
| `npm run typecheck` | Đạt |
| `npm run lint` | Đạt |
| `npm run test:discovery-contract` | Đạt |
| `npm run test:applications-contract` | Đạt, gồm các ca cho chat, thông báo, HTTP và đồng bộ qua nhiều trang |

Chat, thông báo và ứng tuyển dùng chung phiên Supabase qua `ApplicationProviders` trong nhóm route đã xác thực. Hộp thư hỗ trợ xem, đánh dấu đã đọc và xóa thông báo. Mở yêu cầu trò chuyện từ bài tuyển lấy người nhận từ bản ghi bài tuyển. Mở từ hồ sơ dùng API hồ sơ khi được bàn giao.

Kiểm thử HTTP với NestJS, PostgreSQL và token thử nghiệm đã đi qua yêu cầu chat riêng, nộp và rút đơn, xác minh và duyệt đơn, gửi tin trong đội, đọc thông báo và thu hồi quyền chat sau khi rời đội. [API ứng tuyển và đội hình](https://github.com/Multition/multition-api/pull/25)

### Thao tác Android

| Thao tác | Kết quả đã kiểm chứng |
| --- | --- |
| Mở Tin nhắn, nhận yêu cầu và chấp nhận. Mở hội thoại riêng và kiểm tra lời mở đầu. | Dev client trên Android API 37 mở yêu cầu từ hộp thông báo, chấp nhận và chuyển sang chat riêng có lời mở đầu. |
| Gửi tin, mất phản hồi rồi chọn **Thử lại**. Đưa app xuống nền rồi mở lại. | Đã gửi khi bàn phím mở và gửi lại sau khi mô phỏng mất phản hồi trên Android. Hội thoại còn đúng một tin sau khi quay lại app. Đồng bộ qua nhiều trang đã qua test contract. |
| Từ thông báo tin nhắn, mở chat đội. Rời đội rồi mở lại thông báo. | Contract đạt, đích trả 404 cho đọc và gửi, thông báo vẫn đánh dấu đã đọc được. Giao diện thu hồi lịch sử trên Android chờ xác nhận. |
| Mở thông báo yêu cầu chat hoặc đơn ứng tuyển và quay lại bộ lọc **Chưa đọc**. | Đã mở yêu cầu chat từ bộ lọc Chưa đọc trên Android và xác nhận thông báo rời danh sách khi quay lại. Đích đơn đã kiểm tra qua HTTP. |

## Hồ sơ và CV riêng tư

Người dùng mới có thể chọn hoặc bỏ qua lĩnh vực quan tâm và lưu hồ sơ với tên hiển thị. Trong **Cá nhân**, người dùng chỉnh sửa kỹ năng, lịch rảnh và các liên kết minh chứng. Từ đội hình, thành viên có thể mở hồ sơ năng lực và yêu cầu trò chuyện.

Trong **CV của tôi**, chọn PDF tối đa 5 MB để tải lên hoặc thay thế. Có thể mở hoặc gỡ CV hiện hành. Sau lỗi kết nối, app thử lại với cùng tệp và `Idempotency-Key`. Ứng viên có thể chia sẻ CV khi gửi đơn, thu hồi hoặc chia sẻ lại khi đơn đang chờ. Thay hoặc gỡ CV thu hồi quyền chia sẻ gắn với tệp cũ. [Hợp đồng CV](https://github.com/Multition/multition-api/blob/main/openapi/MVP-CONTRACT.md#cv-riêng-tư)

Để thử onboarding, cài development build có các module chọn và mở PDF rồi chạy Metro.

```bash
EXPO_PUBLIC_DISCOVERY_SOURCE=mock EXPO_PUBLIC_MOCK_NEW_PROFILE=true npx expo start --dev-client
```

Đặt `EXPO_PUBLIC_MOCK_NEW_PROFILE=false` để dùng hồ sơ mẫu sẵn có. Ở chế độ mock, ứng viên và trưởng đội dùng chung đơn, hồ sơ và quyền chia sẻ CV trong phiên chạy. Bản development mới có thể mở tệp PDF đã chọn bằng trình đọc trên Android nếu thiết bị có trình đọc hỗ trợ.

Test contract kiểm tra lưu hồ sơ, tải multipart, gửi lại sau HTTP 401, thử lại cùng mã yêu cầu và thu hồi quyền khi thay hoặc gỡ CV.

Trên Android API 37 với dữ liệu mẫu, đã chọn lĩnh vực, kiểm tra tên bắt buộc, tạo và chỉnh hồ sơ, mở mục Quyền riêng tư, kiểm tra giới hạn PDF, tải lại khi mất phản hồi và mở PDF trong trình đọc Android. Đơn Spark đã nhận CV khi gửi và cập nhật đúng khi thu hồi rồi chia sẻ lại. Backend ghi hồ sơ và lưu CV qua R2 còn chờ kiểm thử tích hợp. [Issue mobile #8](https://github.com/Multition/multition-mobile/issues/8) · [Issue API #9](https://github.com/Multition/multition-api/issues/9)

## Quản trị cuộc thi

Tài khoản có `canModerateCompetitions` mở **Cá nhân → Duyệt cuộc thi**. Hàng chờ hỗ trợ xác minh kèm chỉnh sửa, từ chối kèm lý do và gộp vào cuộc thi đã xác minh. Tab **Đã xác minh** cho phép tìm và chỉnh cuộc thi trong danh mục. Khi gộp gặp xung đột, admin phải xác nhận đóng bài tuyển của các đội xung đột trước khi gửi lại quyết định.

Để thử bằng dữ liệu mẫu, chạy dev client với `EXPO_PUBLIC_DISCOVERY_SOURCE=mock` và `EXPO_PUBLIC_MOCK_NEW_PROFILE=false`, rồi chọn **Cá nhân → Đổi sang admin mẫu**. CI chạy `npm run test:admin-contract` để kiểm tra phân quyền, đồng bộ bản ghi, xử lý xung đột khi gộp và gửi lại sau lỗi kết nối.

Trên Android API 37 với dữ liệu mẫu, đã kiểm tra quyền hiển thị mục duyệt, xác minh cuộc thi, lưu chỉnh sửa vào danh mục và xác nhận trước khi gộp đội xung đột.
