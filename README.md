# Multition Mobile

Scaffold React Native, Expo SDK 57, Expo Router và TypeScript cho ứng dụng Multition.
Kiến trúc đã chốt là MVVM theo tính năng. Màn hình trong repo hiện là màn hình khởi động.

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

Luồng đăng nhập dự kiến dùng Google OAuth qua Supabase. App dùng phiên Supabase để gọi API NestJS. CV được gửi qua API khi tải lên và chia sẻ theo từng đơn ứng tuyển.

## Cấu trúc khởi đầu

```text
src/
├── app/          # Expo Router entrypoint
├── features/     # Dự kiến: màn hình, ViewModel bằng hook và API theo feature
├── lib/          # API client foundation
└── types/        # Generated OpenAPI types
```

Kiểu nghiệp vụ nằm ở `src/types/generated/mvp-v1.d.ts`, sinh từ `multition-api/openapi/mvp-v1.yaml`. Dùng snapshot này để làm UI theo contract và mock trước khi API sẵn sàng. `core-api.d.ts` phản ánh OpenAPI do NestJS đang xuất. Cập nhật spec ở API repo rồi chạy `npm run contracts:sync` để sinh lại cả hai snapshot.

Màn hình `src/app/index.tsx` chỉ là bootstrap screen để xác nhận app chạy và có
thể được thay thế hoàn toàn khi nhóm bắt đầu thiết kế UI.

Nguyễn Quốc Trung phụ trách triển khai mobile. Bắt đầu với Home cuộc thi nổi bật, Search theo từ khóa và chi tiết cuộc thi → bài tuyển. Dùng cùng ID cuộc thi ở mọi luồng, hiển thị trạng thái chờ trên bài tuyển và kết nối màn admin theo quyền. [Phân công Assignment 3](https://github.com/Multition/multition-docs/blob/main/development/assignment-3-handoff.md)

## APK Android

Profile `release` trong `eas.json` tạo APK cài trực tiếp. Liên kết repo với dự án EAS của nhóm, thiết lập thông tin ký build Android và đặt `EXPO_PUBLIC_API_URL` thành URL HTTPS của backend trong môi trường `production` trên EAS.

```bash
eas build --platform android --profile release
```

Sau build tương tác đầu tiên, lưu `EXPO_TOKEN` trong GitHub Actions Secrets rồi chạy workflow **Build Android APK** từ `main` hoặc tag `v*`.

Tăng `version` và `android.versionCode` khi phát hành. Kiểm tra tải, cài và dùng bằng mạng ngoài trên Android 13 (API 33), rồi ghi APK và commit tương ứng vào GitHub Release.

[Kiến trúc và kế hoạch Assignment 3](https://github.com/Multition/multition-docs/blob/main/architecture/assignment-3.md)
