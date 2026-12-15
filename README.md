# Multition Mobile

Ứng dụng Multition dùng React Native, Expo SDK 57, Expo Router và TypeScript.
Kiến trúc là MVVM theo tính năng. Màn hình khởi động hiện có nút thử luồng đăng nhập.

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

Màn hình nghiệp vụ dùng `useAuth()` từ `src/features/auth/auth-provider.tsx`. `getCurrentUser()` trong `src/lib/api.ts` gọi `GET /v1/me` bằng access token Supabase và thử lại một lần sau HTTP 401. Nối hàm này khi module hồ sơ/CV của API đã có endpoint thật.

## Cấu trúc khởi đầu

```text
src/
├── app/          # Expo Router entrypoint
├── features/     # Auth và các feature theo MVVM
├── lib/          # API client foundation
└── types/        # Generated OpenAPI types
```

Kiểu nghiệp vụ nằm ở `src/types/generated/mvp-v1.d.ts`, sinh từ `multition-api/openapi/mvp-v1.yaml`. Dùng snapshot này để làm UI theo contract và mock trước khi API sẵn sàng. `core-api.d.ts` phản ánh OpenAPI do NestJS đang xuất. Cập nhật spec ở API repo rồi chạy `npm run contracts:sync` để sinh lại cả hai snapshot.

Trung có thể thay màn hình khởi động `src/app/index.tsx` bằng luồng đăng nhập và onboarding theo Figma, sử dụng lại `AuthProvider` và callback hiện có.

Nguyễn Quốc Trung phụ trách triển khai mobile. Bắt đầu với Home cuộc thi nổi bật, Search theo từ khóa và chi tiết cuộc thi → bài tuyển. Dùng cùng ID cuộc thi ở mọi luồng, hiển thị trạng thái chờ trên bài tuyển và kết nối màn admin theo quyền. [Phân công Assignment 3](https://github.com/Multition/multition-docs/blob/main/development/assignment-3-handoff.md)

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
