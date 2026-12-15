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

Home và Search có stack riêng trong `src/app/(tabs)/home` và `src/app/(tabs)/search`. Cả hai dùng chung màn chi tiết trong feature khám phá. URL chi tiết dùng tham số truy vấn, ví dụ `/home/competitions?competitionId=<id>` và `/search/recruitment-posts?postId=<id>`.
Link chi tiết cũ dạng `/competitions/<id>` và `/recruitment-posts/<id>` chuyển tới màn tương ứng trong tab Home.

## Ca kiểm thử issue #6

| Ca thao tác | Kết quả cần thấy |
| --- | --- |
| Cuộn danh sách Home | Logo cuộn lên. Tiêu đề **Cuộc thi nổi bật** và các bộ lọc ghim ở đầu. |
| Home → Thiết kế → Campus Design Challenge → Nova | Chi tiết cuộc thi chỉ hiện bài của Nova và Studio 24. Bài Nova hiện vai trò, kỹ năng, số suất và mức cam kết. |
| Search → Cuộc thi → nhập `campus design` → mở cuộc thi → quay lại | Cùng ID với Home. Vẫn ở tab Cuộc thi và giữ nguyên từ khóa. |
| Mở chi tiết cuộc thi và bài tuyển từ Home hoặc Search | Thanh điều hướng vẫn hiện và tab xuất phát vẫn được chọn. Khi chuyển tab rồi quay lại, mỗi tab giữ màn đang xem. |
| Cuộn chi tiết bài tuyển | Thẻ trưởng đội và nút **Trao đổi với trưởng đội** nằm trong nội dung. Nút **Ứng tuyển vào đội** ghim ngay trên thanh điều hướng. Hai nút là giao diện chờ tính năng tương ứng. |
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
