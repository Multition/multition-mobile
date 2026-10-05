# Multition Mobile

Technical scaffold cho ứng dụng mobile Multition. Repo này chỉ thiết lập Expo,
React Native, Expo Router, TypeScript, lint và CI. Chưa triển khai feature hoặc
design system; nhóm sẽ xây UI và nghiệp vụ trên khung này.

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

`EXPO_PUBLIC_API_URL` phải trỏ đến Multition API. Khi chạy trên điện thoại thật, hãy dùng IP LAN của máy chạy backend thay vì `localhost`.

## Cấu trúc khởi đầu

```text
src/
├── app/          # Expo Router entrypoint
├── lib/          # API client foundation
└── types/        # Generated OpenAPI types
```

OpenAPI types được sinh từ `multition-api/openapi/openapi.yaml` vào
`src/types/generated/core-api.d.ts`. Không sửa file generated bằng tay; thay đổi
contract ở API repo rồi chạy `npm run contracts:sync` tại đó. Snapshot được
commit trong mobile repo để clone và chạy độc lập.

Màn hình `src/app/index.tsx` chỉ là bootstrap screen để xác nhận app chạy và có
thể được thay thế hoàn toàn khi nhóm bắt đầu thiết kế UI.
