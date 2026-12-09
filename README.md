# Multition Mobile

Scaffold React Native, Expo SDK 57, Expo Router và TypeScript cho ứng dụng Multition.
Kiến trúc đã chốt là MVVM theo tính năng. Màn hình trong repo hiện là màn hình khởi động.

## Chạy local

```bash
cp .env.example .env
npm install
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

Luồng đăng nhập dự kiến dùng Google OAuth qua Supabase. App dùng phiên Supabase để gọi API NestJS. CV được gửi qua API khi tải lên và chia sẻ theo từng đơn ứng tuyển.

## Cấu trúc khởi đầu

```text
src/
├── app/          # Expo Router entrypoint
├── features/     # Dự kiến: màn hình, ViewModel bằng hook và API theo feature
├── lib/          # API client foundation
└── types/        # Generated OpenAPI types
```

OpenAPI types được sinh từ `multition-api/openapi/openapi.json` vào
`src/types/generated/core-api.d.ts`. Không sửa file generated bằng tay; thay đổi
contract ở API repo rồi chạy `npm run contracts:sync` tại đó. Snapshot được
commit trong mobile repo để clone và chạy độc lập.

Màn hình `src/app/index.tsx` chỉ là bootstrap screen để xác nhận app chạy và có
thể được thay thế hoàn toàn khi nhóm bắt đầu thiết kế UI.

## APK Android

Profile `release` trong `eas.json` tạo APK cài trực tiếp. Liên kết repo với dự án EAS của nhóm, thiết lập thông tin ký build Android và đặt `EXPO_PUBLIC_API_URL` thành URL HTTPS của backend trong môi trường `production` trên EAS.

```bash
eas build --platform android --profile release
```

Sau build tương tác đầu tiên, lưu `EXPO_TOKEN` trong GitHub Actions Secrets rồi chạy workflow **Build Android APK** từ `main` hoặc tag `v*`.

Tăng `version` và `android.versionCode` khi phát hành. Kiểm tra tải, cài và dùng bằng mạng ngoài trên Android 13 (API 33), rồi ghi APK và commit tương ứng vào GitHub Release.

[Kiến trúc và kế hoạch Assignment 3](https://github.com/Multition/multition-docs/blob/main/architecture/assignment-3.md)
